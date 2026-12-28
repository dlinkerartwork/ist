'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),S=require('./ist-sdk.js'),fs=require('node:fs');
const c={...E.defaults,alarm:true},now=Date.UTC(2026,11,28,4),d=E.day(now,c),old=JSON.stringify(c);
const s=S.snapshot(now,c);assert.equal(s.schema,'ist.regional.snapshot.v1');assert.equal(s.mode,'regional');assert.equal(s.alarmScheduling,false);assert.equal(s.official,false);assert(!('location' in s));assert.equal(s.expiresAt,now+2*3600000);assert(s.clock);
const prayer=E.schedule(d,c).times[1];assert(s.events.some(x=>x.slot===1&&x.at===prayer));assert.equal(S.next(s,now).at,s.events[0].at);
assert.equal(S.next(s,s.expiresAt),null);assert.equal(S.next(s,now-1),null);assert.equal(S.snapshot(now,c,{expires:now}).events.length,0);
assert.deepEqual(S.snapshot(now,c,{includeLocation:true}).location,{name:c.name,lat:c.lat,lon:c.lon});
assert.throws(()=>S.snapshot(now,{}));assert.throws(()=>S.snapshot(now,c,{expires:now+7200001}));assert.equal(JSON.stringify(c),old);
const pole=S.snapshot(now,{...c,lat:90,lon:0,zone:'manual',tz:0});assert.equal(pole.clock,null);assert.equal(pole.events.length,0);assert(pole.unavailable.length);
const ref=S.snapshot(now,{...c,lat:90,lon:0,zone:'manual',tz:0,globalMode:'reference'});assert(ref.clock);assert(ref.events.every(x=>x.source==='reference'));
for(const file of ['index.html','sw.js','android/app/build.gradle','.github/workflows/android-build.yml','package.json','travel-worker.html'])assert(fs.readFileSync(file,'utf8').includes('ist-sdk.js'),file);
console.log(JSON.stringify({sdk:'PASS',regionalParity:'PASS',privacy:'PASS',expiry:'PASS',polar:'PASS',assets:'PASS',events:s.events.length}));

const w=S.widgetSnapshot(now,c);assert.equal(w.schema,'ist.widget.clock.v1');assert(w.expiresAt>now+2*3600000);assert(w.anchors[0].at<=now);assert(w.anchors.at(-1).at>=w.expiresAt);assert(!('location' in w));assert.equal(w.alarmScheduling,false);
const model=E.anchors(d,c);
for(const [i,l] of w.anchors.entries()){const r=w.anchors[i+1];if(!r)break;const t=Math.max(now,l.at)+Math.floor((Math.min(w.expiresAt,r.at)-Math.max(now,l.at))/2);if(t>=w.expiresAt)continue;const m=l.m+(t-l.at)*(r.m-l.m)/(r.at-l.at);assert.equal(E.fmt(m),E.fmt(E.state(t,model).ist));assert.equal(r.name,E.state(t,model).next.name)}
const auto=S.widgetSnapshot(now,c,{expires:now+120000});assert.equal(auto.expiresAt,now+120000);assert(auto.anchors.at(-1).at>=auto.expiresAt);
assert.throws(()=>S.widgetSnapshot(now,c,{expires:now}));assert.throws(()=>S.widgetSnapshot(now,{...c,lat:90,lon:0,zone:'manual',tz:0}));
console.log('Widget segment interpolation, actual next anchor, fixed/automatic horizons and unavailable clock PASS');
