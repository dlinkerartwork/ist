'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),R=require('./research/clock-stability.cjs'),M=E.MIN;
const pt=(t,m,name,kind)=>({t:t*M,m,name,kind});
const l=pt(0,0,'Isya'),mid=pt(1,360,'Sepertiga malam terakhir','optional'),r=pt(120,540,'Subuh');
assert.equal(E.segmentStability(l,mid).rate,360);assert.equal(R.compareCurves(l,mid).smoothstepPeak,540);
const q=R.optimizePair([l,mid,r]);assert(q.feasible);assert.equal(q.dropped.length,1);assert.deepEqual(q.clock,[l,r]);assert.equal(q.base.rate,4.5);
const impossible=R.optimizePair([pt(0,0,'Zuhur'),pt(1,180,'Asar')]);assert(!impossible.feasible);assert.equal(impossible.base.rate,180);assert.equal(impossible.clock.length,2);
assert(!R.optimizePair([pt(0,0,'A'),pt(100,1,'B')]).feasible);
const c=name=>{const x=R.sites.find(s=>s[0]===name);return E.validate({...E.defaults,name:x[0],lat:x[1],lon:x[2],zone:x[3],tz:x[4],fajr:18,isha:18,margin:0,globalMode:'strict'})};
const a=E.anchors(Date.UTC(2026,5,14),c('Ulaanbaatar')),before=JSON.stringify(a),x=R.analyzeCycle(a);
assert(x.original.some(s=>s.rate===360));assert(x.dropped.some(s=>s.id==='lastThird'));assert(!x.candidate.some(s=>s.rate===360));assert(x.infeasible.some(s=>s.rate===540/97));assert.equal(JSON.stringify(a),before);
const polar=c('Tromsø'),pd=Date.UTC(2026,0,18);assert.throws(()=>E.anchors(pd,polar));const b=E.anchors(pd,{...polar,globalMode:'reference'});assert(b.today.source.every(x=>x==='reference'));
for(const z of [a,b]){const p=R.analyzeCycle(z);for(const k of z.a.filter(k=>k.m>=240&&k.m<=1680)){assert(p.clock.includes(k));assert.equal(E.state(k.t,{...z,clock:p.clock.concat(z.clock.filter(x=>x.m>1680))}).ist,k.m)}}
const s=R.analyzeCycle(E.anchors(Date.UTC(2026,11,28),E.defaults));assert.equal(s.dropped.length,0);assert.equal(s.infeasible.length,0);
assert.throws(()=>E.segmentStability(r,l));console.log(JSON.stringify({optionalExtreme:360,ulaMandatoryBound:540/97,syntheticMandatoryExtreme:180,invalidPolarAsr:'rejected',optionalRemoval:'PASS',mandatoryPreserved:'PASS',mappingUnchanged:'PASS',normalDay:'PASS',smoothstep:'PASS'}));
