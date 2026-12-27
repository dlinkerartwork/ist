'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js');
const extras=[['North pole',90,0,'manual',0],['South pole',-90,0,'manual',0],['Kiritimati',1.872,-157.427,'Pacific/Kiritimati',14],['Baker Island',0.193,-176.476,'manual',-12]];
let days=0,full=0,optional=0,mandatory=0,continuity=0;
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,'discontinuity '+a+' '+b);
for(const [name,lat,lon,zone,tz] of [...E.cities,...extras]){
 const c=E.validate({...E.defaults,name,lat,lon,zone,tz,globalMode:'reference'});
 let previous=null;
 for(let d=Date.UTC(2026,0,1);d<Date.UTC(2027,0,1);d+=E.DAY){
  const a=E.anchors(d,c);days++;assert.equal(a.a.length,15);
  for(const x of a.additional){if(x.available){assert.equal(E.state(x.t,a).ist,E.extraFixed[x.id]);optional++;}}
  if(a.additional.every(x=>x.available))full++;
  for(let i=0;i<5;i++){assert.equal(E.state(a.today.times[i],a).ist,E.fixed[i]);assert.equal(E.state(a.today.times[i],a).prev.j,i);mandatory++;}
  for(let i=1;i<a.clock.length;i++){const l=a.clock[i-1],r=a.clock[i];assert(l.t<r.t);assert(l.m<r.m);const midpoint=(l.t+r.t)/2;close(E.state(midpoint,a).ist,(l.m+r.m)/2);}
  const s=E.sunnahWindows(d,c,a),r=E.prayerRestrictions(d,c,a),has=id=>a.additional.find(x=>x.id===id).available;
  if(has('rise'))assert.equal(r.markers[0].ist,330);
  if(has('duha'))assert.equal(s.duha.startIST,360);
  if(has('noonCaution'))assert.equal(r.windows[2].startIST,705);
  if(has('sunsetCaution'))assert.equal(r.windows[4].startIST,1050);
  if(has('lastThird'))assert.equal(s.previousNight[0].startIST,60);
  if(previous){const isha=a.days[0].times[4],fajr=a.today.times[0];for(const t of [isha,isha+(fajr-isha)*.25,isha+(fajr-isha)*.5,isha+(fajr-isha)*.75,fajr]){close(E.state(t,previous).ist,E.state(t,a).ist+1440);continuity++;}}
  previous=a;
 }
}
const c=E.defaults,d=Date.UTC(2026,11,28),a=E.anchors(d,c);assert(a.additional.every(x=>x.available),'Semarang ten anchors');
const header=E.timetableHeader;
const csv=[header,'2026-12-27,04:00,05:30,12:00,14:00,15:00,23:50','2026-12-28,04:00,05:30,12:00,17:50,18:00,19:00','2026-12-29,04:00,05:30,12:00,15:00,18:00,19:00'].join('\n');
const imported=E.validate({...c,timetable:E.importTimetable(csv,'Synthetic test only',c)}),b=E.anchors(d,imported);
assert(!b.additional.find(x=>x.id==='lastThird').available,'third precedes Isha');assert(!b.additional.find(x=>x.id==='sunsetCaution').available,'caution precedes Asr');assert.equal(E.state(b.today.times[0],b).ist,240);assert.equal(E.state(b.today.times[4],b).ist,1140);assert.equal(E.state(b.today.rise,b).ist,330);
assert.throws(()=>E.anchors(d+E.DAY,imported));
console.log(JSON.stringify({locations:E.cities.length+extras.length,days,full,optional,mandatory,continuity,collision:'PASS',example:[...a.additional,...a.a.filter(x=>x.m>=0&&x.m<1440)].sort((x,y)=>x.m-y.m).map(x=>[x.name,E.fmt(x.m),E.civil(x.t,c)])}));
