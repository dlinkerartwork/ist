'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),P=require('./location-picker.js'),L=require('./location-engine.js'),W=require('./desktop/location.cjs'),fs=require('node:fs');
const d=Date.UTC(2026,11,28),cfg={...E.defaults};
assert.equal(P.parse('-6.9667,110.4167').lon,110.4167);
for(const s of ['https://maps.app.goo.gl/abc','https://evil.example/maps?q=0,0','https://www.google.com/mapsbad?q=0,0','http://www.google.com/maps?q=0,0','91,0','0,181','https://www.google.com/maps?q=Jakarta','https://www.google.com/maps/data=!3d1!4d2!3d3!4d4'])assert.throws(()=>P.parse(s),s);
const transfer=P.transfer(cfg,d,30);assert.equal(P.parse(transfer,d).accuracy,30);assert.equal(P.parse(transfer,d).lat,cfg.lat);assert.throws(()=>P.parse(transfer,d+86400001));assert.throws(()=>P.parse(transfer,d-60001));
assert(P.search('Semarang').some(x=>x.name.includes('Semarang')));assert(P.search('Jakarta').length);assert.equal(P.search('x').length,0);
const next={...cfg,lat:51.5,lon:-.12,zone:'Europe/London',tz:0};
assert.throws(()=>P.guard(cfg,next,{method:'official',official:{location:L.key(cfg)}}));assert.equal(P.guard(cfg,next,{method:'umalqura'}),next);
assert.equal(W.parse('{"lat":-6.9,"lon":110.4,"accuracy":100}').accuracy,100);assert.throws(()=>W.parse('{"lat":91,"lon":0,"accuracy":10}'));assert.throws(()=>W.parse('{"lat":0,"lon":0,"accuracy":null}'));
const cities=[['Jakarta',-6.1754,106.8272],['Semarang',-6.9667,110.4167],['Surabaya',-7.2575,112.7521]].map(([name,lat,lon])=>({...cfg,name,lat,lon,zone:'Asia/Jakarta',tz:7}));
const t=d+4*3600000,rows=cities.map(c=>({name:c.name,times:E.schedule(d,c).times.map(x=>E.civil(x,c)),ist:E.fmt(E.state(t,E.anchors(d,c)).ist,true)}));
assert(rows[0].times[3]>rows[1].times[3]&&rows[1].times[3]>rows[2].times[3]);assert.equal(new Set(rows.map(r=>r.ist)).size,3);
let cases=0,maxDelta=0;
for(const c of cities)for(const day of [d,Date.UTC(2026,2,20),Date.UTC(2026,5,21),Date.UTC(2026,8,22)]){
 const baseline=E.rawDay(day,c);
 for(const tz of [0,1,7,8,9,12,-8,-12,14]){
  const other={...c,zone:'manual',tz};
  const candidates=[day-E.DAY,day,day+E.DAY].map(x=>E.rawDay(x,other));
  const match=candidates.sort((a,b)=>Math.abs(a.times[1]-baseline.times[1])-Math.abs(b.times[1]-baseline.times[1]))[0];
  for(let i=0;i<5;i++){const diff=Math.abs(match.times[i]-baseline.times[i]);assert(diff<=1,'Same physical transit cycle must not shift with offset');maxDelta=Math.max(maxDelta,diff)}
  cases++;
 }
}
for(const file of ['index.html','sw.js','android/app/build.gradle','.github/workflows/android-build.yml','package.json'])for(const asset of ['location-picker.js','location-picker-ui.js','vendor/location-land.js'])assert(fs.readFileSync(file,'utf8').includes(asset),file+' '+asset);
console.log(JSON.stringify({rows,offsetCases:cases,rawEvents:cases*5,maxDeltaMs:maxDelta,search:'PASS',urlRejection:'PASS',transfer:'PASS',importGuard:'PASS',windowsOutputValidation:'PASS',assets:'PASS'}));

const ui=fs.readFileSync('index.html','utf8');
const priority=['id="locationDeviceStep"','id="gps"','id="windowsLocate"','id="locationCityStep"','id="locationSearch"','id="preset"','id="locationMapStep"','id="locationMap"','id="locationExtraStep"','id="locationQRStep"','id="locationShare"'];
for(let i=0;i<priority.length;i++){assert(ui.includes(priority[i]),priority[i]);if(i)assert(ui.indexOf(priority[i])>ui.indexOf(priority[i-1]),'Location priority '+priority[i]);assert.equal(ui.split(priority[i]).length,2,'Unique control '+priority[i]);}
assert(ui.includes('<details id="locationMapStep"')&&ui.includes('<details id="locationExtraStep"'));
console.log('GPS/device > offline city > offline map > optional QR/coordinates priority PASS');

const places=require('./vendor/geographic-places.js');
assert(places.length>=7000);assert(places.filter(x=>x[2]==='Indonesia').length>=100);
assert.equal(P.quality({source:'gps',accuracy:30}).radius,30);assert.equal(P.quality({source:'city-reference',accuracy:null}).radius,null);
assert(P.downgrade({source:'gps',accuracy:30},{source:'city-reference'}));assert(P.downgrade({accuracy:30},{accuracy:300}));assert(!P.downgrade({accuracy:300},{accuracy:30}));
const near=P.sensitivity(E,cfg,t,1),wide=P.sensitivity(E,cfg,t,10);
assert.equal(near.samples,16);assert(near.complete&&wide.complete);assert(near.events.every(x=>x.maxSeconds>=0&&x.maxSeconds<20));assert(wide.events[1].maxSeconds>near.events[1].maxSeconds);
const polar=P.sensitivity(E,{...cfg,lat:90,lon:0,zone:'manual',tz:0},t,10);assert(!polar.complete);assert(polar.events.some(x=>x.missing));
assert.throws(()=>P.sensitivity(E,cfg,t,101));assert.throws(()=>P.sensitivity(E,cfg,t,0));
console.log(JSON.stringify({places:places.length,indonesia:places.filter(x=>x[2]==='Indonesia').length,quality:'PASS',downgrade:'PASS',near:near.events,wide:wide.events,polarUnavailable:'PASS'}));

const v={lat:-6.9,lon:110.4,zoom:4},pos={x:410,y:130},target={x:460,y:180};
const anchor=P.mapPoint(v,pos,720,360),z=P.mapGesture(v,pos,target,2,720,360),after=P.mapPoint(z,target,720,360);
assert.equal(z.zoom,8);assert(Math.abs(anchor.lat-after.lat)<1e-9&&Math.abs(anchor.lon-after.lon)<1e-9);
const pan=P.mapGesture(v,pos,target,1,720,360);assert.equal(pan.zoom,4);assert(P.mapGesture(v,pos,pos,1e9,720,360).zoom===512);assert(P.mapGesture(v,pos,pos,.0001,720,360).zoom===1);assert(P.quality({source:'network',accuracy:250}).label.includes('jaringan'));
console.log('Pinch focal anchor, pan, zoom bounds, network quality PASS');
