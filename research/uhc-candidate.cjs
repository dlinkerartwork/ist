'use strict';
const E=require('../engine.js'),spec=require('./uhc-candidate.json'),D=E.DAY;
const iso=t=>new Date(t).toISOString().slice(0,10),floor=t=>Math.floor(t/D)*D;
function date(s){if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s))throw Error('Invalid civil date');const t=Date.parse(s+'T00:00:00Z');if(!Number.isFinite(t)||iso(t)!==s||t<Date.UTC(1901,0,1)||t>=Date.UTC(2100,0,1))throw Error('Invalid civil date');return t}
function instant(s){if(typeof s!=='string'||!s.endsWith('Z'))throw Error('UTC instant required');const t=Date.parse(s);if(!Number.isFinite(t)||new Date(t).toISOString()!==s)throw Error('Invalid UTC instant');return t}
function sample(s,start,j,rule,required){
 if(!s||s.rule!==rule||s.negativeCertified!==false||!Array.isArray(s.window)||s.window.length!==2||instant(s.window[0])!==start||instant(s.window[1])!==start+D)throw Error('Invalid sample window or certification');
 const w=s.witness;
 if(!required){if(w!==null)throw Error('Unexpected positive witness');return null}
 if(!w||w.status!=='evaluated'||w.khgt!==true||![w.sunset,w.geoHeight,w.geoElong,w.lat,w.lon].every(Number.isFinite)||Math.abs(w.lat)>90||Math.abs(w.lon)>180||w.sunset<start||w.sunset>=start+D||w.sunset<j||w.geoHeight<5||w.geoElong<8)throw Error('Invalid positive witness');
 if(rule==='PKG2'&&(w.surface!=='american-mainland'||iso(floor(w.sunset+w.lon*240000))!==iso(start-D)||w.localSolarDate!==iso(start-D)))throw Error('Invalid PKG2 evening or land');
 return {name:w.name,lat:w.lat,lon:w.lon,sunset:new Date(w.sunset).toISOString(),height:w.geoHeight,elongation:w.geoElong,surface:w.surface};
}
function normalize(r){
 const j=instant(r.conjunction),d=floor(j),t=r.date===null?null:date(r.date);
 let witness=null,certainty;
 switch(r.status){
 case 'sample-positive':
  if(t!==d+D||r.rule!=='PKG1')throw Error('Invalid PKG1 date');witness=sample(r.a,d,j,'PKG1',true);certainty='sample-positive';break;
 case 'sample-positive-proxy':
  if(t!==d+D||r.rule!=='PKG2'||instant(r.dawn)<=j)throw Error('Invalid PKG2 date/dawn');sample(r.a,d,j,'PKG1',false);witness=sample(r.b,d+D,j,'PKG2',true);certainty='proxy-positive';break;
 case 'provisional-no-sampled-match':
  if(t!==d+2*D||r.rule!=='next-evening-projection')throw Error('Invalid provisional date');sample(r.a,d,j,'PKG1',false);if(r.b)sample(r.b,d+D,j,'PKG2',false);witness=sample(r.next,d+D,j,'PKG1',true);certainty='provisional';break;
 case 'unresolved':
  if(t!==null||r.rule!==null)throw Error('Invalid unresolved date');sample(r.a,d,j,'PKG1',false);if(r.b)sample(r.b,d+D,j,'PKG2',false);sample(r.next,d+D,j,'PKG1',false);certainty='unresolved';break;
 default:throw Error('Unknown decision status');
 }
 return {date:r.date,t,conjunction:r.conjunction,j,certainty,rule:r.rule,witness};
}
function build(rows,seed=spec.seed){
 if(!Array.isArray(rows)||rows.length<2||rows.length>2500)throw Error('Invalid research rows');
 const start=date(seed.date);if(!Number.isInteger(seed.year)||seed.year<1||!Number.isInteger(seed.month)||seed.month<1||seed.month>12||typeof seed.source!=='string'||!seed.source.trim())throw Error('Invalid numbering seed');
 const entries=rows.map(normalize);
 for(let i=1;i<entries.length;i++){const delta=(entries[i].j-entries[i-1].j)/D;if(delta<29||delta>30)throw Error('Missing or unordered lunation')}
 const anchor=entries.findIndex(x=>x.t===start);if(anchor<0||entries.filter(x=>x.t===start).length!==1)throw Error('Numbering seed absent or ambiguous');
 const firstIndex=seed.year*12+seed.month-1-anchor,counts={},issues=[],months=[];
 for(let i=0;i<entries.length;i++){
 const x=entries[i],next=entries[i+1],n=firstIndex+i,year=Math.floor(n/12),month=n%12+1;
 if(year<1)throw Error('Numbering outside range');
 counts[x.certainty]=(counts[x.certainty]||0)+1;
 const length=next&&x.t!==null&&next.t!==null?(next.t-x.t)/D:null;
 const closed=length===29||length===30;
 if(next&&!closed)issues.push({year,month,start:x.date,next:next.date,length,reason:length===null?'unresolved-boundary':'invalid-month-length'});
 // A provisional end may change the last day, so carry both sources on
 // every lookup instead of giving only the certainty of the start.
 months.push({year,month,start:x.date,endExclusive:next?.date??null,length,closed,startCertainty:x.certainty,endCertainty:next?.certainty??null,rule:x.rule,conjunction:x.conjunction,witness:x.witness});
 }
 return {candidateId:spec.id,kind:'research-calendar-not-official',productionEnabled:false,certified:false,seed:{...seed},starts:entries.length,closedMonths:months.filter(x=>x.closed).length,counts,issues,months};
}
function lookup(table,day){
 const t=date(day);const matches=table.months.filter(x=>x.closed&&date(x.start)<=t&&t<date(x.endExclusive));
 if(matches.length!==1)return null;
 const x=matches[0];return {candidateId:spec.id,year:x.year,month:x.month,day:(t-date(x.start))/D+1,civilDate:day,startCertainty:x.startCertainty,endCertainty:x.endCertainty,official:false};
}
function atInstant(table,t,c){
 if(!Number.isFinite(t))throw Error('Invalid instant');
 const d=E.day(t,c),p=E.rawDay(d-D,c),a=E.rawDay(d,c),prior=p.times[3],set=a.times[3];
 // Deliberately no reference-latitude or imported Maghrib fallback.
 if(!Number.isFinite(prior)||!Number.isFinite(set)||prior>=set||E.day(p.times[1],c)!==d-D||E.day(a.times[1],c)!==d)return {date:null,boundary:'unavailable',official:false};
 const label=d+(t>=set?D:t<prior?-D:0);
 return {date:lookup(table,iso(label)),boundary:'local-geometric-model-sunset',sunsetUtc:new Date(set).toISOString(),official:false};
}
function report(rows){return build(rows)}
if(require.main===module){const fs=require('node:fs'),[input='research/global-calendar-2026.json',output='uhc-candidate-report.json']=process.argv.slice(2),r=report(JSON.parse(fs.readFileSync(input,'utf8')).rows);fs.writeFileSync(output,JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify({candidateId:r.candidateId,starts:r.starts,closedMonths:r.closedMonths,counts:r.counts,issues:r.issues,certified:r.certified}))}
module.exports={spec,normalize,build,lookup,atInstant,report};
