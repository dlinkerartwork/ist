'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),W=require('./worship.js'),{audit,auditSite,sites}=require('./research/century-audit.cjs');
const D=E.DAY,d=Date.UTC(2026,5,21),cfg=x=>E.validate({...E.defaults,name:x[0],lat:x[1],lon:x[2],zone:x[3],tz:x[4],fajr:18,isha:18,margin:0,globalMode:'reference'});
const examples=[];
for(const name of ['Paris','Anchorage','Utqiagvik']){
 const c=cfg(sites.find(x=>x[0]===name)),a=E.anchors(d,c),b=E.anchors(d+D,c),isha=a.today.times[4];
 assert.equal(E.day(isha,c),d+D);assert.equal(E.state(isha,a).ist,1140);assert.equal(E.state(isha,b).ist,-300);
 assert.equal(E.state(isha,b).istDate,d);assert.equal(E.state(isha,a).istDate,d);
 assert.equal(E.state(b.today.times[0],b).istDate,d+D);
 assert(E.civilOnCycle(isha,c,d).includes('(+1h)'));
 const midnight=d+D-E.offset(d+D,c)*3600000;
 for(const t of [midnight-1,midnight,midnight+1,isha,isha+1,b.today.times[0]])assert(Math.abs(E.state(t,a).ist-E.state(t,b).ist-1440)<1e-7);
 assert(E.sunnahWindows(d,c,a).nextNight[1].start===isha);assert(E.ics([a.today],c,0).includes(new Date(isha).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')));
 examples.push({name,local:E.civilOnCycle(isha,c,d),utc:new Date(isha).toISOString(),ist:E.fmt(E.state(isha,a).ist)});
}
const pole=cfg(sites.find(x=>x[0]==='North pole'));assert.throws(()=>E.anchors(d,{...pole,globalMode:'strict'}));assert.throws(()=>E.anchors(d,{...pole,globalMode:'angle'}));assert(E.anchors(d,pole).today.source.every(x=>x==='reference'));
const london=cfg(E.cities.find(x=>x[0]==='London'));for(const mode of ['angle','seventh'])assert(E.anchors(d,{...london,globalMode:mode}).today.source.includes(mode));
const apia=cfg(sites.find(x=>x[0]==='Apia'));assert.throws(()=>E.schedule(Date.UTC(2011,11,30),apia));
const first=Date.UTC(2026,5,19),r=audit({from:first,to:first+7*D});assert.equal(r.sites.reduce((n,x)=>n+x.reference.scheduleUnavailable,0),0);assert.equal(r.sites.reduce((n,x)=>n+x.reference.clockUnavailable,0),0);assert.equal(r.sites.reduce((n,x)=>n+x.reference.continuityMismatches,0),0);
const c=E.defaults,a=E.anchors(d,c);assert.equal(E.state(a.today.times[0],a).istDate,d);assert.equal(E.state(a.days[0].times[4],a).istDate,d-D);
// Synthetic prior cycle sunset after civil midnight: religious date must not advance prematurely.
const prev={source:Array(5).fill('solar'),solarSet:d+60*E.MIN},today={source:Array(5).fill('solar'),solarSet:d+18*60*E.MIN};
const settings={method:'tabular'};assert.deepEqual(W.atInstant(d+30*E.MIN,d,c,settings,today,prev).date,W.hijriDate(d-D,c,settings));assert.deepEqual(W.atInstant(d+90*E.MIN,d,c,settings,today,prev).date,W.hijriDate(d,c,settings));
console.log(JSON.stringify({examples,pilotDays:700,referenceValid:700,strictValid:r.sites.reduce((n,x)=>n+x.strict.clockValid,0),polar:'explicit estimate',skippedCivilDate:'unavailable',hijriBoundary:'PASS'}));
