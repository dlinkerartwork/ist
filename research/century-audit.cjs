'use strict';
const E=require('../engine.js'),assert=require('node:assert/strict');
const sites=[...E.cities,...require('./century-sites.json')],D=E.DAY,M=E.MIN;
const errors=['Fenomena Matahari tidak lengkap','Jadwal tidak valid','Urutan salat tidak valid','Urutan jangkar IST tambahan tidak valid','Jadwal referensi tidak valid','Terbit, Asar atau terbenam tidak tersedia','Malam sebelum Subuh tidak valid','Malam setelah Magrib tidak valid','Hasil estimasi tidak berurutan'];
const inc=(o,k)=>o[k]=(o[k]||0)+1,iso=t=>new Date(t).toISOString().slice(0,10);
function reject(e){const k=errors.find(x=>String(e.message).startsWith(x));if(!k)throw e;return k}
function result(){return {scheduleValid:0,scheduleUnavailable:0,scheduleErrors:{},clockValid:0,clockUnavailable:0,clockErrors:{},estimatedSchedules:0,mandatoryAnchors:0,optionalAnchors:0,missingOptional:{},segments:0,continuityChecks:0,continuityMismatches:0,minRate:null,maxRate:null,extremeCycles:0,fastSegments:0,slowSegments:0,maxRateWitness:null}}
function checkClock(d,c,days,s,examples,prev){
 if(days.some(x=>!x.ok)){s.clockUnavailable++;inc(s.clockErrors,'adjacent or current schedule unavailable');return null}
 let a;try{a=E.anchorsFromDays(d,c,days.map(x=>x.value))}catch(e){s.clockUnavailable++;inc(s.clockErrors,reject(e));return null}
 s.clockValid++;
 for(let i=0;i<5;i++){assert.equal(E.state(a.today.times[i],a).ist,E.fixed[i]);s.mandatoryAnchors++}
 for(const x of a.additional){if(x.available){assert.equal(E.state(x.t,a).ist,E.extraFixed[x.id]);s.optionalAnchors++}else inc(s.missingOptional,x.id)}
 let extreme=false;
 for(let i=1;i<a.clock.length;i++){
  const l=a.clock[i-1],r=a.clock[i];assert(l.t<r.t&&l.m<r.m);
  const mid=l.t+(r.t-l.t)/2,v=E.state(mid,a),expected=l.m+(mid-l.t)/(r.t-l.t)*(r.m-l.m);
  const tol=1e-7+Number.EPSILON*Math.max(Math.abs(l.t),Math.abs(r.t))*(r.m-l.m)/(r.t-l.t);
  assert(Number.isFinite(v.rate)&&v.rate>0&&Math.abs(v.ist-expected)<1e-7&&Math.abs(v.ist-(l.m+r.m)/2)<=tol,'Interpolation '+c.name+' '+iso(d)+' '+JSON.stringify({l,r,mid,ist:v.ist,expected,tol}));
  s.segments++;s.minRate=s.minRate===null?v.rate:Math.min(s.minRate,v.rate);
  if(s.maxRate===null||v.rate>s.maxRate){s.maxRate=v.rate;s.maxRateWitness={site:c.name,date:iso(d),from:l.name,to:r.name,fromUtc:new Date(l.t).toISOString(),toUtc:new Date(r.t).toISOString(),rate:v.rate}}
  // Count each cycle's Fajr-to-next-Fajr segments only once.
  if(l.m>=240&&l.m<1680){if(v.rate>E.stabilityBounds.max){s.fastSegments++;extreme=true}if(v.rate<E.stabilityBounds.min){s.slowSegments++;extreme=true}}
 }
 if(extreme)s.extremeCycles++;
 if(prev){const left=a.days[0].times[4],right=a.today.times[0];
 for(const t of [left,left+(right-left)*.25,left+(right-left)*.5,left+(right-left)*.75,right]){s.continuityChecks++;if(Math.abs(E.state(t,prev).ist-E.state(t,a).ist-1440)>1e-7){s.continuityMismatches++;if(examples.length<12)examples.push({date:iso(d),type:'continuity',utc:new Date(t).toISOString()})}}}
 return a;
}
const candidateSpec=require('./uhs-candidate.json');
function policy(id='legacy'){
 if(id==='legacy')return {fajr:18,comparisonFajr:20,isha:18,asr:1,margin:0,referenceLat:45};
 if(id==='C1'){if(candidateSpec.id!=='IST-UHS-C1'||candidateSpec.productionEnabled!==false)throw Error('Unexpected candidate status');const {fajr,isha,asr,margin,referenceLat,ishaInterval,offsets}=candidateSpec.candidate;return {id:candidateSpec.id,fajr,comparisonFajr:20,isha,asr,margin,referenceLat,ishaInterval,offsets:offsets.slice()}}
 throw Error('Unknown audit policy');
}
function auditSite(site,first,last,p=policy()){
 const [name,lat,lon,zone,tz]=site,c=E.validate({...E.defaults,name,lat,lon,zone,tz,fajr:p.fajr,isha:p.isha,asr:p.asr,margin:p.margin,offsets:p.offsets||[0,0,0,0,0],ishaInterval:p.ishaInterval??0,profile:'custom',timetable:null});
 const configs={strict:{...c,globalMode:'strict'},reference:{...c,globalMode:'reference',referenceLat:p.referenceLat}};
 const r={name,lat,lon,zone,tz,first:iso(first),lastExclusive:iso(last),days:0,rawMissing:{},rawOrderInvalid:0,rawComplete:0,offsetChanges:0,civilDateMissing:0,strict:result(),reference:result(),fajrComparison:{pairs:0,min:null,max:null,sum:0,unavailable:0},examples:[]};
 function get(d,cfg){try{return {ok:true,value:E.schedule(d,cfg)}}catch(e){return {ok:false,error:reject(e)}}}
 let windows={},prev={},priorOffset=E.offset(first-D+12*3600000,c);
 for(const [k,cfg] of Object.entries(configs))windows[k]=[get(first-D,cfg),get(first,cfg),get(first+D,cfg)];
 for(let d=first;d<last;d+=D){
  r.days++;
  const raw=E.rawDay(d,c),values=[raw.times[0],raw.rise,...raw.times.slice(1)],labels=['fajr','sunrise','dhuhr','asr','maghrib','isha'];
  for(let i=0;i<values.length;i++)if(!Number.isFinite(values[i]))inc(r.rawMissing,labels[i]);
  if(values.every(Number.isFinite)){r.rawComplete++;if(values.some((x,i)=>i&&x<=values[i-1]))r.rawOrderInvalid++}
  const off=E.offset(d+12*3600000,c);if(off!==priorOffset)r.offsetChanges++;priorOffset=off;
  if(E.day(d+12*3600000-off*3600000,c)!==d)r.civilDateMissing++;
  for(const [k,cfg] of Object.entries(configs)){
   const w=windows[k],s=r[k],current=w[1];
   if(current.ok){s.scheduleValid++;if(current.value.source.some(x=>x!=='solar'))s.estimatedSchedules++}else{s.scheduleUnavailable++;inc(s.scheduleErrors,current.error);if(r.examples.length<12)r.examples.push({date:iso(d),type:k,reason:current.error})}
   prev[k]=checkClock(d,cfg,w,s,r.examples,prev[k]);
   if(d+D<last)windows[k]=[w[1],w[2],get(d+2*D,cfg)];
   if(k==='strict'){
    const other=current.ok?get(d,{...cfg,fajr:p.comparisonFajr}):null;
    if(other?.ok){const diff=(current.value.times[0]-other.value.times[0])/M;assert(diff>=0);const x=r.fajrComparison;x.pairs++;x.sum+=diff;x.min=x.min===null?diff:Math.min(x.min,diff);x.max=x.max===null?diff:Math.max(x.max,diff)}else r.fajrComparison.unavailable++;
   }
  }
 }
 for(const k of Object.keys(configs)){const s=r[k];assert.equal(s.scheduleValid+s.scheduleUnavailable,r.days);assert.equal(s.clockValid+s.clockUnavailable,r.days);assert.equal(s.mandatoryAnchors,s.clockValid*5);assert.equal(s.optionalAnchors+Object.values(s.missingOptional).reduce((a,b)=>a+b,0),s.clockValid*5)}
 assert.equal(r.fajrComparison.pairs+r.fajrComparison.unavailable,r.days);return r;
}
function audit({startYear=2000,endYear=2100,shard=0,shards=1,from=null,to=null,siteList=sites,policyId='legacy'}={}){
 assert(Number.isInteger(shard)&&Number.isInteger(shards)&&shards>0&&shard>=0&&shard<shards);
 const first=from??Date.UTC(startYear,0,1),last=to??Date.UTC(endYear,0,1);
 assert(Number.isFinite(first)&&Number.isFinite(last)&&first<last&&(last-first)%D===0);
 const p=policy(policyId);return {schema:1,shard,shards,first:iso(first),lastExclusive:iso(last),policy:p,sites:siteList.filter((_,i)=>i%shards===shard).map(s=>auditSite(s,first,last,p))};
}
if(require.main===module){
 const fs=require('node:fs'),args=process.argv.slice(2),get=(k,v)=>{const i=args.indexOf(k);return i<0?v:args[i+1]};
 const shard=Number(get('--shard','0')),shards=Number(get('--shards','1')),startYear=Number(get('--start','2000')),endYear=Number(get('--end','2100'));
 const out=get('--out','century-report.json'),report=audit({shard,shards,startYear,endYear,policyId:get('--policy','legacy')});
 report.runtime={node:process.version,icu:process.versions.icu,tz:process.versions.tz};
 fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({shard,shards,sites:report.sites.length,days:report.sites.reduce((n,s)=>n+s.days,0),out}));
}
module.exports={audit,auditSite,sites,policy};
