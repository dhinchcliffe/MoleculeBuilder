import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WorkspaceStore} from '../src/storage.js';
test('the existing browser capability survives migration and cloud failure preserves device data',async()=>{
  const token='c'.repeat(64),atoms=[{id:'one',p:1,n:0,e:1,x:0,y:0}];
  const local=new Map([['molecule-session-v1',token],['molecule-workspace-v1',JSON.stringify({atoms,updated_at:'2026-01-01T00:00:00.000Z'})]]);
  const old=globalThis.fetch;
  const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)}});
  let status='';
  try{
    globalThis.fetch=async (url,options)=>{
      assert.equal(url,'/api/workspace');
      assert.equal(options.headers['x-molecule-session'],token);
      if(options.method==='POST') {const data=JSON.parse(options.body);assert(!('session_hash' in data));assert.deepEqual(data.atoms,atoms);}
      throw Error('offline');
    };
    const store=new WorkspaceStore(s=>status=s);
    assert.deepEqual(await store.init(),atoms);assert.match(status,/Offline/);
    store.queue(atoms);clearTimeout(store.timer);await store.flush();
    assert.deepEqual(JSON.parse(local.get('molecule-workspace-v1')).atoms,atoms);
    assert.equal(local.get('molecule-session-v1'),token);
    assert.match(status,/Offline/);
  }finally{globalThis.fetch=old;if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete globalThis.localStorage;}
});
