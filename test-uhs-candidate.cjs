'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),R=require('./research/uhs-candidate.cjs');
assert.equal(R.spec.productionEnabled,false);assert.equal(R.spec.status,'research-only');assert.equal(R.sites.length,100);
assert.deepEqual(R.spec.model.mandatoryAnchors,E.fixed);assert.deepEqual(R.spec.model.additionalAnchors,E.extraFixed);
const old=JSON.stringify(E.defaults),r=R.evaluate([R.sites[0],R.sites.find(s=>s[0]==='Tromsø')],[Date.UTC(2026,5,21),Date.UTC(2026,0,18)]);
assert.equal(JSON.stringify(E.defaults),old);assert.equal(r.fieldRecordsAccepted,0);
for(const p of r.profiles){assert.equal(p.evaluated,4);assert.equal(p.clockValid+p.clockUnavailable,4);assert.equal(p.mandatoryAnchors,5*p.clockValid);assert(p.commonWithStrict<=p.clockValid);assert(p.estimatedDespiteStrictAvailable<=p.estimated);assert(p.deltas.Subuh.n===p.commonWithStrict)}
const get=id=>r.profiles.find(p=>p.id===id);
assert(get('reference45').clockValid>=get('C1-strict').clockValid);assert.equal(get('C1-strict').estimated,0);assert.equal(get('margin2').deltas.Subuh.min,2);assert.equal(get('margin2').deltas.Subuh.max,2);assert(get('fajr18').deltas.Subuh.min>=0);assert(get('fajr20').deltas.Subuh.max<=0);
assert.throws(()=>R.configuration(R.sites[0],'unknown'));
console.log(JSON.stringify({policies:r.profiles.length,fixtureDayLocations:4,anchors:'PASS',noProductionMutation:'PASS',directionality:'PASS',fieldGate:'OPEN'}));
