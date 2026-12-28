'use strict';
(function(root){
 const modes=['automatic','manual','fixed'],interval=15*60*1000,maxAccuracy=1000,minMovement=500;
 const initial=()=>({mode:'manual',last:null});
 function valid(x,limit=maxAccuracy){return x&&Number.isFinite(x.lat)&&Math.abs(x.lat)<=90&&Number.isFinite(x.lon)&&Math.abs(x.lon)<=180&&Number.isFinite(x.accuracy)&&x.accuracy>=0&&x.accuracy<=limit&&typeof x.zone==='string'&&x.zone.length>0&&Number.isFinite(x.tz)&&x.tz>=-12&&x.tz<=14}
 function normalize(x){const s=initial();if(!x||!modes.includes(x.mode))return s;s.mode=x.mode;if(x.last&&valid(x.last)&&Number.isFinite(x.last.at))s.last={lat:x.last.lat,lon:x.last.lon,accuracy:x.last.accuracy,zone:x.last.zone,tz:x.last.tz,at:x.last.at,source:['gps','network','browser-location'].includes(x.last.source)?x.last.source:'unknown'};return s}
 function distance(a,b){const r=Math.PI/180,d=(b.lat-a.lat)*r,l=(b.lon-a.lon)*r,h=Math.sin(d/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(l/2)**2;return 12742000*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))))}
 function key(c){return JSON.stringify([c.name,c.lat,c.lon,c.zone,c.zone==='manual'?c.tz:null])}
 function assess(cfg,worship,fix,last,force=false){
  if(!valid(fix))return {status:'inaccurate'};
  const zoneChanged=cfg.zone!==fix.zone||(fix.zone==='manual'&&cfg.tz!==fix.tz);
  const moved=distance(cfg,fix),threshold=Math.max(minMovement,fix.accuracy+(last?.accuracy||0));
  if(!force&&!zoneChanged&&moved<threshold)return {status:'unchanged',distance:moved};
  const next={...cfg,name:'Lokasi perangkat',lat:Number(fix.lat.toFixed(5)),lon:Number(fix.lon.toFixed(5)),zone:fix.zone,tz:fix.tz};
  if((cfg.timetable&&cfg.timetable.location!==key(next))||(worship?.method==='official'&&worship.official?.location!==key(next)))return {status:'import-blocked',distance:moved};
  return {status:'update',next,distance:moved};
 }
 function controller({request,onResult,onStatus,now=Date.now}){
  let seq=0,pending=null,lastAttempt=-Infinity,blocked=false;
  function cancel(){seq++;pending=null}
  function start({manual=false,force=false,prompt=false,networkOnly=false}={}){
   if(pending||(!manual&&!force&&(blocked||now()-lastAttempt<interval)))return false;
   const id=++seq;pending={id,manual,force,networkOnly};lastAttempt=now();if(force||manual)blocked=false;onStatus('requesting');
   try{request(id,prompt,{manual,networkOnly})}catch(e){failure(id,e.message,false)}return true;
  }
  function success(id,fix){if(!pending||pending.id!==id)return false;const q=pending;pending=null;onResult(fix,q);return true}
  function failure(id,msg,denied=false){if(!pending||pending.id!==id)return false;pending=null;if(denied)blocked=true;onStatus('failed',msg);return true}
  return {start,success,failure,cancel,pending:()=>pending?.id??null,isManual:()=>Boolean(pending?.manual)};
 }
 const api={modes,interval,maxAccuracy,minMovement,initial,normalize,valid,distance,key,assess,controller};if(typeof module==='object')module.exports=api;else root.ISTLocation=api;
})(globalThis);
