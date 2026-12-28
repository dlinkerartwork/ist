const assert=require('node:assert/strict'), E=require('./engine.js');
let days=0,points=0,estimated=0;
const extra=[['North pole',90,0,'manual',0],['South pole',-90,0,'manual',0],['Kiritimati',1.872, -157.427,'Pacific/Kiritimati',14],['Baker Island',0.193,-176.476,'manual',-12]];
for(const [name,lat,lon,zone,tz] of [...E.cities,...extra]){
 const c=E.validate({...E.defaults,name,lat,lon,zone,tz,globalMode:'reference'});
 // At Kiritimati the longitude is west but civil time is UTC+14; normalized below in engine.
 let last=-Infinity;
 for(let d=Date.UTC(2026,0,1);d<Date.UTC(2027,0,1);d+=E.DAY){
  const a=E.anchors(d,c);days++;
  for(let i=0;i<5;i++){const t=a.today.times[i];assert(t>last, name);last=t;assert.equal(E.state(t,a).ist,E.fixed[i]);assert.equal(E.day(a.today.times[1],c),d);assert(Math.abs(E.day(t,c)-d)<=E.DAY);assert(E.state(t+1,a).ist>E.fixed[i]);points++;if(a.today.source[i]!=='solar')estimated++;}
 }
}
const d=Date.UTC(2026,5,21), london={...E.defaults,lat:51.5074,lon:-.1278,zone:'Europe/London'};
assert.throws(()=>E.anchors(d,london));for(const mode of ['angle','seventh']){const a=E.anchors(d,{...london,globalMode:mode});assert.equal(a.today.source[0],mode);assert.equal(a.today.source[4],mode);assert.equal(E.state(a.today.times[0],a).ist,240)}
assert.throws(()=>E.anchors(d,{...E.defaults,lat:90,lon:0,zone:'manual',tz:0,globalMode:'angle'}));
console.log(JSON.stringify({locations:E.cities.length+extra.length,days,points,estimated,strict:'PASS',angle:'PASS',seventh:'PASS',polar:'PASS'},null,2));
