/* node feedback/test.mjs : GitHub에 실제로 보내지 않고 전달 코드를 확인합니다 */
import assert from 'node:assert/strict';import w from './worker.js';
const O='https://minimal1.github.io';let sent=[],reply=201,left=99;
globalThis.fetch=async(u,o)=>{sent.push([u,o]);if(reply==='down')throw new TypeError('x');return new Response('{}',{status:reply})};
const lim={limit:async()=>({success:left-->0})};
const env={ORIGINS:O,REPO:'me/box',GITHUB_TOKEN:'t',PER_IP:lim,TOTAL:{limit:async()=>({success:true})}};
const send=async(b,{h={},e={},method='POST'}={})=>{sent=[];const r=await w.fetch(new Request('https://x.dev/',{method,headers:{Origin:O,'Content-Type':'application/json',...h},body:method==='POST'?(typeof b==='string'?b:JSON.stringify(b)):undefined}),{...env,...e});return[r.status,r.status===204?r.headers.get('Access-Control-Allow-Origin'):(await r.json()).code,sent.length]};
const good={type:'bug',text:'사진이 안 떠요\n@minimal1 #1 ![x](http://a.b/c)',contact:'a@b.c',info:'브라우저: x'};

assert.deepEqual(await send(good),[201,'ok',1]);
const [url,o]=sent[0],j=JSON.parse(o.body);
assert.equal(url,'https://api.github.com/repos/me/box/issues');assert.equal(j.title,'[안 돼요] 사진이 안 떠요 @minimal1 #1 ![x](http://a.b/c)');
assert.ok(j.body.startsWith('```text\n사진이')&&j.body.includes('**기기 정보**')&&j.body.includes('익명 의견'));
assert.ok(!o.body.includes('a@b.c'),'공개 이슈에 연락처가 들어가면 안 됩니다');
await send({...good,text:'``` 탈출 ````',info:''});assert.ok(JSON.parse(sent[0][1].body).body.startsWith('`````text\n``` 탈출 ````\n`````\n\n<sub>'));
await send({...good,text:'가'.repeat(5000)});assert.ok(JSON.parse(sent[0][1].body).title.length<80);
assert.deepEqual(await send(null,{method:'OPTIONS'}),[204,O,0]);
assert.deepEqual(await send(good,{h:{Origin:'https://evil.example'}}),[403,'origin',0]);
assert.deepEqual(await send(good,{h:{'Content-Type':'text/plain'}}),[415,'type',0]);
assert.deepEqual(await send(null,{method:'GET'}),[405,'method',0]);
assert.deepEqual(await send('{'),[400,'json',0]);assert.deepEqual(await send('null'),[400,'empty',0]);
assert.deepEqual(await send({...good,text:'  '}),[400,'empty',0]);assert.deepEqual(await send({...good,type:'constructor'}),[400,'empty',0]);
assert.deepEqual(await send({...good,text:{}}),[400,'empty',0]);
assert.deepEqual(await send({...good,info:'x'.repeat(30000)}),[413,'size',0]);
assert.deepEqual(await send({...good,website:'spam'}),[201,'ok',0]);
assert.deepEqual(await send(good,{e:{GITHUB_TOKEN:''}}),[503,'setup',0]);
for(const s of [401,404,'down']){reply=s;assert.deepEqual(await send(good),[502,'github',1])}
left=0;assert.deepEqual(await send(good),[429,'busy',0]);
console.log('모두 통과');
