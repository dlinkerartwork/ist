'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js');
const d=Date.UTC(2026,11,28),c=E.defaults,a=E.anchors(d,c),s=E.sunnahWindows(d,c,a);
assert(s.duha.available);assert(s.duha.start>=a.today.rise+20*E.MIN);assert(s.duha.end<=a.today.solarNoon-10*E.MIN);assert(s.duha.startIST>240&&s.duha.endIST<720);
assert.equal(s.nextNight[1].startIST,1140);assert.equal(s.nextNight[1].endIST,1680);
assert.equal(s.nextNight[0].start,Math.max(a.days[1].times[4],Math.ceil((a.days[1].times[3]+(a.days[2].times[0]-a.days[1].times[3])*2/3)/E.MIN)*E.MIN));
assert.equal(s.previousNight[1].end,a.today.times[0]);
let days=0,points=0,windows=0;
for(const [name,lat,lon,zone,tz] of E.cities){const cfg={...c,name,lat,lon,zone,tz,globalMode:'reference'};for(let day=Date.UTC(2026,0,1);day<Date.UTC(2027,0,1);day+=E.DAY){const data=E.anchors(day,cfg),r=E.sunnahWindows(day,cfg,data);days++;for(const w of [r.duha,...r.previousNight,...r.nextNight]){assert(w.available);assert(w.start<w.end);assert(w.startIST<w.endIST);windows++}for(let i=0;i<5;i++){assert.equal(E.state(data.today.times[i],data).ist,E.fixed[i]);points++}}}
const polar={...c,lat:90,lon:0,zone:'manual',tz:0,globalMode:'reference'};assert.equal(E.sunnahWindows(d,polar).duha.source,'reference');assert.throws(()=>E.sunnahWindows(d,{...polar,globalMode:'strict'}));
const csv=E.timetableHeader+'\n2026-12-27,04:00,05:30,12:00,15:00,18:00,19:00\n2026-12-28,04:00,05:30,12:00,15:00,18:00,19:00\n2026-12-29,04:00,05:30,12:00,15:00,18:00,19:00';
const imported=E.validate({...c,timetable:E.importTimetable(csv,'Test fixture',c)}),i=E.sunnahWindows(d,imported);assert.equal(i.duha.source,'imported-estimate');assert(i.duha.start>=E.schedule(d,imported).rise+28*E.MIN);assert(i.duha.end<=E.schedule(d,imported).times[1]-15*E.MIN);assert.equal(i.nextNight[1].end,E.schedule(d+E.DAY,imported).times[0]);assert.throws(()=>E.sunnahWindows(d+E.DAY,imported));
const example=[s.duha,...s.nextNight].map(w=>({name:w.name,local:[E.civil(w.start,c),E.civil(w.end,c)],ist:[E.fmt(w.startIST),E.fmt(w.endIST)]}));
console.log(JSON.stringify({days,points,windows,example,imported:'PASS',polar:'PASS',anchor:'PASS'}));
