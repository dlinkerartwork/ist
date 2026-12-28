'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),P=require('./native-alarm-plan.js');
const now=Date.UTC(2026,11,28,3),c={...E.defaults,alarm:true,lead:5},r=P.build(now,c,'fixed',null,false,true);
assert.equal(r.events.length,300);assert.equal(new Set(r.events.map(x=>x.id)).size,300);
const entry=r.events.filter(x=>x.kind==='entry'),pre=r.events.filter(x=>x.kind==='pre');
assert.equal(entry.length,150);assert.equal(pre.length,150);
for(const x of entry){assert.equal(x.due,x.prayer);assert(x.id.startsWith(x.slot+'|'));assert(pre.some(y=>y.id==='pre:'+x.id&&y.due===x.prayer-5*E.MIN))}
assert(P.build(now,{...c,lead:0},'manual',null,false,true).events.every(x=>x.kind==='entry'));
assert(P.build(now,c).events.every(x=>x.kind==='pre'));
assert.equal(P.build(now,{...c,alarm:false},'fixed',null,false,true).events.length,0);
assert.equal(P.build(now,c,'automatic',{at:now},false,true).events.length,0);
const a=P.build(now,c,'automatic',{at:now},true,true);assert(a.events.every(x=>x.due<a.expires));assert(a.events.length<=12);
console.log(JSON.stringify({dualEvents:r.events.length,entry:entry.length,pre:pre.length,automatic:a.events.length,legacySingle:'PASS',zeroLead:'PASS',expiry:'PASS',uniqueIds:'PASS'}));
