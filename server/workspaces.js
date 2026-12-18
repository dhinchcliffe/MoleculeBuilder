import {createHash} from 'node:crypto';
import {validateAtoms} from '../src/chemistry.js';

const MAX_BYTES = 24000;
const headers = {'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff'};
const json = (body,status=200) => Response.json(body,{status,headers});
const error = (status) => json({error: status===503?'Cloud unavailable':'Invalid request'},status);

async function smallJson(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw Error('content type');
  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength)>MAX_BYTES) throw Error('size');
  if (!request.body) throw Error('body');
  const reader = request.body.getReader();
  const chunks=[]; let n=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done)break;
      n+=value.byteLength;
      if(n>MAX_BYTES){await reader.cancel();throw Error('size');}
      chunks.push(Buffer.from(value));
    }
  } finally {reader.releaseLock();}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function normalizeWorkspace(value) {
  if (!value || !validateAtoms(value.atoms) || typeof value.updated_at!=='string') throw Error('invalid workspace');
  const updated_at = new Date(value.updated_at).toISOString();
  const atoms=value.atoms.map(({id,p,n,e,x,y})=>({id,p,n,e,x,y}));
  const serialized=JSON.stringify(atoms);
  if(Buffer.byteLength(serialized)>=MAX_BYTES)throw Error('size');
  return {atoms,serialized,updated_at};
}

export async function saveWorkspace(db,hash,workspace) {
  return db.execute({sql:`INSERT INTO workspaces(session_hash, atoms, updated_at) VALUES (?,?,?)
    ON CONFLICT(session_hash) DO UPDATE SET atoms=excluded.atoms,updated_at=excluded.updated_at
    WHERE excluded.updated_at >= workspaces.updated_at`,args:[hash,workspace.serialized,workspace.updated_at]});
}

export function createWorkspaceHandler(getDb) {
  return async request => {
    const method=request.method;
    if(method!=='GET'&&method!=='POST') return new Response(null,{status:405,headers:{...headers,Allow:'GET, POST'}});
    if(new URL(request.url).search) return error(400);
    const origin=request.headers.get('origin');
    if(origin && origin!==new URL(request.url).origin)return error(403);
    const token=request.headers.get('x-molecule-session')||'';
    if(!/^[a-f0-9]{64}$/.test(token))return error(401);
    const hash=createHash('sha256').update(token,'utf8').digest('hex');
    let workspace;
    if(method==='POST'){
      try {
        const input=await smallJson(request);
        if(!input || Object.keys(input).some(k=>!['atoms','updated_at'].includes(k)))return error(400);
        workspace=normalizeWorkspace(input);
        // Reject extreme future values that would permanently prevent newer saves.
        if(Date.parse(workspace.updated_at)>Date.now()+5*60*1000)return error(400);
      } catch{return error(400);}
    }
    try {
      const db=getDb();
      if(method==='GET'){
        const result=await db.execute({sql:'SELECT atoms, updated_at FROM workspaces WHERE session_hash=?',args:[hash]});
        const row=result.rows[0];
        return json(row?{atoms:JSON.parse(row.atoms),updated_at:row.updated_at}:null);
      }
      const result=await saveWorkspace(db,hash,workspace);
      if(result.rowsAffected===0)return error(409);
      return json({saved:true});
    } catch {return error(503);}
  };
}
