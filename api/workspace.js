import {createClient} from '@libsql/client';
import {createWorkspaceHandler} from '../server/workspaces.js';
let db;
function getDb(){
  if(!db){
    const url=process.env.TURSO_DATABASE_URL;
    const authToken=process.env.TURSO_AUTH_TOKEN;
    // Never use a local database in a deployed function and never expose the token to Vite.
    if(!url || !authToken || !/^(libsql|https):\/\//.test(url))throw Error('Missing cloud database configuration');
    db=createClient({url,authToken});
  }
  return db;
}
export default {fetch:createWorkspaceHandler(getDb)};
