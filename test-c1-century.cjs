'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),A=require('./research/century-audit.cjs'),M=require('./research/century-merge.cjs'),S=require('./research/uhs-candidate.json');
const p=A.policy('C1');assert.equal(p.fajr,S.candidate.fajr);assert.equal(p.id,S.id);assert.equal(A.policy().fajr,18);assert.throws(()=>A.policy('bogus'));
const first=Date.UTC(2026,5,19),last=first+7*E.DAY,parts=Array.from({length:4},(_,shard)=>A.audit({from:first,to:last,shard,shards:4,policyId:'C1'})),r=M.merge(parts);
assert.equal(r.dayLocations,700);assert.deepEqual(r.policy,p);
for(const mode of ['strict','reference']){const x=r[mode];assert.equal(x.clockValid+x.clockUnavailable,700);assert.equal(x.continuityMismatches,0);assert.equal(x.mandatoryAnchors,x.clockValid*5);assert(x.extremeCycles<=x.clockValid);assert.equal(x.maxRateWitness.rate,x.maxRate)}
assert.throws(()=>M.merge([{...parts[0],policy:A.policy()},...parts.slice(1)]));
const apia=A.auditSite(A.sites.find(x=>x[0]==='Apia'),Date.UTC(2011,11,28),Date.UTC(2012,0,3),p);assert(apia.civilDateMissing>=1);assert(apia.reference.clockUnavailable>=1);
const {sites,...summary}=r;console.log(JSON.stringify({pilot:summary,apia:{missing:apia.civilDateMissing,referenceUnavailable:apia.reference.clockUnavailable}}));
