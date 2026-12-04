let database;

function openSchemes() {
  database??=new Promise((resolve,reject)=>{
    const request=indexedDB.open("robot-sensor-schemes",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("workspace");
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error("请关闭旧版本的仿真页面后重试。"));
  }).catch(error=>{
    database=undefined;
    throw error;
  });
  return database;
}

export async function readWorkspace() {
  const db=await openSchemes();
  return new Promise((resolve,reject)=>{
    const request=db.transaction("workspace").objectStore("workspace").get("saved");
    request.onsuccess=()=>resolve(request.result??null);
    request.onerror=()=>reject(request.error);
  });
}

export async function writeWorkspace(workspace) {
  const db=await openSchemes();
  return new Promise((resolve,reject)=>{
    // One transaction commits parameters and model files together.
    const transaction=db.transaction("workspace","readwrite");
    transaction.objectStore("workspace").put(workspace,"saved");
    transaction.oncomplete=resolve;
    transaction.onabort=()=>reject(transaction.error??new Error("保存被中断。"));
  });
}
