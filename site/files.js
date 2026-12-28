/* 폴더·파일·ZIP 읽기와 짝짓기 */
const Files=(()=>{
 const OK=/\.(jpe?g|png|webp)$/i,PHOTO=/\.(heic|heif|tiff?|arw|cr[23]|nef|raf|dng|psd|avif|gif|bmp|orf|rw2)$/i;
 const leaf=n=>n.normalize('NFC').split(/[\\/]/).pop();
 /* 조작된 ZIP이 탭을 멈추지 않게: 압축을 푼 사진 크기와, 꼬리말을 뗄 이름 길이의 한도 */
 const MAX=500e6,LONG=255;
 const cap=()=>{let n=0;return new TransformStream({transform(c,k){n+=c.byteLength;n>MAX?k.error(new Error('ZIP 안의 사진이 너무 큽니다.')):k.enqueue(c)}})};
 const hidden=n=>/(^|[\\/])(__MACOSX|\.)/.test(n);

 /* ZIP: 목록만 먼저 읽고, 사진은 필요할 때 그 부분만 꺼냅니다 (ZIP64 포함) */
 async function zip(file){const view=async(a,b)=>new DataView(await file.slice(a,b).arrayBuffer());
  const from=Math.max(0,file.size-65557),t=await view(from,file.size);let e=t.byteLength-22;while(e>=0&&t.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw new Error(`${file.name}: ZIP 파일이 손상됐거나 덜 받아졌습니다.`);
  let n=t.getUint16(e+10,true),size=t.getUint32(e+12,true),off=t.getUint32(e+16,true);const big=v=>Number(v);
  if(n===0xffff||size===0xffffffff||off===0xffffffff){const at=from+e-20,l=at>=0?await view(at,at+20):null;if(l?.getUint32(0,true)===0x07064b50){const p=big(l.getBigUint64(8,true)),z=await view(p,p+56);n=big(z.getBigUint64(32,true));size=big(z.getBigUint64(40,true));off=big(z.getBigUint64(48,true))}}
  const c=await view(off,off+size),out=[];let p=0;
  while(n--&&p+46<=c.byteLength&&c.getUint32(p,true)===0x02014b50){const flag=c.getUint16(p+8,true),method=c.getUint16(p+10,true),nl=c.getUint16(p+28,true),xl=c.getUint16(p+30,true),cl=c.getUint16(p+32,true);
   let cs=c.getUint32(p+20,true),us=c.getUint32(p+24,true),lo=c.getUint32(p+42,true);const raw=new Uint8Array(c.buffer,p+46,nl);
   for(let q=p+46+nl,end=q+xl;q+4<=end;){const id=c.getUint16(q,true),len=c.getUint16(q+2,true);if(id===1){let r=q+4;const next=()=>{const v=big(c.getBigUint64(r,true));r+=8;return v};if(us===0xffffffff)us=next();if(cs===0xffffffff)cs=next();if(lo===0xffffffff)lo=next()}q+=4+len}
   p+=46+nl+xl+cl;let name;try{name=new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch{name=new TextDecoder('euc-kr').decode(raw)}
   if(/[\\/]$/.test(name))continue;
   out.push({path:name,size:us,get:async()=>{if(flag&1)throw new Error('암호가 걸린 ZIP입니다. 압축을 푼 뒤 폴더로 넣어 주세요.');
     const h=await view(lo,lo+30);if(h.getUint32(0,true)!==0x04034b50)throw new Error('ZIP 안의 사진을 읽지 못했습니다.');const a=lo+30+h.getUint16(26,true)+h.getUint16(28,true),b=file.slice(a,a+cs,/png$/i.test(name)?'image/png':/webp$/i.test(name)?'image/webp':'image/jpeg');
     if(method===0)return b;if(method!==8)throw new Error('지원하지 않는 압축 방식입니다. 압축을 푼 뒤 폴더로 넣어 주세요.');
     return new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw')).pipeThrough(cap())).blob()}})}
  return out}

 /* 파일 접근: 최신 File System Access API(Chrome·Edge)를 먼저 쓰고, 없으면 표준 파일 선택으로 받습니다.
    핸들로 받은 폴더와 ZIP은 기억해 두었다가 새로고침 뒤에 원본 파일을 다시 읽습니다. */
 const HANDLE='showDirectoryPicker' in window,roots=new Map();
 async function walk(h,root,path,out){if(h.kind==='file')return out.push({path:[...path,h.name].join('/'),file:await h.getFile(),from:root&&{root,path}});
  for await(const c of h.values())if(!c.name.startsWith('.'))c.kind==='file'?out.push({path:[...path,c.name].join('/'),file:await c.getFile(),from:{root,path:[...path,c.name]}}):await walk(c,root,[...path,c.name],out)}
 async function opened(hs){const out=[];for(const h of hs){const keep=h.kind==='directory'||/\.zip$/i.test(h.name);let root=null;if(keep){root=crypto.randomUUID();roots.set(root,h)}await walk(h,root,[],out)}return out}
 const input=kind=>new Promise(r=>{const i=document.createElement('input');i.type='file';i.multiple=true;if(kind==='dir')i.webkitdirectory=true;else i.accept={zip:'.zip,application/zip',album:'image/jpeg,image/png,image/webp'}[kind]||'.zip,.jpg,.jpeg,.png,.webp';i.onchange=()=>r([...i.files].map(f=>({path:f.webkitRelativePath||f.name,file:f})));i.oncancel=()=>r(null);i.click()});
 /* 취소하면 null */
 async function pick(kind){if(!HANDLE||kind==='zip'||kind==='album')return input(kind);
  try{return await opened(kind==='dir'?[await showDirectoryPicker({id:'photos'})]:await showOpenFilePicker({id:'photos',multiple:true,types:[{description:'사진 또는 ZIP',accept:{'image/*':['.jpg','.jpeg','.png','.webp'],'application/zip':['.zip']}}]}))}
  catch(e){if(e.name==='AbortError')return null;throw e}}
 async function dropped(dt){const items=[...dt.items].filter(i=>i.kind==='file');
  if(HANDLE&&items[0]?.getAsFileSystemHandle){const hs=(await Promise.all(items.map(i=>i.getAsFileSystemHandle()))).filter(Boolean);if(hs.length)return opened(hs)}
  const out=[],es=items.map(i=>i.webkitGetAsEntry?.()||i.getAsFile());
  const go=async(e,path)=>{if(!e)return;if(e instanceof File)return out.push({path:e.name,file:e});if(e.isFile)return out.push({path:path+e.name,file:await new Promise((r,j)=>e.file(r,j))});
   const rd=e.createReader();for(;;){const l=await new Promise((r,j)=>rd.readEntries(r,j));if(!l.length)break;for(const c of l)await go(c,path+e.name+'/')}};
  for(const e of es)await go(e,'');return out}
 /* 기억해 둔 폴더·ZIP에서 원본 파일 다시 꺼내기 */
 const zips=new Map();
 async function reopen({root,path,inner},size){let h=roots.get(root);if(!h)throw new Error('원본 폴더 연결이 없습니다.');
  for(const[i,n]of path.entries())h=i<path.length-1?await h.getDirectoryHandle(n):await h.getFileHandle(n);
  const f=await h.getFile();if(!inner){if(f.size!==size)throw new Error('원본 파일이 바뀌었습니다. "사진 추가"에서 다시 넣어 주세요.');return f}
  const id=[root,...path,f.size,f.lastModified].join('/');if(!zips.has(id))zips.set(id,zip(f));const z=(await zips.get(id)).find(z=>z.path===inner);if(z?.size!==size)throw new Error('ZIP 안의 사진이 바뀌었습니다.');return z.get()}
 /* ask는 사용자가 누른 직후에만 true로 부릅니다 */
 async function allowed(root,ask){const h=roots.get(root);if(!h)return false;const o={mode:'read'};return await h.queryPermission(o)==='granted'||(ask&&await h.requestPermission(o)==='granted')}

 /* 목록 → 쓸 수 있는 사진. 같은 이름은 먼저 나온 것을 씁니다 */
 async function photos(list){const out=new Map(),bad=[];let dup=0;const add=(path,size,get,from)=>{if(hidden(path))return;const name=leaf(path);if(!OK.test(name)){if(PHOTO.test(name))bad.push(name);return}if(out.has(name)){dup++;return}out.set(name,{name,size,get,from})};
  for(const{path,file,from}of list){if(/\.zip$/i.test(path)&&!hidden(path))for(const z of await zip(file))add(z.path,z.size,z.get,from&&{...from,inner:z.path});else add(path,file.size,async()=>file,from)}
  return{files:[...out.values()].sort((a,b)=>a.name.localeCompare(b.name,'ko',{numeric:true})),bad,dup}}

 /* 짝짓기: 같은 이름 → 꼬리말(_보정, -final, (1) 등)을 뗀 이름 → 파일 번호 순서로 찾고, 후보가 하나뿐일 때만 잇습니다 */
 const stem=n=>n.replace(/\.[^.]+$/,''),key=n=>stem(n).toLowerCase().trim();
 const loose=n=>{let s=key(n),p;if(s.length>LONG)return s;do{p=s;s=s.replace(/[\s_\-.(\[]*(?:\d차)?[\s_\-]*(?:재?보정본?|수정본?|최종본?|원본|사본|복사본|retouch(?:ed)?|edit(?:ed)?|final|copy|\d차|v\d+|\(\d{1,2}\))[)\]]*$/,'')}while(s!==p&&s);return s||p};
 const digits=n=>(stem(n).match(/\d{3,}/g)||[]).sort((a,b)=>b.length-a.length)[0]||'';
 /* groups: [{id?, m:{버전:{name,size,…}}}] , add: {버전:[파일]} */
 function match(groups,add){const vs=Object.keys(add);groups=groups.map(g=>({...g,m:{...g.m}}));
  for(const v of vs)for(const f of add[v]){let g=groups.find(g=>g.m[v]?.name===f.name)||groups.find(g=>!g.m[v]&&Object.values(g.m).some(o=>key(o.name)===key(f.name)));if(!g)groups.push(g={m:{}});g.m[v]=f}
  for(const fn of [loose,digits]){const by=new Map();for(const g of groups){const k=fn(Object.values(g.m)[0].name);if(k)by.set(k,[...(by.get(k)||[]),g])}
   for(const l of by.values()){if(l.length<2)continue;const all=l.flatMap(g=>Object.keys(g.m));if(new Set(all).size!==all.length||l.filter(g=>g.id).length>1)continue;
    const t=l.find(g=>g.id)||l[0];for(const g of l)if(g!==t){Object.assign(t.m,g.m);groups.splice(groups.indexOf(g),1)}}}
  return groups}
 return{HANDLE,roots,pick,dropped,photos,reopen,allowed,match,stem}})();
