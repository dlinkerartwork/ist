'use strict';
const assert=require('node:assert/strict'),P=require('./location-picker.js'),Q=require('./location-qr.js'),fs=require('node:fs');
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
for(const file of ['index.html','sw.js','android/app/build.gradle','.github/workflows/android-build.yml','package.json'])for(const asset of ['vendor/qrcode.js','vendor/jsQR.js','location-qr.js','location-qr-ui.js'])assert(fs.readFileSync(file,'utf8').includes(asset),file+' '+asset);
console.log(JSON.stringify({roundTrips:cases.length*3,expiredRejected:cases.length*3,invalidQR:'PASS',blankQR:'PASS',assets:'PASS'}));

for(const file of ['index.html','sw.js','android/app/build.gradle','.github/workflows/android-build.yml','package.json','location-picker-ui.js','location-qr-ui.js','location-picker.js'])assert(!/google-map-channel|google-map-picker|location-online-ui|maps\.google|googleMapFrame|openGoogleMap|openOSM/.test(fs.readFileSync(file,'utf8')),file+' external map removed');
console.log('Offline-only location asset guard PASS');
