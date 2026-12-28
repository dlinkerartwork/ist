'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{createStore,defaultName}=require('./desktop/azan.cjs'),os=require('node:os');
const files={
 'Adzan.mp3':{size:1423360,sha:'43ade766272ff9c89c86908959df6ddd7f3a34961897caf09f965a3841e1bcd2'},
 'Adzan_Subuh.mp3':{size:706744,sha:'29b076d0e0eb2b279768d3e7a7787144131435400be2ddc3ed00049d60e2db34'}
};
async function run(){
 const dir=path.join(__dirname,'assets','azan'),count=Object.keys(files).filter(n=>fs.existsSync(path.join(dir,n))).length;
 assert(count===0||count===2,'Both original recordings must be installed together');
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ist-default-azan-'));
 try{
  const s=createStore(temp,dir);
  for(let n=0;n<5;n++){const name=n===0?'Adzan_Subuh.mp3':'Adzan.mp3';assert.equal(defaultName(n),name);const i=await s.info(n),a=await s.audio(n);assert.equal(i.source,count?'default':'none');
   if(count){const data=Buffer.from(a.bytes);assert.equal(a.name,name);assert.equal(a.source,'default');assert.equal(data.length,files[name].size);assert.equal(crypto.createHash('sha256').update(data).digest('hex'),files[name].sha)}
   else assert.equal(a,null);
  }
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
 for(const f of ['package.json','android/app/build.gradle'])assert(fs.readFileSync(path.join(__dirname,f),'utf8').includes('assets/azan/*.mp3'),f+' packaging');
 if(!count){if(process.argv.includes('--require-assets'))throw Error('Both original MP3 assets still need installation');console.log('Default mapping and missing-asset fallback PASS; ORIGINAL MP3 PACKAGING PENDING')}
 else console.log('All five default slots, exact original SHA256 and packaged-source selection PASS');
}
run().catch(e=>{console.error(e);process.exitCode=1});
