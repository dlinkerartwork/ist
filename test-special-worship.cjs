const assert=require('node:assert/strict'),E=require('./engine.js'),W=require('./worship.js'),S=require('./special-worship.js'),L=require('./lunar.js');
const c=E.defaults,M=E.MIN,ds=S.parseDate,src='Synthetic calendar; NOT official';
const csv='date,hijriYear,hijriMonth\n2026-02-19,1447,9\n2026-03-21,1447,10\n2026-04-19,1447,11\n2026-05-19,1447,12\n2026-06-17,1448,1';
const s=W.validateSettings({method:'official',official:W.makeOfficial(csv,src,c)},c);
const eve=S.plan(ds('2026-03-20'),c,s),eid=S.plan(ds('2026-03-21'),c,s);
assert(!eve.items.some(x=>x.id==='tarawih-next'));assert(eid.items.some(x=>x.id==='eid'&&x.start<x.end));assert(eid.items.some(x=>x.id==='fitrah-eid'&&x.end===null));assert.equal(eid.fast,null);
assert(S.plan(ds('2026-02-18'),c,s).items.some(x=>x.id==='tarawih-next'&&x.start<x.end));assert.equal(S.plan(ds('2026-02-19'),c,s).fast,'Ramadan');
assert(S.plan(ds('2026-03-06'),c,s).items.some(x=>x.id==='nuzul-night'));assert(W.events(ds('2026-03-07'),{month:9,day:17}).some(x=>x.id==='nuzul'));
const q=S.plan(ds('2026-05-28'),c,s);assert(q.items.some(x=>x.id==='kurban'&&x.start===null));assert.equal(q.fast,null);const last=S.plan(ds('2026-05-31'),c,s);assert(last.items.some(x=>x.id==='kurban'&&x.end!==null));assert.equal(last.fast,null);
assert(S.plan(ds('2026-03-20'),c,s).items.some(x=>x.id==='friday'&&x.start<x.end));
assert.equal(S.fastPlan(ds('2026-03-22'),{month:10,day:2},'2026-03-22'),'Daud (rencana)');assert.equal(S.fastPlan(ds('2026-03-23'),{month:10,day:3},'2026-03-22'),null);assert.equal(S.fastPlan(ds('2026-03-24'),{month:10,day:4},'2026-03-22'),'Daud (rencana)');assert.equal(S.fastPlan(ds('2026-03-22'),null,'2026-03-22'),null);assert.equal(S.fastPlan(ds('2026-02-18'),{month:8,day:29},'2026-02-18'),null);
const i=S.reminders(ds('2026-03-01'),c,s,'','ramadan',30);assert.equal(i.count,20);assert.equal((i.ics.match(/BEGIN:VEVENT/g)||[]).length,20);assert(i.ics.includes('TRIGGER:-PT30M'));
const h=S.hajj('2026-05-19','Synthetic Saudi date');assert.equal(h.length,6);assert.equal(h[1].day,9);assert.equal(h[1].date,'2026-05-27');assert.equal(h[1].zone,'Asia/Riyadh');assert.throws(()=>S.hajj('2026-05-19',''));assert.throws(()=>S.parseDate('2026-02-30'));
const x=L.eclipses(ds('2026-01-01'),c);for(const [windows,lo,hi] of [[x.solar.visible,x.solar.begin,x.solar.end],[x.lunar.visible,x.lunar.peak-x.lunar.partialMinutes*M,x.lunar.peak+x.lunar.partialMinutes*M]])for(const w of windows){assert(w.start>=lo&&w.end<=hi&&w.start<w.end)}
assert.equal(E.anchors(ds('2026-03-21'),c).a.length,15);
console.log(JSON.stringify({eid:'PASS',tarawih:'PASS',friday:'PASS',fitrah:'PASS',kurban:'PASS',daud:'PASS',fastingCalendarEvents:i.count,hajj:'PASS',eclipse:'PASS',eclipseExample:x,anchors:'PASS'}));
