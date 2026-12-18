import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createClient} from '@libsql/client';
import {createWorkspaceHandler} from '../server/workspaces.js';
const schema=await readFile(new URL('../database/turso-schema.sql',import.meta.url),'utf8');
const tokenA='a'.repeat(64),tokenB='b'.repeat(64);
const atom={id:'synthetic',p:6,n:6,e:6,x:0,y:0};
const earlier='2026-01-01T00:00:00.000Z',later='2026-01-02T00:00:00.000Z';
const req=(token,body,options={})=>new Request('https://molecule.example/api/workspace'+(options.query||''),{
  method:options.method||(body===undefined?'GET':'POST'),
  headers:{'x-molecule-session':token,'content-type':'application/json',...options.headers},
  ...(body===undefined?{}:{body:JSON.stringify(body)})
});
async function withDb(fn){const db=createClient({url:'file::memory:'});try{await db.executeMultiple(schema);await fn(createWorkspaceHandler(()=>db),db);}finally{db.close();}}

test('guest sessions can save and restore only their own rows',()=>withDb(async (handle,db)=>{
  assert.equal((await handle(req(tokenA,{atoms:[atom],updated_at:earlier}))).status,200);
  const restored=await handle(req(tokenA));
  assert.equal(restored.headers.get('cache-control'),'private, no-store');
  assert.deepEqual(await restored.json(),{atoms:[atom],updated_at:earlier});
  assert.equal(await (await handle(req(tokenB))).json(),null);
  assert.equal((await handle(req(tokenB,{atoms:[],updated_at:later}))).status,200);
  assert.deepEqual((await (await handle(req(tokenA))).json()).atoms,[atom]);
  assert.equal(Number((await db.execute('SELECT count(*) AS n FROM workspaces')).rows[0].n),2);
}));
test('rejects invalid capabilities, spoofed target, cross-origin and invalid scenes',()=>withDb(async handle=>{
  assert.equal((await handle(req('invalid'))).status,401);
  assert.equal((await handle(req(tokenA,undefined,{query:'?session_hash=target'}))).status,400);
  assert.equal((await handle(req(tokenA,{session_hash:'b'.repeat(64),atoms:[],updated_at:earlier}))).status,400);
  assert.equal((await handle(req(tokenA,{atoms:[],updated_at:earlier},{headers:{origin:'https://other.example'}}))).status,403);
  assert.equal((await handle(req(tokenA,{atoms:[{...atom,p:21}],updated_at:earlier}))).status,400);
  assert.equal((await handle(req(tokenA,{atoms:Array(25).fill(atom),updated_at:earlier}))).status,400);
  assert.equal((await handle(req(tokenA,{atoms:[],updated_at:'invalid'}))).status,400);
  assert.equal((await handle(req(tokenA,{atoms:[],updated_at:'9999-01-01T00:00:00.000Z'}))).status,400);
  assert.equal((await handle(req(tokenA,{atoms:[],updated_at:earlier,extra:'a'.repeat(25000)}))).status,400);
  assert.equal((await handle(req(tokenA,undefined,{method:'DELETE'}))).status,405);
}));
test('stale saves cannot overwrite a newer scene',()=>withDb(async handle=>{
  assert.equal((await handle(req(tokenA,{atoms:[atom],updated_at:later}))).status,200);
  assert.equal((await handle(req(tokenA,{atoms:[],updated_at:earlier}))).status,409);
  assert.deepEqual((await (await handle(req(tokenA))).json()).atoms,[atom]);
}));
test('missing backend fails closed with no leaked exception',async()=>{
  const result=await createWorkspaceHandler(()=>{throw Error('private credential');})(req(tokenA));
  assert.equal(result.status,503);
  assert.deepEqual(await result.json(),{error:'Cloud unavailable'});
});
