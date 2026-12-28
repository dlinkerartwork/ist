'use strict';
const A=require('../vendor/astronomy.min.js'),E=require('../engine.js'),U=require('./uhc-validation.cjs'),land=require('./evidence/natural-earth-land-110m.json'),D=86400000;
const iso=t=>new Date(t).toISOString().slice(0,10),floor=t=>Math.floor(t/D)*D,wrap=x=>((x+180)%360+360)%360-180;
function insideRing(x,y,ring){let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit}return hit}
const polygons=land.polygons.map((rings,id)=>{const xs=rings[0].map(x=>x[0]),ys=rings[0].map(x=>x[1]);return{id,rings,bbox:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]}});
function contains(p,x,y){const [a,b,c,d]=p.bbox;return x>=a&&x<=c&&y>=b&&y<=d&&insideRing(x,y,p.rings[0])&&!p.rings.slice(1).some(r=>insideRing(x,y,r))}
const mainland=new Set(polygons.filter(p=>[[-105,40],[-55,-10],[-150,64]].some(([x,y])=>contains(p,x,y))).map(p=>p.id));
function classify(lat,lon){const p=polygons.find(p=>contains(p,wrap(lon),lat));return !p?'ocean-or-unmapped':mainland.has(p.id)?'american-mainland':'other-land'}
const named=[['Makkah',21.4225,39.8262],['Alaska benchmark',56+48/60+49/3600,-(158+51/60+44/3600)],['Northern Eurasia reference (42E)',64+59/60+57.47/3600,42+3/60+3.47/3600],['Semarang',-6.97,110.42]];
function search(d,j,rule,{refine=true}={}){
 const start=rule==='PKG1'?d:d+D,end=start+D,seen=new Set(),stats={tested:0,eligible:0,noSunset:0,outside:0,coarse:0,refined:0},near=[];
 let witness=null;
 function point(lat,lon,name,level){
  if(witness||lat<=-90||lat>=90)return;lon=wrap(lon);const key=lat.toFixed(5)+','+lon.toFixed(5);if(seen.has(key))return;seen.add(key);
  const surface=classify(lat,lon);if(rule==='PKG2'&&(surface!=='american-mainland'||lon>=-30||lon<=-180))return;
  stats.tested++;stats[level]++;
  const r=U.evaluateSite(start,end,j,[name||key,lat,lon],false);
  if(r.status==='no-sunset'){stats.noSunset++;return}
  // Grid points do not carry legal timezones. Use local mean solar date
  // as an explicitly provisional same-evening convention for PKG2.
  if(r.status!=='evaluated'||rule==='PKG2'&&floor(r.sunset+lon*240000)!==d){stats.outside++;return}
  stats.eligible++;const score=Math.min(r.geoHeight-5,r.geoElong-8);
  if(r.khgt){witness={...r,surface,score,level,localSolarDate:iso(floor(r.sunset+lon*240000))};return}
  near.push({lat,lon,score});near.sort((a,b)=>b.score-a.score);if(near.length>8)near.length=8;
 }
 for(const [n,a,b] of named)point(a,b,n,'coarse');
 for(const lat of [-85,...Array.from({length:17},(_,i)=>-80+i*10),85]){
  if(witness)break;for(let lon=-180;lon<180&&!witness;lon+=10)point(lat,lon,null,'coarse');
 }
 if(refine&&!witness)for(const step of [2,.5]){
  const seeds=near.slice(0,4);for(const s of seeds){if(witness)break;for(let i=-2;i<=2&&!witness;i++)for(let k=-2;k<=2&&!witness;k++)point(s.lat+i*step,s.lon+k*step,null,'refined')}
 }
 return {rule,window:[new Date(start).toISOString(),new Date(end).toISOString()],stats,witness,negativeCertified:false,bestSample:near[0]||null};
}
function nzDawn(d){const o=new A.Observer(-41.2865,174.7762,0),r=A.SearchAltitude(A.Body.Sun,o,+1,new Date(d+8*3600000),1,-18),t=r?.date.getTime();return Number.isFinite(t)&&E.day(t,{zone:'Pacific/Auckland'})===d+D?t:null}
function decision(j,opts={}){
 if(!Number.isFinite(j)||j<Date.UTC(1901,0,1)||j>=Date.UTC(2100,0,1)-2*D)throw Error('Conjunction outside research range');
 const d=floor(j),a=search(d,j,'PKG1',opts);
 if(a.witness)return {conjunction:new Date(j).toISOString(),date:iso(d+D),status:'sample-positive',rule:'PKG1',a};
 const dawn=nzDawn(d),b=dawn!==null&&j<dawn?search(d,j,'PKG2',opts):null;
 if(b?.witness)return {conjunction:new Date(j).toISOString(),date:iso(d+D),status:'sample-positive-proxy',rule:'PKG2',a,b,dawn:new Date(dawn).toISOString()};
 const next=search(d+D,j,'PKG1',opts);
 // A positive following evening cannot prove the preceding evening negative.
 // This date is a research projection only, never an official decision.
 return {conjunction:new Date(j).toISOString(),date:next.witness?iso(d+2*D):null,status:next.witness?'provisional-no-sampled-match':'unresolved',rule:next.witness?'next-evening-projection':null,a,b,dawn:dawn===null?null:new Date(dawn).toISOString(),next};
}
function conjunctions(first,last){let cursor=first;const out=[];while(cursor<last){const q=A.SearchMoonPhase(0,new Date(cursor),35);if(!q)throw Error('Missing conjunction');const t=q.date.getTime();if(t<cursor)throw Error('Nonmonotone conjunction');if(t>=last)break;out.push(t);cursor=t+20*D}return out}
function audit(first,last,opts={}){return {first:iso(first),lastExclusive:iso(last),rows:conjunctions(first,last).map(j=>decision(j,opts))}}
function summarize(rows){
 const counts={},gaps={},invalid=[],unresolved=[];let previous=null;
 for(const r of rows){counts[r.status]=(counts[r.status]||0)+1;if(!r.date){unresolved.push(r.conjunction);previous=null;continue}
 if(previous){const days=(Date.parse(r.date)-Date.parse(previous.date))/D;gaps[days]=(gaps[days]||0)+1;if(![29,30].includes(days))invalid.push({previous:previous.date,next:r.date,days})}previous=r;
 }
 return {lunations:rows.length,counts,gaps,invalid,unresolved,certified:false};
}
const official=[
 {month:'Ramadan 1447',phase:'2026-02-17',date:'2026-02-18'},
 {month:'Syawal 1447',phase:'2026-03-19',date:'2026-03-20'},
 {month:'Zulhijah 1447',phase:'2026-05-16',date:'2026-05-18'},
 {month:'Muharam 1448',phase:'2026-06-15',date:'2026-06-16'},
 {month:'Safar 1448',phase:'2026-07-14',date:'2026-07-15'}];
function report(){const r=audit(Date.UTC(2026,0,1),Date.UTC(2027,0,1));return {...r,summary:summarize(r.rows),referenceSource:['https://muhammadiyah.or.id/2025/10/maklumat-pp-muhammadiyah-tentang-penetapan-hasil-hisab-ramadan-syawal-dan-zulhijah-1447-h/','https://khgt.muhammadiyah.or.id/kalendar-hijriah'],comparison:official.map(x=>{const y=r.rows.find(r=>r.conjunction.slice(0,10)===x.phase);return {...x,predicted:y?.date??null,status:y?.status??null,match:y?.date===x.date}})}}
if(require.main===module){const fs=require('node:fs'),[mode,out,a,b]=process.argv.slice(2);if(mode==='merge'){const parts=fs.readdirSync(a).filter(x=>/^uhc-\d+\.json$/.test(x)).map(x=>JSON.parse(fs.readFileSync(a+'/'+x,'utf8'))).sort((x,y)=>x.first.localeCompare(y.first));if(parts.length!==10||parts[0].first!=='2000-01-01'||parts.at(-1).lastExclusive!=='2100-01-01'||parts.some((x,i)=>i&&x.first!==parts[i-1].lastExclusive))throw Error('Missing century shard');const rows=parts.flatMap(x=>x.rows);if(rows.length!==1237||new Set(rows.map(x=>x.conjunction)).size!==1237||rows.some((r,i)=>i&&r.conjunction<=rows[i-1].conjunction))throw Error('Incorrect lunation coverage');const r={summary:summarize(rows),rows};fs.writeFileSync(out,JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify(r.summary));}else{const r=mode==='century'?audit(Date.UTC(+a,0,1),Date.UTC(+b,0,1)):report();fs.writeFileSync(out||'global-calendar-report.json',JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify(summarize(r.rows)))}}
module.exports={classify,search,nzDawn,decision,audit,summarize,report};
