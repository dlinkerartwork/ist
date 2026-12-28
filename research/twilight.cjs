'use strict';
const E=require('../engine.js'),A=require('../vendor/astronomy.min.js');
const ANGLES=Object.freeze([6,12,13,14,15,16,17,18,18.5,19,20,21]),D=E.DAY,M=E.MIN;
const SITES=[
 ['Semarang',-6.9667,110.4167,'Asia/Jakarta',7],['Bosscha',-6.824,107.617,'Asia/Jakarta',7],['Kupang',-10.18,123.6,'Asia/Makassar',8],
 ['Kuala Lumpur',3.139,101.687,'Asia/Kuala_Lumpur',8],['Makkah',21.4225,39.8262,'Asia/Riyadh',3],['Cairo',30.044,31.236,'Africa/Cairo',2],
 ['London',51.5074,-.1278,'Europe/London',0],['Tromso',69.6492,18.9553,'Europe/Oslo',1],['Sydney',-33.8688,151.2093,'Australia/Sydney',10],['North pole',90,0,'manual',0]];
function cfg(site){const [name,lat,lon,zone,tz]=site;return E.validate({...E.defaults,name,lat,lon,zone,tz,profile:'custom',margin:0,offsets:[0,0,0,0,0],ishaInterval:0,globalMode:'strict',fajr:18,isha:18})}
const finite=t=>Number.isFinite(t)?t:null;
function date(s){if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s))throw Error('cycleDate must be YYYY-MM-DD');const d=Date.parse(s+'T00:00:00Z');if(!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==s||d<Date.UTC(1901,0,1)||d>=Date.UTC(2100,0,1))throw Error('Invalid cycleDate');return d}
function crossings(d,c){
 const raw=E.rawDay(d,c),noon=raw.times[1];if(E.day(noon,c)!==d)throw Error('No transit on cycle date');
 return {noon,rise:finite(raw.rise),set:finite(raw.times[3]),rows:ANGLES.map(angle=>{const a=E.rawDay(d,{...c,fajr:angle,isha:angle,ishaInterval:0});return {angle,dawn:finite(a.times[0]),dusk:finite(a.times[4])}})};
}
function sunAltitude(t,c,elevation=0){const obs=new A.Observer(c.lat,c.lon,elevation),at=new Date(t),eq=A.Equator(A.Body.Sun,at,obs,true,true);return A.Horizon(at,obs,eq.ra,eq.dec).altitude}
function checkCrossing(t,c,angle,direction){
 if(t===null)return null;
 const obs=new A.Observer(c.lat,c.lon,0);
 const r=A.SearchAltitude(A.Body.Sun,obs,direction,new Date(t-90*M),180*M/D,-angle);
 return r?{seconds:(r.date.getTime()-t)/1000,altitudeError:sunAltitude(t,c)+angle}:null;
}
function simulation(){
 const result=[];
 for(const site of SITES){const c=cfg(site);for(const [m,n] of [[2,20],[5,21],[8,22],[11,21]]){
  const d=Date.UTC(2026,m,n),a=crossings(d,c),rows=a.rows.map(r=>({...r,dawnCheck:checkCrossing(r.dawn,c,r.angle,+1),duskCheck:checkCrossing(r.dusk,c,r.angle,-1)}));
  const x=rows.find(x=>x.angle===18),y=rows.find(x=>x.angle===20);
  result.push({site:c.name,cycleDate:new Date(d).toISOString().slice(0,10),...a,rows,deltaFajrMinutes:x.dawn!==null&&y.dawn!==null?(x.dawn-y.dawn)/M:null,deltaIshaMinutes:x.dusk!==null&&y.dusk!==null?(y.dusk-x.dusk)/M:null});
 }}
 const checks=result.flatMap(x=>x.rows.flatMap(r=>[r.dawnCheck,r.duskCheck])).filter(Boolean),present=result.flatMap(x=>x.rows.flatMap(r=>[r.dawn,r.dusk])).filter(t=>t!==null).length;
 return {kind:'simulation-not-observation',angles:ANGLES,sites:SITES.length,cycleDays:result.length,possibleCrossings:result.length*ANGLES.length*2,present,missing:result.length*ANGLES.length*2-present,crossEngineChecks:checks.length,crossEngineNotFound:present-checks.length,maxCrossEngineSeconds:Math.max(...checks.map(x=>Math.abs(x.seconds))),meanCrossEngineSeconds:checks.reduce((s,x)=>s+Math.abs(x.seconds),0)/checks.length,rows:result};
}
// Real records are deliberately not generated. Each observation is an independently
// attributable detection, not a timetable prediction or a computed angle.
const events=['fajr-sadiq','red-shafaq-end','white-shafaq-end','photometric-dawn','photometric-dusk'];
function validateObservation(o){
 if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Observation object required');
 const required=['id','site','zone','cycleDate','utc','event','instrument','method','source','sky','horizon','reviewer','quality','moonCondition'];
 for(const key of required)if(typeof o[key]!=='string'||!o[key].trim()||o[key].length>500)throw Error('Missing/invalid '+key);
 if(!['field','synthetic'].includes(o.kind)||!events.includes(o.event)||!['accepted','excluded','unreviewed'].includes(o.quality))throw Error('Invalid event/kind/quality');
 if(!Number.isFinite(o.lat)||Math.abs(o.lat)>90||!Number.isFinite(o.lon)||Math.abs(o.lon)>180||!Number.isFinite(o.elevationM)||o.elevationM< -500||o.elevationM>9000||!Number.isFinite(o.uncertaintySeconds)||o.uncertaintySeconds<1||o.uncertaintySeconds>3600)throw Error('Invalid coordinates/elevation/uncertainty');
 if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(o.utc))throw Error('UTC instant required');
 const t=Date.parse(o.utc),d=date(o.cycleDate);
 if(!Number.isFinite(t)||new Date(t).toISOString()!==o.utc.replace(/Z$/,o.utc.includes('.')?'Z':'.000Z'))throw Error('Invalid UTC instant');
 const c=cfg([o.site,o.lat,o.lon,o.zone,o.tz??0]),cross=crossings(d,c),dawn=o.event==='fajr-sadiq'||o.event==='photometric-dawn';
 if(dawn?(t>=cross.noon||t<cross.noon-D/2):(t<=cross.noon||t>cross.noon+D/2))throw Error('Observation outside requested dawn/dusk cycle');
 return {o,t,c,cross,dawn};
}
function evaluate(records,{allowSynthetic=false}={}){
 if(!Array.isArray(records)||records.length>100000)throw Error('Array of <=100000 observations required');
 const ids=new Set(),rows=[];
 for(const rec of records){const {o,t,c,cross,dawn}=validateObservation(rec);if(ids.has(o.id))throw Error('Duplicate observation ID');ids.add(o.id);
 if(o.kind==='synthetic'&&!allowSynthetic)throw Error('Synthetic records forbidden in field evaluation');
 const altitude=sunAltitude(t,c,o.elevationM),bounds=[sunAltitude(t-o.uncertaintySeconds*1000,c,o.elevationM),sunAltitude(t+o.uncertaintySeconds*1000,c,o.elevationM),altitude];
 rows.push({id:o.id,site:o.site,event:o.event,kind:o.kind,quality:o.quality,source:o.source,method:o.method,utc:o.utc,altitude,altitudeBounds:[Math.min(...bounds),Math.max(...bounds)],errors:cross.rows.map(r=>{const p=dawn?r.dawn:r.dusk;return {angle:r.angle,errorSeconds:p===null?null:(p-t)/1000}})});
 }
 const groups={};
 for(const r of rows.filter(r=>r.quality==='accepted')){
 const key=JSON.stringify([r.kind,r.site,r.event,r.method]);(groups[key]??=[]).push(r);
 }
 const stats=Object.entries(groups).map(([group,rs])=>({group:JSON.parse(group),n:rs.length,angles:ANGLES.map(angle=>{const xs=rs.map(r=>r.errors.find(x=>x.angle===angle).errorSeconds).filter(x=>x!==null);return {angle,n:xs.length,missing:rs.length-xs.length,biasSeconds:xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null,maeSeconds:xs.length?xs.reduce((a,b)=>a+Math.abs(b),0)/xs.length:null}})}));
 return {kind:'observation-comparison-not-policy',records:rows.length,accepted:rows.filter(r=>r.quality==='accepted').length,groups:stats,rows};
}
if(require.main===module){const fs=require('node:fs'),[mode,input,output]=process.argv.slice(2);if(mode==='simulate')fs.writeFileSync(input||'twilight-simulation.json',JSON.stringify(simulation(),null,2)+'\n');else if(mode==='evaluate'&&input&&output)fs.writeFileSync(output,JSON.stringify(evaluate(JSON.parse(fs.readFileSync(input,'utf8'))),null,2)+'\n');else throw Error('Usage: simulate [output.json] | evaluate input.json output.json');}
module.exports={ANGLES,SITES,cfg,crossings,sunAltitude,checkCrossing,simulation,validateObservation,evaluate};
