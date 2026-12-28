'use strict';
const E=require('../engine.js'),T=require('./twilight.cjs'),data=require('./evidence/rohmah-2016-table1.json'),catalog=require('./evidence/catalog.json');
const candidates=[15,16,17,18,18.5,19,20,21],D=E.DAY,M=E.MIN;
function dms(s){if(typeof s!=='string'||!/^\d{1,2}:\d\d:\d\d(?:\.\d+)?$/.test(s))throw Error('Invalid DMS');const [d,m,x]=s.split(':').map(Number);if(d>90||m>=60||x>=60||d===90&&(m||x))throw Error('Invalid DMS');return d+m/60+x/3600}
const mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
function median(x){const a=x.slice().sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2}
function summarize(dataset=data){
 if(dataset.kind!=='published-derived-angle-table')throw Error('Expected derived-angle table, not field records');
 const seen=new Set(),valid=[],excluded=[];
 for(const r of dataset.rows){if(seen.has(r.row))throw Error('Duplicate row');seen.add(r.row);if(!/^\d{4}-\d\d-\d\d$/.test(r.date)||new Date(Date.parse(r.date+'T00:00:00Z')).toISOString().slice(0,10)!==r.date)throw Error('Invalid date');
 if(r.status==='cloud-obscured'){if(r.depressionDms!==null||r.localTime!==null)throw Error('Cloud exclusion contains result');excluded.push(r);continue}
 if(r.status!=='reported-detection'||!/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(r.localTime))throw Error('Invalid detection');
 valid.push({...r,depression:dms(r.depressionDms)});}
 if(!valid.length)throw Error('No detections');
 const x=valid.map(r=>r.depression),sites=[...new Set(valid.map(r=>r.site))],groups=sites.map(site=>{const v=valid.filter(r=>r.site===site).map(r=>r.depression);return {site,n:v.length,mean:mean(v),min:Math.min(...v),max:Math.max(...v)}});
 const score=angle=>{const errors=x.map(v=>angle-v);return {angle,maeDegrees:mean(errors.map(Math.abs)),rmseDegrees:Math.sqrt(mean(errors.map(v=>v*v))),biasDegrees:mean(errors),earlierCount:errors.filter(v=>v>0).length,laterCount:errors.filter(v=>v<0).length,exact:errors.filter(v=>v===0).length,siteBalancedMAE:mean(sites.map(site=>mean(valid.filter(r=>r.site===site).map(r=>Math.abs(angle-r.depression)))))}};
 return {kind:'published-angle-audit-not-field-validation',source:dataset.doi,rows:dataset.rows.length,n:x.length,excluded:excluded.length,mean:mean(x),median:median(x),min:Math.min(...x),max:Math.max(...x),reportedMean:dms(dataset.reportedMeanDms),groups,candidates:candidates.map(score),fieldRecordsAccepted:0};
}
function asrCase(d,c,k){
 const raw=E.rawDay(d,{...c,asr:k}),noon=raw.times[1],asr=raw.times[2],h=T.sunAltitude(noon,c);
 const detail={noonAltitude:h,noonUtc:new Date(noon).toISOString(),rawUtc:Number.isFinite(asr)?new Date(asr).toISOString():null,rawIntervalSeconds:Number.isFinite(asr)?(asr-noon)/1000:null,roundedIntervalSeconds:Number.isFinite(asr)?(Math.ceil(asr/M)-Math.ceil(noon/M))*60:null,asrAltitude:Number.isFinite(asr)?T.sunAltitude(asr,c):null};
 if(!Number.isFinite(asr))return {available:false,reason:'raw Asr unavailable',...detail};
 if(h<=0||detail.asrAltitude<=0)return {available:false,reason:'geometric shadow criterion undefined below horizon',...detail};
 const cot=x=>1/Math.tan(x*Math.PI/180),target=cot(h)+k,actual=cot(detail.asrAltitude);
 return {available:true,...detail,targetShadow:target,rawShadow:actual,shadowResidual:actual-target};
}
function geometry(){
 const rows=[];for(const site of T.SITES){const c=T.cfg(site);for(const [m,n] of [[2,20],[5,21],[8,22],[11,21]])for(const factor of [1,2]){const d=Date.UTC(2026,m,n);rows.push({site:c.name,date:new Date(d).toISOString().slice(0,10),factor,...asrCase(d,c,factor)})}}
 const valid=rows.filter(x=>x.available),normal=valid.filter(x=>x.noonAltitude>=10),grazing=valid.filter(x=>x.noonAltitude<10);
 const extreme=asrCase(Date.UTC(2026,0,18),T.cfg(T.SITES.find(x=>x[0]==='Tromso')),1);
 return {kind:'cross-engine-geometry-not-observation',total:rows.length,available:valid.length,unavailable:rows.length-valid.length,normalCount:normal.length,grazingCount:grazing.length,maxNormalShadowResidual:Math.max(...normal.map(x=>Math.abs(x.shadowResidual))),maxGrazingShadowResidual:grazing.length?Math.max(...grazing.map(x=>Math.abs(x.shadowResidual))):null,extreme,rows};
}
function polarComparison(){
 const sites=[...E.cities,...require('./century-sites.json')].filter(x=>Math.abs(x[1])>=45),modes=['strict','angle','seventh','reference'],result=Object.fromEntries(modes.map(m=>[m,{valid:0,missing:0,estimated:0,extremeCycles:0,maxRate:0,errors:{}}]));
 for(const site of sites){const c=T.cfg(site);for(const mode of modes){
 const cfg={...c,globalMode:mode,referenceLat:45},s=result[mode];
 const get=d=>{try{return {value:E.schedule(d,cfg)}}catch(e){if(!/^(Fenomena Matahari tidak lengkap|Jadwal tidak valid|Jadwal referensi tidak valid|Terbit, Asar atau terbenam tidak tersedia|Malam sebelum Subuh tidak valid|Malam setelah Magrib tidak valid|Hasil estimasi tidak berurutan)/.test(e.message))throw e;return {error:e.message}}};
 const first=Date.UTC(2026,0,1),last=Date.UTC(2027,0,1);let w=[get(first-D),get(first),get(first+D)];
 for(let d=first;d<last;d+=D){
 let a=null,error=w.find(x=>x.error)?.error;
 if(!error)try{a=E.anchorsFromDays(d,cfg,w.map(x=>x.value))}catch(e){if(!/^(Urutan salat tidak valid|Urutan jangkar IST tambahan tidak valid)/.test(e.message))throw e;error=e.message}
 if(!a){s.missing++;s.errors[error]=(s.errors[error]||0)+1}else{s.valid++;if(a.today.source.some(x=>x!=='solar'))s.estimated++;
 const q=a.clock.filter(x=>x.m>=240&&x.m<=1680);let extreme=false;for(let i=1;i<q.length;i++){const v=E.segmentStability(q[i-1],q[i]);s.maxRate=Math.max(s.maxRate,v.rate);if(v.status!=='within')extreme=true}if(extreme)s.extremeCycles++}
 w=[w[1],w[2],get(d+2*D)];
 }
 }}
 return {kind:'policy-availability-simulation',year:2026,sites:sites.length,dayLocationsPerMode:sites.length*365,modes:result};
}
function report(){return {angleAudit:summarize(),asr:geometry(),polar:polarComparison(),catalog,decision:{status:'insufficient-evidence',universalFajr:null,universalIsha:null,polarPolicy:null,reason:'No reviewed timestamp-level field dataset, independent dusk evidence, or agreed religious policy. Geometric Asr guard implemented; field and atmospheric validation remain pending.'}}}
if(require.main===module){const fs=require('node:fs');fs.writeFileSync(process.argv[2]||'hisab-validation-report.json',JSON.stringify(report(),null,2)+'\n')}
module.exports={dms,summarize,asrCase,geometry,polarComparison,report};
