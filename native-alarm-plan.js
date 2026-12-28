'use strict';
(function(root){
 const E=typeof module==='object'?require('./engine.js'):root.Engine,D=E.DAY;
 const maxDays=30,autoAge=D;
 function build(now,c,mode='manual',last=null,verified=false,dual=false){
  if(!Number.isFinite(now)||!['automatic','manual','fixed'].includes(mode))throw Error('Invalid alarm plan input');
  const expires=mode==='automatic'?(verified&&Number.isFinite(last?.at)?Math.min(now+D,last.at+D):now):now+maxDays*D;
  const events=[],errors=[],keys=new Set();
  if(c.alarm&&expires>now){
   const cfg=E.validate({...c}),d=E.day(now,cfg),end=E.day(expires,cfg)+D;
   // Include previous cycle for late Isha, next cycle for early Fajr.
   for(let day=d-D;day<=end;day+=D){
    let s;try{s=E.schedule(day,cfg)}catch(e){errors.push({date:new Date(day).toISOString().slice(0,10),reason:e.message});continue}
    for(let i=0;i<5;i++){
     const prayer=s.times[i],source=s.source[i];
     const stages=cfg.lead?(dual?['pre','entry']:['pre']):['entry'];
     for(const kind of stages){
      const due=prayer-(kind==='pre'?cfg.lead*E.MIN:0),id=(kind==='pre'?'pre:':'')+i+'|'+prayer;
      if(!Number.isSafeInteger(due)||!Number.isSafeInteger(prayer)||due<=now||due>=expires||keys.has(id))continue;
      keys.add(id);
      const title=kind==='pre'?cfg.lead+' menit menuju '+E.names[i]:'Masuk waktu '+E.names[i];
      events.push({id,due,prayer,slot:i,kind,title,body:cfg.name.slice(0,100)+' · '+E.civilOnCycle(prayer,cfg,day)+' · IST '+E.fmt(E.fixed[i])+' · '+(source==='solar'?'Hisab lokal':source==='imported'?'Jadwal impor':'Estimasi '+source),source});
     }
    }
   }
  }
  events.sort((a,b)=>a.due-b.due||a.id.localeCompare(b.id));
  return {schema:1,enabled:Boolean(c.alarm&&expires>now),automatic:mode==='automatic',expires:Math.max(now,expires),events,errors};
 }
 const api={build,maxDays,autoAge};if(typeof module==='object')module.exports=api;else root.ISTNativeAlarmPlan=api;
})(globalThis);
