'use strict';
(function(root){
 const places=typeof module==='object'?require('./vendor/geographic-places.js'):root.ISTGeoPlaces;
 const G=typeof module==='object'?require('./geographic-timezone.js'):root.ISTGeographic;
 const L=typeof module==='object'?require('./location-engine.js'):root.ISTLocation;
 const pair=/^([+-]?\d{1,3}(?:\.\d+)?)\s*,\s*([+-]?\d{1,3}(?:\.\d+)?)$/;
 function point(lat,lon,source='manual',accuracy=null){
  if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180)throw Error('Koordinat di luar batas.');
  if(accuracy!==null&&(!Number.isFinite(accuracy)||accuracy<0||accuracy>100000))throw Error('Akurasi tidak valid.');
  return {lat,lon,source,accuracy};
 }
 function parsePair(s,source='manual'){const m=pair.exec(s.trim());if(!m)throw Error('Gunakan format lintang,bujur.');return point(Number(m[1]),Number(m[2]),source)}
 function parse(s,now=Date.now()){
  if(typeof s!=='string'||s.length>4096)throw Error('Input terlalu panjang atau tidak valid.');
  s=s.trim();if(pair.test(s))return parsePair(s);
  if(s.startsWith('ISTLOC1:')){
   const x=JSON.parse(s.slice(8));if(!x||typeof x!=='object')throw Error('Kode lokasi tidak valid.');
   if(x.schema!==1||!Number.isSafeInteger(x.at)||x.at>now+60000||now-x.at>86400000)throw Error('Kode lokasi kedaluwarsa (24 jam) atau tidak valid.');
   return point(x.lat,x.lon,'phone-transfer',x.accuracy??null);
  }
  throw Error('Masukkan koordinat lintang,bujur atau kode ISTLOC1.');
 }
 function transfer(c,now,accuracy=null){const p=point(c.lat,c.lon,'phone-transfer',accuracy);if(!Number.isSafeInteger(now))throw Error('Waktu tidak valid');return 'ISTLOC1:'+JSON.stringify({schema:1,lat:p.lat,lon:p.lon,accuracy:p.accuracy,at:now})}
 const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const index=places.map(p=>({p,n:norm(p.slice(0,3).join(' ')),name:norm(p[0])}));
 function search(q){q=norm(q);if(q.length<2)return [];return index.filter(x=>q.split(/\s+/).every(k=>x.n.includes(k))).sort((a,b)=>(b.name===q)-(a.name===q)||(b.name.startsWith(q))-(a.name.startsWith(q))||a.p[0].localeCompare(b.p[0])).slice(0,30).map(x=>({name:x.p.slice(0,3).filter(Boolean).join(', '),...point(x.p[3],x.p[4],'city-reference')}))}
 function proposal(p,now,deviceZone){const g=G.resolve(p.lat,p.lon,Math.min(50000,p.accuracy??0),now,deviceZone);return {...p,name:p.name||('Titik '+p.lat.toFixed(5)+', '+p.lon.toFixed(5)),geo:g}}
 function guard(old,next,worship){if(L.key(old)!==L.key(next)&&worship?.method==='official'&&worship.official?.location!==L.key(next))throw Error('Nonaktifkan kalender Hijriah impor sebelum mengubah lokasi.');return next}
 function quality(p){
  const source=p?.source||'unknown',a=p?.accuracy;
  const labels={'gps':'GPS perangkat','network':'Lokasi jaringan perangkat','browser-location':'Lokasi browser (penyedia tidak diketahui)','phone-transfer':'QR/kode dari perangkat lain','windows-estimate':'Perkiraan Windows','city-reference':'Titik referensi kota','geonames-reference':'Titik referensi GeoNames','map-point':'Titik peta offline','manual':'Koordinat manual','unknown':'Lokasi tersimpan (sumber belum diketahui)'};
  const radius=Number.isFinite(a)&&a>=0&&a<=100000?a:null;
  const level=radius===null?'Belum terukur':radius<=100?'Sangat baik (dilaporkan)':radius<=1000?'Baik (dilaporkan)':radius<=5000?'Perkiraan': 'Akurasi rendah';
  return {source,radius,level,label:(labels[source]||labels.unknown)+' · '+level+(radius===null?'':' · radius '+Math.ceil(radius)+' m')+(source==='phone-transfer'?' · pastikan kedua perangkat berada di lokasi yang sama':'')};
 }
 function downgrade(old,next){
  const a=quality(old).radius,b=quality(next).radius;return a!==null&&a<=1000&&(b===null||b>a);
 }
 function sensitivity(E,c,now,radiusKm){
  if(!Number.isFinite(radiusKm)||radiusKm<=0||radiusKm>100||!Number.isFinite(now))throw Error('Radius simulasi 0–100 km.');
  point(c.lat,c.lon);const d=E.day(now,c),base=E.rawDay(d,c),events=base.times.map((at,i)=>({name:E.names[i],maxSeconds:Number.isFinite(at)?0:null,missing:0}));
  const R=Math.PI/180,p=c.lat*R,l=c.lon*R;let samples=0;
  for(const fraction of [.5,1])for(let i=0;i<8;i++){
   const b=i*Math.PI/4,a=radiusKm*fraction/6371,x=Math.asin(Math.max(-1,Math.min(1,Math.sin(p)*Math.cos(a)+Math.cos(p)*Math.sin(a)*Math.cos(b)))),y=l+Math.atan2(Math.sin(b)*Math.sin(a)*Math.cos(p),Math.cos(a)-Math.sin(p)*Math.sin(x));
   const next={...c,lat:x/R,lon:((y/R+180)%360+360)%360-180};
   const candidates=[d-E.DAY,d,d+E.DAY].map(k=>E.rawDay(k,next)),ref=base.times[1];
   const matched=candidates.filter(z=>Number.isFinite(z.times[1])&&Number.isFinite(ref)).sort((u,v)=>Math.abs(u.times[1]-ref)-Math.abs(v.times[1]-ref))[0];
   samples++;
   for(let j=0;j<5;j++){const e=events[j],v=matched?.times[j];if(e.maxSeconds===null||!Number.isFinite(v)||Math.abs(matched.times[1]-ref)>12*3600000){e.missing++;continue}e.maxSeconds=Math.max(e.maxSeconds,Math.abs(v-base.times[j])/1000)}
  }
  return {radiusKm,samples,events,complete:events.every(e=>e.missing===0&&e.maxSeconds!==null),method:'raw-solar-sampled',imported:Boolean(c.timetable),globalMode:c.globalMode};
 }
 function mapPoint(view,p,w,h){const scale=w/360*view.zoom;return {lat:view.lat-(p.y-h/2)/scale,lon:view.lon+(p.x-w/2)/scale}}
 function mapGesture(view,from,to,ratio,w,h){
  if(!Number.isFinite(ratio)||ratio<=0||!(w>0&&h>0))throw Error('Gesture invalid');
  const anchor=mapPoint(view,from,w,h),zoom=Math.max(1,Math.min(512,view.zoom*ratio)),scale=w/360*zoom;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  return {zoom,lat:clamp(anchor.lat+(to.y-h/2)/scale,-90,90),lon:clamp(anchor.lon-(to.x-w/2)/scale,-180,180)};
 }
 const api={point,parse,transfer,search,proposal,guard,quality,downgrade,sensitivity,mapPoint,mapGesture};if(typeof module==='object')module.exports=api;else root.ISTLocationPicker=api;
})(globalThis);
