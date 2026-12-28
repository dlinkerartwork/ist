'use strict';
const assert=require('node:assert/strict'),L=require('./location-engine.js'),E=require('./engine.js');
const c={...E.defaults},old=JSON.stringify(c),fix={lat:c.lat+.001,lon:c.lon+.001,accuracy:30,zone:c.zone,tz:c.tz,at:100};
assert.equal(L.normalize(null).mode,'manual');assert.equal(L.normalize({mode:'fixed'}).mode,'fixed');assert.equal(L.assess(c,null,fix,null).status,'unchanged');
const travel={...fix,lat:51.5,lon:-.12,zone:'Europe/London',tz:0};
const q=L.assess(c,null,travel,null);assert.equal(q.status,'update');assert.equal(E.validate(q.next).zone,'Europe/London');assert.equal(q.next.fajr,c.fajr);assert.equal(q.next.alarm,c.alarm);assert.equal(JSON.stringify(c),old);
assert.equal(L.assess(c,null,{...fix,accuracy:1500},null).status,'inaccurate');
assert.equal(L.assess({...c,timetable:{location:L.key(c)}},null,travel,null).status,'import-blocked');
assert.equal(L.assess(c,{method:'official',official:{location:L.key(c)}},travel,null).status,'import-blocked');
assert.equal(L.assess(c,null,{...fix,zone:'Asia/Tokyo'},null).status,'update');
assert(L.distance({lat:0,lon:179.999},{lat:0,lon:-179.999})<500);
let now=0,requests=[],results=[],statuses=[];const ctrl=L.controller({now:()=>now,request:(id,prompt)=>requests.push([id,prompt]),onResult:(x,p)=>results.push([x,p]),onStatus:(...x)=>statuses.push(x)});
assert(ctrl.start({force:true,prompt:true}));const id=ctrl.pending();assert(!ctrl.start());ctrl.cancel();assert(!ctrl.success(id,fix));assert(ctrl.start({force:true}));assert(ctrl.success(ctrl.pending(),fix));assert.equal(results.length,1);assert(!ctrl.start());now+=L.interval;assert(ctrl.start());assert(ctrl.failure(ctrl.pending(),'denied',true));now+=L.interval;assert(!ctrl.start());assert(ctrl.start({force:true,prompt:true}));assert(ctrl.success(ctrl.pending(),travel));
assert.equal(results.length,2);assert.equal(requests.at(-1)[1],true);assert(ctrl.start({manual:true}));assert(ctrl.isManual());ctrl.cancel();assert(!ctrl.isManual());
console.log(JSON.stringify({movement:'PASS',dateline:'PASS',accuracy:'PASS',zoneChange:'PASS',importGuards:'PASS',regionalPreserved:'PASS',staleCallback:'PASS',permissionDenial:'PASS',throttle:'PASS'}));

const network={...fix,source:'network'};assert.equal(L.normalize({mode:'automatic',last:network}).last.source,'network');assert(L.valid(network));assert(!L.valid({...network,accuracy:5000}));assert(L.valid({...network,accuracy:5000},100000));let choice;
const net=L.controller({request:(id,prompt,options)=>choice=options,onResult:()=>{},onStatus:()=>{}});net.start({manual:true,networkOnly:true,prompt:true});assert.equal(choice.networkOnly,true);assert.equal(choice.manual,true);
console.log('Network provenance, manual accuracy confirmation and auto limit PASS');
