const assert=require('node:assert/strict'),E=require('./engine.js');
const expected={kemenag:[20,18,0],mwl:[18,17,0],ummalqura:[18.5,18,90],ummalquraRamadan:[18.5,18,120],isna:[15,15,0],egypt:[19.5,17.5,0],karachi:[18,18,0],jakim:[18,18,0],muis:[20,18,0]};
const locations={kemenag:['Semarang',-6.9667,110.4167,'Asia/Jakarta',7],mwl:['Rome',41.9,12.5,'Europe/Rome',1],ummalqura:['Makkah',21.4225,39.8262,'Asia/Riyadh',3],ummalquraRamadan:['Makkah',21.4225,39.8262,'Asia/Riyadh',3],isna:['Chicago',41.88,-87.63,'America/Chicago',-6],egypt:['Cairo',30.04,31.24,'Africa/Cairo',2],karachi:['Karachi',24.86,67.01,'Asia/Karachi',5],jakim:['Kuala Lumpur',3.139,101.687,'Asia/Kuala_Lumpur',8],muis:['Singapore',1.352,103.82,'Asia/Singapore',8]};
let days=0,points=0;
for(const [id,values] of Object.entries(expected)){
 const [name,lat,lon,zone,tz]=locations[id],c=E.validate(E.apply({...E.defaults,name,lat,lon,zone,tz,globalMode:'reference'},id));
 assert.deepEqual([c.fajr,c.isha,c.ishaInterval],values);assert.equal(c.profile,id);
 let previous=-Infinity;
 for(let d=Date.UTC(2026,0,1);d<Date.UTC(2027,0,1);d+=E.DAY){
  const a=E.anchors(d,c);days++;
  for(let i=0;i<5;i++){const t=a.today.times[i];assert(t>previous);previous=t;assert.equal(E.state(t,a).ist,E.fixed[i]);assert.equal(E.day(a.today.times[1],c),d);assert(Math.abs(E.day(t,c)-d)<=E.DAY);points++}
  if(c.ishaInterval)assert.equal(a.today.times[4]-a.today.times[3],c.ishaInterval*E.MIN);
 }
}
const base=E.apply(E.defaults,'mwl');assert.equal(E.validate({...base,fajr:19}).profile,'custom');assert.equal(E.validate({...base,asr:2}).profile,'mwl');assert.equal(E.validate(E.defaults).profile,'custom');assert.throws(()=>E.validate({...base,ishaInterval:181}));assert.throws(()=>E.apply(base,'constructor'));assert.throws(()=>E.validate({...base,profile:'unknown'}));
const d=Date.UTC(2026,5,21),c=E.apply({...E.defaults,lat:90,lon:0,zone:'manual',tz:0,globalMode:'reference'},'ummalqura');const a=E.anchors(d,c);assert.equal(a.today.source[4],'reference');assert.equal(a.today.times[4]-a.today.times[3],90*E.MIN);assert.throws(()=>E.anchors(d,{...c,globalMode:'strict'}));assert(E.ics([a.today],c,0).includes('Umm al-Qura'));
console.log(JSON.stringify({profiles:Object.keys(expected).length,days,points,interval:'PASS',custom:'PASS',polar:'PASS',export:'PASS'}));
