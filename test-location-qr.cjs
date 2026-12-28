'use strict';
const assert=require('node:assert/strict'),P=require('./location-picker.js'),Q=require('./location-qr.js'),C=require('./google-map-channel.js'),fs=require('node:fs');
const now=Date.UTC(2026,11,28),cases=[[-6.9667,110.4167,25],[51.5074,-.1278,null],[0,0,0],[-90,180,1000],[90,-180,999.5]];
for(const [lat,lon,accuracy] of cases){
 const code=P.transfer({lat,lon},now,accuracy);
 for(const scale of [3,6,10]){
  const r=Q.raster(code,scale),p=Q.read(r.data,r.width,r.height,now);
  assert.deepEqual(p,{lat,lon,source:'phone-transfer',accuracy});
  assert.throws(()=>Q.read(r.data,r.width,r.height,now+86400001));
 }
}
const r=Q.raster(P.transfer({lat:0,lon:0},now),4);assert.throws(()=>Q.read(r.data,0,r.height,now));assert.throws(()=>Q.matrix('not IST'));
const blank=new Uint8ClampedArray(100*100*4);blank.fill(255);assert.equal(Q.read(blank,100,100,now),null);
const bad=Q.raster('ISTLOC1:{"schema":1,"lat":91,"lon":0,"at":'+now+'}',5);assert.throws(()=>Q.read(bad.data,bad.width,bad.height,now));
const frame={},nonce='0123456789abcdef0123456789abcdef',d={type:'IST_MAP_POINT_V1',nonce,lat:-6.9,lon:110.4};
const evt={source:frame,origin:C.ORIGIN,data:d};
assert.deepEqual(C.accept(evt,frame,C.ORIGIN,nonce),{lat:-6.9,lon:110.4,source:'google-map',accuracy:null});
assert.equal(C.accept({...evt,source:{}},frame,C.ORIGIN,nonce),null);
assert.equal(C.accept({...evt,origin:'https://evil.test'},frame,C.ORIGIN,nonce),null);
assert.equal(C.accept({...evt,data:{...d,nonce:'wrong'}},frame,C.ORIGIN,nonce),null);
assert.equal(C.accept({...evt,data:{...d,lat:91}},frame,C.ORIGIN,nonce),null);
assert.equal(C.accept(evt,frame,C.ORIGIN,null),null);
assert.equal(C.accept({...evt,origin:'null'},frame,C.ORIGIN,nonce),null);
assert(C.accept({...evt,origin:'null'},frame,'null',nonce));
for(const file of ['index.html','sw.js','android/app/build.gradle','.github/workflows/android-build.yml','package.json'])for(const asset of ['vendor/qrcode.js','vendor/jsQR.js','location-qr.js','google-map-channel.js','location-online-ui.js'])assert(fs.readFileSync(file,'utf8').includes(asset),file+' '+asset);
console.log(JSON.stringify({roundTrips:cases.length*3,expiredRejected:cases.length*3,invalidQR:'PASS',blankQR:'PASS',frameOriginNonce:'PASS',assets:'PASS'}));
