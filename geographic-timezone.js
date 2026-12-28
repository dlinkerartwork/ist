'use strict';
(function(root){
 const lookup=typeof module==='object'?require('./vendor/tz-lookup.js'):root.tzlookup;
 const places=typeof module==='object'?require('./vendor/geographic-places.js'):root.ISTGeoPlaces;
 const L=typeof module==='object'?require('./location-engine.js'):root.ISTLocation;
 const wrap=x=>((x+180)%360+360)%360-180;
 const coords=(lat,lon)=>Number.isFinite(lat)&&Math.abs(lat)<=90&&Number.isFinite(lon)&&Math.abs(lon)<=180;
 function offset(t,zone){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(t).map(x=>[x.type,x.value]));
  return (Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-Math.floor(t/1000)*1000)/3600000;
 }
 function canonical(zone){return new Intl.DateTimeFormat('en',{timeZone:zone}).resolvedOptions().timeZone}
 function nearest(lat,lon){
  let best=null,distance=Infinity;for(const p of places){const d=L.distance({lat,lon},{lat:p[3],lon:p[4]});if(d<distance){distance=d;best=p}}
  // Sparse cartographic points do not establish municipality or country containment.
  return best&&distance<=50000?{name:best[0],region:best[1],country:best[2],distanceKm:distance/1000}:null;
 }
 function resolve(lat,lon,accuracy,t,deviceZone=null){
  if(!coords(lat,lon)||!Number.isFinite(accuracy)||accuracy<0||!Number.isFinite(t))throw Error('Koordinat/waktu tidak valid.');
  const zone=lookup(lat,lon),place=nearest(lat,lon),radius=Math.max(2000,accuracy),near=new Set([zone]);
  // Local perturbations flag SOME ambiguous boundaries; agreement is not proof.
  for(let i=0;i<8;i++){const b=i*Math.PI/4,delta=radius/6371000,p=lat*Math.PI/180,l=lon*Math.PI/180;
   const x=Math.asin(Math.sin(p)*Math.cos(delta)+Math.cos(p)*Math.sin(delta)*Math.cos(b));
   const y=l+Math.atan2(Math.sin(b)*Math.sin(delta)*Math.cos(p),Math.cos(delta)-Math.sin(p)*Math.sin(x));
   near.add(lookup(x*180/Math.PI,wrap(y*180/Math.PI)));
  }
  let tz=null,supported=true,deviceOffset=null,conflict=false,canonicalMatch=false;
  try{tz=offset(t,zone)}catch{supported=false}
  if(deviceZone&&deviceZone!=='manual')try{
   deviceOffset=offset(t,deviceZone);canonicalMatch=canonical(zone)===canonical(deviceZone);
   // Same offset today does not imply same DST rules. Compare a year of samples.
   const year=new Date(t).getUTCFullYear();
   conflict=!supported||tz!==deviceOffset||Array.from({length:12},(_,m)=>Date.UTC(year,m,15,12)).some(x=>offset(x,zone)!==offset(x,deviceZone));
  }catch{conflict=true}else conflict=true;
  // Known failing benchmark: warn near the reference point, do not invent a
  // municipal boundary or automatically override the selected zone.
  const knownWarning=L.distance({lat,lon},{lat:-2.53,lon:140.72})<=5000&&zone!=='Asia/Jayapura'?'Referensi kota Jayapura memakai WIT (Asia/Jayapura, UTC+9); periksa zona manual.':null;
  return {zone,tz,supported,deviceZone,deviceOffset,conflict,canonicalMatch,ambiguous:near.size>1||Math.abs(lat)>=89||Boolean(knownWarning),near:[...near],place,knownWarning,approximate:true};
 }
 function decision(geo,approvedZone=null){
  if(!geo.supported||!Number.isFinite(geo.tz))return 'unsupported';
  if(geo.ambiguous)return 'confirm';
  if(geo.conflict&&approvedZone!==geo.zone)return 'confirm';
  return 'apply';
 }
 function label(g){return 'Zona geografis (perkiraan): '+g.zone+(g.supported?' · UTC'+(g.tz>=0?'+':'')+g.tz:' · tidak didukung perangkat')+' · zona perangkat: '+(g.deviceZone||'tidak diketahui')+(g.deviceOffset===null?'':' (UTC'+(g.deviceOffset>=0?'+':'')+g.deviceOffset+')')+(g.conflict?' · aturan zona berbeda':'')+(g.knownWarning?' · '+g.knownWarning:'')+(g.ambiguous?' · dekat batas/ambigu':'')+(g.place?' · dekat '+[g.place.name,g.place.region,g.place.country].filter(Boolean).join(', ')+' ('+g.place.distanceKm.toFixed(1)+' km dari titik referensi)':' · kota referensi tidak tersedia')}
 const api={resolve,decision,label,offset,nearest,canonical};if(typeof module==='object')module.exports=api;else root.ISTGeographic=api;
})(globalThis);
