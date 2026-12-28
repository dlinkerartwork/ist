'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),R=require('./research/universal-contract.cjs'),C=require('./research/uhc-candidate.cjs'),data=require('./research/global-calendar-2026.json');
assert(R.verifySpec());assert(!R.productionGate().allowed);
const table=C.build(data.rows),original=JSON.stringify(E.defaults),loc={...E.defaults,fajr:25,isha:25,margin:15,alarm:true,hijri:2,offsets:[15,15,15,15,15]};
const d=Date.UTC(2026,1,17),c=R.configuration(loc),a=E.anchors(d,c),set=E.rawDay(d,c).times[3],t=set+1000;
assert.equal(c.fajr,18.5);assert.equal(c.margin,0);assert.equal(c.alarm,false);assert.equal(c.hijri,0);
for(let i=1;i<a.clock.length;i++){const l=a.clock[i-1],r=a.clock[i];assert.equal(R.inverse(l.m,a),l.t);const mid=l.t+(r.t-l.t)*.37,m=E.state(mid,a).ist;assert(Math.abs(R.inverse(m,a)-mid)<.01)}
assert.equal(R.inverse(a.clock.at(-1).m,a),a.clock.at(-1).t);assert.equal(R.inverse(a.clock[0].m-1,a),null);
const x=R.snapshot(t,loc,table);assert.equal(x.solar.status,'available');assert.equal(x.hijri.status,'available');assert.equal(x.hijri.date.month,9);assert.equal(x.hijri.date.day,1);assert.equal(x.hijri.date.startCertainty,'proxy-positive');assert.equal(x.alarmScheduling,false);
const before=R.snapshot(set-1,loc,table),after=R.snapshot(set,loc,table);assert.equal(before.hijri.date.month,8);assert.equal(after.hijri.date.month,9);assert.equal(after.hijri.date.day,1);
const pole={name:'North pole',lat:90,lon:0,zone:'manual',tz:0},strict=R.snapshot(t,pole,table),ref=R.snapshot(t,pole,table,'reference');assert.equal(strict.solar.status,'unavailable');assert.equal(strict.hijri.status,'unavailable');assert.equal(ref.solar.status,'available');assert(ref.solar.prayers.every(x=>x.source==='reference'));assert.equal(ref.hijri.status,'unavailable');
const outside=R.snapshot(Date.UTC(2026,11,28,3),loc,table);assert.equal(outside.solar.status,'available');assert.equal(outside.hijri.status,'unavailable');
const kiritimati={name:'Kiritimati',lat:1.872,lon:-157.427,zone:'Pacific/Kiritimati',tz:14},baker={name:'Baker Island',lat:.193,lon:-176.476,zone:'manual',tz:-12},k=R.snapshot(t,kiritimati,table),b=R.snapshot(t,baker,table);assert.equal(k.utc,b.utc);assert(k.civil.date!==b.civil.date);
assert.throws(()=>R.snapshot(t,loc,{...table,certified:true}));assert.throws(()=>R.configuration(loc,'production'));assert.throws(()=>R.configuration({name:'unknown'}));assert.equal(JSON.stringify(E.defaults),original);
console.log(JSON.stringify({spec:'PASS',inverse:'PASS',localSunset:'PASS',polarIsolation:'PASS',calendarCoverage:'PASS',dateLineLabels:'PASS',regionalIsolation:'PASS',productionBlocked:'PASS',semarang:x,polarReference:ref.solar.status}));
