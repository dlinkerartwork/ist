'use strict';
const E=require('../engine.js');
const GRACE=120000;
// One scheduler per desktop process; UTC instants are canonical.
function createAlarm({notify,now=Date.now}){
 let cfg=null,last=null,seen=new Map(),cache=null,dual=false;
 function configure(next,split=false){cfg=E.validate({...E.defaults,...next});dual=split===true;last=now();cache=null;}
 function tick(){
  const t=now(),start=last;last=t;
  for(const [k,v] of seen)if(t-v>3*E.DAY)seen.delete(k);
  if(!cfg?.alarm||start===null||t<=start)return [];
  const from=Math.max(start,t-GRACE),d=E.day(t,cfg);let events;
  try{if(!cache||cache.d!==d)cache={d,anchors:E.anchors(d,cfg)};events=cache.anchors.a}catch{cache=null;return []}
  const result=[];
  const pending=[];
  for(const a of events)for(const kind of cfg.lead?(dual?['pre','entry']:['pre']):['entry']){
   const due=a.t-(kind==='pre'?cfg.lead*E.MIN:0),key=kind+'|'+a.t+'|'+a.j;
   if(due>from&&due<=t&&!seen.has(key))pending.push({a,kind,due,key});
  }
  pending.sort((a,b)=>a.due-b.due);
  for(const {a,kind,key} of pending){seen.set(key,t);const event={title:kind==='pre'?cfg.lead+' menit menuju '+a.name:'Masuk waktu '+a.name,body:cfg.name+' · '+E.civil(a.t,cfg)+' · IST '+E.fmt(a.m),prayer:a.name,t:a.t,slot:a.j,kind};notify(event);result.push(event)}
  return result;
 }
 return {configure,tick};
}
module.exports={createAlarm,GRACE};
