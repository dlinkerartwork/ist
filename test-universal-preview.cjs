'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),E=require('./engine.js'),C=require('./research/uhc-candidate.cjs'),R=require('./research/universal-contract.cjs'),rows=require('./research/universal-preview-rows.json').rows;
global.Engine=E;require('./universal-preview.js');const P=global.ISTUniversalPreview,U=require('./universal-ui.js'),table=C.build(rows);
assert.equal(P.coverage.closedMonths,26);assert.equal(P.coverage.first,'2026-01-20');assert.equal(P.coverage.lastExclusive,'2028-02-26');assert(!P.gate().allowed);
const t=Date.UTC(2026,11,28,3),regional={...E.defaults,fajr:20,alarm:true},before=JSON.stringify(regional),x=P.snapshot(t,regional,'strict');
assert.deepEqual(x,R.snapshot(t,regional,table,'strict'));assert.equal(x.hijri.date.month,7);assert.equal(x.hijri.date.day,19);assert.equal(x.solar.status,'available');assert(!x.alarmScheduling);assert.equal(P.lookup('2028-02-26'),null);
const q=U.comparison(t,regional,x);assert.equal(q.rows.length,5);assert(q.rows[0].delta>0);assert.equal(JSON.stringify(regional),before);
assert.equal(U.parseUTC('2026-12-28T03:00:00'),t);assert.throws(()=>U.parseUTC('2026-02-30T03:00'));assert.throws(()=>U.parseUTC('2026-12-28T03:00Z'));
const pole={name:'North pole',lat:90,lon:0,zone:'manual',tz:0};assert.equal(P.snapshot(t,pole,'strict').solar.status,'unavailable');const ref=P.snapshot(t,pole,'reference');assert.equal(ref.solar.status,'available');assert.equal(ref.hijri.status,'unavailable');assert(ref.solar.prayers.every(x=>x.source==='reference'));
assert.equal(P.snapshot(Date.UTC(2030,0,1),regional,'strict').hijri.status,'unavailable');
function el(){return {value:'',textContent:'',hidden:false,children:[],append(c){this.children.push(c)},replaceChildren(...c){this.children=c},setAttribute(k,v){this[k]=v}}}
const dom={},doc={getElementById:id=>dom[id]??(dom[id]=el()),createElement:()=>el()};doc.getElementById('uMode').value='strict';
const ui=U.mount(()=>regional,doc);ui.tick(t,true);assert.equal(dom.uCompare.children.length,5);assert(dom.uHijri.textContent.includes('Rajab'));assert(dom.uError.hidden);
dom.uInstant.value='2026-02-30T03:00';dom.uApply.onclick();assert(!dom.uError.hidden);assert.equal(dom.uCompare.children.length,0);
dom.uInstant.value='2026-12-28T03:00:00';dom.uApply.onclick();assert(dom.uError.hidden);assert.equal(dom.uCompare.children.length,5);assert.equal(JSON.stringify(regional),before);
for(const file of ['index.html','sw.js','android/app/build.gradle','.github/workflows/android-build.yml','package.json'])for(const asset of ['universal-preview.js','universal-ui.js'])assert(fs.readFileSync(file,'utf8').includes(asset),file+' '+asset);
console.log(JSON.stringify({coverage:P.coverage,parity:'PASS',currentCandidate:x.hijri.date,comparison:'PASS',strictAndReference:'PASS',invalidUTC:'PASS',uiFixture:'PASS',assetLists:'PASS',regionalUnchanged:'PASS'}));
