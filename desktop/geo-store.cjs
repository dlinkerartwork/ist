'use strict';
const fs=require('node:fs'),path=require('node:path'),N=require('../native-geography.js');
function createGeoStore(dir){
 let manifest=null,active=null,db=null;
 function catalog(){
  if(manifest)return manifest;
  const file=path.join(dir,'catalog.json');
  if(!fs.existsSync(file))return null;
  manifest=N.catalog(JSON.parse(fs.readFileSync(file,'utf8')));return manifest;
 }
 function close(){if(db)db.close();db=null;active=null}
 function search(country,query,admin){
  if(!N.cc(country))throw Error('Negara tidak valid.');
  const term=N.match(query,admin);if(!term)return {rows:[],truncated:false};
  const entry=catalog()?.countries.find(c=>c.country===country);if(!entry)throw Error('Negara belum tersedia.');
  if(active!==country){
   close();const file=path.join(dir,country+'.db');
   if(fs.statSync(file).size!==entry.bytes)throw Error('Database geografis rusak.');
   const {DatabaseSync}=require('node:sqlite');db=new DatabaseSync(file,{readOnly:true});active=country;
  }
  const rows=db.prepare("SELECT p.id,p.name,p.admin_json,p.lat,p.lon,p.feature,p.zone FROM names JOIN places p ON p.id=names.docid WHERE names MATCH ? ORDER BY CASE WHEN lower(p.name)=lower(?) THEN 0 ELSE 1 END,p.name COLLATE NOCASE,p.id LIMIT 31").all(term,query.trim());
  return {rows:rows.slice(0,30).map(r=>({...r,admin:JSON.parse(r.admin_json),admin_json:undefined})),truncated:rows.length>30};
 }
 return {catalog,search,close};
}
module.exports={createGeoStore};
