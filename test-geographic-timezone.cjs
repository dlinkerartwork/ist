'use strict';
const assert=require('node:assert/strict'),G=require('./geographic-timezone.js'),L=require('./location-engine.js'),E=require('./engine.js'),fs=require('node:fs');
const t=Date.UTC(2026,5,21),winter=Date.UTC(2026,0,15);
const cases=[['Semarang',-6.97,110.42,'Asia/Jakarta',7],['Denpasar',-8.65,115.22,'Asia/Makassar',8],['London',51.5074,-.1278,'Europe/London',1],['New York',40.7128,-74.006,'America/New_York',-4],['Kathmandu',27.7172,85.324,'Asia/Kathmandu',5.75],['Kiritimati',1.872,-157.427,'Pacific/Kiritimati',14],['Apia',-13.83,-171.75,'Pacific/Apia',13],['Makkah',21.4225,39.8262,'Asia/Riyadh',3],['Sydney',-33.8688,151.2093,'Australia/Sydney',10]];
for(const [name,lat,lon,zone,tz] of cases){const g=G.resolve(lat,lon,30,t,zone);assert.equal(g.zone,zone,name);assert.equal(g.tz,tz);assert.equal(G.decision(g),'apply');assert.equal(E.offset(t,{zone,tz}),tz)}
assert.equal(G.offset(winter,'Europe/London'),0);assert.equal(G.offset(winter,'America/New_York'),-5);assert.equal(G.offset(winter,'Australia/Sydney'),11);
assert.equal(G.offset(Date.UTC(2026,2,8,6,59),'America/New_York'),-5);assert.equal(G.offset(Date.UTC(2026,2,8,7),'America/New_York'),-4);
const j=G.resolve(-2.53,140.72,30,t,'Asia/Jayapura');assert.equal(j.zone,'Pacific/Port_Moresby');assert.equal(j.deviceOffset,9);assert.equal(j.tz,10);assert.equal(G.decision(j),'confirm');assert(j.knownWarning);assert.equal(G.decision(G.resolve(-2.53,140.72,30,t,'Pacific/Port_Moresby')),'confirm');
const mismatch=G.resolve(51.5074,-.1278,30,t,'Asia/Jakarta');assert(mismatch.conflict);assert.equal(G.decision(mismatch),'confirm');assert.equal(G.decision(mismatch,mismatch.zone),'apply');
const equalToday=G.resolve(51.5074,-.1278,30,winter,'Etc/UTC');assert.equal(equalToday.tz,equalToday.deviceOffset);assert(equalToday.conflict);
assert.equal(G.decision({...mismatch,supported:false}),'unsupported');assert.equal(G.decision({...mismatch,ambiguous:true},mismatch.zone),'confirm');
assert.equal(G.resolve(-6.97,110.42,30,t,'Asia/Jakarta').place.name,'Semarang');assert.equal(G.resolve(0,-140,30,t,'Etc/GMT+9').place,null);
assert.throws(()=>G.resolve(91,0,30,t,'Asia/Jakarta'));assert.throws(()=>G.resolve(0,181,30,t,'Asia/Jakarta'));
const k=G.resolve(1.872,-157.427,30,t,'Pacific/Kiritimati');assert.notEqual(E.day(Date.UTC(2026,5,21,12),{zone:k.zone,tz:k.tz}),E.day(Date.UTC(2026,5,21,12),{zone:'Etc/GMT+12',tz:-12}));
for(const file of ['index.html','sw.js','android/app/build.gradle','.github/workflows/android-build.yml','package.json'])for(const asset of ['geographic-timezone.js','vendor/tz-lookup.js','vendor/geographic-places.js'])assert(fs.readFileSync(file,'utf8').includes(asset),file+' '+asset);
console.log(JSON.stringify({cityFixtures:cases.length,dst:'PASS',offsetConflict:'PASS',jayapuraKnownMismatch:'GUARDED',sameOffsetDifferentDST:'PASS',dateline:'PASS',nearestPlace:'PASS',oceanNoCity:'PASS',invalidCoordinates:'PASS',assetLists:'PASS'}));

// Exercise the actual location section of app.js with a minimal DOM and
// fake GPS provider; no permission prompt, no real device data.
const source=fs.readFileSync('app.js','utf8'),section=source.slice(source.indexOf('const L=ISTLocation,GEO='),source.indexOf('\nrender();if(android)android.ready'));
assert(section.startsWith('const L=ISTLocation')&&section.includes('confirmGeo'));
const els={},$=id=>els[id]??(els[id]={hidden:false,open:false,textContent:'',value:'',addEventListener(){}}),storage={},doc={hidden:false,addEventListener(){}},win={ISTGeographic:G,addEventListener(){}};
const localStorage={getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=v}};
let gps=null,saves=0;
const harness=new Function('ISTLocation','window','document','$','localStorage','navigator','setInterval','E','desktop','android','save','reset','alarmUI','referenceUI','Intl',
'let cfg={...E.defaults},worshipCfg={method:"umalqura"};\n'+section+'\nreturn {getCfg:()=>cfg,pending:()=>geoPending,clearGeo,locationController,receiveLocation};');
const fakeIntl={DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:'Asia/Jakarta'})})};
const h=harness(L,win,doc,$,localStorage,{geolocation:{getCurrentPosition:(ok,err)=>{gps={ok,err}}}},()=>{},E,null,null,()=>saves++,()=>{},()=>{},()=>{},fakeIntl);
$('autoLocation').onclick();assert(gps);const original=JSON.stringify(h.getCfg());
gps.ok({coords:{latitude:51.5074,longitude:-.1278,accuracy:30}});
assert(h.pending());assert.equal(JSON.stringify(h.getCfg()),original);assert.equal(saves,0);assert(!$('geoChoice').hidden);
$('geoAccept').onclick();assert.equal(h.getCfg().zone,'Europe/London');assert.equal(saves,1);assert($('geoChoice').hidden);
$('refreshLocation').onclick();gps.ok({coords:{latitude:-2.53,longitude:140.72,accuracy:30}});assert(h.pending());const london=JSON.stringify(h.getCfg());
h.pending().device.at=Date.now()-6*60000;$('geoAccept').onclick();assert.equal(JSON.stringify(h.getCfg()),london);assert.equal(saves,1);
$('refreshLocation').onclick();gps.ok({coords:{latitude:-2.53,longitude:140.72,accuracy:30}});assert(h.pending());$('autoLocation').onclick();$('geoAccept').onclick();assert.equal(JSON.stringify(h.getCfg()),london);assert.equal(saves,1);
console.log('Geographic UI confirmation, expiry and mode isolation PASS');
