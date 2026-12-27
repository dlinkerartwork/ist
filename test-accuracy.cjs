const assert=require('node:assert/strict'),E=require('./engine.js'),samples=require('./reference-samples.json');
let compared=0,imported=0;const report=[];
for(const s of samples){const c=E.validate(E.apply({...E.defaults,name:s.city,lat:s.lat,lon:s.lon,zone:s.zone,tz:s.tz},s.profile));
 const r=E.compareTimetable(s.csv,c);assert.equal(r.count,25);assert.equal(r.failures.length,0);compared+=r.count;
 const cfg=E.validate({...c,timetable:E.importTimetable(s.csv,s.source,c),margin:10,offsets:[5,5,5,5,5]});
 for(let d=Date.UTC(2026,11,27);d<=Date.UTC(2026,11,29);d+=E.DAY){const a=E.anchors(d,cfg);for(let i=0;i<5;i++){const t=a.today.times[i];assert.equal(E.state(t,a).ist,E.fixed[i]);assert.equal(a.today.source[i],'imported');assert.equal(t,r.details.find(x=>x.date===new Date(d).toISOString().slice(0,10)&&x.prayer===i).reference);imported++}}
 assert.throws(()=>E.anchors(Date.UTC(2026,11,26),cfg));assert.throws(()=>E.validate({...cfg,lon:c.lon+1}));assert.throws(()=>E.importTimetable(s.csv+'\n'+s.csv.split('\n')[1],s.source,c));assert.throws(()=>E.importTimetable(s.csv.replace('2026-12-26','2026-02-30'),s.source,c));assert.throws(()=>E.importTimetable(s.csv.replace(/,\d\d:\d\d,/,',25:00,'),s.source,c));assert(E.ics([E.schedule(Date.UTC(2026,11,28),cfg)],cfg,0).includes('Sumber impor:'));
 const example=r.details.filter(x=>x.date==='2026-12-28').map(x=>[E.names[x.prayer],E.civil(x.calculated,c),E.civil(x.reference,c),x.delta]);
 report.push({city:s.city,count:r.count,mae:r.mae,max:r.max,early:r.early,within2:r.within2,example});
}
const ny={...E.defaults,name:'NY',lat:40.7,lon:-74,zone:'America/New_York',tz:-5};
assert.throws(()=>E.importTimetable(E.timetableHeader+'\n2026-03-08,02:30,07:00,12:00,15:00,18:00,20:00','test',ny));
assert.throws(()=>E.importTimetable(E.timetableHeader+'\n2026-11-01,01:30,07:00,12:00,15:00,18:00,20:00','test',ny));
assert.throws(()=>E.importTimetable(E.timetableHeader+'\n2026-12-28,08:00,07:00,12:00,15:00,18:00,20:00','test',ny));
console.log(JSON.stringify({compared,imported,report,DST:'PASS',invalid:'PASS',location:'PASS',missing:'PASS'}));
