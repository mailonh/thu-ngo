import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHmac} from 'node:crypto';
import {Script} from 'node:vm';
import {createWorker} from '../server/worker.js';
import {loadResources} from '../scripts/resources.mjs';

const resources=await loadResources();
const worker=createWorker(resources);
const origin='https://letter.test';
const env={LETTER_PASSWORD:'test-'+randomBytes(12).toString('hex'),SESSION_SECRET:randomBytes(48).toString('hex')};
const get=(path,cookie,method='GET')=>worker.fetch(new Request(origin+path,{method,headers:cookie?{Cookie:cookie}:{}}),env);
const login=(password,headers={})=>worker.fetch(new Request(origin+'/api/unlock',{
  method:'POST',headers:{Origin:origin,Accept:'application/json',...headers},
  body:new URLSearchParams({password}),
}),env);

test('Unauthenticated routes and public assets never disclose the letter',async()=>{
  for(const path of ['/','/404','/assets/app.js','/assets/style.css','/content/letter.json','/server/worker.js','/dist/worker.js','/heart.html','/api/letter','/trai-tim']){
    const res=await get(path);
    const body=await res.text();
    assert.ok(!body.includes(resources.letter[0].text));
    assert.ok(!body.includes(env.LETTER_PASSWORD));
    assert.match(res.headers.get('cache-control'),/no-store/);
    if(!['/','/assets/app.js','/assets/style.css'].includes(path))assert.equal(res.status,404);
  }
});
test('Wrong and blank passwords return HTTP 404 without a cookie',async()=>{
  for(const password of ['0000','','65432','6543 ']){
    const res=await login(password);
    assert.equal(res.status,404);
    assert.equal(res.headers.get('set-cookie'),null);
  }
});
test('Correct password unlocks the heart and exact complete letter',async()=>{
  const res=await login(env.LETTER_PASSWORD);
  assert.equal(res.status,200);
  const header=res.headers.get('set-cookie');
  for(const flag of ['HttpOnly','Secure','SameSite=Strict','Max-Age=7200'])assert.ok(header.includes(flag));
  const cookie=header.split(';')[0];
  assert.equal(await (await get('/trai-tim',cookie)).text(),resources.heartHTML);
  assert.deepEqual(await (await get('/api/letter',cookie)).json(),resources.letter);
  const home=await get('/',cookie);
  assert.equal(home.status,303);
  assert.equal(home.headers.get('location'),'/trai-tim');
});
test('Forged, expired and excessively future-dated sessions are rejected',async()=>{
  const valid=(await login(env.LETTER_PASSWORD)).headers.get('set-cookie').split(';')[0];
  const signed=expiry=>{
    const payload=expiry+'.'+randomBytes(16).toString('hex');
    return '__Host-letter_session='+payload+'.'+createHmac('sha256',env.SESSION_SECRET).update(payload).digest('hex');
  };
  for(const cookie of [valid.slice(0,-1)+(valid.endsWith('0')?'1':'0'),'__Host-letter_session=1',signed(Date.now()-1000),signed(Date.now()+86_400_000)]){
    assert.equal((await get('/api/letter',cookie)).status,404);
  }
});
test('Closing the letter clears the session cookie',async()=>{
  const res=await worker.fetch(new Request(origin+'/api/close',{method:'POST',headers:{Origin:origin}}),env);
  assert.equal(res.status,303);
  assert.match(res.headers.get('set-cookie'),/Max-Age=0/);
  assert.equal((await get('/api/letter')).status,404);
});
test('Foreign origins and missing runtime secrets fail closed',async()=>{
  assert.equal((await login(env.LETTER_PASSWORD,{Origin:'https://foreign.test'})).status,404);
  const res=await worker.fetch(new Request(origin+'/api/unlock',{method:'POST',body:new URLSearchParams({password:env.LETTER_PASSWORD})}),{});
  assert.equal(res.status,503);
});
test('Repeated attempts from one IP are rate limited',async()=>{
  for(let i=0;i<10;i++)assert.equal((await login('0000',{'CF-Connecting-IP':'192.0.2.1'})).status,404);
  assert.equal((await login('0000',{'CF-Connecting-IP':'192.0.2.1'})).status,429);
});
test('Extracted files are served correctly and browser JavaScript parses',async()=>{
  assert.equal(await (await get('/')).text(),resources.gateHTML);
  assert.equal(await (await get('/assets/style.css')).text(),resources.css);
  assert.equal(await (await get('/assets/app.js')).text(),resources.client);
  assert.equal(await (await get('/favicon.svg')).text(),resources.favicon);
  assert.equal(await (await get('/robots.txt')).text(),resources.robots);
  assert.equal(await (await get('/',undefined,'HEAD')).text(),'');
  new Script(resources.client);
});
test('Standard form submission also works without browser fetch',async()=>{
  const result=await worker.fetch(new Request(origin+'/api/unlock',{
    method:'POST',body:new URLSearchParams({password:env.LETTER_PASSWORD}),
  }),env);
  assert.equal(result.status,303);
  assert.equal(result.headers.get('location'),'/trai-tim');
});
