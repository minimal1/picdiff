/* 처음 접속하면 열리는 따라 하기 가이드. 샘플은 그때그때 그려서 쓰므로 실제 사진이 들어 있지 않습니다. */
const Sample=(()=>{const W=1500,H=1000,BIN=[1165,745];
 const LOOK=[{sky:['#8fb9d6','#f3e3c8'],hill:['#7f9a6d','#5f7f52'],grass:['#6f8f3f','#a9b85a','#4f7434'],bloom:['#fff','#f6c9d4','#f2b84b']},
  {sky:['#5d5f8f','#f0a77a'],hill:['#6b5a70','#544a5e'],grass:['#6d6a3a','#a08a4a','#4f5434'],bloom:['#ffe2c0','#e88f7a','#fff']},
  {sky:['#b9cfd3','#eef0e4'],hill:['#b98a4a','#8f6a3a'],grass:['#a3823a','#c9a552','#7a6a34'],bloom:['#fff','#e9774a','#ffd76a']}];
 /* 원본과 1차는 2도 기울어 있고, 2차에서 바로 세우며 조금 잘랐습니다 */
 const pose=stage=>stage===2?{r:0,k:1.06}:{r:-.035,k:1.06};
 function point([x,y],stage){const{r,k}=pose(stage),a=(x-W/2)*k,b=(y-H/2)*k;return[(a*Math.cos(r)-b*Math.sin(r))/W+.5,(a*Math.sin(r)+b*Math.cos(r))/H+.5]}
 function draw(n,stage){const c=new OffscreenCanvas(W,H),x=c.getContext('2d'),L=LOOK[n];let s=7+n*991;const R=()=>(s=(s*16807)%2147483647)/2147483647,{r,k}=pose(stage);
  const E=(a,b,w,h,f,t=0)=>{x.fillStyle=f;x.beginPath();x.ellipse(a,b,w,h,t,0,7);x.fill()},path=(f,d)=>{x.fillStyle=f;x.fill(new Path2D(d))};
  x.translate(W/2,H/2);x.rotate(r);x.scale(k,k);x.translate(-W/2,-H/2);
  let g=x.createLinearGradient(0,0,0,560);g.addColorStop(0,L.sky[0]);g.addColorStop(1,L.sky[1]);x.fillStyle=g;x.fillRect(-90,-90,W+180,H+180);
  for(let i=0;i<9;i++){const a=R()*W,b=60+R()*230;x.globalAlpha=.35;for(let j=0;j<6;j++)E(a+j*28-70,b+R()*22,46,20,'#fff');x.globalAlpha=1}
  path(L.hill[0],'M-90 520Q200 350 520 480T1130 420T1600 500V1100H-90Z');path(L.hill[1],'M-90 590Q300 470 720 560T1600 540V1100H-90Z');
  for(let i=0;i<150;i++){const a=R()*1660-80,b=520+R()*60;E(a,b,10+R()*16,16+R()*26,L.hill[i%2])}
  x.fillStyle=L.grass[0];x.fillRect(-90,610,W+180,500);
  const blades=(m,lo,hi)=>{x.lineWidth=3;for(let i=0;i<m;i++){const a=R()*1680-90,b=lo+R()*(hi-lo),h=14+R()*(b-560)*.12;x.strokeStyle=L.grass[(R()*3)|0];x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+R()*8-4,b-h/2,a+R()*22-11,b-h);x.stroke()}};
  const blooms=(m,lo,hi)=>{for(let i=0;i<m;i++){const a=R()*1680-90,b=lo+R()*(hi-lo),z=2.5+(b-600)*.014;const f=L.bloom[(R()*3)|0];for(let j=0;j<5;j++)E(a+Math.cos(j*1.257)*z,b+Math.sin(j*1.257)*z,z*.8,z*.8,f);E(a,b,z*.6,z*.6,'#b57a20')}};
  blades(2600,620,900);blooms(150,640,820);
  /* 꽃 아치 */
  x.strokeStyle='#d9cdb8';x.lineWidth=13;x.beginPath();x.moveTo(470,840);x.lineTo(470,430);x.quadraticCurveTo(720,170,970,430);x.lineTo(970,840);x.stroke();
  for(let i=0;i<230;i++){const t=R(),q=t<.2?[470,840-t*2050]:t>.8?[970,430+(t-.8)*2050]:(u=>[(1-u)**2*470+2*u*(1-u)*720+u*u*970,(1-u)**2*430+2*u*(1-u)*170+u*u*430])((t-.2)/.6);const a=q[0]+R()*60-30,b=q[1]+R()*56-28,z=6+R()*10;E(a,b,z,z*.7,i%3?L.grass[i%2*2]:L.bloom[(R()*3)|0],R()*3)}
  /* 두 사람 */
  path('#2f3646','M760 610h92l12 250h-46l-12-170l-12 170h-46Z');path('#39425a','M752 440Q806 412 862 440L880 640H740Z');path('#fff','M790 428h34l-17 74Z');path('#7a2f3a','M803 440h9l4 48l-9 14l-8-14Z');path('#39425a','M752 440Q722 520 706 596L728 606L770 510Z');path('#39425a','M862 440Q890 520 888 620L864 622L846 510Z');
  E(807,382,33,40,'#e9bd9b');path('#2a211e','M772 384Q766 334 808 334T842 382Q832 356 806 358T772 384Z');E(796,384,3,3.6,'#3a2a24');E(820,384,3,3.6,'#3a2a24');
  path('#fffdf7','M620 508Q650 494 684 508L692 598Q760 740 776 876Q650 900 530 876Q560 730 612 598Z');x.strokeStyle='#ddd6c8';x.lineWidth=3;for(let i=0;i<9;i++){x.beginPath();x.moveTo(622+i*8,610);x.quadraticCurveTo(600+i*13,740,548+i*27,874);x.stroke()}
  path('#efc6a6','M624 512Q606 560 640 606L656 596Q636 558 646 516Z');path('#efc6a6','M676 512Q706 560 676 604L662 596Q676 560 664 516Z');path('#efc6a6','M640 470h26v40q-13 14-26 0Z');E(653,442,30,37,'#f1cbad');
  path('#4a2f24','M620 448Q614 394 656 396T686 446Q676 418 652 420T620 448Z');E(630,404,20,18,'#4a2f24');E(643,444,3,3.6,'#3a2a24');E(664,444,3,3.6,'#3a2a24');x.strokeStyle='#b0504a';x.lineWidth=3;x.beginPath();x.arc(654,455,8,.4,2.6);x.stroke();
  for(let i=0;i<46;i++){const a=R()*6.28,z=R()*34;E(660+Math.cos(a)*z,612+Math.sin(a)*z*.8,8,8,i%3?L.bloom[(R()*3)|0]:L.grass[2])}
  if(n===0){const[a,b]=BIN;path('#2f5f8f',`M${a-46} ${b-62}h92l-10 128h-72Z`);path('#244a70',`M${a-54} ${b-78}h108v20h-108Z`);x.strokeStyle='#8fb4d8';x.lineWidth=5;for(const d of [-20,0,20]){x.beginPath();x.moveTo(a+d,b-46);x.lineTo(a+d*.85,b+52);x.stroke()}}
  blades(1500,850,1090);blooms(130,840,1060);
  if(stage===0){x.strokeStyle='#3a3a3a';x.lineWidth=5;for(const d of [0,46]){x.beginPath();x.moveTo(-90,120+d);x.quadraticCurveTo(700,230+d,1600,90+d);x.stroke()}}
  x.resetTransform();x.globalCompositeOperation=stage?'soft-light':'multiply';x.globalAlpha=stage?.42:1;x.fillStyle=stage===2?'#fff1dc':stage?'#fff':'#c4c6cc';x.fillRect(0,0,W,H);return c}
 async function make(){const out={o:[],a:[],b:[]};for(let n=0;n<3;n++)for(const[i,k]of [...'oab'].entries()){const b=await draw(n,i).convertToBlob({type:'image/jpeg',quality:.9});out[k].push({name:`샘플 ${n+1}.jpg`,size:b.size,get:async()=>b})}return out}
 return{make,bin:()=>point(BIN,2)}})();

const Guide=(()=>{let i=-1,box,spot,timer,mem={},wait=0;
 const K=t=>`<kbd>${t}</kbd>`,reset=m=>{mode=m;view={s:1,x:0,y:0};align=true;for(const k in shown)shown[k]=true;drawPanes()};
 const binPin=()=>{const o=panes.find(o=>o.v===P().base&&!o.el.hidden);if(!o||o.none)return null;const[x,y]=Sample.bin(),b=base(o.v),g=origin(b),r=o.el.getBoundingClientRect(),w=b.w*view.s*.13;return{left:r.left+g.x+x*b.w*view.s-w/2,top:r.top+g.y+y*b.h*view.s-w/2,width:w,height:w,round:true}};
 const WIDE=[
  {at:'#panes',t:'세 장을 함께 확대해 보세요',d:()=>`원본, 1차, 2차가 나란히 있습니다. 사진 위에서 휠을 굴리거나 ${K('+')} 버튼을 누르면 세 장이 같은 곳을 함께 보여 줍니다. 드래그하면 움직입니다.`,on:()=>reset('side'),ok:()=>view.s>1.4},
  {at:'#panes',t:'숫자 키로 번갈아 보세요',d:()=>`${K(1)} ${K(2)} ${K(3)}을 차례로 눌러 보세요. 같은 자리에서 바뀌어 차이가 바로 보입니다. 원본에 있던 전선은 1차에서 사라집니다.`,on:()=>{reset('side');mem.seen=new Set},ok:()=>{if(mode==='one')mem.seen.add(one);return mem.seen.size>=3}},
  {at:'#align',light:true,t:'"위치 맞춤"을 껐다가 켜 보세요',d:()=>`2차는 기울기를 바로잡고 조금 잘라서 원본과 어긋납니다. 끄면 그대로, 켜면 겹치게 맞춰 보여 줍니다. ${K(1)} ${K(3)}을 눌러 비교해 봐도 좋습니다.`,on:()=>{reset('one');mem.off=false},ok:()=>{if(!align)mem.off=true;return mem.off&&align}},
  {at:binPin,t:'아쉬운 곳을 더블클릭하세요',d:()=>'파란 휴지통이 2차에도 남아 있네요. 표시된 곳을 더블클릭하면 번호가 붙고 메모 칸이 열립니다.',on:()=>reset('side'),ok:()=>N().pins.length>0},
  {at:'#notes',t:'고칠 내용을 적어 보세요',d:()=>'예: "휴지통을 지워 주세요". 번호와 메모는 PDF에 함께 들어갑니다. 다 적었으면 다음을 눌러 주세요.',on:()=>{if(N().pins.length)select(N().pins.length-1)},ok:()=>N().pins.some(p=>p.text.trim()),manual:true},
  {at:'#status',light:true,t:'다음 사진은 OK로 표시해 보세요',d:()=>`사진을 한 번 클릭하고 ${K('→')} 키로 다음 사진으로 간 뒤, 마음에 들면 ${K('E')} 키나 "OK" 버튼을 누릅니다. ${K('Q')}는 미확인, ${K('W')}는 수정 요청입니다. 진행 상황은 위쪽에 표시됩니다.`,on:()=>{},ok:()=>cur>0&&N().status==='ok'},
  {at:'#export',t:'마지막으로 전달 파일을 확인하세요',d:()=>'요청이 텍스트와 PDF로 한 번에 정리됩니다. 열어 본 뒤 닫으면 끝입니다.',on:()=>{mem.open=false},ok:()=>{const o=$('#dlg').open;if(o)mem.open=true;return mem.open&&!o}}];
 const POCKET=[
  {at:'#panes',t:'두 손가락으로 확대해 보세요',d:()=>'두 번 톡톡 두드려도 확대됩니다. 확대한 뒤에는 한 손가락으로 움직일 수 있습니다.',on:()=>reset('one'),ok:()=>view.s>1.4},
  {at:'#vers',light:true,t:'원본과 보정본을 번갈아 보세요',d:()=>'아래 버튼을 차례로 눌러 보세요. 같은 자리에서 바뀌어 차이가 바로 보입니다. 원본의 전선은 1차에서 사라집니다.',on:()=>{reset('one');mem.seen=new Set},ok:()=>{mem.seen.add(one);return mem.seen.size>=3}},
  {at:binPin,t:'아쉬운 곳을 길게 누르세요',d:()=>'파란 휴지통이 2차에도 남아 있네요. 표시된 곳을 길게 눌렀다 떼면 메모 칸이 열립니다.',on:()=>{reset('one');show(P().base)},ok:()=>N().pins.length>0&&document.body.classList.contains('noting')},
  {at:'#notes',t:'고칠 내용을 적어 보세요',d:()=>'예: "휴지통을 지워 주세요". 번호와 메모는 PDF에 함께 들어갑니다.',on:()=>{if(N().pins.length)select(N().pins.length-1);else sheet('notes')},ok:()=>false,manual:true},
  {at:'#panes',t:'왼쪽으로 밀어 다음 사진으로',d:()=>'넘긴 사진이 마음에 들면 아래 "OK"를 눌러 보세요.',on:()=>{sheet(null);fit()},ok:()=>cur>0&&N().status==='ok'},
  {at:'#dock',light:true,t:'위로 밀어 목록을 열어 보세요',d:()=>'사진을 위로 밀거나 "목록"을 누르면 전체 사진과 확인 상태가 보입니다. 사진을 고르거나 아래로 밀면 닫힙니다.',on:()=>{mem.open=false},ok:()=>{const o=$('#side').classList.contains('up');if(o)mem.open=true;return mem.open&&!o}},
  {at:'#export',t:'마지막으로 전달 파일을 확인하세요',d:()=>'요청이 텍스트와 PDF로 정리됩니다. PDF는 카톡 등으로 바로 공유할 수 있습니다. 열어 본 뒤 닫아 보세요.',on:()=>{sheet(null);mem.open=false},ok:()=>{const o=$('#dlg').open;if(o)mem.open=true;return mem.open&&!o}}];
 let STEPS=WIDE;
 function rect(){const s=STEPS[i];if(!s)return null;if(typeof s.at==='function')return s.at();const e=$(s.at);if(!e)return null;const r=e.getBoundingClientRect();return{left:r.left,top:r.top,width:r.width,height:r.height}}
 function place(){const list=$('#side').classList.contains('up');box.hidden=list;if(list){spot.hidden=true;return}const r=rect(),w=box.offsetWidth,h=box.offsetHeight,W=innerWidth,H=innerHeight,G=16,fit=(v,m)=>Math.max(12,Math.min(m-12,v));box.classList.toggle('mid',!STEPS[i]);spot.hidden=!r;
  if(!r){box.style.left=(W-box.offsetWidth)/2+'px';box.style.top=(H-box.offsetHeight)/2+'px';return}
  const p=r.round?0:4;Object.assign(spot.style,{left:r.left-p+'px',top:r.top-p+'px',width:r.width+p*2+'px',height:r.height+p*2+'px'});spot.classList.toggle('round',!!r.round);spot.classList.toggle('light',!!STEPS[i].light);
  let x,y;if(NARROW.matches){const t=$('header').offsetHeight+10;x=(W-w)/2;y=r.top<t&&r.height<80?r.top+r.height+G:t}else if(r.width>W*.4){x=W;y=H}else if(r.top+r.height+G+h<H){x=r.left+r.width/2-w/2;y=r.top+r.height+G}else if(r.left-G-w>0){x=r.left-w-G;y=r.top+G}else{x=r.left+r.width+G;y=r.top-h-G}
  box.style.left=fit(x,W-w)+'px';box.style.top=fit(y,H-h)+'px'}
 function card(title,text,btns){box.classList.remove('good');box.innerHTML=`<h2>${title}</h2><p>${text}</p><div class="row">${btns}</div>`;const q=box.querySelector('[data-next]'),e=box.querySelector('[data-end]');if(q)q.onclick=()=>{q.blur();go(i+1)};if(e)e.onclick=end;place()}
 function go(n){i=n;wait=0;const s=STEPS[n];if(!s){if(n<0)return;clearInterval(timer);card('준비 끝! 이제 내 사진으로 해 보세요','원본과 보정본 ZIP이나 사진을 넣으면 같은 방식으로 비교할 수 있습니다. 사진은 서버로 올라가지 않습니다. 가이드는 "사용법"에서 다시 볼 수 있습니다.','<span></span><button class="main" data-end>내 사진 넣기</button>');box.querySelector('[data-end]').focus();return}
  s.on();card(s.t,s.d(),`<small>${n+1} / ${STEPS.length}</small><span class="row"><button data-end>그만하기</button><button data-next ${s.manual?'class="main"':''}>${s.manual?'다음':'건너뛰기'}</button></span>`)}
 function tick(){const s=STEPS[i];if(!s)return;place();if(s.manual||wait||!s.ok())return;box.classList.add('good');const at=i;wait=setTimeout(()=>{if(i===at)go(i+1)},900)}
 function end(){try{localStorage.guided='1';delete sessionStorage.guide}catch{}location.replace(location.pathname)}
 async function start(){box=document.createElement('section');box.id='tour';box.setAttribute('role','region');box.setAttribute('aria-label','사용법 따라 하기');box.setAttribute('aria-live','polite');spot=document.createElement('div');spot.id='spot';spot.hidden=true;document.body.append(spot,box);addEventListener('resize',place);for(const t of ['keydown','click'])addEventListener(t,tick);NARROW.addEventListener('change',()=>{if(STEPS[i]&&timer){STEPS=NARROW.matches?POCKET:WIDE;go(0)}});
  const s=await Sample.make();groups=[];for(const k of 'oab')groups=Files.match(groups,{[k]:s[k].map(f=>({...f,fresh:true}))});begin();
  card('보정본, 눈으로만 비교하고 계셨나요?','원본과 보정본을 겹쳐 비교하고, 고칠 곳에 번호를 붙여 PDF로 전달하는 도구입니다. 샘플 사진으로 1분만 따라 해 보세요.','<button data-end>건너뛰고 내 사진 넣기</button><button class="main" id="tgo" disabled>샘플 준비 중</button>');
  while(!photos.every(p=>p.ready||p.fail))await new Promise(r=>setTimeout(r,80));const b=$('#tgo');b.disabled=false;b.textContent='따라 해 보기';b.focus();b.onclick=()=>{b.blur();STEPS=NARROW.matches?POCKET:WIDE;timer=setInterval(tick,120);go(0)};place()}
 return{start,end,go,get step(){return i}}})();
