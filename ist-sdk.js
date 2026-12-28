'use strict';
(function(root){
 const E=typeof module==='object'?require('./engine.js'):root.Engine;
 const iso=t=>new Date(t).toISOString(),date=t=>iso(t).slice(0,10);
 function snapshot(now,settings,options={}){
  if(!Number.isSafeInteger(now)||now<Date.UTC(1901,0,2)||now>=Date.UTC(2099,11,30))throw Error('UTC instant outside supported range');
  if(!settings||typeof settings.name!=='string'||!Number.isFinite(settings.lat)||!Number.isFinite(settings.lon)||typeof settings.zone!=='string'||!Number.isFinite(settings.tz))throw Error('Explicit location required');
  const c=E.validate({...E.defaults,...settings}),d=E.day(now,c);
  const expiry=options.expires===undefined?now+2*3600000:options.expires;
  if(!Number.isSafeInteger(expiry)||expiry<now||expiry>now+2*3600000)throw Error('Invalid snapshot expiry');
  const r={schema:'ist.regional.snapshot.v1',generatedAt:now,expiresAt:expiry,utc:iso(now),civilDate:date(d),civil:E.civil(now,c,true),zone:c.zone,offsetHours:E.offset(now,c),clock:null,events:[],unavailable:[],alarmScheduling:false,official:false,mode:'regional'};
  if(options.includeLocation===true)r.location={name:c.name,lat:c.lat,lon:c.lon};
  try{const a=E.anchors(d,c),s=E.state(now,a);r.clock={time:E.fmt(s.ist,true),date:date(s.istDate),rate:s.rate}}catch(e){r.clock=null;r.clockReason=e.message}
  const seen=new Set();
  for(const day of [d-E.DAY,d,d+E.DAY]){
   try{const s=E.schedule(day,c);for(let i=0;i<5;i++){const at=s.times[i],key=i+'|'+at;if(at<now||at>=expiry||seen.has(key))continue;seen.add(key);r.events.push({slot:i,name:E.names[i],at,utc:iso(at),civil:E.civilOnCycle(at,c,day),ist:E.fmt(E.fixed[i]),source:s.source[i],cycleDate:date(day)})}}
   catch(e){r.unavailable.push({cycleDate:date(day),reason:e.message})}
  }
  r.events.sort((a,b)=>a.at-b.at||a.slot-b.slot);
  return r;
 }
 function next(s,now){if(!s||s.schema!=='ist.regional.snapshot.v1'||!Number.isFinite(now)||now<s.generatedAt||now>=s.expiresAt)return null;return s.events.find(e=>e.at>=now)||null}
 // Private native widget model, distinct from the public two-hour SDK contract.
 function widgetSnapshot(now,settings,{expires=now+48*3600000}={}){
  if(!Number.isSafeInteger(now)||!Number.isSafeInteger(expires)||expires<now||expires>now+48*3600000)throw Error('Invalid widget horizon');
  const c=E.validate({...E.defaults,...settings}),d=E.day(now,c),a=E.anchors(d,c),s=E.state(now,a),clock=a.clock||a.a;
  const start=clock.indexOf(s.prev);
  const end=Math.min(expires,clock.at(-1).t);
  if(end<=now||start<0)throw Error('Widget data expired');
  // Include the first anchor at/after expiry for interpolation, never advertise it as an active countdown beyond expiry.
  const anchors=[];
  for(const x of clock.slice(start)){
   anchors.push({at:x.t,m:x.m,name:x.name,source:x.source,civil:E.civil(x.t,c),ist:E.fmt(x.m)});
   if(x.t>=end)break;
  }
  return {schema:'ist.widget.clock.v1',mode:'regional',alarmScheduling:false,generatedAt:now,expiresAt:end,zone:c.zone,anchors};
 }
 const api={snapshot,next,widgetSnapshot};if(typeof module==='object')module.exports=api;else root.ISTSDK=api;
})(globalThis);
