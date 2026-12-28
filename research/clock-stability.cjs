'use strict';
const E=require('../engine.js'),D=E.DAY;
const sites=[...E.cities,...require('./century-sites.json')];
const iso=t=>new Date(t).toISOString().slice(0,10);
function describe(l,r,bounds){return {from:l.name,to:r.name,start:new Date(l.t).toISOString(),end:new Date(r.t).toISOString(),...E.segmentStability(l,r,bounds)}}
function compareCurves(l,r,bounds=E.stabilityBounds){const q=E.segmentStability(l,r,bounds);return {linearPeak:q.rate,linearMinimum:q.rate,smoothstepPeak:1.5*q.rate,smoothstepMinimum:0,minimumPossiblePeak:q.rate,feasible:q.status==='within'}}
// Research only: maximize retained optional anchors within each mandatory
// interval. If the mandatory average violates the target, relax just the
// necessary bound to that average, explicitly record infeasibility.
function optimizePair(points,bounds=E.stabilityBounds){
 if(points.length<2||points[0].kind==='optional'||points.at(-1).kind==='optional'||points.slice(1,-1).some(x=>x.kind!=='optional'))throw Error('Expected mandatory endpoints and optional interior.');
 for(let i=1;i<points.length;i++)E.segmentStability(points[i-1],points[i],bounds);
 const last=points.length-1,base=E.segmentStability(points[0],points[last],bounds),effective={min:Math.min(bounds.min,base.rate),max:Math.max(bounds.max,base.rate)},dp=Array(points.length).fill(null);
 dp[0]={count:0,peak:0,path:[0]};
 for(let j=1;j<points.length;j++)for(let i=0;i<j;i++){
  const prior=dp[i];if(!prior)continue;
  const edge=E.segmentStability(points[i],points[j],effective);if(edge.status!=='within')continue;
  const candidate={count:prior.count+(j===last?0:1),peak:Math.max(prior.peak,edge.rate),path:[...prior.path,j]};
  if(!dp[j]||candidate.count>dp[j].count||candidate.count===dp[j].count&&candidate.peak<dp[j].peak)dp[j]=candidate;
 }
 if(!dp[last])throw Error('Mandatory path unexpectedly unavailable');
 const chosen=dp[last].path.map(i=>points[i]);
 return {feasible:base.status==='within',clock:chosen,dropped:points.filter(x=>!chosen.includes(x)),base,effective};
}
function analyzeCycle(a,bounds=E.stabilityBounds){
 const start=a.a.find(x=>x.m===240),end=a.a.find(x=>x.m===1680);
 if(!start||!end)throw Error('Cycle Fajr to next Fajr required');
 const original=a.clock.filter(x=>x.m>=start.m&&x.m<=end.m),required=a.a.filter(x=>x.m>=start.m&&x.m<=end.m),clock=[required[0]],dropped=[],infeasible=[];
 for(let i=1;i<required.length;i++){
  const l=required[i-1],r=required[i],q=optimizePair(original.filter(x=>x.m>=l.m&&x.m<=r.m),bounds);
  clock.push(...q.clock.slice(1));dropped.push(...q.dropped);if(!q.feasible)infeasible.push(describe(l,r,bounds));
 }
 const segments=arr=>arr.slice(1).map((x,i)=>describe(arr[i],x,bounds));
 return {original:segments(original),candidate:segments(clock),mandatory:segments(required),clock,dropped,infeasible};
}
function scan({year=2026,siteList=sites.filter(x=>Math.abs(x[1])>=45),mode='strict',bounds=E.stabilityBounds}={}){
 const out={kind:'research-only',year,mode,sites:siteList.length,bounds,days:0,valid:0,unavailable:0,originalSegments:0,candidateSegments:0,originalFast:0,originalSlow:0,candidateFast:0,candidateSlow:0,mandatoryFast:0,mandatorySlow:0,optionalDropped:0,cyclesWithOmissions:0,cyclesInfeasible:0,peakOriginal:null,peakCandidate:null,peakMandatory:null,fastByPair:{},omittedById:{}};
 const first=Date.UTC(year,0,1),last=Date.UTC(year+1,0,1);
 for(const [name,lat,lon,zone,tz] of siteList){
 const c=E.validate({...E.defaults,name,lat,lon,zone,tz,fajr:18,isha:18,asr:1,margin:0,globalMode:mode,referenceLat:45});
 const get=d=>{try{return E.schedule(d,c)}catch(e){if(!/^(Fenomena Matahari tidak lengkap|Jadwal tidak valid|Jadwal referensi tidak valid)/.test(e.message))throw e;return null}};
 let w=[get(first-D),get(first),get(first+D)];
 for(let d=first;d<last;d+=D){out.days++;
 if(w.every(Boolean)){let a;try{a=E.anchorsFromDays(d,c,w)}catch(e){if(!/^(Urutan salat tidak valid|Urutan jangkar IST tambahan tidak valid)/.test(e.message))throw e}
 if(a){out.valid++;const q=analyzeCycle(a,bounds);if(q.dropped.length)out.cyclesWithOmissions++;if(q.infeasible.length)out.cyclesInfeasible++;out.optionalDropped+=q.dropped.length;
 for(const x of q.dropped)out.omittedById[x.id]=(out.omittedById[x.id]||0)+1;
 for(const [type,peak] of [['original','peakOriginal'],['candidate','peakCandidate'],['mandatory','peakMandatory']])for(const x of q[type]){
 if(type!=='mandatory')out[type+'Segments']++;
 if(x.status==='fast'){out[type+'Fast']++;if(type==='original'){const k=x.from+' -> '+x.to;out.fastByPair[k]=(out.fastByPair[k]||0)+1}}
 if(x.status==='slow')out[type+'Slow']++;
 if(!out[peak]||x.rate>out[peak].rate)out[peak]={name,date:iso(d),...x};
 }
 }}w=[w[1],w[2],get(d+2*D)];
 }}
 out.unavailable=out.days-out.valid;return out;
}
if(require.main===module){const fs=require('node:fs'),out=process.argv[2]||'clock-stability-report.json';fs.writeFileSync(out,JSON.stringify({strict:scan(),reference:scan({mode:'reference'})},null,2)+'\n');}
module.exports={compareCurves,optimizePair,analyzeCycle,scan,sites};
