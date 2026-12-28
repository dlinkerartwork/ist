'use strict';
(function(root){
 const SCHEMA='ist.geonames.pack.v1',MAX_BYTES=16*1024*1024,MAX_ROWS=5000;
 const norm=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const words=s=>norm(s).match(/[\p{L}\p{N}]+/gu)||[];
 const cc=x=>typeof x==='string'&&/^[A-Z]{2}$/.test(x);
 const str=(x,max=180)=>typeof x==='string'&&x.length<=max&&!/[\u0000-\u001f\u007f]/.test(x);
 const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
 function validate(p){
  if(!p||p.schema!==SCHEMA||p.source!=='GeoNames'||!cc(p.country)||!/^[a-f0-9]{64}$/.test(p.snapshot)||!int(p.part,1,10000)||!int(p.parts,p.part,10000)||!Array.isArray(p.rows)||p.rows.length<1||p.rows.length>MAX_ROWS)throw Error('Paket GeoNames tidak valid.');
  const ids=new Set();
  return p.rows.map(r=>{
   if(!Array.isArray(r)||r.length!==8)throw Error('Format titik tidak valid.');
   const [id,name,aliases,lat,lon,feature,admin,zone]=r;
   if(!int(id,1,2147483647)||ids.has(id)||!str(name)||!name.trim()||!Array.isArray(aliases)||aliases.length>32||!aliases.every(a=>str(a))||!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180||!str(feature,12)||!(/^(P\.[A-Z0-9]+|A\.ADM[1-5])$/.test(feature))||!Array.isArray(admin)||admin.length>4||!admin.every(a=>str(a))||!str(zone,80))throw Error('Data titik tidak valid: '+id);
   ids.add(id);const names=[name,...aliases,...admin],tokens=[...new Set(names.flatMap(words))].filter(x=>x.length<=180);
   if(tokens.length>512)throw Error('Terlalu banyak token pada titik '+id);
   return {key:p.country+':'+id,country:p.country,id,name,aliases,lat,lon,feature,admin,zone,tokens:tokens.map(x=>p.country+':'+x),text:names.map(norm).join(' ')};
  });
 }
 function countryName(country){try{return new Intl.DisplayNames(['id'],{type:'region'}).of(country)||country}catch{return country}}
 function result(r){return {name:[r.name,...r.admin.filter(x=>x&&x!==r.name),countryName(r.country)].join(', '),lat:r.lat,lon:r.lon,source:'geonames-reference',accuracy:null,feature:r.feature,country:r.country,id:r.id,datasetZone:r.zone}}
 function open(){
  return new Promise((resolve,reject)=>{
   if(!root.indexedDB)return reject(Error('Penyimpanan offline tidak tersedia.'));
   const q=root.indexedDB.open('ist-geonames-v1',1);
   q.onupgradeneeded=()=>{const d=q.result,s=d.createObjectStore('places',{keyPath:'key'});s.createIndex('country','country');s.createIndex('tokens','tokens',{multiEntry:true});const m=d.createObjectStore('packs',{keyPath:'key'});m.createIndex('country','country');};
   q.onsuccess=()=>{q.result.onversionchange=()=>q.result.close();resolve(q.result)};q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('Tutup jendela IST lain sebelum memakai database.'));
  });
 }
 const done=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=()=>reject(t.error||Error('Transaksi dibatalkan'));t.onerror=()=>{}});
 const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
 async function install(p){
  const rows=validate(p),db=await open();
  try{
   const t=db.transaction(['places','packs'],'readwrite'),finished=done(t),s=t.objectStore('places'),m=t.objectStore('packs');let problem=null,already=false;
   const q=m.index('country').getAll(p.country);
   q.onsuccess=()=>{
    const old=q.result;
    if(old.some(x=>x.snapshot!==p.snapshot||x.parts!==p.parts)){problem=Error('Versi paket berbeda. Hapus data negara lama dahulu.');t.abort();return}
    if(old.some(x=>x.part===p.part)){already=true;return}
    for(const r of rows){const a=s.add(r);a.onerror=()=>{problem=Error('ID permukiman duplikat antarbagian paket.');};}
    m.add({key:p.country+':'+p.part,country:p.country,snapshot:p.snapshot,part:p.part,parts:p.parts,count:rows.length});
   };
   try{await finished}catch(e){throw problem||e}
   return {country:p.country,count:rows.length,already};
  }finally{db.close()}
 }
 async function countries(){
  const db=await open();try{const t=db.transaction('packs','readonly'),all=await req(t.objectStore('packs').getAll()),map=new Map();
   for(const p of all){const a=map.get(p.country)||{country:p.country,name:countryName(p.country),count:0,installed:0,parts:p.parts};a.count+=p.count;a.installed++;map.set(p.country,a)}
   return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'id'));
  }finally{db.close()}
 }
 async function remove(country){
  if(!cc(country))throw Error('Negara tidak valid.');
  const db=await open();try{const t=db.transaction(['places','packs'],'readwrite'),finished=done(t);
   for(const store of ['places','packs']){const q=t.objectStore(store).index('country').openCursor(root.IDBKeyRange.only(country));q.onsuccess=()=>{const c=q.result;if(c){c.delete();c.continue()}}}
   await finished;
  }finally{db.close()}
 }
 function rank(rows,query,admin=''){
  const terms=words(query),filters=words(admin),name=norm(query);
  return rows.filter(r=>terms.every(t=>words(r.text).some(x=>x.startsWith(t)))&&filters.every(t=>words(r.admin.join(' ')).some(x=>x.startsWith(t))))
   .sort((a,b)=>(norm(b.name)===name)-(norm(a.name)===name)||(norm(b.name).startsWith(name))-(norm(a.name).startsWith(name))||a.name.localeCompare(b.name)||a.id-b.id).slice(0,30).map(result);
 }
 async function search(country,query,admin=''){
  if(!cc(country))return {rows:[],truncated:false};
  const terms=words(query).filter(x=>x.length>=2);if(!terms.length)return {rows:[],truncated:false};
  const token=terms.sort((a,b)=>b.length-a.length)[0],prefix=country+':'+token,db=await open();
  try{
   const t=db.transaction('places','readonly'),s=t.objectStore('places').index('tokens'),rows=new Map();
   let scanned=0,truncated=false;
   await new Promise((resolve,reject)=>{const q=s.openCursor(root.IDBKeyRange.bound(prefix,prefix+'\uffff'));q.onerror=()=>reject(q.error);q.onsuccess=()=>{const c=q.result;if(!c){resolve();return}if(++scanned>4000){truncated=true;resolve();return}rows.set(c.value.key,c.value);c.continue()}});
   return {rows:rank([...rows.values()],query,admin),truncated};
  }finally{db.close()}
 }
 const api={SCHEMA,MAX_BYTES,MAX_ROWS,validate,rank,countryName,install,countries,remove,search};if(typeof module==='object')module.exports=api;else root.ISTGeoPacks=api;
})(globalThis);
