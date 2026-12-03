const DB_NAME='worldforge-reference-library',DB_VERSION=1,STORE='images';
function openDB(){
 return new Promise((resolve,reject)=>{
  if(!('indexedDB'in globalThis)){reject(new Error('Браузер не поддерживает локальное хранилище фото.'));return}
  const request=indexedDB.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'})};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('Не удалось открыть хранилище референсов.'));
 });
}
async function withStore(mode,run){
 const db=await openDB();
 try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);let value;try{value=run(store)}catch(e){reject(e);return}tx.oncomplete=()=>resolve(value?.result??value);tx.onerror=()=>reject(tx.error||new Error('Ошибка сохранения референса.'));tx.onabort=()=>reject(tx.error||new Error('Операция с референсами отменена.'))})}
 finally{db.close()}
}
export async function listWorldForgeReferences(){
 return withStore('readonly',store=>store.getAll());
}
export async function saveWorldForgeReferences(files){
 const valid=[...files].filter(f=>f&&f.type?.startsWith('image/'));
 if(!valid.length)throw new Error('Выбери хотя бы одну фотографию.');
 if(valid.length>20)throw new Error('За один раз можно добавить не больше 20 фотографий.');
 for(const f of valid)if(f.size>15*1024*1024)throw new Error('Файл «'+f.name+'» больше 15 МБ.');
 const existing=await listWorldForgeReferences();
 if(existing.length+valid.length>40)throw new Error('В библиотеке максимум 40 фотографий. Удали лишние референсы.');
 const added=[];
 for(const file of valid){
  const record={id:globalThis.crypto?.randomUUID?.()||('ref-'+Date.now()+'-'+Math.random().toString(36).slice(2)),name:file.name||'Референс',type:file.type,size:file.size,createdAt:Date.now(),blob:file};
  await withStore('readwrite',store=>store.put(record));added.push(record);
 }
 return added;
}
export async function deleteWorldForgeReference(id){
 return withStore('readwrite',store=>store.delete(id));
}
