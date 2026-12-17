// Reads a private Supabase JSON snapshot exported separately; never commit it.
// Local file target by default only when explicitly supplied. Remote import
// requires a dedicated preview target URL, a token, and explicit confirmation.
import {createClient} from '@libsql/client';
import {readFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {validateAtoms} from '../src/chemistry.js';
const [snapshot,target,confirm]=process.argv.slice(2);
if(!snapshot || !target)throw Error('Usage: node scripts/import-workspaces.mjs /private/snapshot.json file:/tmp/cc01b.db [--confirm-preview]');
const remote=/^(libsql|https):\/\//.test(target);
if(remote && (confirm!=='--confirm-preview'||target!==process.env.TURSO_PREVIEW_DATABASE_URL||!process.env.TURSO_PREVIEW_AUTH_TOKEN))throw Error('Remote import requires exact preview target and preview credentials');
if(!remote && !target.startsWith('file:'))throw Error('Unsupported database target');
const db=createClient({url:target,...(remote?{authToken:process.env.TURSO_PREVIEW_AUTH_TOKEN}:{})});
try{
  const {workspaces}=JSON.parse(await readFile(snapshot,'utf8'));
  if(!Array.isArray(workspaces))throw Error('Expected workspaces array');
  const seen=new Set();
  const normalized=workspaces.map(row=>{
    if(!/^[a-f0-9]{64}$/.test(row.session_hash)||seen.has(row.session_hash)||!validateAtoms(row.atoms))throw Error('Invalid snapshot row');
    seen.add(row.session_hash);
    return {session_hash:row.session_hash,atoms:row.atoms,updated_at:new Date(row.updated_at).toISOString()};
  });
  const sql=await readFile(new URL('../database/turso-schema.sql',import.meta.url),'utf8');
  await db.executeMultiple(sql);
  const existing=await db.execute('SELECT count(*) AS n FROM workspaces');
  if(Number(existing.rows[0].n)!==0)throw Error('Target is not empty. Refusing to overwrite any workspace.');
  await db.batch(normalized.map(row=>({sql:'INSERT INTO workspaces(session_hash, atoms, updated_at) VALUES (?,?,?)',args:[row.session_hash,JSON.stringify(row.atoms),row.updated_at]})),'write');
  const result=await db.execute('SELECT session_hash, atoms, updated_at FROM workspaces ORDER BY session_hash');
  normalized.sort((a,b)=>a.session_hash.localeCompare(b.session_hash));
  const readback=result.rows.map(row=>({session_hash:row.session_hash,atoms:JSON.parse(row.atoms),updated_at:row.updated_at}));
  if(!isDeepStrictEqual(normalized,readback))throw Error('Readback mismatch. Retain source; do not activate.');
  console.log('Verified '+readback.length+' workspaces; all fields equal (timestamps canonicalized to millisecond UTC).');
}finally{db.close();}
