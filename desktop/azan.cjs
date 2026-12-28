'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const MAX=20*1024*1024,MAX_MS=600000;
function slot(n){if(!Number.isInteger(n)||n<0||n>4)throw Error('Slot audio tidak valid');return n}
function format(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<12||bytes.length>MAX)throw Error('Ukuran audio tidak valid (maks. 20 MiB)');
 const b=Buffer.from(bytes),s=b.toString('ascii',0,4);
 if(s==='RIFF'&&b.toString('ascii',8,12)==='WAVE')return 'audio/wav';
 if(b.toString('ascii',0,3)==='ID3'||(b[0]===255&&(b[1]&224)===224))return 'audio/mpeg';
 if(s==='OggS'&&(b.subarray(0,128).includes(Buffer.from('OpusHead'))||b.subarray(0,128).includes(Buffer.from('vorbis'))))return 'audio/ogg';
 throw Error('Format tidak didukung. Gunakan MP3, WAV atau Ogg audio.');
}
function defaultName(n){return slot(n)===0?'Adzan_Subuh.mp3':'Adzan.mp3'}
function createStore(dir,defaultsDir=null){
 let chain=Promise.resolve();
 const serial=fn=>{const r=chain.then(fn);chain=r.catch(()=>{});return r};
 const file=n=>path.join(dir,'slot-'+slot(n)+'.json');
 const vfile=n=>path.join(dir,'volume-'+slot(n)+'.json');
 async function atomic(dest,data){await fs.mkdir(dir,{recursive:true});const tmp=dest+'.'+crypto.randomUUID()+'.tmp';try{await fs.writeFile(tmp,JSON.stringify(data),{flag:'wx'});await fs.rename(tmp,dest)}finally{await fs.rm(tmp,{force:true}).catch(()=>{})}}
 async function read(n){try{const dest=file(n);if((await fs.stat(dest)).size>Math.ceil(MAX/3)*4+4096)throw Error('Audio lokal terlalu besar');const x=JSON.parse(await fs.readFile(dest,'utf8')),bytes=Buffer.from(x.data,'base64');if(format(bytes)!==x.mime||typeof x.name!=='string'||!Number.isFinite(x.duration)||x.duration<=0||x.duration>MAX_MS)throw Error('Audio lokal tidak valid');return {...x,bytes}}catch(e){if(e.code==='ENOENT')return null;throw e}}
 async function volume(n){try{const v=JSON.parse(await fs.readFile(vfile(n),'utf8'));return Number.isInteger(v)&&v>=0&&v<=100?v:70}catch{return 70}}
 async function bundled(n){
  const name=defaultName(n);if(!defaultsDir)return null;
  try{const dest=path.join(defaultsDir,name),stat=await fs.stat(dest);if(!stat.isFile()||stat.size>MAX||stat.size<12)throw Error('Audio bawaan tidak valid');const bytes=await fs.readFile(dest);if(format(bytes)!=='audio/mpeg')throw Error('Audio bawaan bukan MP3');return {name,mime:'audio/mpeg',bytes,source:'default'}}catch(e){if(e.code==='ENOENT')return null;throw e}
 }
 async function selected(n){const x=await read(n);return x?{...x,source:'custom'}:bundled(n)}
 const info=async n=>{slot(n);const x=await selected(n);return {slot:n,name:x?.name||'',source:x?.source||'none',volume:await volume(n)}};
 return {
  info:n=>serial(()=>info(n)),
  save:(n,name,bytes,duration)=>serial(async()=>{slot(n);const mime=format(bytes);if(typeof name!=='string'||!Number.isFinite(duration)||duration<=0||duration>MAX_MS)throw Error('Durasi audio tidak valid (maks. 10 menit)');const label=path.basename(name).replace(/[\x00-\x1f\x7f]/g,'').slice(0,120)||'Audio lokal';await atomic(file(n),{name:label,mime,duration,data:Buffer.from(bytes).toString('base64')});return info(n)}),
  remove:n=>serial(async()=>{await fs.rm(file(n),{force:true});return info(n)}),
  volume:(n,v)=>serial(async()=>{slot(n);if(!Number.isInteger(v)||v<0||v>100)throw Error('Volume tidak valid');await atomic(vfile(n),v);return info(n)}),
  audio:n=>serial(async()=>{slot(n);const x=await selected(n);return x?{name:x.name,mime:x.mime,bytes:new Uint8Array(x.bytes),source:x.source,volume:await volume(n)}:null})
 };
}
module.exports={createStore,format,slot,defaultName,MAX,MAX_MS};
