'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),P=require('./native-alarm-plan.js');
const now=Date.UTC(2026,11,28,3),c={...E.defaults,alarm:true,lead:5},before=JSON.stringify(c);
const a=P.build(now,c);assert.equal(a.enabled,true);assert.equal(a.expires-now,30*E.DAY);assert(a.events.length>=145&&a.events.length<=155);
for(const [i,x] of a.events.entries()){assert(x.due>now&&x.due<a.expires);assert.equal(x.prayer-x.due,5*E.MIN);assert(i===0||x.due>=a.events[i-1].due);assert(x.source==='solar')}
assert.equal(new Set(a.events.map(x=>x.id)).size,a.events.length);assert.equal(JSON.stringify(c),before);
assert.equal(P.build(now,{...c,alarm:false}).events.length,0);
assert.equal(P.build(now,c,'automatic',{at:now},false).enabled,false);
const auto=P.build(now,c,'automatic',{at:now-3600000},true);assert.equal(auto.expires-now,23*3600000);assert(auto.events.length>0&&auto.events.length<=6);
assert.equal(P.build(now,c,'automatic',{at:now-E.DAY},true).enabled,false);
const polar={...c,lat:90,lon:0,zone:'manual',tz:0};assert.equal(P.build(now,polar).events.length,0);const ref=P.build(now,{...polar,globalMode:'reference'});assert(ref.events.length>0&&ref.events.every(x=>x.source==='reference'));
const london=P.build(now,{...c,name:'London',lat:51.5,lon:-.12,zone:'Europe/London',tz:0});assert.notEqual(london.events[0].prayer,a.events[0].prayer);
const next=P.build(a.events[0].due,c);assert(!next.events.some(x=>x.id===a.events[0].id));
console.log(JSON.stringify({events:a.events.length,autoEvents:auto.events.length,regional:'PASS',utcLead:'PASS',expiry:'PASS',dedupe:'PASS',polar:'PASS',locationChange:'PASS'}));
