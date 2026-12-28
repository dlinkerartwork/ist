'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),E=require('./engine.js'),S=require('./ist-sdk.js'),{createAPI}=require('./sdk-server.cjs');
async function run(){
 const now=Date.UTC(2026,11,28,4),token='test-only-0123456789012345678901234567890',c={...E.defaults,alarm:true};
 assert.throws(()=>createAPI(c,'short'));
 const server=createAPI(c,token,{now:()=>now});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 const port=server.address().port;
 const request=(url,headers={},method='GET')=>new Promise((resolve,reject)=>{const q=http.request({hostname:'127.0.0.1',port,path:url,method,headers},r=>{let body='';r.on('data',x=>body+=x);r.on('end',()=>resolve({status:r.statusCode,body:JSON.parse(body),headers:r.headers}))});q.on('error',reject);q.end()});
 try{
  const auth={Authorization:'Bearer '+token};
  assert.equal((await request('/v1/snapshot')).status,401);
  assert.equal((await request('/v1/snapshot',{...auth,Origin:'https://example.test'})).status,403);
  assert.equal((await request('/v1/snapshot',{...auth,Host:'example.test'})).status,403);
  assert.equal((await request('/v1/snapshot',auth,'POST')).status,405);
  assert.equal((await request('/v1/snapshot?lat=0',auth)).status,404);
  assert.equal((await request('/v1/health',auth)).body.readOnly,true);
  const r=await request('/v1/snapshot',auth);assert.equal(r.status,200);assert.deepEqual(r.body,S.snapshot(now,c));assert.equal(r.headers['cache-control'],'no-store');assert(!r.headers['access-control-allow-origin']);assert(!('location' in r.body));
 }finally{await new Promise(resolve=>server.close(resolve))}
 console.log('Local HTTP API authentication, host/origin isolation, read-only and SDK parity PASS');
}
run().catch(e=>{console.error(e);process.exitCode=1});
