(function(root){
'use strict';
const R=Math.PI/180, DAY=86400000, MIN=60000, fixed=[240,720,900,1080,1140], names=['Subuh','Zuhur','Asar','Magrib','Isya'];
function solar(t){const jd=t/DAY+2440587.5,T=(jd-2451545)/36525,L=((280.46646+T*(36000.76983+T*.0003032))%360+360)%360,M=(357.52911+T*(35999.05029-.0001537*T))*R,e=.016708634-T*(.000042037+.0000001267*T),C=(1.914602-T*(.004817+.000014*T))*Math.sin(M)+(.019993-.000101*T)*Math.sin(2*M)+.000289*Math.sin(3*M),omega=(125.04-1934.136*T)*R,lambda=(L+C-.00569-.00478*Math.sin(omega))*R,eps=(23+(26+(21.448-T*(46.815+T*(.00059-T*.001813)))/60)/60+.00256*Math.cos(omega))*R,y=Math.tan(eps/2)**2,l=L*R;
return {dec:Math.asin(Math.sin(eps)*Math.sin(lambda)),eq:4/R*(y*Math.sin(2*l)-2*e*Math.sin(M)+4*e*y*Math.sin(M)*Math.cos(2*l)-.5*y*y*Math.sin(4*l)-1.25*e*e*Math.sin(2*M))};}
function dateBase(t,tz){return Math.floor((t+tz*3600000)/DAY)*DAY-tz*3600000;}
// Geometric solar center, no atmospheric refraction, Meeus approximation.
function geometricAltitude(t,c){const {dec,eq}=solar(t),minutes=((t%DAY)+DAY)%DAY/MIN,h=(minutes+4*c.lon+eq-720)*R/4,lat=c.lat*R;return Math.asin(Math.max(-1,Math.min(1,Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(h))))/R;}
function rawSchedule(base,c){
 const lat=c.lat*R,nominal=720-4*c.lon+60*c.tz;
 let u=nominal;for(let i=0;i<5;i++)u=nominal-solar(base+u*MIN).eq;
 const transit=base+u*MIN,zenith=Math.abs(lat-solar(transit).dec),noonAltitude=90-zenith/R;
 // The conventional geometric shadow has a domain: Sun center above horizon.
 // Use a single target derived at transit, not a moving noon-shadow proxy.
 const asrTarget=noonAltitude>0&&Number.isFinite(c.asr)&&c.asr>0?Math.atan(1/(c.asr+Math.tan(zenith)))/R:NaN;
 function event(kind){
  if(Math.abs(c.lat)>=90||kind==='asr'&&!Number.isFinite(asrTarget))return NaN;
  const alt=kind==='fajr'?-c.fajr:kind==='isha'?-c.isha:(kind==='duha'||kind==='lowSun')?5:kind==='asr'?asrTarget:-.833;
  let v=u;
  for(let i=0;i<5;i++){
   const {dec,eq}=solar(base+v*MIN),q=(Math.sin(alt*R)-Math.sin(lat)*Math.sin(dec))/(Math.cos(lat)*Math.cos(dec));
   if(!Number.isFinite(q)||Math.abs(q)>1)return NaN;
   v=nominal-eq+(kind==='fajr'||kind==='rise'||kind==='duha'?-1:1)*4*Math.acos(q)/R;
  }
  const t=base+v*MIN;
  if(kind!=='asr')return t;
  // Validate/refine only Asr: positive altitude, afternoon descending root.
  // Near grazing conditions the fixed-point iteration may not converge.
  const value=x=>geometricAltitude(x,c)-asrTarget;
  if(t<=transit||t>=transit+DAY/2)return NaN;
  if(Math.abs(value(t))<=1e-7&&geometricAltitude(t+1000,c)<geometricAltitude(t-1000,c))return t;
  let lo=transit,hi=transit+DAY/2;
  if(!(value(lo)>0&&value(hi)<0))return NaN;
  for(let i=0;i<40&&hi-lo>10;i++){const mid=lo+(hi-lo)/2;if(value(mid)>0)lo=mid;else hi=mid}
  const root=lo+(hi-lo)/2;
  return geometricAltitude(root,c)>0&&geometricAltitude(root+1000,c)<geometricAltitude(root-1000,c)?root:NaN;
 }
 const sunset=event('set'),asr=event('asr'),times=[event('fajr'),transit,asr,sunset,c.ishaInterval?sunset+c.ishaInterval*MIN:event('isha')],rise=event('rise');
 return {times,rise,duha:event('duha'),lowSun:event('lowSun'),noonAltitude,asrTarget,asrStatus:Number.isFinite(asr)?'computed':noonAltitude<=0?'no-geometric-noon-shadow':'unavailable'};
}
function schedule(base,c){const raw=rawSchedule(base,c),rise=raw.rise,times=raw.times.map(v=>Math.ceil(v/MIN)*MIN+(c.margin||0)*MIN);if(!times.every(Number.isFinite)||!Number.isFinite(rise)||!(times[0]<rise&&rise<times[1])||!times.every((v,i)=>i===0||v>times[i-1]))throw Error('Fenomena Matahari tidak lengkap di lokasi/tanggal ini. Metode lintang tinggi belum didukung.');return {times,rise};}
function state(t,c){const base=dateBase(t,c.tz),days=[-1,0,1].map(d=>schedule(base+d*DAY,c));const a=days.flatMap((day,d)=>day.times.map((v,i)=>({t:v,m:(d-1)*1440+fixed[i],name:names[i]})));if(!a.every((v,i)=>!i||v.t>a[i-1].t))throw Error('Urutan waktu tidak valid. Periksa zona waktu dan lokasi.');let i=a.findIndex(v=>v.t>t)-1;if(i<0||i>=a.length-1)throw Error('Waktu di luar rentang.');const p=a[i],n=a[i+1],f=(t-p.t)/(n.t-p.t);return {ist:p.m+(n.m-p.m)*f,prev:p,next:n,f,times:days[1].times,rise:days[1].rise,base,rate:(n.m-p.m)*MIN/(n.t-p.t)};}
const api={solar,geometricAltitude,dateBase,rawSchedule,schedule,state,fixed,names,DAY,MIN};if(typeof module!=='undefined')module.exports=api;else root.IST=api;
})(globalThis);
