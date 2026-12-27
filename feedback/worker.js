/* 의견 보내기: 사이트에서 받은 의견을 비공개 레포의 이슈로 등록합니다 (Cloudflare Workers) */
const TYPES={bug:'안 돼요',annoy:'불편해요',wish:'있으면 좋겠어요'};
const MAX={body:20000,text:3000,contact:200,info:4000};

/* 사용자가 쓴 글이 멘션, 링크, 이미지로 바뀌지 않게 코드 블록에 넣습니다 */
const block=s=>{const f='`'.repeat(Math.max(3,...(s.match(/`+/g)||[]).map(x=>x.length+1)));return `${f}text\n${s}\n${f}`};
const cut=(v,n)=>typeof v==='string'?v.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').trim().slice(0,n):'';

export default{async fetch(req,env){
 const origin=req.headers.get('Origin')||'',ok=env.ORIGINS.split(',').includes(origin);
 const cors=ok?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400',Vary:'Origin'}:{Vary:'Origin'};
 const say=(status,code)=>Response.json({code},{status,headers:cors});
 if(!ok)return say(403,'origin');
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return say(405,'method');
 if(!/^application\/json\b/i.test(req.headers.get('Content-Type')||''))return say(415,'type');
 if(+req.headers.get('Content-Length')>MAX.body)return say(413,'size');

 /* 한 사람이 연달아 보내는 것과, 여러 곳에서 한꺼번에 쏟아지는 것을 막습니다 */
 const ip=req.headers.get('CF-Connecting-IP')||'?';
 if(!(await env.PER_IP.limit({key:ip})).success||!(await env.TOTAL.limit({key:'all'})).success)return say(429,'busy');

 let j;try{const t=await req.text();if(t.length>MAX.body)return say(413,'size');j=JSON.parse(t)}catch{return say(400,'json')}
 if(j?.website)return say(201,'ok'); /* 사람에게 안 보이는 칸을 채운 자동 등록 프로그램 */
 const type=Object.hasOwn(TYPES,j?.type)?TYPES[j.type]:'',text=cut(j?.text,MAX.text),contact=cut(j?.contact,MAX.contact),info=cut(j?.info,MAX.info);
 if(!type||!text)return say(400,'empty');
 if(!env.GITHUB_TOKEN){console.error('GITHUB_TOKEN이 없습니다');return say(503,'setup')}

 const line=text.replace(/\s+/g,' '),title=`[${type}] ${line.slice(0,60)}${line.length>60?'…':''}`;
 const body=[block(text),contact&&`**연락처**\n${block(contact)}`,info&&`**기기 정보**\n${block(info)}`].filter(Boolean).join('\n\n');
 let r;try{r=await fetch(`${env.GITHUB_API||'https://api.github.com'}/repos/${env.REPO}/issues`,{method:'POST',signal:AbortSignal.timeout(10000),
  headers:{Authorization:`Bearer ${env.GITHUB_TOKEN}`,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'picdiff-feedback'},body:JSON.stringify({title,body})})}
 catch(e){console.error('GitHub 연결 실패',e.name);return say(502,'github')}
 /* 의견 내용은 기록에 남기지 않습니다. 401은 토큰 만료, 403·404는 토큰 권한이나 레포 이름을 확인하세요 */
 if(r.status!==201){console.error('GitHub 등록 실패',r.status);return say(502,'github')}
 return say(201,'ok')}};
