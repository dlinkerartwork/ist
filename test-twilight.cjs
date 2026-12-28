'use strict';
const assert=require('node:assert/strict'),T=require('./research/twilight.cjs'),E=require('./engine.js');
const r=T.simulation();assert.equal(r.cycleDays,40);assert.equal(r.possibleCrossings,960);assert.equal(r.present+r.missing,960);
for(const x of r.rows){let dawn=Infinity,dusk=-Infinity;for(const a of x.rows){if(a.dawn!==null){assert(a.dawn<dawn);dawn=a.dawn;}if(a.dusk!==null){assert(a.dusk>dusk);dusk=a.dusk;}}}
assert(r.rows.filter(x=>x.site==='North pole').every(x=>x.rows.every(a=>a.dawn===null&&a.dusk===null)));
assert(r.crossEngineChecks>0);assert(r.meanCrossEngineSeconds<60); // cross-model sanity, not field accuracy
const d=Date.UTC(2026,11,21),c=T.cfg(T.SITES[0]),x=T.crossings(d,c),p=x.rows.find(x=>x.angle===18);
const fixture={kind:'synthetic',id:'synthetic-01',site:c.name,lat:c.lat,lon:c.lon,zone:c.zone,elevationM:0,cycleDate:'2026-12-21',utc:new Date(p.dawn).toISOString(),event:'fajr-sadiq',instrument:'synthetic fixture',method:'synthetic fixture',source:'simulation only',sky:'not measured',horizon:'not measured',moonCondition:'not measured',reviewer:'test only',quality:'accepted',uncertaintySeconds:30};
assert.throws(()=>T.evaluate([fixture]));
const ev=T.evaluate([fixture],{allowSynthetic:true});assert.equal(ev.groups.length,1);assert(ev.groups[0].angles.find(x=>x.angle===18).maeSeconds<.001);
assert.throws(()=>T.evaluate([fixture,fixture],{allowSynthetic:true}));assert.throws(()=>T.evaluate([{...fixture,utc:'2026-02-30T00:00:00Z'}],{allowSynthetic:true}));assert.throws(()=>T.evaluate([{...fixture,source:''}],{allowSynthetic:true}));assert.equal(T.evaluate([{...fixture,quality:'excluded'}],{allowSynthetic:true}).groups.length,0);assert.equal(T.evaluate([]).accepted,0);
const {rows,...summary}=r;
console.log(JSON.stringify({summary,examples:rows.filter(x=>['Semarang','Makkah','London','Tromso'].includes(x.site)&&x.cycleDate==='2026-06-21').map(x=>({site:x.site,deltaFajrMinutes:x.deltaFajrMinutes,deltaIshaMinutes:x.deltaIshaMinutes,angles:x.rows.map(a=>({angle:a.angle,dawn:a.dawn===null?null:new Date(a.dawn).toISOString(),dusk:a.dusk===null?null:new Date(a.dusk).toISOString()}))})),observationFixture:'synthetic only',realObservations:0}));
