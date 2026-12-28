'use strict';
const E=require('../engine.js'),spec=require('./uhs-candidate.json'),published=require('./evidence/rohmah-2016-table1.json'),sites=[...E.cities,...require('./century-sites.json')],D=E.DAY,M=E.MIN;
const core=spec.candidate;
const variants=[
 ['C1-strict',{}],['fajr18',{fajr:18}],['fajr19',{fajr:19}],['fajr20',{fajr:20}],['isha17',{isha:17}],['isha19',{isha:19}],['asr2',{asr:2}],['margin2',{margin:2}],['angle',{globalMode:'angle'}],['seventh',{globalMode:'seventh'}],['reference45',{globalMode:'reference'}],
 ...['kemenag','mwl','karachi','egypt','isna','ummalqura','jakim','muis'].map(id=>['preset-'+id,{fajr:E.profiles[id].fajr,isha:E.profiles[id].isha,ishaInterval:E.profiles[id].ishaInterval}])
];
const dates=[[2,20],[5,21],[8,22],[11,21]].map(([m,n])=>Date.UTC(2026,m,n));
const errors=/^(Fenomena Matahari tidak lengkap|Jadwal tidak valid|Jadwal referensi tidak valid|Terbit, Asar atau terbenam tidak tersedia|Malam sebelum Subuh tidak valid|Malam setelah Magrib tidak valid|Hasil estimasi tidak berurutan|Urutan salat tidak valid|Urutan jangkar IST tambahan tidak valid)/;
const iso=d=>new Date(d).toISOString().slice(0,10),mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function configuration(site,id){
 const pair=variants.find(v=>v[0]===id);if(!pair)throw Error('Unknown research policy');
 const [name,lat,lon,zone,tz]=site;
 return E.validate({...E.defaults,name,lat,lon,zone,tz,...core,...pair[1],offsets:[0,0,0,0,0],profile:'custom',timetable:null,alarm:false});
}
function result(d,c){
 try{
  const a=E.anchors(d,c);
  let peak=0,min=Infinity;const clock=a.clock.filter(x=>x.m>=240&&x.m<=1680);
  for(let i=1;i<clock.length;i++){const q=E.segmentStability(clock[i-1],clock[i]);peak=Math.max(peak,q.rate);min=Math.min(min,q.rate)}
  for(let i=0;i<5;i++)if(E.state(a.today.times[i],a).ist!==E.fixed[i])throw Error('Mandatory anchor mismatch');
  for(const x of a.additional)if(x.available&&E.state(x.t,a).ist!==E.extraFixed[x.id])throw Error('Optional anchor mismatch');
  return {a,peak,min,estimated:a.today.source.some(s=>s!=='solar')};
 }catch(e){if(!errors.test(e.message))throw e;return {error:e.message}}
}
function accum(){return {n:0,min:null,max:null,sum:0,absSum:0}}
function add(a,x){a.n++;a.min=a.min===null?x:Math.min(a.min,x);a.max=a.max===null?x:Math.max(a.max,x);a.sum+=x;a.absSum+=Math.abs(x)}
function finish(a){return {n:a.n,min:a.min,max:a.max,mean:a.n?a.sum/a.n:null,mae:a.n?a.absSum/a.n:null}}
function angleAudit(){
 const x=published.rows.filter(r=>r.status==='reported-detection').map(r=>{const [d,m,s]=r.depressionDms.split(':').map(Number);return d+m/60+s/3600});
 return [18,18.5,19,20].map(angle=>{const e=x.map(v=>angle-v);return {angle,n:x.length,maeDegrees:mean(e.map(Math.abs)),rmseDegrees:Math.sqrt(mean(e.map(v=>v*v))),earlier:e.filter(v=>v>0).length,later:e.filter(v=>v<0).length}});
}
function evaluate(siteList=sites,days=dates){
 const rows=variants.map(([id,patch])=>({id,policy:{...core,...patch},evaluated:0,clockValid:0,clockUnavailable:0,estimated:0,extremeCycles:0,peak:null,minimum:null,mandatoryAnchors:0,optionalAnchors:0,commonWithStrict:0,estimatedDespiteStrictAvailable:0,missingReasons:{},deltas:E.names.map(()=>accum())}));
 const examples=[];
 for(const site of siteList){
 const cfgs=variants.map(([id])=>configuration(site,id));
 for(const d of days){
  const baseline=result(d,cfgs[0]),sample={site:site[0],date:iso(d),times:{}};
  for(let i=0;i<rows.length;i++){
   const r=rows[i],c=cfgs[i],q=i===0?baseline:result(d,c);r.evaluated++;
   if(!q.a){r.clockUnavailable++;r.missingReasons[q.error]=(r.missingReasons[q.error]||0)+1;continue}
   r.clockValid++;r.mandatoryAnchors+=5;r.optionalAnchors+=q.a.additional.filter(x=>x.available).length;
   if(q.estimated)r.estimated++;if(q.peak>E.stabilityBounds.max||q.min<E.stabilityBounds.min)r.extremeCycles++;
   r.peak=r.peak===null?q.peak:Math.max(r.peak,q.peak);r.minimum=r.minimum===null?q.min:Math.min(r.minimum,q.min);
   if(baseline.a){r.commonWithStrict++;if(q.estimated)r.estimatedDespiteStrictAvailable++;for(let j=0;j<5;j++)add(r.deltas[j],(q.a.today.times[j]-baseline.a.today.times[j])/M)}
   if(['Semarang','Makkah','London','Tromsø'].includes(site[0])&&d===Date.UTC(2026,5,21))sample.times[r.id]={local:q.a.today.times.map(t=>E.civilOnCycle(t,c,d)),utc:q.a.today.times.map(t=>new Date(t).toISOString()),source:q.a.today.source};
  }
  if(Object.keys(sample.times).length)examples.push(sample);
 }}
 return {kind:'engineering-simulation-not-normative',candidateId:spec.id,locationCount:siteList.length,cycleDates:days.map(iso),dayLocationsPerPolicy:siteList.length*days.length,angleAudit:angleAudit(),fieldRecordsAccepted:0,profiles:rows.map(r=>({...r,deltas:Object.fromEntries(r.deltas.map((a,i)=>[E.names[i],finish(a)]))})),examples,decision:spec.gates};
}
if(require.main===module){const fs=require('node:fs');fs.writeFileSync(process.argv[2]||'uhs-candidate-report.json',JSON.stringify(evaluate(),null,2)+'\n')}
module.exports={spec,variants,sites,dates,configuration,evaluate,angleAudit};
