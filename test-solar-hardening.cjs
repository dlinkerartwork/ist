'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),T=require('./research/twilight.cjs'),R=require('./research/hisab-validation.cjs');
const D=E.DAY,M=E.MIN;
const polar=T.cfg(T.SITES.find(x=>x[0]==='Tromso')),d=Date.UTC(2026,0,18),raw=E.rawDay(d,polar);
assert(raw.noonAltitude<0);assert.equal(raw.asrStatus,'no-geometric-noon-shadow');assert(!Number.isFinite(raw.times[2]));
for(const mode of ['strict','angle','seventh'])assert.throws(()=>E.schedule(d,{...polar,globalMode:mode}));
const ref=E.schedule(d,{...polar,globalMode:'reference'});assert(ref.source.every(x=>x==='reference'));assert(ref.times[2]>ref.times[1]);
const sites=T.SITES;let valid=0,missing=0,maxResidual=0,maxRounding=0,rawShort=0;let minInterval=Infinity;
for(const site of sites){const c=T.cfg(site);for(let n=0;n<365;n++)for(const asr of [1,2]){
 const day=Date.UTC(2026,0,1)+n*D,r=E.rawDay(day,{...c,asr}),t=r.times[2],noon=r.times[1];
 if(!Number.isFinite(t)){missing++;continue}
 valid++;assert(r.noonAltitude>0&&r.asrTarget>0&&t>noon&&t<noon+D/2);
 const error=Math.abs(E.geometricAltitude(t,c)-r.asrTarget);assert(error<.0001,'Asr altitude residual '+site[0]+' '+new Date(day).toISOString()+' '+error);
 maxResidual=Math.max(error,maxResidual);const round=Math.ceil(t/M)*M-t;assert(round>=0&&round<M);maxRounding=Math.max(maxRounding,round/1000);minInterval=Math.min(minInterval,(t-noon)/1000);if(t-noon<M)rawShort++;
 }}
assert.equal(valid+missing,7300);
const g=R.geometry();assert(g.maxNormalShadowResidual<.1);assert(!g.extreme.available);
const normal=E.anchors(Date.UTC(2026,5,21),E.defaults);for(let i=0;i<5;i++)assert.equal(E.state(normal.today.times[i],normal).ist,E.fixed[i]);
console.log(JSON.stringify({cases:valid+missing,valid,missing,maxModelAltitudeResidualDeg:maxResidual,maxCeilRoundingSeconds:maxRounding,minAsrAfterTransitSeconds:minInterval,rawIntervalsUnderMinute:rawShort,tromsoNoonAltitude:raw.noonAltitude,asrStatus:raw.asrStatus,explicitReference:'PASS',strictNoFallback:'PASS',crossEngineSeasonalCases:g.available,crossEngineMaxShadowResidual:g.maxNormalShadowResidual,anchors:'PASS'}));
