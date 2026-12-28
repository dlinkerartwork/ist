'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),E=require('./engine.js'),{createAlarm}=require('./desktop/alarm.cjs'),{createStore,format}=require('./desktop/azan.cjs');
async function run(){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ist-azan-'));try{
  const s=createStore(dir),bytes=Buffer.alloc(8044,128);bytes.write('RIFF');bytes.writeUInt32LE(8036,4);bytes.write('WAVE',8);bytes.write('fmt ',12);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(8000,24);bytes.writeUInt32LE(8000,28);bytes.writeUInt16LE(1,32);bytes.writeUInt16LE(8,34);bytes.write('data',36);bytes.writeUInt32LE(8000,40);
  assert.equal(format(bytes),'audio/wav');assert.throws(()=>format(Buffer.alloc(44)));
  assert.equal((await s.info(0)).name,'');await s.save(0,'subuh.wav',bytes,1000);await s.volume(0,40);await s.save(1,'zuhur.wav',bytes,2000);
  assert.equal((await s.audio(0)).volume,40);assert.equal((await s.info(1)).volume,70);assert.equal((await createStore(dir).info(0)).name,'subuh.wav');
  await assert.rejects(()=>s.save(0,'bad',Buffer.alloc(44),1000));await assert.rejects(()=>s.save(0,'bad.wav',bytes,600001));assert.equal((await s.info(0)).name,'subuh.wav');
  await assert.rejects(()=>s.audio(5));await s.remove(0);assert.equal(await s.audio(0),null);assert.equal((await s.info(1)).name,'zuhur.wav');
 }finally{await fs.rm(dir,{recursive:true,force:true})}
 const cfg={...E.defaults,alarm:true,lead:5},due=E.schedule(Date.UTC(2026,11,28),cfg).times[1];let t=due-5*E.MIN-1000,events=[];const a=createAlarm({now:()=>t,notify:x=>events.push(x)});a.configure(cfg,true);t+=1000;assert.equal(a.tick()[0].kind,'pre');t=due;assert.equal(a.tick()[0].kind,'entry');assert.equal(events[1].slot,1);assert.equal(a.tick().length,0);a.configure(cfg,true);t=due+1000;assert.equal(a.tick().length,0);
 console.log('Desktop audio store, limits, persistence, per-slot isolation, dual alarm and dedupe PASS');
}
run().catch(e=>{console.error(e);process.exitCode=1});
