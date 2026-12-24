/* 미리보기와 메모를 이 브라우저(IndexedDB)에 보관합니다. 저장이 막혀 있으면 탭이 열려 있는 동안만 유지합니다. */
const Store=(()=>{const mem=new Map();let db=null,failed=null;
 const open=()=>new Promise((r,j)=>{const q=indexedDB.open('retouch-compare',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error);q.onblocked=()=>j(new Error('blocked'))});
 const tx=(mode,fn)=>new Promise((r,j)=>{const t=db.transaction('kv',mode),q=fn(t.objectStore('kv'));t.oncomplete=()=>r(q?.result);t.onabort=t.onerror=()=>j(t.error||q?.error)});
 return{get failed(){return failed},
  async init(demo){if(!demo)try{db=await open()}catch(e){failed=e}},
  /* Safari 비공개 모드는 Blob을 저장하지 못해 바이트로 바꿔 넣습니다 */
  async put(k,v){if(db)try{const x=v instanceof Blob?{bytes:await v.arrayBuffer(),type:v.type}:v;await tx('readwrite',s=>s.put(x,k));mem.delete(k);return true}catch(e){failed=e}mem.set(k,v);return false},
  async get(k){if(mem.has(k))return mem.get(k);const v=db?await tx('readonly',s=>s.get(k)):undefined;return v?.bytes?new Blob([v.bytes],{type:v.type}):v},
  /* 저장하지 못해 메모리에만 있는 것 */
  loose:pre=>[...mem.keys()].some(k=>k.startsWith(pre)),
  async clear(){mem.clear();failed=null;if(db)await tx('readwrite',s=>s.clear())}}})();
