/* 의견 보내기. 보내는 내용은 창에 보이는 것이 전부이고, 사진과 파일 이름은 보내지 않습니다. 받는 쪽은 feedback/worker.js */
const Feedback=(()=>{
 /* Cloudflare에 올린 뒤 나온 주소. 비어 있으면 공개 사이트에서 "의견 보내기"가 보이지 않습니다 */
 const URL_='';
 const LOCAL=/^(localhost|127\.0\.0\.1)$/.test(location.hostname),TO=URL_||(LOCAL?`http://${location.hostname}:8787`:'');
 const TYPE={bug:'안 돼요',annoy:'불편해요',wish:'있으면 좋겠어요'},errs=[],draft={type:'bug',text:'',contact:'',info:true};
 document.documentElement.classList.toggle('nofb',!TO);

 function log(e,at=''){const t=`${at?at+': ':''}${e?.message||e}`;if(errs.at(-1)!==t)errs.push(t);if(errs.length>5)errs.shift()}
 addEventListener('error',e=>e.message&&log(e.message,`${(e.filename||'').split('/').pop()}:${e.lineno}`));
 addEventListener('unhandledrejection',e=>log(e.reason));

 /* 오류 문구에 섞인 사진·파일 이름과 주소를 가립니다 */
 function hide(s){const l=new Set;for(const p of photos){l.add(p.id);for(const d of Object.values(p.v))l.add(d.file)}for(const g of groups)for(const f of Object.values(g.m)){l.add(f.name);l.add(Files.stem(f.name))}
  for(const n of [...l].filter(Boolean).sort((a,b)=>b.length-a.length))if(n.length>2)s=s.replaceAll(n,'(이름)');
  return s.replace(/blob:\S+/g,'(주소)').replace(/[^\n:"]*\.(jpe?g|png|webp|heic|zip|json)\b/gi,'(이름)').replace(/(찾지 못했습니다|읽지 못했습니다): .*/g,'$1')}
 function info(){const v=photos.flatMap(p=>Object.values(p.v)),big=Math.max(0,...v.map(d=>(d.w||0)*(d.h||0))),bad=v.map(d=>d.err).filter(Boolean),sum=[...new Set(bad)].slice(0,3);
  return hide([`브라우저: ${navigator.userAgent}`,`화면: ${innerWidth}×${innerHeight} (${devicePixelRatio}배)${PHONE?', 폰':''}${INAPP?', 앱 안 브라우저':''}`,
   `위치: ${DEMO?'샘플 체험':$('#setup').hidden?'비교 화면':'사진 넣기'}`,`사진: ${photos.length}장, 준비됨 ${photos.filter(p=>p.ready).length}장${bad.length?`, 실패 ${bad.length}개`:''}${big?`, 최대 ${(big/1e6).toFixed(0)}백만 화소`:''}`,
   ...(Store.failed?[`저장 실패: ${Store.failed.name}`]:[]),`페이지 날짜: ${document.lastModified}`,...[...new Set([...sum,...errs])].map(e=>`오류: ${e}`)].join('\n')).slice(0,4000)}

 function open(type){if(!TO)return;if(type)draft.type=type;const d=$('#fb'),facts=info();
  d.innerHTML=`<form method="dialog"><h2>의견 보내기</h2><p class="empty">만든 사람만 볼 수 있습니다. 사진은 보내지 않습니다.</p>
  <div class="seg" role="radiogroup" aria-label="의견 종류">${Object.entries(TYPE).map(([k,t])=>`<label><input type="radio" name="t" value="${k}"${draft.type===k?' checked':''}><span>${t}</span></label>`).join('')}</div>
  <label class="fl" for="fbt">내용</label><textarea id="fbt" maxlength="3000" placeholder="예: 사진을 넣었는데 비교 화면이 나오지 않아요">${esc(draft.text)}</textarea>
  <label class="fl" for="fbc">연락처 <small>(선택) 답장이 필요하면 적어 주세요</small></label><input type="text" id="fbc" maxlength="200" autocomplete="email" placeholder="이메일 등" value="${esc(draft.contact)}">
  <input type="text" name="website" id="fbw" tabindex="-1" autocomplete="off" aria-hidden="true">
  <label class="ck"><input type="checkbox" id="fbi"${draft.info?' checked':''}> 아래 기기 정보도 함께 보내기 (문제를 찾는 데 도움이 됩니다)</label><pre tabindex="0" aria-label="함께 보내는 정보">${esc(facts)}</pre>
  <div class="row"><button type="button" class="main" id="fbs">보내기</button><button type="button" id="fbx">닫기</button></div><p id="fbm" role="status"></p></form>`;
  const q=s=>d.querySelector(s),t=q('#fbt'),say=m=>{q('#fbm').textContent=m},keepIt=()=>{Object.assign(draft,{type:q('[name=t]:checked').value,text:t.value,contact:q('#fbc').value,info:q('#fbi').checked});q('pre').hidden=!draft.info};
  keepIt();q('form').oninput=()=>{keepIt();say('')};q('form').onsubmit=e=>e.preventDefault();q('#fbx').onclick=()=>d.close();
  q('#fbs').onclick=async e=>{if(!t.value.trim()){say('내용을 적어 주세요.');return t.focus()}const b=e.currentTarget;b.disabled=true;say('보내는 중');
   try{const r=await fetch(TO,{method:'POST',headers:{'Content-Type':'application/json'},referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000),body:JSON.stringify({type:draft.type,text:draft.text,contact:draft.contact,info:draft.info?facts:'',website:q('#fbw').value})});
    if(r.status===201){draft.text='';d.innerHTML='<h2>고맙습니다. 잘 받았습니다</h2><p>보내 주신 내용은 더 나은 도구를 만드는 데 쓰겠습니다.</p><div class="row"><button class="main">닫기</button></div>';const c=d.querySelector('button');c.onclick=()=>d.close();c.focus();return}
    say(r.status===429?'지금은 의견이 몰려 받지 못했습니다. 1분 뒤 다시 보내 주세요.':'보내지 못했습니다. 적은 내용은 남아 있으니 잠시 뒤 다시 보내 주세요.')}
   catch{say('보내지 못했습니다. 인터넷 연결을 확인하고 다시 보내 주세요. 적은 내용은 남아 있습니다.')}
   b.disabled=false};
  if(!d.open)d.showModal();if(!NARROW.matches)t.focus()}
 addEventListener('click',e=>{const b=e.target.closest?.('[data-fb]');if(b)open(b.dataset.fb)});
 return{log,open,get on(){return!!TO}}})();
