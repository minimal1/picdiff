/* 사진 보정 비교: 화면. 사진은 서버로 보내지 않습니다. */
/* 샘플 가이드 중에는 저장소를 쓰지 않아 사용자의 사진·메모와 섞이지 않습니다 */
const DEMO=!localStorage.guided||!!sessionStorage.guide,LS=DEMO?{}:localStorage;

/* 좁은 화면 배치 (style.css의 조건과 같게). PHONE은 메모리가 적은 휴대용 기기입니다 */
const NARROW=matchMedia('(max-width:900px),(max-height:500px) and (pointer:coarse)'),PHONE=navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<900;
const INAPP=/Instagram|FBAN|FBAV|KAKAOTALK|NAVER\(inapp|Line\//i.test(navigator.userAgent);

const KEY='retouch-notes',ORDER=['o','a','b','c','d'],NAME={o:'원본',a:'1차 보정',b:'2차 보정',c:'3차 보정',d:'4차 보정'};
const $=s=>document.querySelector(s),ST={'':'미확인',fix:'수정 요청',ok:'OK'};
/* 진행 상태 단축키: 숫자 키 바로 아래 줄. 한글 입력 상태에서도 되도록 글자 대신 자판 위치(e.code)로 받습니다 */
const SK={'':'Q',fix:'W',ok:'E'},KB=k=>`<kbd aria-hidden="true">${k}</kbd>`;
let photos=[],notes=Object.create(null),VS=[],cur=0,mode=NARROW.matches?'one':'side',shown={o:true,a:true,b:true,c:true,d:true},one='o',align=true,view={s:1,x:0,y:0},active=null,panes=[],timer=null;
const SRC=new Map(),sk=(p,v)=>p.id+'|'+v; /* 이번에 고른 원본 파일. 새로고침하면 비워집니다 */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const P=()=>photos[cur],N=(id=P().id)=>notes[id]??={status:'',memo:'',pins:[]};

/* 저장된 메모와 불러온 메모는 정해진 모양으로만 받습니다. 사진 이름이 constructor, __proto__ 같아도 섞이지 않게 빈 객체에 담습니다 */
const unit=v=>Math.max(0,Math.min(1,+v||0)),clean=n=>({status:typeof n?.status==='string'&&Object.hasOwn(ST,n.status)?n.status:'',memo:String(n?.memo??''),pins:(Array.isArray(n?.pins)?n.pins:[]).map(q=>({x:unit(q?.x),y:unit(q?.y),text:String(q?.text??'')}))});
const tidy=j=>{const o=Object.create(null);for(const[k,n]of Object.entries(j??{}))o[k]=clean(n);return o};

/* 사진 주소: 최근 것만 메모리에 둡니다 */
const urls=new Map(),LIMIT={p:16,full:4};
function url(p,v,k){const id=`${sk(p,v)}|${k}`;let u=urls.get(id);if(u){urls.delete(id);urls.set(id,u);return u}
 u=(async()=>{const b=k==='full'?await SRC.get(sk(p,v)).get():await Store.get(`${sk(p,v)}|${k}`);if(!b)throw new Error('저장된 사진을 찾지 못했습니다: '+p.id);return URL.createObjectURL(b)})();
 urls.set(id,u);u.catch(()=>urls.delete(id));
 if(LIMIT[k]){const l=[...urls.keys()].filter(x=>x.endsWith('|'+k));for(const x of l.slice(0,Math.max(0,l.length-LIMIT[k]))){const o=urls.get(x);urls.delete(x);o.then(a=>setTimeout(URL.revokeObjectURL,20000,a)).catch(()=>{})}}
 return u}
const forget=(p,v)=>{for(const k of ['p','t','full']){const id=`${sk(p,v)}|${k}`;urls.get(id)?.then(URL.revokeObjectURL).catch(()=>{});urls.delete(id)}};

/* 저장 */
function flush(){clearTimeout(timer);timer=null;try{LS[KEY]=JSON.stringify(notes);said()}catch{$('#saved').className='err';$('#saved').textContent='저장 실패: "메모 보내기"로 파일을 저장해 두세요.'}}
function said(){if(DEMO){$('#saved').textContent='샘플 (저장되지 않음)';return}const bad=Store.failed;$('#saved').className=bad?'err':'';$('#saved').textContent=bad?'이 브라우저에 사진을 저장하지 못해, 탭을 닫으면 사진을 다시 넣어야 합니다.':'자동 저장됨'}
function save(){clearTimeout(timer);$('#saved').textContent='저장 중';timer=setTimeout(flush,350)}
/* 미리보기를 저장하지 못한 사진은 다음에 다시 준비하도록 적어 둡니다 */
const keep=()=>Store.put('photos',photos.map(p=>Store.loose(p.id+'|')?{...p,ready:false,v:Object.fromEntries(Object.entries(p.v).map(([k,d])=>[k,{file:d.file,size:d.size,from:d.from}]))}:p));
/* 쓰고 있는 폴더·ZIP 연결만 남깁니다 */
function keepRoots(){const used=new Set(photos.flatMap(p=>Object.values(p.v).map(d=>d.from?.root)));return Store.put('roots',[...Files.roots].filter(([k])=>used.has(k)))}
addEventListener('pagehide',()=>{if(timer)flush()});
addEventListener('beforeunload',e=>{if(!DEMO&&(busy.size||$('#saved').className==='err'))e.preventDefault()});

/* 선처리: 보고 있는 사진부터 여러 장을 동시에 */
const POOL=PHONE?1:Math.max(1,Math.min(4,(navigator.hardwareConcurrency||4)>>1)),idle=[],busy=new Set();let made=0,seq=0;
function worker(){const w=new Worker('worker.js'),wait=new Map();w.onmessage=e=>{const c=wait.get(e.data.id);wait.delete(e.data.id);e.data.err?c.j(new Error(e.data.err)):c.r(e.data.out)};
 w.onerror=e=>{e.preventDefault();for(const c of wait.values())c.j(new Error('선처리 프로그램을 실행하지 못했습니다.'));wait.clear()};
 const f=(op,arg)=>new Promise((r,j)=>{const id=++seq;wait.set(id,{r,j});w.postMessage({id,op,arg})});f.end=()=>w.terminate();return f}
/* 준비하는 동안 화면이 꺼지면 처리가 멈추므로 켜 둡니다 */
let awake=null;function stay(on){if(!PHONE||!navigator.wakeLock||on===!!awake)return;if(on)awake=navigator.wakeLock.request('screen').catch(()=>null);else{awake.then(l=>l?.release());awake=null}}
const lacks=p=>ORDER.some(k=>p.v[k]&&!p.v[k].w&&!p.v[k].err&&!SRC.has(sk(p,k)));
const todo=p=>!p.ready&&!busy.has(p)&&!lacks(p);
function pump(){while(idle.length||made<POOL){const p=[P(),...photos].find(p=>p&&todo(p));if(!p)break;const w=idle.pop()||(made++,worker());busy.add(p);
  build(p,w).catch(e=>{console.error(e);p.ready=false;for(const k in p.v)if(!p.v[k].w)p.v[k].err=e.message}).finally(()=>{busy.delete(p);idle.push(w);keep();refresh(p);pump()})}
 stay(busy.size>0);drawStatus()}
async function build(p,w){const rev=p.rev;
 for(const k of ORDER){const d=p.v[k];if(!d||d.w||d.err)continue;
  try{const r=await w('prep',{blob:await SRC.get(sk(p,k)).get()});if(p.rev!==rev)return;await Store.put(`${sk(p,k)}|p`,r.p);await Store.put(`${sk(p,k)}|t`,r.t);forget(p,k);Object.assign(d,{w:r.w,h:r.h,hash:r.hash})}
  catch(e){d.err=e.message}}
 const ks=ORDER.filter(k=>p.v[k]?.w);if(!ks.length){p.fail=true;return}
 const base=ks.at(-1),others={};for(const k of ks)if(k!==base)others[k]=await Store.get(`${sk(p,k)}|p`);
 let r={};try{r=await w('align',{base:await Store.get(`${sk(p,base)}|p`),others})}catch(e){console.error(e);}
 if(p.rev!==rev)return;
 for(const k in others)Object.assign(p.v[k],r[k]||{m:[[1,0,0],[0,1,0]],ok:false});Object.assign(p.v[base],{m:[[1,0,0],[0,1,0]],ok:true});
 /* 새 보정본이 들어와 기준이 바뀌면 번호 위치도 옮깁니다 */
 if(p.base&&p.base!==base&&p.v[p.base]?.m){const m=p.v[p.base].m;for(const q of N(p.id).pins){const{x,y}=q,c=v=>Math.max(0,Math.min(1,v));q.x=c(m[0][0]*x+m[0][1]*y+m[0][2]);q.y=c(m[1][0]*x+m[1][1]*y+m[1][2])}save()}
 p.base=base;p.ready=true}
function refresh(p){const i=photos.indexOf(p);if(i<0)return;const b=document.querySelector(`.item[data-i="${i}"]`);if(b)thumb(b,p);if(i===cur){drawPanes();drawNotes()}}

/* 목록 */
function thumb(b,p){const box=b.firstChild;if(p.ready)url(p,p.base,'t').then(u=>{box.innerHTML=`<img alt="" src="${u}">`}).catch(()=>{});else box.innerHTML=`<div class="ph">${p.fail?'읽지 못함':lacks(p)?'다시 선택 필요':'준비 중'}</div>`}
function drawList(){const f=$('#filter').value,box=$('#list');box.innerHTML='';
 photos.forEach((p,i)=>{if(f!=='all'&&N(p.id).status!==f&&i!==cur)return;
  const b=document.createElement('button');b.className='item';b.dataset.i=i;b.title=p.id;b.setAttribute('aria-current',i===cur);
  b.innerHTML=`<div></div><span><span class="nm">${esc(p.id)}</span><span class="st"></span></span>`;b.onclick=()=>{go(i);sheet(null)};box.append(b);thumb(b,p)});drawStatus()}
function drawStatus(){document.querySelectorAll('.item').forEach(b=>{const n=N(photos[b.dataset.i].id),s=b.querySelector('.st'),c=n.pins.length;s.className='st '+n.status;s.textContent=ST[n.status].replace('수정 요청','수정')+(c?` ${c}`:'')});
 const c=k=>photos.filter(p=>N(p.id).status===k).length,r=photos.filter(p=>p.ready||p.fail).length;
 $('#progress').textContent=(r<photos.length?`사진 준비 ${r}/${photos.length} · `:'')+`확인 ${photos.length-c('')}/${photos.length} · 수정 요청 ${c('fix')} · OK ${c('ok')}`;drawDock()}
function drawDock(){if(!photos.length)return;const n=N(),c=n.pins.length+(n.memo.trim()?1:0);$('#dlist span').textContent=`목록 ${cur+1}/${photos.length} · ${P().id}`;$('#dok').setAttribute('aria-pressed',n.status==='ok');$('#dnote').textContent=c?`메모 ${c}`:'메모';$('#dnote').classList.toggle('has',c>0)}
function go(i){if(i<0||i>=photos.length)return;cur=i;active=null;view={s:1,x:0,y:0};LS.cur=P().id;
 if($('#filter').value==='all'&&document.querySelector('.item'))document.querySelectorAll('.item').forEach(b=>b.setAttribute('aria-current',+b.dataset.i===i));else drawList();
 drawPanes();drawNotes();drawDock();document.querySelector('.item[aria-current=true]')?.scrollIntoView({block:'nearest'});
 const q=photos[i+1];if(q?.ready)for(const v of VS)if(q.v[v]?.w)url(q,v,'p').then(u=>{new Image().src=u}).catch(()=>{})}
function step(d){const f=$('#filter').value;let i=cur+d;while(photos[i]&&f!=='all'&&N(photos[i].id).status!==f)i+=d;go(i)}

const GRAB='<button class="grab" aria-label="메모 닫기"></button>';

/* 비교 화면 */
function drawPanes(){const box=$('#panes'),p=P();box.innerHTML='';panes=[];$('#soft').hidden=true;buttons();
 if(!p.ready){box.innerHTML=`<div class="pane"><div class="none">${p.fail?'이 사진 파일을 읽지 못했습니다. "사진 추가"에서 다시 넣어 주세요.<br>'+ISSUE('GitHub에 문제 알리기'):lacks(p)?'사진 준비가 끝나기 전에 창이 닫혔습니다. "사진 추가"에서 같은 사진을 다시 넣으면 이어집니다.':'사진을 준비하고 있습니다.'}</div></div>`;return}
 for(const v of VS.filter(v=>mode==='side'?shown[v]:true)){const el=document.createElement('div'),d=p.v[v],none=!d?.w;el.className='pane';el.hidden=mode==='one'&&v!==one;
  el.innerHTML=(none?`<div class="none">${NAME[v]} 사진이 없습니다.</div>`:`<div class="frame"><img alt="${esc(p.id)} ${NAME[v]}" draggable="false"></div><div class="pins"></div>`)+`<div class="label">${NAME[v]}</div>`;
  box.append(el);const o={v,el,none,frame:el.querySelector('.frame'),img:el.querySelector('img'),pins:el.querySelector('.pins'),full:false};panes.push(o);wire(o);
  if(!none)url(p,v,'p').then(u=>{if(!o.img.src)o.img.src=u}).catch(e=>{el.innerHTML=`<div class="none">${esc(e.message)}</div>`;o.none=true})}
 layout()}
function versions(){$('#vers').innerHTML=VS.map((v,i)=>`<button data-v="${v}" aria-keyshortcuts="${i+1}">${KB(i+1)}${NAME[v].replace(' 보정','')}</button>`).join('');document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>pick(b.dataset.v));if(!VS.includes(one))one=VS.at(-1);
 const sd=$('[data-mode=side]');sd.innerHTML=KB(VS.length+1)+'나란히';sd.setAttribute('aria-keyshortcuts',VS.length+1);
 const H=(k,t)=>`<span>${k.map(x=>`<kbd>${x}</kbd>`).join('')} ${t}</span>`;
 $('#hint').innerHTML=H(['←','→'],'이전/다음 사진')+H(VS.map((v,i)=>i+1),VS.map(v=>NAME[v].replace(' 보정','')).join('/')+' 크게 보기')+H([VS.length+1],'나란히')+H([0],'화면에 맞춤')+H(Object.values(SK),Object.values(ST).join('/'))+H(['Esc'],'메모 칸에서 나와 단축키 쓰기')+'<span>더블클릭: 메모 추가 · 드래그: 이동 · 휠: 확대</span>'}
function buttons(){document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',mode==='side'?shown[b.dataset.v]:one===b.dataset.v));$('#align').setAttribute('aria-pressed',align)}
const vis=()=>panes.find(o=>!o.el.hidden);
function base(v){const o=vis();if(!o)return{w:1,h:1,W:1,H:1};const p=P(),d=p.v[align||!v?p.base:v],W=o.el.clientWidth,H=o.el.clientHeight,k=Math.min(W/d.w,H/d.h);return{w:d.w*k,h:d.h*k,W,H}}
/* view.x,y: 화면 중심에서 사진 중심까지의 거리(기본 배율 px) */
function origin(b){return{x:b.W/2-b.w*view.s/2+view.x*view.s,y:b.H/2-b.h*view.s/2+view.y*view.s}}
function layout(){const p=P();if(!p?.ready)return;const box=$('#panes'),c=panes.filter(o=>!o.el.hidden).length,d=p.v[p.base],W=box.clientWidth,H=box.clientHeight;
 box.style.flexDirection=Math.min(W/d.w,H/c/d.h)>Math.min(W/c/d.w,H/d.h)?'column':'row';const bb=base();const mx=Math.max(0,bb.w/2-bb.W/2/view.s),my=Math.max(0,bb.h/2-bb.H/2/view.s);
 view.x=Math.max(-mx,Math.min(mx,view.x));view.y=Math.max(-my,Math.min(my,view.y));
 let soft=false;for(const o of panes){if(o.none)continue;const b=base(o.v),g=origin(b),w=b.w*view.s,h=b.h*view.s;
  o.frame.style.cssText=`width:${w}px;height:${h}px;transform:translate(${g.x}px,${g.y}px)`;
  const m=p.v[o.v].m;o.img.style.transform=align&&o.v!==p.base?`matrix(${m[0][0]},${m[1][0]*h/w},${m[0][1]*w/h},${m[1][1]},${m[0][2]*w},${m[1][2]*h})`:'';
  const d=p.v[o.v],pw=2400*d.w/Math.max(d.w,d.h);
  if(!PHONE&&!o.el.hidden&&w*devicePixelRatio>pw*1.15&&Math.max(d.w,d.h)>2400){if(!SRC.has(sk(p,o.v)))soft=true;else if(!o.full){o.full=true;url(p,o.v,'full').then(async u=>{const im=new Image();im.src=u;await im.decode();if(o.el.isConnected)o.img.src=u}).catch(()=>{})}}
  o.pins.innerHTML='';if(align||o.v===p.base)N().pins.forEach((n,i)=>{const e=document.createElement('button');e.className='pin'+(active===i?' on':'')+(g.y+n.y*h<46?' low':'');e.textContent=i+1;e.setAttribute('aria-label',`메모 ${i+1}`);e.style.left=g.x+n.x*w+'px';e.style.top=g.y+n.y*h+'px';e.dataset.i=i;o.pins.append(e)})}
 $('#zoom').textContent=Math.round(view.s*100)+'%';$('#soft').hidden=!soft||DEMO;if(soft)$('#relink').hidden=!panes.some(o=>p.v[o.v]?.from&&!SRC.has(sk(p,o.v)))}
function zoom(f,px,py){if(!P()?.ready)return;const b=base();px??=b.W/2;py??=b.H/2;const s=Math.max(1,Math.min(16,view.s*f)),k=1/s-1/view.s;view.x+=(px-b.W/2)*k;view.y+=(py-b.H/2)*k;view.s=s;layout()}
function wire(o){const el=o.el,F=finger(o);let d=null,last=null;
 const at=e=>{const r=el.getBoundingClientRect(),b=base(o.v),g=origin(b);return{x:(e.clientX-r.left-g.x)/(b.w*view.s),y:(e.clientY-r.top-g.y)/(b.h*view.s)}};
 el.addEventListener('wheel',e=>{e.preventDefault();if(o.none)return;const r=el.getBoundingClientRect();zoom(Math.exp(-e.deltaY*(e.ctrlKey?.012:.0025)),e.clientX-r.left,e.clientY-r.top)},{passive:false});
 el.onpointerdown=e=>{if(e.pointerType==='touch')return F.down(e);if(e.button||o.none)return;e.preventDefault();document.activeElement?.blur();const pin=e.target.closest('.pin');d={x:e.clientX,y:e.clientY,vx:view.x,vy:view.y,pin:pin?+pin.dataset.i:null,moved:false};if(pin){const n=N().pins[d.pin],q=at(e);d.ox=n.x-q.x;d.oy=n.y-q.y};el.setPointerCapture(e.pointerId)};
 el.onpointermove=e=>{if(e.pointerType==='touch')return F.move(e);if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.moved&&Math.hypot(dx,dy)<5)return;d.moved=true;el.classList.add('drag');
  if(d.pin!=null){const q=at(e),n=N().pins[d.pin];n.x=Math.max(0,Math.min(1,q.x+d.ox));n.y=Math.max(0,Math.min(1,q.y+d.oy));layout()}else{view.x=d.vx+dx/view.s;view.y=d.vy+dy/view.s;layout()}};
 el.onpointercancel=e=>{if(e.pointerType==='touch')return F.cancel(e);d=null;el.classList.remove('drag')};
 el.onpointerup=e=>{if(e.pointerType==='touch')return F.up(e);if(!d)return;const t=d;d=null;el.classList.remove('drag');
  if(t.moved){if(t.pin!=null)save();return}
  if(t.pin!=null)return select(t.pin);
  if(!last||e.timeStamp-last.t>450||Math.hypot(e.clientX-last.x,e.clientY-last.y)>10){last={t:e.timeStamp,x:e.clientX,y:e.clientY};if(active!=null){active=null;layout()}return}
  last=null;if(addPin(o,at(e)))select(N().pins.length-1)}}
function addPin(o,q){if(!align&&o.v!==P().base||q.x<0||q.y<0||q.x>1||q.y>1)return false;const n=N();n.pins.push({x:+q.x.toFixed(5),y:+q.y.toFixed(5),text:''});n.status='fix';active=n.pins.length-1;layout();drawNotes();save();drawStatus();return true}
function select(i){active=i;layout();drawNotes();if(NARROW.matches)sheet('notes');$(`#n${i}`)?.focus({preventScroll:NARROW.matches})}

/* 손가락: 좌우로 밀기(사진 넘기기), 위로 밀기(목록), 두 손가락(확대), 길게 누르기(메모), 두 번 두드리기(확대/맞춤) */
function finger(o){const el=o.el,pts=new Map(),box=$('#panes');let g=null,tap=null;
 const rel=(x,y)=>{const r=el.getBoundingClientRect();return[x-r.left,y-r.top]},at=(x,y)=>{const[a,c]=rel(x,y),b=base(o.v),q=origin(b);return{x:(a-q.x)/(b.w*view.s),y:(c-q.y)/(b.h*view.s)}};
 const two=()=>{const[a,b]=[...pts.values()];return{d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2}},stop=()=>{clearTimeout(g?.t);box.style.transform=''};
 const pan=p=>({kind:'pan',x:p.x,y:p.y,vx:view.x,vy:view.y});
 return{
 down(e){e.preventDefault();document.activeElement?.blur();$('#menu').classList.remove('open');try{el.setPointerCapture(e.pointerId)}catch{}pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.size===2){stop();if(g?.kind==='hold')return;g={kind:'pinch',...two()};return}if(pts.size>2)return;
  const pin=e.target.closest('.pin');g={kind:null,x:e.clientX,y:e.clientY,vx:view.x,vy:view.y,time:e.timeStamp,pin:pin?+pin.dataset.i:null};
  if(g.pin!=null){const n=N().pins[g.pin],q=at(e.clientX,e.clientY);g.ox=n.x-q.x;g.oy=n.y-q.y}
  else if(!o.none){const s=g;s.t=setTimeout(()=>{if(g===s&&!s.kind){s.kind=addPin(o,at(s.x,s.y))?'hold':'none';if(s.kind==='hold')navigator.vibrate?.(15)}},480)}},
 move(e){if(!pts.has(e.pointerId)||!g)return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(g.kind==='pinch'){if(pts.size<2||o.none)return;const n=two(),[x,y]=rel(n.x,n.y);view.x+=(n.x-g.x)/view.s;view.y+=(n.y-g.y)/view.s;zoom(n.d/g.d,x,y);Object.assign(g,n);return}
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(!g.kind){if(Math.hypot(dx,dy)<10)return;clearTimeout(g.t);g.kind=g.pin!=null?'pin':view.s>1.02?'pan':Math.abs(dx)>Math.abs(dy)?'swipe':dy<0?'up':'none'}
  if(g.kind==='pin'){const q=at(e.clientX,e.clientY),n=N().pins[g.pin];n.x=Math.max(0,Math.min(1,q.x+g.ox));n.y=Math.max(0,Math.min(1,q.y+g.oy));layout()}
  else if(g.kind==='pan'){view.x=g.vx+dx/view.s;view.y=g.vy+dy/view.s;layout()}
  else if(g.kind==='swipe'){const end=dx>0?!photos[cur-1]:!photos[cur+1];box.style.transform=`translateX(${end?dx*.25:dx}px)`}},
 up(e){if(!pts.delete(e.pointerId)||!g)return;const s=g,dx=e.clientX-s.x,dy=e.clientY-s.y;stop();
  if(s.kind==='pinch'){g=pts.size?pan([...pts.values()][0]):null;return}g=null;
  if(s.kind==='hold')return select(N().pins.length-1);if(s.kind==='pin')return save();
  if(s.kind==='swipe'){const fast=Math.abs(dx)/(e.timeStamp-s.time||1)>.45;if(Math.abs(dx)>box.clientWidth*.22||(fast&&Math.abs(dx)>30))slide(dx<0?1:-1);return}
  if(s.kind==='up'){if(dy<-50)sheet('side');return}if(s.kind)return;
  if(s.pin!=null)return select(s.pin);
  if(tap&&e.timeStamp-tap.t<320&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<30){tap=null;if(view.s>1.02)fit();else if(!o.none)zoom(2.5,...rel(e.clientX,e.clientY));return}
  tap={t:e.timeStamp,x:e.clientX,y:e.clientY};if(active!=null){active=null;layout()}},
 cancel(e){pts.delete(e.pointerId);stop();if(g?.kind==='pin'||g?.kind==='hold')save();g=null}}}
function slide(d){const was=cur;step(d);if(cur!==was&&!matchMedia('(prefers-reduced-motion:reduce)').matches)$('#panes').animate([{transform:`translateX(${d*35}%)`,opacity:.3},{transform:'none',opacity:1}],{duration:170,easing:'ease-out'})}

/* 아래에서 올라오는 목록과 메모 (좁은 화면) */
function sheet(name){for(const k of ['side','notes'])$('#'+k).classList.toggle('up',k===name);$('#shade').hidden=name!=='side';document.body.classList.toggle('noting',name==='notes');if(!name&&NARROW.matches)document.activeElement?.blur();if(name==='side')document.querySelector('.item[aria-current=true]')?.scrollIntoView({block:'center'})}

/* 메모 */
function setStatus(k){if(!P().ready)return;N().status=k;save();drawStatus();drawNotes()}
function drawNotes(){if(!P().ready){$('#notes').innerHTML=`${GRAB}<h2>${esc(P().id)}</h2>`;return}const p=P(),n=N(),box=$('#notes'),B=p.v[p.base],pk=ORDER.filter(k=>p.v[k]?.w&&k!==p.base).pop(),A=p.v[pk];
 const crop=A&&pk!=='o'&&(Math.abs(A.w-B.w)>20||Math.abs(A.h-B.h)>20),off=ORDER.filter(k=>p.v[k]?.ok===false),bad=ORDER.filter(k=>p.v[k]?.err);
 box.innerHTML=`${GRAB}<h2>${esc(p.id)}</h2><div class="seg" id="status" role="group" aria-label="진행 상태">${Object.entries(ST).map(([k,t])=>`<button data-s="${k}" aria-pressed="${n.status===k}" aria-keyshortcuts="${SK[k]}">${KB(SK[k])}${t}</button>`).join('')}</div>
 ${A&&A.hash===B.hash?`<div class="warn">${NAME[p.base]} 파일이 ${NAME[pk]} 파일과 완전히 같습니다. 수정이 누락됐을 수 있습니다.</div>`:''}
 ${off.length?`<div class="warn">${off.map(k=>NAME[k]).join(', ')} 사진의 위치를 자동으로 맞추지 못했습니다. 서로 다른 사진이 연결된 것은 아닌지 확인해 주세요.</div>`:''}
 ${bad.length?`<div class="warn">${bad.map(k=>NAME[k]).join(', ')} 파일을 읽지 못했습니다. "사진 추가"에서 다시 넣어 주세요.</div>`:''}
 ${crop?`<div class="warn">${NAME[p.base]}에서 ${NAME[pk]}과 다르게 잘렸습니다. "위치 맞춤"을 끄면 전체를 비교할 수 있습니다.</div>`:''}
 ${n.status!=='fix'&&(n.pins.length||n.memo.trim())?'<p class="empty">이 메모는 전달 파일에 "참고 코멘트"로 들어갑니다. 꼭 고쳐야 하면 "수정 요청"을 선택하세요.</p>':''}
 <h3>위치별 메모</h3>${n.pins.length?'':`<p class="empty">사진에서 아쉬운 곳을 ${PHONE?'길게 누르면':'더블클릭하면'} 번호와 메모 칸이 생깁니다.</p>`}
 ${n.pins.map((q,i)=>`<div class="note"><b>${i+1}</b><textarea id="n${i}" data-i="${i}" aria-label="메모 ${i+1}" placeholder="예: 턱선을 조금 더 자연스럽게">${esc(q.text)}</textarea><button class="del" data-i="${i}" aria-label="메모 ${i+1} 삭제">삭제</button></div>`).join('')}
 <h3>사진 전체 메모</h3><textarea id="memo" aria-label="사진 전체 메모" placeholder="예: 전체적으로 조금 더 밝게">${esc(n.memo)}</textarea>`;
 box.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>setStatus(b.dataset.s));
 box.querySelectorAll('.note textarea').forEach(t=>{t.oninput=()=>{n.pins[t.dataset.i].text=t.value;save()};t.onfocus=()=>{active=+t.dataset.i;layout()}});
 box.querySelectorAll('.del').forEach(b=>b.onclick=()=>{const q=n.pins[b.dataset.i];if(q.text.trim()&&!confirm(`메모 ${+b.dataset.i+1}을 삭제할까요?`))return;n.pins.splice(b.dataset.i,1);active=null;save();drawStatus();layout();drawNotes()});
 $('#memo').oninput=e=>{n.memo=e.target.value;if(n.status===''&&n.memo.trim()){n.status='fix';box.querySelectorAll('[data-s]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s==='fix'))}save();drawStatus()}}

/* 내보내기 */
const num=i=>i<20?String.fromCodePoint(0x2460+i):`(${i+1})`;
const has=p=>!!N(p.id).memo.trim()||N(p.id).pins.some(q=>q.text.trim());
const fixes=()=>photos.filter(p=>N(p.id).status==='fix'),refs=()=>photos.filter(p=>N(p.id).status!=='fix'&&has(p)),targets=()=>[...fixes(),...refs()];
const tag=p=>({fix:' [수정 요청]',ok:' [OK, 참고 코멘트]','':' [미확인, 참고 코멘트]'})[N(p.id).status];
const badge=(p,t=ST[N(p.id).status])=>`<em class="b ${N(p.id).status||'none'}">${t}</em>`;
const summary=()=>`수정 요청 ${fixes().length}장(${count(fixes())}건)`+(refs().length?`, 참고 코멘트 ${refs().length}장(${count(refs())}건)`:'');
const count=l=>l.reduce((s,p)=>s+N(p.id).pins.length+(N(p.id).memo.trim()?1:0),0);
function makeText(){const l=targets(),ok=photos.filter(p=>N(p.id).status==='ok'&&!has(p));
 let t=`[사진 추가 보정 요청]\n${NAME[VS.at(-1)]}본 기준, ${summary()}\n번호 위치는 함께 보내는 PDF를 참고해 주세요.\n`;
 l.forEach((p,i)=>{const n=N(p.id);t+=`\n${i+1}. ${p.id}${tag(p)}\n`;n.pins.forEach((q,j)=>t+=`  ${num(j)} ${q.text.trim()||'(내용 없음)'}\n`);if(n.memo.trim())t+=`  전체: ${n.memo.trim()}\n`});
 if(ok.length)t+=`\nOK, 추가 수정 없는 사진 (${ok.length}장): ${ok.map(p=>p.id).join(', ')}\n`;return t}
const load=s=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(new Error('사진을 읽지 못했습니다: '+s));i.src=s});
/* 기준 사진 좌표의 영역(rx,ry,rw,rh)을 버전 v에서 잘라 그립니다 */
function draw(p,v,im,rx,ry,rw,rh,W){const d=p.v[p.base],H=Math.round(W*(rh*d.h)/(rw*d.w)),c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.fillStyle='#ddd';x.fillRect(0,0,W,H);
 const sx=W/rw,sy=H/rh,m=p.v[v].m;x.setTransform(m[0][0]*sx/im.width,m[1][0]*sy/im.width,m[0][1]*sx/im.height,m[1][1]*sy/im.height,(m[0][2]-rx)*sx,(m[1][2]-ry)*sy);x.drawImage(im,0,0);x.setTransform(1,0,0,1,0,0);return{c,x,W,H}}
function mark(g,px,py,t,r){const{x}=g;x.beginPath();x.arc(px,py,r,0,7);x.fillStyle='#ffcf3f';x.fill();x.lineWidth=r*.14;x.strokeStyle='#1c1c1c';x.stroke();x.fillStyle='#1c1c1c';x.font=`700 ${r*1.15}px sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(t,px,py+r*.06)}
const saveFile=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)};
const stamp=()=>{const d=new Date(),z=n=>String(n).padStart(2,'0');return`${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`};

/* 메모마다 확대 사진을 넣을지: 마지막 선택을 기억합니다 */
/* 의견은 GitHub 새 이슈 화면에서 받습니다 */
const ISSUE=t=>`<a class="ext" href="https://github.com/minimal1/picdiff/issues/new" target="_blank" rel="noopener">${t}</a>`;
const crops=()=>LS.crops!=='0';
/* 브라우저 안에서 PDF를 바로 만듭니다. A4 한 쪽을 그림으로 그려 담습니다. */
async function makePdf(tick){const C=crops(),W=1400,H=1980,M=87,R=W-M,out=[];let c,x,y;
 const F=(n,b)=>x.font=`${b?700:400} ${n}px "Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
 const add=()=>{c=new OffscreenCanvas(W,H);x=c.getContext('2d');x.imageSmoothingQuality='high';x.fillStyle='#fff';x.fillRect(0,0,W,H);x.textBaseline='top';y=M};
 const end=async()=>{const b=await c.convertToBlob({type:'image/jpeg',quality:.88});out.push(new Uint8Array(await b.arrayBuffer()));c.width=0};
 const room=async h=>{if(y+h>H-M){await end();add();return true}};
 const T=(t,px,py,n,b,col='#1c1c1c',al='left')=>{F(n,b);x.fillStyle=col;x.textAlign=al;x.fillText(t,px,py);return x.measureText(t).width};
 const wrap=(t,w,n)=>{F(n);const L=[];for(const para of t.split('\n')){let q='';for(const word of para.split(/(?<=\s)/)){if(x.measureText(q+word).width<=w){q+=word;continue}if(q){L.push(q);q=''}for(const ch of word){if(x.measureText(q+ch).width>w){L.push(q);q=''}q+=ch}}L.push(q)}return L};
 const B=(p,px,py)=>{const k=N(p.id).status,t=ST[k];F(25,1);const w=x.measureText(t).width+36;x.fillStyle={fix:'#ffcf3f',ok:'#1f7a43','':'#ddd'}[k];x.beginPath();x.rect(px,py,w,42);x.fill();T(t,px+18,py+8,25,1,k==='ok'?'#fff':'#1c1c1c');return w};
 const cutT=(t,w,n,b)=>{F(n,b);t=String(t);if(x.measureText(t).width<=w)return t;while(t&&x.measureText(t+'…').width>w)t=t.slice(0,-1);return t+'…'};
 const l=targets().filter(p=>p.ready);add();T('사진 추가 보정 요청',M,y,44,1);y+=62;T(`${NAME[VS.at(-1)]}본 기준, ${summary()} · ${new Date().toLocaleDateString('ko-KR')}`,M,y,25);y+=66;
 const cols=9,gap=12,cw=(R-M-gap*(cols-1))/cols;
 for(const k of ['fix','ok','']){const g=photos.filter(p=>p.ready&&N(p.id).status===k);if(!g.length)continue;await room(280);T(`${g.length}장`,M+B(g[0],M,y)+12,y+7,27,1);y+=56;
  for(let i=0;i<g.length;i+=cols){await room(218);for(const[j,p]of g.slice(i,i+cols).entries()){const im=await load(await url(p,p.base,'t')),z=Math.min(cw/im.width,160/im.height),px=M+j*(cw+gap);x.drawImage(im,px+(cw-im.width*z)/2,y+(160-im.height*z)/2,im.width*z,im.height*z);T(cutT(p.id,cw,18),px+cw/2,y+164,18,0,'#1c1c1c','center');if(k!=='fix'&&has(p))T('코멘트 있음',px+cw/2,y+186,17,0,'#444','center')}y+=218}y+=14}
 await end();
 for(const[k,p]of l.entries()){tick(k+1,l.length);const n=N(p.id),d=p.v[p.base],vs=VS.filter(v=>p.v[v]?.w),im={};for(const v of C?vs:[p.base])im[v]=await load(await url(p,v,'p'));
  add();let w=T(cutT(`${k+1}. ${p.id}`,620,33,1),M,y+3,33,1);w+=14+B(p,M+w+14,y);if(n.status!=='fix')T('참고 코멘트',M+w+12,y+10,22,0,'#555');T(cutT(d.file,300,21),R,y+10,21,0,'#555','right');y+=62;
  const mh=C&&n.pins.length>1?650:1000,z=Math.min((R-M)/d.w,mh/d.h),g=draw(p,p.base,im[p.base],0,0,1,1,Math.round(d.w*z));n.pins.forEach((q,i)=>mark(g,q.x*g.W,q.y*g.H,i+1,18));x.drawImage(g.c,M+(R-M-g.W)/2,y);y+=g.H+26;
  if(n.memo.trim()){const L=wrap(n.memo.trim(),R-M-120,25);let i=0;while(i<L.length){await room(70);const m=Math.min(L.length-i,Math.max(1,Math.floor((H-M-y-32)/38)));x.fillStyle='#f1f1f1';x.fillRect(M,y,R-M,m*38+30);if(!i)T('전체',M+20,y+18,25,1);for(let j=0;j<m;j++)T(L[i+j],M+90,y+18+j*38,25);i+=m;y+=m*38+56}}
  for(const[i,q]of n.pins.entries()){const L=wrap(q.text.trim()||'(내용 없음)',R-M-330,25),nc=vs.length,kw=Math.min(520,(R-M-13*(nc-1))/nc),kh=C?kw/1.25:0;
   await room(Math.min(L.length*38+kh+70,H-2*M));x.fillStyle='#bbb';x.fillRect(M,y,R-M,1);y+=18;x.beginPath();x.arc(M+22,y+18,22,0,7);x.fillStyle='#ffcf3f';x.fill();T(i+1,M+22,y+5,25,1,'#1c1c1c','center');T(cutT(p.id,220,20)+` · ${ST[n.status]}`,R,y+6,20,0,'#555','right');
   for(const t of L){await room(38);T(t,M+62,y+4,25);y+=38}y+=14;if(!C)continue;await room(kh+40);
   const Q=.26*Math.min(d.w,d.h),rw=Q*1.25/d.w,rh=Q/d.h,rx=Math.max(0,Math.min(1-rw,q.x-rw/2)),ry=Math.max(0,Math.min(1-rh,q.y-rh/2));
   vs.forEach((v,j)=>{const e=draw(p,v,im[v],rx,ry,rw,rh,Math.round(kw)),px=M+j*(kw+13);x.drawImage(e.c,px,y);for(const[lw,col]of[[6,'#1c1c1c'],[3,'#ffcf3f']]){x.beginPath();x.arc(px+(q.x-rx)/rw*e.W,y+(q.y-ry)/rh*e.H,30,0,7);x.lineWidth=lw;x.strokeStyle=col;x.stroke()}T(NAME[v],px+kw/2,y+kh+5,20,0,'#444','center')});y+=kh+50}
  await end()}
 const parts=[],off=[];let pos=0;const enc=new TextEncoder(),put=a=>{const b=typeof a==='string'?enc.encode(a):a;parts.push(b);pos+=b.length},obj=(i,a,bin)=>{off[i]=pos;put(`${i} 0 obj\n${a}`);if(bin){put('\nstream\n');put(bin);put('\nendstream')}put('\nendobj\n')};
 put('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>');obj(2,`<</Type/Pages/Count ${out.length}/Kids[${out.map((_,i)=>`${3+i*3} 0 R`).join(' ')}]>>`);
 out.forEach((b,i)=>{const a=3+i*3,ct=enc.encode('q 595 0 0 842 0 0 cm /I Do Q');obj(a,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${a+2} 0 R>>>>/Contents ${a+1} 0 R>>`);obj(a+1,`<</Length ${ct.length}>>`,ct);obj(a+2,`<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>`,b)});
 const xr=pos,cnt=off.length;put(`xref\n0 ${cnt}\n0000000000 65535 f \n`+off.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${cnt}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF\n`);
 return new Blob(parts,{type:'application/pdf'})}

/* 메모를 파일로 주고받기 */
$('#nout').onclick=()=>saveFile(new Blob([JSON.stringify({type:KEY,savedAt:new Date().toISOString(),notes},null,1)],{type:'application/json'}),`보정메모_${stamp()}.json`);
$('#nin').onclick=()=>$('#nfile').click();
$('#nfile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
 try{let j=JSON.parse(await f.text());/* 예전 로컬 도구의 메모.json은 메모만 들어 있습니다 */if(j&&!j.type&&Object.values(j).length&&Object.values(j).every(n=>Array.isArray(n?.pins)))j={type:KEY,notes:j};if(j.type!==KEY||!j.notes||typeof j.notes!=='object')throw 0;
  const key=n=>{const q=clean(n);return JSON.stringify([q.status,q.memo,q.pins.map(a=>[a.x,a.y,a.text])])};
  const ch=photos.filter(p=>Object.hasOwn(j.notes,p.id)&&key(j.notes[p.id])!==key(N(p.id)));
  if(!ch.length)return alert('지금 메모와 똑같습니다. 바뀐 내용이 없습니다.');
  if(!confirm(`사진 ${ch.length}장의 메모와 상태를 불러온 내용으로 바꿉니다.\n${ch.slice(0,12).map(p=>p.id).join(', ')}${ch.length>12?' …':''}\n\n지금 메모는 백업 파일로 먼저 저장됩니다. 계속할까요?`))return;
  $('#nout').click();for(const p of ch){notes[p.id]=clean(j.notes[p.id]);save(p.id)}active=null;drawList();drawPanes();drawNotes()}
 catch{alert('보정 메모 파일이 아니어서 불러오지 못했습니다.')}};
$('#export').onclick=()=>{const l=targets(),d=$('#dlg'),left=photos.filter(p=>!N(p.id).status).length,wait=photos.filter(p=>!p.ready).length,blank=l.filter(p=>N(p.id).pins.some(q=>!q.text.trim())||(!N(p.id).pins.length&&!N(p.id).memo.trim()));
 d.innerHTML=`<h2>전달 파일 만들기</h2><div>${l.length?`전달 내용: ${summary()}`:'아직 수정 요청이나 코멘트가 없습니다.'}</div>
 ${wait?`<div class="warn">준비되지 않은 사진 ${wait}장은 PDF에서 빠집니다.</div>`:''}${left?`<div class="warn">아직 확인하지 않은 사진이 ${left}장 있습니다.</div>`:''}${blank.length?`<div class="warn">내용이 비어 있는 요청이 있습니다: ${esc(blank.map(p=>p.id).join(', '))}</div>`:''}
 <textarea readonly aria-label="전달할 텍스트">${esc(makeText())}</textarea><label class="ck"><input type="checkbox" id="crops" ${crops()?'checked':''}> 메모마다 확대 사진 넣기 (${VS.map(v=>NAME[v].replace(' 보정','')).join('·')})</label><div class="row"><button class="main" id="mk" ${l.length?'':'disabled'}>PDF ${PHONE?'만들기':'저장'}</button><button id="cp" ${l.length?'':'disabled'}>텍스트 복사</button><button id="cl">닫기</button></div><p id="msg" role="status"></p><p id="ask" class="empty" hidden></p>`;
 d.showModal();d.querySelector('#crops').onchange=e=>{LS.crops=e.target.checked?'1':'0'};const msg=t=>{d.querySelector('#msg').textContent=t;d.querySelector('#ask').hidden=true},ask=(t,k)=>{const a=d.querySelector('#ask');a.hidden=false;a.innerHTML=`${t} ${ISSUE(k?'GitHub에 문제 알리기':'GitHub에 의견 남기기')}`};d.querySelector('#cl').onclick=()=>d.close();
 d.querySelector('#cp').onclick=async()=>{const t=d.querySelector('textarea');try{await navigator.clipboard.writeText(t.value)}catch{t.select();document.execCommand('copy')}msg('텍스트를 복사했습니다.')};
 d.querySelector('#mk').onclick=async e=>{e.target.disabled=true;try{const name='추가보정요청_'+stamp(),f=await makePdf((a,b)=>msg(`PDF 만드는 중 ${a}/${b}`));const file=new File([f],name+'.pdf',{type:'application/pdf'}),mb=(f.size/1e6).toFixed(1);
   if(PHONE&&navigator.canShare?.({files:[file]})){msg(`PDF를 만들었습니다 (${mb}MB). `);const b=document.createElement('button');b.className='main';b.textContent='공유하거나 저장하기';b.onclick=()=>navigator.share({files:[file]}).catch(x=>{if(x.name!=='AbortError'){saveFile(f,name+'.pdf')}});d.querySelector('#msg').append(b);b.scrollIntoView({block:'nearest'})}
   else{saveFile(f,name+'.pdf');msg(`다운로드 폴더에 저장했습니다: ${name}.pdf (${mb}MB)`)}if(!DEMO)ask('불편한 점이나 바라는 점이 있었나요?','')}catch(x){msg('만들지 못했습니다. '+x.message);ask('','bug')}e.target.disabled=false}};

/* 조작 */
function pick(v){if(mode==='side'){if(shown[v]&&Object.values(shown).filter(Boolean).length===1)return;shown[v]=!shown[v];drawPanes()}else{one=v;panes.forEach(o=>o.el.hidden=o.v!==v);buttons();layout()}}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;drawPanes()});
$('#align').onclick=()=>{align=!align;buttons();layout()};$('#in').onclick=()=>zoom(1.5);$('#out').onclick=()=>zoom(1/1.5);
const fit=()=>{view={s:1,x:0,y:0};layout()};$('#fit').onclick=fit;$('#filter').onchange=e=>{drawList();e.target.blur()};
function show(v){if(mode!=='one'){mode='one';one=v;drawPanes()}else pick(v)}
addEventListener('keydown',e=>{if(!photos.length||!$('#setup').hidden||document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey)return;
 const dg=/^(?:Digit|Numpad)([0-9])$/.exec(e.code)?.[1],num=!dg||e.shiftKey?null:dg==='0'?fit:VS[dg-1]?()=>show(VS[dg-1]):+dg===VS.length+1?()=>{mode='side';drawPanes()}:null;
 if(num&&(e.altKey||e.target.tagName!=='TEXTAREA')){e.preventDefault();return num()}
 if(e.altKey)return;if(/TEXTAREA|SELECT/.test(e.target.tagName)){if(e.key==='Escape')e.target.blur();return}
 const s=e.shiftKey?null:Object.keys(SK).find(k=>e.code==='Key'+SK[k]);if(s!=null){e.preventDefault();if(!e.repeat)setStatus(s);return}
 const k={ArrowLeft:()=>step(-1),ArrowRight:()=>step(1)}[e.key];if(k){e.preventDefault();k()}});
/* 좁은 화면의 버튼과 손잡이 */
$('#menub').onclick=e=>{const on=$('#menu').classList.toggle('open');e.currentTarget.setAttribute('aria-expanded',on)};
$('#menu').addEventListener('click',()=>$('#menu').classList.remove('open'));
$('#shade').onclick=()=>sheet(null);$('#dlist').onclick=()=>sheet('side');$('#dnote').onclick=()=>sheet('notes');
$('#dok').onclick=()=>{const n=N();n.status=n.status==='ok'?'':'ok';save();drawStatus();drawNotes()};
{let y=null,swiped=false;const hit=e=>e.target.closest?.('.grab,#dock');addEventListener('pointerdown',e=>{y=hit(e)?e.clientY:null;swiped=false});
 addEventListener('pointerup',e=>{if(y===null)return;const d=e.clientY-y;y=null;swiped=Math.abs(d)>30;if(d>40)sheet(null);else if(d<-30&&!$('#side').classList.contains('up'))sheet('side')});
 addEventListener('click',e=>{if(swiped&&hit(e)){swiped=false;e.stopPropagation();e.preventDefault()}else if(e.target.closest?.('.grab'))sheet(null)},true)}
NARROW.addEventListener('change',()=>{sheet(null);mode=NARROW.matches?'one':'side';if(photos.length){drawPanes();drawNotes()}});
/* 화면 키보드가 메모 칸을 가리지 않게 올립니다 */
if(window.visualViewport){const v=visualViewport,f=()=>document.body.style.setProperty('--kb',v.scale>1.01?'0px':Math.max(0,Math.round(innerHeight-v.height-v.offsetTop))+'px');v.addEventListener('resize',f);v.addEventListener('scroll',f)}
new ResizeObserver(()=>photos.length&&layout()).observe($('#panes'));

/* 사진 넣기 화면 */
let groups=[],slots=[],info={},reading=0;
function setup(){groups=photos.map(p=>({id:p.id,m:Object.fromEntries(ORDER.filter(k=>p.v[k]).map(k=>[k,{name:p.v[k].file,size:p.v[k].size,have:true}]))}));slots=ORDER.slice(0,Math.max(3,...VS.map(v=>ORDER.indexOf(v)+1)));info={};$('#setup').hidden=false;drawSetup()}
async function take(k,get){reading++;info[k]='읽는 중';drawSetup();try{const r=await Files.photos(await get());for(const f of r.files)f.fresh=true;groups=Files.match(groups,{[k]:r.files});
  info[k]=[r.files.length?'':'사용할 수 있는 사진이 없습니다.',r.bad.length?`지원하지 않는 형식 ${r.bad.length}장 제외 (JPG로 변환해 주세요)`:'',r.dup?`이름이 같은 사진 ${r.dup}장 제외`:''].filter(Boolean).join(' ')}
 catch(e){info[k]=e.message}finally{reading--;drawSetup()}}
function drawSetup(){const size=g=>Object.keys(g.m).length,pairs=groups.filter(g=>size(g)>1),lone=groups.filter(g=>size(g)===1&&!g.id),fresh=groups.some(g=>Object.values(g.m).some(f=>f.fresh));
 $('#setup').innerHTML=`<div>${INAPP?'<div class="inapp"><p>앱 안에서는 사진 선택이나 저장이 막힐 수 있습니다. 화면 구석의 메뉴(⋯)에서 <b>외부 브라우저로 열기</b>를 누르거나, 주소를 복사해 Safari나 Chrome에서 열어 주세요.</p><button id="copy">주소 복사</button></div>':''}<div class="top"><b>picdiff</b><div><button id="tut">사용법 따라 하기</button>${$('.links').outerHTML}</div></div><h2>${photos.length?'사진 추가':'원본과 보정본을 겹쳐 비교하고, 수정 요청을 한 번에 정리하세요'}</h2>
 <p>${photos.length?'추가할 사진을 넣으면 기존 메모는 그대로 두고 이어 붙입니다. 이미 준비된 사진은 다시 처리하지 않습니다.':PHONE?'받은 ZIP을 그대로 고르거나 앨범에서 골라 주세요. 폰에서는 한 번에 20장 정도까지를 권합니다. 많으면 PC가 편합니다.':'사진 폴더나 받은 ZIP 파일을 그대로 넣어 주세요. 파일 이름으로 짝을 찾고, 자르기와 기울기 차이도 맞춰 드립니다.'}</p>
 <p class="safe">사진은 서버로 올라가지 않고, 이 기기의 브라우저 안에서만 처리됩니다.</p>${Files.HANDLE||PHONE?'':'\n <p class="empty">이 브라우저에서도 모두 쓸 수 있습니다. 최신 Chrome이나 Edge에서는 다시 열었을 때 원본 폴더 연결까지 이어집니다.</p>'}
 <div id="cards">${slots.map(k=>{const n=groups.filter(g=>g.m[k]).length;return`<section class="card${n?' has':''}" data-k="${k}"><b>${NAME[k]}</b><p>${n?`${n}장 `:info[k]?'':PHONE?'받은 ZIP이나 앨범 사진을 골라 주세요':'폴더나 ZIP을 여기로 끌어다 놓으세요'}${esc(info[k]||'')}</p><div class="row">${PHONE?'<button data-kind="zip">ZIP 선택</button><button data-kind="album">앨범에서 선택</button>':'<button data-kind="dir">폴더 선택</button><button data-kind="file">ZIP·사진 선택</button>'}</div></section>`}).join('')}</div>
 ${slots.length<ORDER.length?`<button id="more">+ ${NAME[ORDER[slots.length]]} 추가</button>`:''}
 ${finding||canFind()?`<div class="find"><span>${finding||'이름이 달라 짝을 찾지 못한 사진이 있습니다. 사진 내용을 비교해 찾을 수 있습니다.'}</span>${finding?'':'<button class="main" id="find">사진 내용으로 짝 찾기</button>'}</div>`:''}
 ${lone.length&&pairs.length+lone.length>0&&new Set(groups.flatMap(g=>Object.keys(g.m))).size>1?`<h3>짝을 찾지 못한 사진 ${lone.length}장</h3><p>연결할 사진을 골라 주세요. 그대로 두면 비교에서 빠집니다.</p><table class="pairs">${lone.map(g=>{const k=Object.keys(g.m)[0],c=groups.filter(q=>q!==g&&!q.m[k]);return`<tr><td>${NAME[k]}</td><td>${g.m[k].thumb?`<img alt="" src="${g.m[k].thumb}">`:''}${esc(g.m[k].name)}</td><td><select data-g="${groups.indexOf(g)}" aria-label="${esc(g.m[k].name)}에 연결할 사진"><option value="">연결 안 함</option>${c.map(q=>`<option value="${groups.indexOf(q)}">${esc(Object.entries(q.m).map(([v,f])=>`${NAME[v]} ${f.name}`)[0])}</option>`).join('')}</select></td></tr>`}).join('')}</table>`:''}
 <p class="say empty">막히는 곳이 있나요? ${ISSUE('GitHub에 의견 남기기')}</p>
 <div class="foot row"><button class="main" id="begin" ${pairs.length&&fresh&&!reading&&!finding?'':'disabled'}>${pairs.length?`${pairs.length}장 비교 시작`:'비교 시작'}</button>${photos.length?'<button id="back">돌아가기</button><button id="reset">모두 지우고 새로 시작</button>':''}<span class="empty">${pairs.length?'':'두 가지 이상을 넣으면 시작할 수 있습니다.'}</span></div></div>`;
 const box=$('#setup');
 box.querySelectorAll('.card').forEach(c=>{const k=c.dataset.k,ask=async kind=>{const l=Files.pick(kind);let r;try{r=await l}catch(e){info[k]=e.message;return drawSetup()}if(r?.length)take(k,async()=>r)};
  c.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>ask(b.dataset.kind));
  c.ondragover=e=>{e.preventDefault();c.classList.add('over')};c.ondragleave=e=>{if(!c.contains(e.relatedTarget))c.classList.remove('over')};c.ondrop=e=>{e.preventDefault();e.stopPropagation();c.classList.remove('over');const l=Files.dropped(e.dataTransfer);take(k,()=>l)}});
 box.querySelectorAll('[data-g]').forEach(s=>s.onchange=()=>{const g=groups[s.dataset.g],q=groups[s.value];if(!q)return;Object.assign(q.m,g.m);groups.splice(groups.indexOf(g),1);drawSetup()});
 const on=(s,f)=>{const b=box.querySelector(s);if(b)b.onclick=f};
 on('#tut',()=>$('#guide').click());on('#find',find);on('#copy',async e=>{const u=location.origin+location.pathname;try{await navigator.clipboard.writeText(u);e.target.textContent='복사했습니다'}catch{e.target.textContent=u}});on('#more',()=>{slots=ORDER.slice(0,slots.length+1);drawSetup()});on('#begin',begin);on('#back',()=>{box.hidden=true});
 on('#reset',async()=>{if(!confirm('이 브라우저에 저장된 사진 미리보기와 메모를 모두 지웁니다. 되돌릴 수 없습니다.\n메모가 필요하면 먼저 "메모 보내기"로 저장해 주세요. 지울까요?'))return;clearTimeout(timer);timer=null;busy.clear();await Store.clear();delete LS[KEY];delete LS.cur;$('#saved').className='';location.reload()})}
/* 이름이 다른 사진끼리 내용으로 짝 찾기: 밝기 지문으로 후보를 추리고, 실제로 겹쳐 본 점수가 높은 순서로 잇습니다 */
let finding='';
const lonely=()=>groups.filter(g=>!g.id&&Object.keys(g.m).length===1);
const canFind=()=>{const l=lonely();return !reading&&l.some(g=>{const k=Object.keys(g.m)[0];return !g.m[k].tried&&groups.some(q=>q!==g&&!q.m[k])})};
async function find(){const ws=Array.from({length:POOL},worker);const say=t=>{finding=t;drawSetup()};
 const each=async(l,fn,t)=>{let i=0,n=0;await Promise.all(ws.map(async w=>{while(i<l.length){const x=l[i++];await fn(x,w);if(++n%4===0||n===l.length)say(`${t} ${n}/${l.length}`)}}))};
 try{say('사진을 비교하고 있습니다.');const lone=new Set(lonely());
  /* 가장 최근 버전끼리 비교해야 보정 차이가 작습니다 */
  const sigs=new Map(),face=g=>ORDER.filter(k=>g.m[k]).pop(),sig=g=>sigs.get(g.m[face(g)]);
  const sign=l=>each(l.filter(g=>!sig(g)),async(g,w)=>{const k=face(g),f=g.m[k];try{const b=f.get?await f.get():await Store.get(`${g.id}|${k}|p`),r=await w('sign',{blob:b});f.thumb??=URL.createObjectURL(r.t);sigs.set(f,r)}catch{}},'사진 읽는 중');
  await sign([...lone]);
  for(const k of ORDER){const own=[...lone].filter(g=>groups.includes(g)&&g.m[k]&&Object.keys(g.m).length===1),to=groups.filter(q=>!q.m[k]&&(q.id||Object.keys(q.m).length>1||ORDER.indexOf(face(q))<ORDER.indexOf(k)));if(!own.length||!to.length)continue;await sign(to);
   const near=new Map();for(const g of own){const a=sig(g);if(a)near.set(g,to.filter(sig).map(q=>({g,q,c:a.f.reduce((s,v,i)=>s+v*sig(q).f[i],0)})).sort((x,y)=>y.c-x.c))}
   /* 닮은 후보 셋을 먼저 겹쳐 보고, 맞는 것이 없을 때만 더 찾습니다 */
   const link=async(from,upto)=>{const jobs=[...near].filter(([g])=>groups.includes(g)).flatMap(([,l])=>l.filter(j=>groups.includes(j.q)&&!j.q.m[k]).slice(from,upto));
    await each(jobs,async(j,w)=>{j.s=await w('alike',{a:sig(j.g).g,b:sig(j.q).g}).catch(()=>0)},`${NAME[k]} 짝 찾는 중`);
    for(const{g,q,s}of jobs.sort((x,y)=>y.s-x.s)){if(s<.2||!groups.includes(g)||q.m[k])continue;Object.assign(q.m,g.m);groups.splice(groups.indexOf(g),1)}};
   await link(0,3);await link(0,6)}
  for(const g of lonely())for(const k in g.m)g.m[k].tried=true}
 catch(e){alert('짝을 찾지 못했습니다. '+e.message)}finally{ws.forEach(w=>w.end());finding='';drawSetup()}}

/* 창 밖에 잘못 놓아도 사진이 새 화면으로 열리지 않게 합니다 */
for(const t of ['dragover','drop'])addEventListener(t,e=>e.preventDefault());
function begin(){const ids=new Set(photos.map(p=>p.id)),was=P()?.id;
 for(const g of groups){const ks=ORDER.filter(k=>g.m[k]);if(ks.length<2&&!g.id)continue;let p=photos.find(p=>p.id===g.id);
  if(!p){const s=Files.stem(g.m[ks[0]].name).replaceAll('|','_');let id=s,n=2;while(ids.has(id))id=`${s} (${n++})`;ids.add(id);photos.push(p={id,v:{},ready:false,rev:0})}
  for(const k of ks){const f=g.m[k];if(!f.fresh)continue;SRC.set(sk(p,k),f);const d=p.v[k];if(d&&d.w&&d.file===f.name&&d.size===f.size){d.from=f.from;continue}p.v[k]={file:f.name,size:f.size,from:f.from};p.ready=p.fail=false;p.rev++}}
 photos.sort((a,b)=>a.id.localeCompare(b.id,'ko',{numeric:true}));keep();keepRoots();open(was)}
function open(id){sheet(null);VS=ORDER.filter(k=>photos.some(p=>p.v[k]));$('#setup').hidden=true;versions();$('#list').innerHTML='';cur=Math.max(0,photos.findIndex(p=>p.id===id));drawList();go(cur);pump()}
$('#add').onclick=()=>DEMO?Guide.end():setup();
/* 로고와 제품명: 첫 화면(사진 넣기)으로. 새로고침하지 않아 메모와 고른 원본 파일이 그대로 남습니다. 새 탭으로 열기는 그대로 둡니다 */
$('#home').onclick=e=>{if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();$('#add').click()};

/* 새로고침 뒤 원본 파일 다시 연결 (Chrome·Edge) */
async function relink(ask){const ok=new Map();let left=0;for(const p of photos)for(const k in p.v){const d=p.v[k];if(!d.from||SRC.has(sk(p,k)))continue;const r=d.from.root;if(!ok.has(r))ok.set(r,await Files.allowed(r,ask).catch(()=>false));
  if(ok.get(r))SRC.set(sk(p,k),{get:()=>Files.reopen(d.from,d.size)});else left++}
 if(ok.size&&photos.length){drawList();drawPanes();pump()}return left}
$('#relink').onclick=()=>relink(true);
$('#guide').onclick=()=>{sessionStorage.guide=1;location.reload()};

(async()=>{if(window.OLD)return;await Store.init(DEMO);if(DEMO)return Guide.start();
 try{notes=tidy(JSON.parse(LS[KEY]||'{}'))}catch{notes=tidy()}
 photos=await Store.get('photos').catch(()=>null)||[];for(const[k,h]of await Store.get('roots').catch(()=>null)||[])Files.roots.set(k,h);
 if(photos.length){open(LS.cur);relink(false)}else setup()})();
