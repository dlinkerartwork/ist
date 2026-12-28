'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),C=require('./research/uhc-candidate.cjs'),R=require('./research/universal-contract.cjs'),B=require('./research/build-universal-preview.cjs');
const table=C.build(require('./research/universal-preview-rows.json').rows),sites=[...E.cities,...require('./research/century-sites.json')],D=E.DAY;
assert.equal(B.normalizeLF('a\r\nb\nc\r\n'),'a\nb\nc\n');
global.Engine=E;require('./universal-preview.js');const P=global.ISTUniversalPreview;
const result={snapshots:0,strict:{available:0,unavailable:0,estimated:0},reference:{available:0,unavailable:0,estimated:0},hijriAvailable:0,hijriUnavailable:0,solarUnavailableHijriAvailable:0,solarAvailableHijriUnavailable:0,lookupDays:0,localSunsetBoundaries:0,optionalChecked:0,mandatoryChecked:0};
const original=JSON.stringify(E.defaults);
for(const [name,lat,lon,zone,tz] of sites){
 const loc={...E.defaults,name,lat,lon,zone,tz,alarm:true,fajr:25,margin:15,hijri:2},old=JSON.stringify(loc);
 for(const [month,day] of [[2,20],[5,21],[8,22],[11,21]]){
  for(const hour of [0,12]){
   const t=Date.UTC(2026,month,day,hour);let previous=null;
   for(const mode of ['strict','reference']){
    const x=P.snapshot(t,loc,mode),expected=R.snapshot(t,loc,table,mode);assert.deepEqual(x,expected);
    result.snapshots++;assert(!x.official&&!x.productionEnabled&&!x.alarmScheduling);
    assert.equal(x.utc,new Date(t).toISOString());assert.equal(x.policy.fajr,18.5);assert.equal(x.policy.margin,0);
    const s=x.solar,h=x.hijri;result[mode][s.status]++;
    if(h.status==='available'){result.hijriAvailable++;assert.equal(h.date.official,false);assert(h.date.startCertainty&&h.date.endCertainty);if(s.status==='unavailable')result.solarUnavailableHijriAvailable++}
    else{result.hijriUnavailable++;if(s.status==='available')result.solarAvailableHijriUnavailable++}
    if(previous)assert.deepEqual(h,previous.hijri);previous=x;
    if(s.status==='available'){
     assert(s.rate>0&&Number.isFinite(s.rate));assert.equal(s.prayers.length,5);assert.equal(s.optional.length,5);
     const c=R.configuration(loc,mode),d=Date.parse(s.cycleDate),a=E.anchors(d,c);
     for(let i=0;i<5;i++){const z=s.prayers[i];assert.equal(z.ist,E.fmt(E.fixed[i]));assert.equal(z.utc,new Date(a.today.times[i]).toISOString());assert.equal(E.state(a.today.times[i],a).ist,E.fixed[i]);result.mandatoryChecked++}
     for(const z of s.optional){if(z.available){const raw=a.additional.find(v=>v.id===z.id);assert.equal(z.utc,new Date(raw.t).toISOString());assert.equal(E.state(raw.t,a).ist,E.extraFixed[z.id]);result.optionalChecked++}}
     if(s.prayers.some(z=>z.source!=='solar'))result[mode].estimated++;
    }
   }
  }
  const c=R.configuration(loc),d=Date.UTC(2026,month,day),raw=E.rawDay(d,c),set=raw.times[3];
  if(Number.isFinite(set)&&E.day(set,c)===d){
   const before=C.atInstant(table,set-1,c),after=C.atInstant(table,set,c);
   if(before.date&&after.date){assert.equal(Date.parse(after.date.civilDate)-Date.parse(before.date.civilDate),D);result.localSunsetBoundaries++}
  }
 }
 assert.equal(JSON.stringify(loc),old);
}
for(const x of table.months.filter(x=>x.closed)){
 for(let i=0;i<x.length;i++){const day=new Date(Date.parse(x.start)+i*D).toISOString().slice(0,10),z=P.lookup(day);assert.equal(z.day,i+1);assert.equal(z.year,x.year);assert.equal(z.month,x.month);assert.equal(z.startCertainty,x.startCertainty);assert.equal(z.endCertainty,x.endCertainty);result.lookupDays++}
}
assert.equal(P.lookup(P.coverage.lastExclusive),null);assert.equal(P.lookup('2026-01-19'),null);assert(!P.gate().allowed);assert.equal(JSON.stringify(E.defaults),original);
assert.equal(result.snapshots,1600);assert.equal(result.strict.estimated,0);assert(result.reference.estimated>0);assert(result.solarAvailableHijriUnavailable>0);assert(result.solarUnavailableHijriAvailable>0);
console.log(JSON.stringify(result));
