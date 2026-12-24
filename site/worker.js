/* 사진 줄이기와 위치 맞춤. 모든 계산은 이 브라우저 안에서만 합니다. */
let wasm;
const engine=()=>wasm??=fetch('align.wasm').then(r=>{if(!r.ok)throw new Error('align.wasm '+r.status);return r.arrayBuffer()}).then(b=>WebAssembly.instantiate(b)).then(r=>r.instance.exports);
const canvas=(w,h)=>{const c=new OffscreenCanvas(w,h),x=c.getContext('2d',{willReadFrequently:true});if(!x)throw new Error('canvas');x.imageSmoothingQuality='high';return[c,x]};
/* 한 번에 절반 넘게 줄이면 거칠어져서 단계별로 줄입니다 */
function fit(im,max){let w=im.width,h=im.height;const k=Math.min(1,max/Math.max(w,h)),W=Math.max(1,Math.round(w*k)),H=Math.max(1,Math.round(h*k));let cur=im;
 for(;;){const last=w<=W*2,nw=last?W:Math.max(W,w>>1),nh=last?H:Math.max(H,h>>1),[c,x]=canvas(nw,nh);x.fillStyle='#fff';x.fillRect(0,0,nw,nh);x.drawImage(cur,0,0,nw,nh);if(cur!==im)cur.width=0;cur=c;w=nw;h=nh;if(last)return c}}
const jpg=(c,q)=>c.convertToBlob({type:'image/jpeg',quality:q});
async function prep({blob}){const bytes=await blob.arrayBuffer(),hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)).toHex();
 const im=await createImageBitmap(blob,{imageOrientation:'from-image'}),w=im.width,h=im.height,p=fit(im,2400);im.close();const t=fit(p,360),out={w,h,hash,p:await jpg(p,.9),t:await jpg(t,.82)};p.width=t.width=0;return out}
async function gray(blob,max=1600){const im=await createImageBitmap(blob,{imageOrientation:'from-image'}),c=fit(im,max);im.close();const{width:w,height:h}=c,d=c.getContext('2d').getImageData(0,0,w,h).data,g=new Uint8Array(w*h);
 for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=(d[j]*77+d[j+1]*150+d[j+2]*29)>>8;c.width=0;return{d:g,w,h}}
/* 각 버전을 기준(마지막 보정본) 좌표로 옮기는 2x3 행렬 */
async function align({base,others}){const X=await engine(),b=await gray(base),pb=X.buf(b.d.length),po=X.buf(56),out={};new Uint8Array(X.memory.buffer).set(b.d,pb);
 for(const[k,blob]of Object.entries(others)){const a=await gray(blob),pa=X.buf(a.d.length);new Uint8Array(X.memory.buffer).set(a.d,pa);const n=X.align(pa,a.w,a.h,pb,b.w,b.h,po),m=[...new Float64Array(X.memory.buffer,po,6)];X.drop_buf(pa,a.d.length);
  out[k]=n?{m:[m.slice(0,3),m.slice(3)],ok:true}:{m:[[1,0,0],[0,1,0]],ok:false}}
 X.drop_buf(pb,b.d.length);X.drop_buf(po,56);return out}
/* 이름으로 짝을 못 찾은 사진용: 작은 회색조와 16×16 밝기 지문 */
async function sign({blob}){const im=await createImageBitmap(blob,{imageOrientation:'from-image'}),s=fit(im,480);im.close();const t=await jpg(s,.75),g=await gray(t,480),[c,x]=canvas(16,16);x.drawImage(s,0,0,16,16);const d=x.getImageData(0,0,16,16).data,f=new Float32Array(256);let m=0,e=0;for(let i=0;i<256;i++)m+=f[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;for(let i=0;i<256;i++)e+=(f[i]-=m/256)**2;for(let i=0;i<256;i++)f[i]/=Math.sqrt(e)||1;s.width=c.width=0;return{g,f,t}}
/* 두 사진이 같은 장면인지 0~1 점수로 */
async function alike({a,b}){const X=await engine(),pa=X.buf(a.d.length),pb=X.buf(b.d.length),po=X.buf(56);let m=new Uint8Array(X.memory.buffer);m.set(a.d,pa);m.set(b.d,pb);const n=X.align(pa,a.w,a.h,pb,b.w,b.h,po),s=n?new Float64Array(X.memory.buffer,po,7)[6]:0;X.drop_buf(pa,a.d.length);X.drop_buf(pb,b.d.length);X.drop_buf(po,56);return s}
onmessage=async e=>{const{id,op,arg}=e.data;try{postMessage({id,out:await({prep,align,sign,alike})[op](arg)})}catch(x){if(op==='align'||op==='alike')wasm=null;postMessage({id,err:String(x?.message||x)})}};
