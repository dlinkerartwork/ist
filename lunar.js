(function(root){'use strict';
const A=typeof module==='object'?require('./vendor/astronomy.min.js'):root.Astronomy,E=typeof module==='object'?require('./engine.js'):root.Engine,D=E.DAY;
const names=['Ijtimak / Bulan baru','Kuartal pertama','Purnama','Kuartal terakhir'];
const phaseNames=['Bulan baru','Sabit muda','Kuartal pertama','Cembung muda','Purnama','Cembung tua','Kuartal terakhir','Sabit tua'];
function observer(c){return new A.Observer(c.lat,c.lon,0)}
function validateDate(t){if(!Number.isFinite(t)||t<Date.UTC(1901,0,1)||t>=Date.UTC(2100,0,1))throw Error('Tanggal astronomi di luar 1901–2099.')}
function phases(t){validateDate(t);let q=A.SearchMoonQuarter(new Date(t));const out=[];for(let i=0;i<4;i++){out.push({name:names[q.quarter],quarter:q.quarter,time:q.time.date.getTime()});q=A.NextMoonQuarter(q)}return out}
function phase(t){validateDate(t);const date=new Date(t),angle=A.MoonPhase(date),illumination=A.Illumination(A.Body.Moon,date).phase_fraction;return {angle,illumination,name:phaseNames[Math.round(angle/45)%8]}}
function eventOnDay(d,c,body,direction){
 const obs=observer(c);let cursor=d-16*3600000;
 for(let i=0;i<5;i++){const r=A.SearchRiseSet(body,obs,direction,new Date(cursor),3);if(!r)return null;const t=r.date.getTime(),day=E.day(t,c);if(day===d)return t;if(day>d)return null;cursor=t+2000}
 return null;
}
function altitude(body,t,c){const date=new Date(t),obs=observer(c),eq=A.Equator(body,date,obs,true,true);return A.Horizon(date,obs,eq.ra,eq.dec,'normal').altitude}
// Distinguish origin of lunar vector from local horizon frame.
function moonAltitudes(t,c){
 const date=new Date(t),obs=observer(c),top=A.Equator(A.Body.Moon,date,obs,true,true);
 const geo=A.EquatorFromVector(A.RotateVector(A.Rotation_EQJ_EQD(date),A.GeoVector(A.Body.Moon,date,true)));
 return {topocentricGeometric:A.Horizon(date,obs,top.ra,top.dec).altitude,
 topocentricApparent:A.Horizon(date,obs,top.ra,top.dec,'normal').altitude,
 geocentricGeometric:A.Horizon(date,obs,geo.ra,geo.dec).altitude,
 geocentricApparent:A.Horizon(date,obs,geo.ra,geo.dec,'normal').altitude};
}
function hilal(d,c){
 validateDate(d);const sunset=eventOnDay(d,c,A.Body.Sun,-1),moonset=eventOnDay(d,c,A.Body.Moon,-1);
 if(sunset===null)return {available:false,moonset,reason:'Tidak ada terbenam Matahari lokal pada tanggal ini.'};
 const date=new Date(sunset),angle=A.MoonPhase(date),altitudes=moonAltitudes(sunset,c),height=altitudes.topocentricApparent,elongation=A.AngleFromSun(A.Body.Moon,date);
 const previous=A.SearchMoonPhase(0,date,-35),next=A.SearchMoonPhase(0,date,35);
 const last=previous?.date.getTime()??null,upcoming=next?.date.getTime()??null;
 // Moonset after the selected sunset, not an earlier moonset on the same civil date.
 const following=A.SearchRiseSet(A.Body.Moon,observer(c),-1,date,2),after=following?.date.getTime()??null;
 const crescent=angle<180&&last!==null&&last<=sunset;
 return {available:true,sunset,moonset,altitudes,moonsetAfter:after,lagMinutes:after!==null&&height>0?(after-sunset)/60000:null,height,elongation,ageHours:last===null?null:(sunset-last)/3600000,previousConjunction:last,nextConjunction:upcoming,phaseAngle:angle,threshold:crescent&&height>=3&&elongation>=6.4,thresholdOnly:true};
}
function visibleIntervals(body,start,end,c){
 if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)return [];
 const obs=observer(c),events=[];
 for(const direction of [+1,-1]){let cursor=start-2000;for(let i=0;i<4;i++){const q=A.SearchRiseSet(body,obs,direction,new Date(cursor),2);if(!q)break;const t=q.date.getTime();if(t>end)break;if(t>=start)events.push({t,direction});cursor=t+2000;}}
 events.sort((a,b)=>a.t-b.t);let up=events.length?events[0].direction===-1:altitude(body,start+(end-start)/2,c)>0;
 const rows=[];let pos=start;for(const e of events){if(up&&e.t>pos)rows.push({start:pos,end:e.t});up=e.direction===1;pos=e.t}if(up&&end>pos)rows.push({start:pos,end});return rows;
}
function eclipses(t,c){
 validateDate(t);const date=new Date(t),obs=observer(c),s=A.SearchLocalSolarEclipse(date,obs),l=A.SearchLunarEclipse(date);
 const begin=s.partial_begin.time.date.getTime(),end=s.partial_end.time.date.getTime(),peak=l.peak.date.getTime(),half=l.sd_partial*60000;
 return {solar:{kind:s.kind,begin,peak:s.peak.time.date.getTime(),end,peakAltitude:s.peak.altitude,obscuration:s.obscuration,visible:visibleIntervals(A.Body.Sun,begin,end,c)},lunar:{kind:l.kind,peak,peakAltitude:altitude(A.Body.Moon,peak,c),partialMinutes:l.sd_partial,totalMinutes:l.sd_total,visible:half>0?visibleIntervals(A.Body.Moon,peak-half,peak+half,c):[],penumbralOnly:!(half>0)}};
}
const api={phase,phases,hilal,eclipses,moonAltitudes};if(typeof module==='object')module.exports=api;else root.Lunar=api;
})(globalThis);
