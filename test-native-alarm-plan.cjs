'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),P=require('./native-alarm-plan.js');
const now=Date.UTC(2026,11,28,3),c={...E.defaults,alarm:true,lead:5},before=JSON.stringify(c);
const a=P.build(now,c);assert.equal(a.enabled,true);assert.equal(a.expires-now,30*E.DAY);assert(a.events.length>=145&&a.events.length<=155);
for(const [i,x] of a.events.entries()){assert(x.due>now&&x.due<a.expires);assert.equal(x.prayer-x.due,5*E.MIN);assert.equal(x.kind,'pre');assert(i===0||x.due>=a.events[i-1].due);assert(x.source==='solar')}
assert.equal(new Set(a.events.map(x=>x.id)).size,a.events.length);assert.equal(JSON.stringify(c),before);
assert.equal(P.build(now,{...c,alarm:false}).events.length,0);
assert.equal(P.build(now,c,'automatic',{at:now},false).enabled,false);
const auto=P.build(now,c,'automatic',{at:now-3600000},true);assert.equal(auto.expires-now,23*3600000);assert(auto.events.length>0&&auto.events.length<=6);
assert.equal(P.build(now,c,'automatic',{at:now-E.DAY},true).enabled,false);
const polar={...c,lat:90,lon:0,zone:'manual',tz:0};assert.equal(P.build(now,polar).events.length,0);const ref=P.build(now,{...polar,globalMode:'reference'});assert(ref.events.length>0&&ref.events.every(x=>x.source==='reference'));
const london=P.build(now,{...c,name:'London',lat:51.5,lon:-.12,zone:'Europe/London',tz:0});assert.notEqual(london.events[0].prayer,a.events[0].prayer);
const next=P.build(a.events[0].due,c);assert(!next.events.some(x=>x.id===a.events[0].id));
console.log(JSON.stringify({events:a.events.length,autoEvents:auto.events.length,regional:'PASS',utcLead:'PASS',expiry:'PASS',dedupe:'PASS',polar:'PASS',locationChange:'PASS'}));

const fs=require('node:fs');
for(const file of ['index.html','sw.js','android/app/build.gradle','.github/workflows/android-build.yml','package.json'])assert(fs.readFileSync(file,'utf8').includes('native-alarm-plan.js'),file);
const app=fs.readFileSync('app.js','utf8');assert(app.includes('function checkAlarm(now){if(desktop||android)'));assert(app.includes('nativeVerifiedDeviceZone!==deviceZone()'));assert(app.includes('suspendNativeLocation();statusLocation'));
const manifest=fs.readFileSync('android/app/src/main/AndroidManifest.xml','utf8');assert(manifest.includes('SCHEDULE_EXACT_ALARM'));assert(manifest.includes('RECEIVE_BOOT_COMPLETED'));assert(manifest.includes('android:name=".PrayerAlarmReceiver" android:exported="false"'));
const java=fs.readFileSync('android/app/src/main/java/com/dlinkerartwork/ist/PrayerAlarms.java','utf8');assert(java.includes('setExactAndAllowWhileIdle'));assert(java.includes('AlarmManager.RTC_WAKEUP'));assert(!java.includes('setAndAllowWhileIdle('));assert(java.includes('staleZone(c,p)'));assert(java.includes('markFired(c,x.optString("id"))'));
console.log('Native asset and integration wiring checks PASS (not Android runtime tests)');
