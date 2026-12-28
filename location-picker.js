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
 function search(q){q=norm(q);if(q.length<2)return [];return places.map(p=>({p,n:norm(p.slice(0,3).join(' ')),name:norm(p[0])})).filter(x=>q.split(/\s+/).every(k=>x.n.includes(k))).sort((a,b)=>(b.name===q)-(a.name===q)||(b.name.startsWith(q))-(a.name.startsWith(q))||a.p[0].localeCompare(b.p[0])).slice(0,30).map(x=>({name:x.p.slice(0,3).filter(Boolean).join(', '),...point(x.p[3],x.p[4],'city-reference')}))}
 function proposal(p,now,deviceZone){const g=G.resolve(p.lat,p.lon,Math.min(50000,p.accuracy??0),now,deviceZone);return {...p,name:p.name||('Titik '+p.lat.toFixed(5)+', '+p.lon.toFixed(5)),geo:g}}
 function guard(old,next,worship){if(L.key(old)!==L.key(next)&&worship?.method==='official'&&worship.official?.location!==L.key(next))throw Error('Nonaktifkan kalender Hijriah impor sebelum mengubah lokasi.');return next}
 const api={point,parse,transfer,search,proposal,guard};if(typeof module==='object')module.exports=api;else root.ISTLocationPicker=api;
})(globalThis);
