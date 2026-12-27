'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),L=require('./lunar.js'),A=require('./vendor/astronomy.min.js');
const alaska={...E.defaults,name:'Alaska',lat:56+48/60+49/3600,lon:-(158+51/60+44/3600),zone:'America/Anchorage'},r=L.hilal(Date.UTC(2026,1,17),alaska);
assert(r.available);assert(r.altitudes.topocentricApparent<5);assert(r.altitudes.geocentricGeometric>=5);assert(r.elongation>=8);
const refHeight=5+23/60+1/3600;assert(Math.abs(r.altitudes.geocentricGeometric-refHeight)<.02);
const sites=[['Semarang',-6.9667,110.4167,'Asia/Jakarta',7],['Makkah',21.4225,39.8262,'Asia/Riyadh',3],['London',51.5074,-.1278,'Europe/London',0],['Tromso',69.6492,18.9553,'Europe/Oslo',1],['Sydney',-33.8688,151.2093,'Australia/Sydney',10],['North pole',90,0,'manual',0]];
let days=0,strictValid=0,strictMissing=0,referenceValid=0,referenceMissing=0,anchorCount=0,estimated=0;
const deltas=[];let solarCompared=0,solarMax=0,solarSum=0;const report=[];
for(const [name,lat,lon,zone,tz] of sites){
 const c={...E.defaults,name,lat,lon,zone,tz,margin:0,offsets:[0,0,0,0,0],fajr:18,isha:18,asr:1,profile:'custom'};
 let localValid=0,localMissing=0,lo=Infinity,hi=-Infinity;
 for(let y=2000;y<2100;y++)for(const [m,n] of [[2,20],[5,21],[8,22],[11,21]]){
  const d=Date.UTC(y,m,n);days++;
  let strict;try{strict=E.anchors(d,{...c,globalMode:'strict'})}catch{strictMissing++;localMissing++}
  if(strict){strictValid++;localValid++;let alt;try{alt=E.schedule(d,{...c,fajr:20,globalMode:'strict'})}catch{}
   if(alt){const delta=(strict.today.times[0]-alt.times[0])/E.MIN;assert(delta>=0);deltas.push(delta);lo=Math.min(lo,delta);hi=Math.max(hi,delta);}
  }
  let a;try{a=E.anchors(d,{...c,globalMode:'reference',referenceLat:45})}catch{referenceMissing++;continue}
  referenceValid++;if(a.today.source.includes('reference'))estimated++;
  for(let i=0;i<5;i++){assert.equal(E.state(a.today.times[i],a).ist,E.fixed[i]);anchorCount++}
  for(const x of a.additional)if(x.available){assert.equal(E.state(x.t,a).ist,E.extraFixed[x.id]);anchorCount++}
  for(let i=1;i<a.clock.length;i++){assert(a.clock[i].t>a.clock[i-1].t);assert(a.clock[i].m>a.clock[i-1].m)}
  if(strict&&Math.abs(lat)<40&&[2000,2026,2050,2099].includes(y)){
   const obs=new A.Observer(lat,lon,0),t=A.SearchRiseSet(A.Body.Sun,obs,-1,new Date(strict.today.solarNoon),1);
   if(t){const err=Math.abs(t.date.getTime()-strict.today.solarSet)/E.MIN;solarCompared++;solarMax=Math.max(solarMax,err);solarSum+=err}
  }
 }
 report.push({name,strictValid:localValid,strictMissing:localMissing,deltaMin:Number.isFinite(lo)?lo:null,deltaMax:Number.isFinite(hi)?hi:null});
}
assert.equal(days,2400);assert.equal(strictValid+strictMissing,days);assert.equal(referenceValid+referenceMissing,days);assert(referenceValid>0);assert(solarCompared>0);
console.log(JSON.stringify({scope:'4 seasonal dates per year, 2000–2099, 6 locations; not daily or observational validation',days,strictValid,strictMissing,referenceValid,referenceMissing,estimated,anchorCount,angleComparisons:deltas.length,solarCompared,solarMaxMinutes:solarMax,solarMAEMinutes:solarSum/solarCompared,alaska:{...r.altitudes,elongation:r.elongation,referenceHeight:refHeight},report}));
