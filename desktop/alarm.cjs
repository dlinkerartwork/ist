'use strict';
const E=require('../engine.js');
const GRACE=120000;
// One scheduler per desktop process; UTC instants are canonical.
function createAlarm({notify,now=Date.now}){
 let cfg=null,last=null,seen=new Map(),cache=null;
 function configure(next){cfg=E.validate({...E.defaults,...next});last=now();cache=null;}
 function tick(){
  const t=now(),start=last;last=t;
  for(const [k,v] of seen)if(t-v>3*E.DAY)seen.delete(k);
  if(!cfg?.alarm||start===null||t<=start)return [];
  const from=Math.max(start,t-GRACE),d=E.day(t,cfg);let events;
  try{if(!cache||cache.d!==d)cache={d,anchors:E.anchors(d,cfg)};events=cache.anchors.a}catch{cache=null;return []}
  const result=[];
  for(const a of events){const due=a.t-cfg.lead*E.MIN,key=a.t+'|'+a.j;if(due>from&&due<=t&&!seen.has(key)){seen.set(key,t);const event={title:cfg.lead?cfg.lead+' menit menuju '+a.name:'Masuk waktu '+a.name,body:cfg.name+' · '+E.civil(a.t,cfg)+' · IST '+E.fmt(a.m),prayer:a.name,t:a.t};notify(event);result.push(event)}}
  return result;
 }
 return {configure,tick};
}
module.exports={createAlarm,GRACE};
