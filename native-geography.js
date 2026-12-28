'use strict';
(function(root){
 const SCHEMA='ist.geography.sqlite.v1';
 const cc=x=>typeof x==='string'&&/^[A-Z]{2}$/.test(x);
 function terms(value){
  if(typeof value!=='string'||value.length>100)throw Error('Nama pencarian terlalu panjang.');
  return (value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).slice(0,16);
 }
 function match(query,admin=''){
  const q=terms(query),a=terms(admin);
  if(!q.some(x=>x.length>=2))return '';
  return [...q.map(x=>x+'*'),...a.map(x=>'admin:'+x+'*')].join(' ');
 }
 function catalog(raw){
  if(!raw)return {countries:[],total_places:0};
  if(raw.schema!==SCHEMA||!Array.isArray(raw.countries)||!/^[a-f0-9]{64}$/.test(raw.snapshot))throw Error('Katalog geografis tidak valid.');
  const seen=new Set();let total=0;
  for(const c of raw.countries){if(!cc(c.country)||seen.has(c.country)||!Number.isSafeInteger(c.count)||c.count<1||!Number.isSafeInteger(c.bytes)||c.bytes<1||!/^[a-f0-9]{64}$/.test(c.sha256))throw Error('Katalog negara tidak valid.');seen.add(c.country);total+=c.count}
  if(total!==raw.total_places)throw Error('Jumlah katalog tidak cocok.');
  return raw;
 }
 function display(r,country,countryName){
  if(!cc(country)||!Number.isSafeInteger(r.id)||!Number.isFinite(r.lat)||Math.abs(r.lat)>90||!Number.isFinite(r.lon)||Math.abs(r.lon)>180||typeof r.name!=='string'||!Array.isArray(r.admin))throw Error('Data koordinat tidak valid.');
  return {name:[r.name,...r.admin.filter(x=>x&&x!==r.name),countryName(country)].join(', '),lat:r.lat,lon:r.lon,source:'geonames-reference',accuracy:null,country,id:r.id,feature:r.feature,datasetZone:r.zone};
 }
 let requestId=0;const pending=new Map();
 root.ISTNativeGeoResult=(id,payload)=>{
  const p=pending.get(id);if(!p)return;pending.delete(id);clearTimeout(p.timer);
  try{const r=JSON.parse(payload);if(r.error)throw Error(r.error);p.resolve(r)}catch(e){p.reject(e)}
 };
 async function list(){
  if(root.istDesktop?.geoCatalog)return catalog(await root.istDesktop.geoCatalog());
  if(root.ISTAndroid?.geoCatalog)return catalog(JSON.parse(root.ISTAndroid.geoCatalog()));
  return catalog(null);
 }
 async function search(country,q,admin=''){
  if(!cc(country)||!match(q,admin))return {rows:[],truncated:false};
  if(root.istDesktop?.geoSearch)return root.istDesktop.geoSearch(country,q,admin);
  if(root.ISTAndroid?.geoSearch){
   return new Promise((resolve,reject)=>{
    const id=++requestId,timer=setTimeout(()=>{pending.delete(id);reject(Error('Pencarian geografis belum selesai. Coba lagi.'))},120000);
    pending.set(id,{resolve,reject,timer});
    try{root.ISTAndroid.geoSearch(id,country,q,admin)}catch(e){clearTimeout(timer);pending.delete(id);reject(e)}
   });
  }
  return {rows:[],truncated:false};
 }
 const api={SCHEMA,cc,terms,match,catalog,display,list,search};if(typeof module==='object')module.exports=api;else root.ISTNativeGeo=api;
})(globalThis);
