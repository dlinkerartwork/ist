'use strict';
const E=require('../engine.js'),A=require('../vendor/astronomy.min.js'),M=require('../month-decision.js'),W=require('../worship.js'),reference=require('./evidence/usno-new-moons-2026.json');
const D=E.DAY,R=Math.PI/180,AU=149597870.7,iso=t=>new Date(t).toISOString().slice(0,10);
const poly=(w,b)=>b-6.3226*w+.7319*w*w-.1018*w*w*w;
function yallop(q){return q>.216?'A':q>-.014?'B':q>-.160?'C':q>-.232?'D':q>-.293?'E':'F'}
function odeh(v){return v>=5.65?'A':v>=2?'B':v>=-.96?'C':'D'}
function scores(geoArcv,topArcv,yWidth,oWidth){if(![geoArcv,topArcv,yWidth,oWidth].every(Number.isFinite)||yWidth<0||oWidth<0)throw Error('Invalid visibility geometry');const q=(geoArcv-poly(yWidth,11.8371))/10,v=topArcv-poly(oWidth,7.1651);return {q,yallop:yallop(q),v,odeh:odeh(v)}}
function geometry(t,o){
 const date=new Date(t);
 function body(b){const vector=A.GeoVector(b,date,true),geo=A.EquatorFromVector(A.RotateVector(A.Rotation_EQJ_EQD(date),vector)),top=A.Equator(b,date,o,true,true);
 return {distance:Math.hypot(vector.x,vector.y,vector.z)*AU,top,geoAlt:A.Horizon(date,o,geo.ra,geo.dec).altitude,topAlt:A.Horizon(date,o,top.ra,top.dec).altitude,appAlt:A.Horizon(date,o,top.ra,top.dec,'normal').altitude};}
 const moon=body(A.Body.Moon),sun=body(A.Body.Sun),a=moon.top,b=sun.top,cos=Math.sin(a.dec*R)*Math.sin(b.dec*R)+Math.cos(a.dec*R)*Math.cos(b.dec*R)*Math.cos((a.ra-b.ra)*15*R);
 const elong=A.AngleFromSun(A.Body.Moon,date),topElong=Math.acos(Math.max(-1,Math.min(1,cos)))/R;
 const parallax=Math.asin(6378.137/moon.distance),sd=.27245*parallax/R*60,topSd=Math.asin(1737.4/(a.dist*AU))/R*60;
 return {geoArcv:moon.geoAlt-sun.geoAlt,topArcv:moon.topAlt-sun.topAlt,geoElong:elong,topElong,geoHeight:moon.geoAlt,topHeight:moon.topAlt,appHeight:moon.appAlt,upperApp:moon.appAlt+topSd/60,yWidth:sd*(1+Math.sin(moon.geoAlt*R)*Math.sin(parallax))*(1-Math.cos(elong*R)),oWidth:topSd*(1-Math.cos(topElong*R))};
}
// Search actual UTC window, not the UTC civil-date label passed into local-day helper.
function sunsetInWindow(start,end,o){
 const x=A.SearchRiseSet(A.Body.Sun,o,-1,new Date(start), (end-start)/D);
 const t=x?.date.getTime();return Number.isFinite(t)&&t>=start&&t<end?t:null;
}
function evaluateSite(start,end,j,site,visibility=true){
 const [name,lat,lon]=site,o=new A.Observer(lat,lon,0),sunset=sunsetInWindow(start,end,o);
 if(sunset===null)return {name,lat,lon,status:'no-sunset'};
 if(sunset<j||sunset-j>3*D)return {name,lat,lon,sunset,status:'outside-young-moon-window'};
 const g=geometry(sunset,o),out={name,lat,lon,sunset,status:'evaluated',...g,khgt:g.geoHeight>=5&&g.geoElong>=8,mabimsProxy:g.appHeight>=3&&g.geoElong>=6.4,wujudProxy:g.upperApp>0,visibility:null};
 if(!visibility||g.upperApp<=0)return out;
 const m=A.SearchRiseSet(A.Body.Moon,o,-1,new Date(sunset),1),moonset=m?.date.getTime(),lag=moonset-sunset;
 // Restrict empirical tests to a short evening crescent window; no next-day moonset substitution.
 if(!Number.isFinite(lag)||lag<=0||lag>4*3600000)return out;
 const best=sunset+4*lag/9,b=geometry(best,o);
 if(b.upperApp<=0||b.geoElong>30||b.topElong>30)return out;
 out.visibility={best,moonset,lagMinutes:lag/60000,...b,...scores(b.geoArcv,b.topArcv,b.yWidth,b.oWidth)};
 return out;
}
const grid=[];for(let lat=-80;lat<=80;lat+=10)for(let lon=-180;lon<180;lon+=10)grid.push(['grid '+lat+','+lon,lat,lon]);
const america=[['Alaska benchmark',56+48/60+49/3600,-(158+51/60+44/3600)],['Anchorage',61.22,-149.9],['Vancouver',49.28,-123.12],['Seattle',47.61,-122.33],['San Francisco',37.77,-122.42],['Los Angeles',34.05,-118.24],['Tijuana',32.51,-117.04],['Mexico City',19.43,-99.13],['Lima',-12.05,-77.04],['Santiago',-33.45,-70.67],['Buenos Aires',-34.60,-58.38]];
function scanDay(d,j,siteList=grid){
 const rows=siteList.map(s=>evaluateSite(d,d+D,j,s)),counts={evaluated:0,noSunset:0,outside:0,khgt:0,mabimsProxy:0,wujudProxy:0,visibilityEvaluated:0,yallop:{},odeh:{}};
 for(const r of rows){if(r.status==='no-sunset'){counts.noSunset++;continue}if(r.status!=='evaluated'){counts.outside++;continue}counts.evaluated++;for(const k of ['khgt','mabimsProxy','wujudProxy'])if(r[k])counts[k]++;if(r.visibility){counts.visibilityEvaluated++;for(const k of ['yallop','odeh'])counts[k][r.visibility[k]]=(counts[k][r.visibility[k]]||0)+1}}
 return {date:iso(d),sites:rows.length,counts,witness:rows.find(r=>r.khgt)||null};
}
function conjunctions(start,end){
 const times=[];let cursor=start;
 while(cursor<end){const q=A.SearchMoonPhase(0,new Date(cursor),35);if(!q)throw Error('Conjunction search failed');const t=q.date.getTime();if(t<cursor)throw Error('Nonmonotonic phase search');if(t>=end)break;times.push(t);cursor=t+20*D}
 return times;
}
function century(){
 const times=conjunctions(Date.UTC(2000,0,1),Date.UTC(2100,0,1)),lengths={},civilGaps={},intervals=[];
 for(let i=1;i<times.length;i++){const n=(times[i]-times[i-1])/D;intervals.push(n);if(n<29||n>30)throw Error('Unexpected lunation');const gap=Math.floor(times[i]/D)-Math.floor(times[i-1]/D);civilGaps[gap]=(civilGaps[gap]||0)+1;}
 // A civil date label derived only from conjunction is NOT an Islamic calendar.
 return {scope:'conjunction sequence only, not month-start decisions',count:times.length,first:new Date(times[0]).toISOString(),last:new Date(times.at(-1)).toISOString(),minDays:Math.min(...intervals),maxDays:Math.max(...intervals),meanDays:intervals.reduce((a,b)=>a+b,0)/intervals.length,utcCivilDateGaps:civilGaps};
}
function usno(){const rows=reference.utc.map(s=>{const expected=Date.parse(s),j=A.SearchMoonPhase(0,new Date(expected-D),2).date.getTime();return {reference:s,computed:new Date(j).toISOString(),errorSeconds:(j-expected)/1000}});return {source:reference.source,rows,maxAbsSeconds:Math.max(...rows.map(x=>Math.abs(x.errorSeconds))),maeSeconds:rows.reduce((n,x)=>n+Math.abs(x.errorSeconds),0)/rows.length}}
function chains(){
 const c=E.defaults,methods=[['mabims',{region:'indonesia'}],['wujud',{}],['khgt',{}]];
 return methods.map(([method,opts])=>{let input={start:'2026-01-20',year:1447,month:8,method,...opts};const starts=[{date:input.start,year:input.year,month:input.month}],decisions=[];let blocked=null;
 for(let i=0;i<24;i++){const r=M.decide(input,c);if(r.start===null){blocked={start:input.start,reason:r.reason};break}if(![29,30].includes(r.length))throw Error('Invalid month length');decisions.push({length:r.length,method:r.method,status:r.status,rule:r.rule||null});input={...input,start:iso(r.start),year:r.nextYear,month:r.nextMonth};starts.push({date:input.start,year:input.year,month:input.month})}
 if(starts.length>1)W.parseStarts('date,hijriYear,hijriMonth\n'+starts.map(x=>[x.date,x.year,x.month].join(',')).join('\n'));
 return {method,completed:decisions.length,blocked,starts,decisions};});
}
// Require the candidate sunset to belong to the target local evening as
// well as the post-cutoff UTC interval. A following local evening is not
// evidence for the previous night. This is still a named sample, not PKG2.
function americaWitnesses(d,j){
 const zones=['America/Anchorage','America/Anchorage','America/Vancouver','America/Los_Angeles','America/Los_Angeles','America/Los_Angeles','America/Tijuana','America/Mexico_City','America/Lima','America/Santiago','America/Argentina/Buenos_Aires'];
 return america.map((s,i)=>{const r=evaluateSite(d+D,d+2*D,j,s,false);return {...r,zone:zones[i],localDate:r.sunset===undefined?null:iso(E.day(r.sunset,{zone:zones[i]}))}}).filter(r=>r.status==='evaluated'&&r.khgt&&r.localDate===iso(d));
}
function report(){
 const phase=usno(),scans=phase.rows.map(x=>{const j=Date.parse(x.computed),d=Math.floor(j/D)*D;return scanDay(d,j)});
 const cases=[
 {name:'KHGT Ramadan',start:'2026-01-20',month:8,method:'khgt',expected:'2026-02-18'},
 {name:'KHGT Syawal',start:'2026-02-18',month:9,method:'khgt',expected:'2026-03-20'},
 {name:'MABIMS Ramadan',start:'2026-01-20',month:8,method:'mabims',expected:'2026-02-19'},
 {name:'MABIMS Syawal',start:'2026-02-19',month:9,method:'mabims',expected:'2026-03-21'}].map(x=>{const r=M.decide({...x,year:1447,region:'indonesia'},E.defaults);return {...x,predicted:r.start===null?null:iso(r.start),status:r.status,rule:r.rule||null}});
 const j=Date.parse(phase.rows[1].computed),d=Math.floor(j/D)*D,west=americaWitnesses(d,j);
 return {kind:'research-only',phase,century:century(),grid:{stepDegrees:10,latMin:-80,latMax:80,sites:grid.length,utcWindows:scans.length,siteWindows:grid.length*scans.length,scans},americaAfterCutoff:{date:iso(d+D),sites:america.length,witnesses:west,warning:'Named mainland sample, same target local evening only; no land mask or exact NZ dawn validation'},authorityCases:cases,chains:chains(),decision:'not-approved; negative grid samples do not prove global absence; no calendar activation'};
}
if(require.main===module){const fs=require('node:fs');fs.writeFileSync(process.argv[2]||'uhc-validation-report.json',JSON.stringify(report(),null,2)+'\n')}
module.exports={scores,yallop,odeh,evaluateSite,scanDay,grid,century,usno,chains,americaWitnesses,report};
