const assert=require('node:assert/strict'),E=require('./engine.js'),W=require('./worship.js');
const c=E.defaults,d=Date.UTC(2026,11,28),a=E.anchors(d,c),r=W.daily(d,c,a);
assert.equal(r.imsak.time,a.today.times[0]-10*E.MIN);assert.equal(r.isyraq.ist,360);assert.equal(r.fast.start,a.today.times[0]);assert.equal(r.fast.end,a.today.times[3]);assert(r.previousNight[0].time<r.previousNight[1].time);
const src='Synthetic fixture, not official',csv='date,hijriYear,hijriMonth\n2026-02-18,1447,9\n2026-03-20,1447,10\n2026-04-18,1447,11';
const s=W.validateSettings({method:'official',official:W.makeOfficial(csv,src,c)},c);
const day=Date.UTC(2026,2,20);assert.equal(W.hijriDate(day,c,s).day,1);assert.equal(W.hijriDate(day,{...c,hijri:2},s).day,1);assert.equal(W.hijriDate(day-E.DAY,c,s).day,30);assert.equal(W.hijriDate(Date.UTC(2026,3,18),c,s),null);assert.equal(W.hijriDate(day,{...c,lon:c.lon+1},s),null);
const a2=E.anchors(day-E.DAY,c);assert.equal(W.atInstant(a2.today.solarSet-1,day-E.DAY,c,s,a2.today).date.month,9);assert.equal(W.atInstant(a2.today.solarSet,day-E.DAY,c,s,a2.today).date.month,10);assert.equal(W.atInstant(0,day,c,s,null).date,null);
assert.throws(()=>W.parseStarts(csv.replace('2026-03-20','2026-03-19').replace('2026-04-18','2026-04-20')));assert.throws(()=>W.parseStarts(csv.replace('1447,10','1447,12')));assert.throws(()=>W.parseStarts(csv.replace('2026-02-18','2026-02-30')));
let count=0;for(const method of ['umalqura','tabular'])for(let x=Date.UTC(2026,0,1);x<Date.UTC(2027,0,1);x+=E.DAY){const h=W.hijriDate(x,c,{method});assert(h);assert(h.day>=1&&h.day<=30);count++}
for(const h of [{month:10,day:1},{month:12,day:10},{month:12,day:11},{month:12,day:12},{month:12,day:13}]){const items=W.events(Date.UTC(2026,0,5),h);assert(items.some(x=>x.kind==='restriction'));assert(!items.some(x=>x.kind==='fast'))}
assert(W.events(day,{month:9,day:1}).some(x=>x.id==='ramadan-fast'));assert(W.events(day,{month:12,day:9}).some(x=>x.id==='arafah-fast'));assert(W.events(day,{month:1,day:10}).some(x=>x.id==='ashura'));assert(W.events(day,{month:10,day:2}).some(x=>x.id==='shawwal'));assert(W.events(day,null).some(x=>x.id==='friday'));
assert(W.qibla(c.lat,c.lon)>290&&W.qibla(c.lat,c.lon)<300);assert.equal(W.qibla(21.4225,39.8262),null);assert.equal(W.qibla(90,0),null);assert.equal(W.qibla(-21.4225,-140.1738),null);
assert.equal(W.month(Date.UTC(2026,1,1),c,s).length,28);assert.equal(a.a.length,15);assert(a.additional.every(x=>x.available));
console.log(JSON.stringify({calendarDates:count,officialImport:'PASS',sunsetBoundary:'PASS',fastRestrictions:'PASS',qibla:'PASS',anchor:'PASS',example:{imsak:E.civil(r.imsak.time,c),imsakIST:E.fmt(r.imsak.ist),qibla:W.qibla(c.lat,c.lon),hijri:W.label(W.hijriDate(d,c))}}));
