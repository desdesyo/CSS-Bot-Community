// Shared, quota-free handoff between the WorldForge reference modeler and map cartographer.
// GLB bytes stay in IndexedDB; BroadcastChannel only signals that a new asset is ready.
const DB_NAME='solo-worldforge-bridge', STORE='generated-assets', CHANNEL='solo-worldforge-assets';
function openDB(){return new Promise((resolve,reject)=>{const request=indexedDB.open(DB_NAME,1);request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
export async function publishGeneratedAsset({blob,name='Generated asset',metadata={}}){
 if(!(blob instanceof Blob)||blob.size<20)throw new TypeError('A non-empty GLB Blob is required.');
 const id='wf-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
 const record={id,name:String(name),blob,metadata,savedAt:Date.now(),format:'model/gltf-binary'};
 const db=await openDB();await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});db.close();
 try{const channel=new BroadcastChannel(CHANNEL);channel.postMessage({type:'asset-ready',id});channel.close()}catch{}
 return {id,name:record.name,byteLength:blob.size};
}
export async function getLatestGeneratedAsset(){
 const db=await openDB();const records=await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),request=tx.objectStore(STORE).getAll();request.onsuccess=()=>resolve(request.result||[]);request.onerror=()=>reject(request.error)});db.close();
 records.sort((a,b)=>b.savedAt-a.savedAt);return records.find(record=>!record.consumedAt)||null;
}
export async function getGeneratedAssetById(id){
 if(typeof id!=='string'||!id)throw new TypeError('A generated asset ID is required.');
 const db=await openDB();const record=await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),request=tx.objectStore(STORE).get(id);request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error)});db.close();return record;
}
export async function markGeneratedAssetConsumed(id){
 if(typeof id!=='string'||!id)throw new TypeError('A generated asset ID is required.');
 const db=await openDB();let consumed=false;
 await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),request=store.get(id);request.onsuccess=()=>{const record=request.result;if(record){record.consumedAt=Date.now();store.put(record);consumed=true}};request.onerror=()=>reject(request.error);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});
 db.close();return consumed;
}
export function subscribeGeneratedAssets(callback){
 if(typeof callback!=='function')throw new TypeError('A callback is required.');
 if(typeof BroadcastChannel==='undefined')return()=>{};
 const channel=new BroadcastChannel(CHANNEL);channel.onmessage=event=>{if(event.data?.type==='asset-ready'&&typeof event.data.id==='string')callback(event.data.id)};
 return()=>channel.close();
}
