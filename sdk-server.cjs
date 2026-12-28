'use strict';
// Standalone opt-in loopback API. Never started by the IST application.
const http=require('node:http'),crypto=require('node:crypto'),fs=require('node:fs'),S=require('./ist-sdk.js');
function createAPI(settings,token,{now=Date.now}={}){
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(token))throw Error('IST_API_TOKEN must be 32–128 URL-safe characters');
 const expected=Buffer.from('Bearer '+token),cfg=JSON.parse(JSON.stringify(settings));
 S.snapshot(now(),cfg); // Fail early on invalid explicit settings.
 const server=http.createServer({maxHeaderSize:8192},(req,res)=>{
  const send=(status,x)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(x)+'\n')};
  const port=server.address()?.port;
  if(req.headers.host!=='127.0.0.1:'+port||req.headers.origin!==undefined||req.headers['sec-fetch-site']!==undefined)return send(403,{error:'loopback clients only'});
  if(req.method!=='GET'||req.headers['transfer-encoding']!==undefined||Number(req.headers['content-length']||0)!==0)return send(405,{error:'read-only GET'});
  const actual=Buffer.from(req.headers.authorization||'');
  if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))return send(401,{error:'unauthorized'});
  if(req.url==='/v1/health')return send(200,{service:'IST local API',version:'v1',mode:'regional',readOnly:true});
  if(req.url!=='/v1/snapshot')return send(404,{error:'not found'});
  try{return send(200,S.snapshot(now(),cfg))}catch{return send(503,{error:'regional snapshot unavailable'})}
 });
 server.requestTimeout=5000;server.headersTimeout=5000;server.keepAliveTimeout=2000;server.maxConnections=16;server.maxHeadersCount=32;
 return server;
}
if(require.main===module){
 try{
  const file=process.argv[2],port=Number(process.argv[3]||8765);
  if(!file||process.argv.length>4||!Number.isInteger(port)||port<1024||port>65535)throw Error('Usage: node sdk-server.cjs settings.json [port 1024–65535]');
  if(fs.statSync(file).size>250000)throw Error('Settings file too large');
  const server=createAPI(JSON.parse(fs.readFileSync(file,'utf8')),process.env.IST_API_TOKEN);
  server.on('error',e=>{console.error(e.message);process.exitCode=1});
  server.listen(port,'127.0.0.1',()=>console.log('IST read-only regional API: http://127.0.0.1:'+port));
 }catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={createAPI};
