'use strict';
(function(root){
 const E=typeof module==='object'?require('./engine.js'):root.Engine,L=typeof module==='object'?require('./location-engine.js'):root.ISTLocation,G=typeof module==='object'?require('./geographic-timezone.js'):root.ISTGeographic,P=typeof module==='object'?require('./native-alarm-plan.js'):root.ISTNativeAlarmPlan;
 const SDK=typeof module==='object'?require('./ist-sdk.js'):root.ISTSDK;
 const horizon=2*3600000,maxAge=120000;
 function evaluate(input,fix,now){
  const fail=status=>({status,plan:null});
  if(!input||input.mode!=='automatic'||!input.cfg?.alarm)return fail('disabled');
  if(!Number.isFinite(now)||!Number.isFinite(fix?.at)||fix.at>now+5000||now-fix.at>maxAge)return fail('stale');
  try{
   const c=E.validate({...input.cfg});if(!L.valid(fix))return fail('inaccurate');
   const g=G.resolve(fix.lat,fix.lon,fix.accuracy,now,fix.zone);
   // No session override or user confirmation in an invisible worker.
   if(G.decision(g)!=='apply')return fail('zone-conflict');
   const accepted={...fix,zone:g.zone,tz:g.tz},q=L.assess(c,input.worship,accepted,input.last);
   if(q.status!=='update'&&q.status!=='unchanged')return fail(q.status);
   const next=E.validate(q.next||c),plan=P.build(now,next,'automatic',accepted,true,input.dual===true);
   plan.expires=Math.min(plan.expires,accepted.at+horizon);
   plan.events=plan.events.filter(x=>x.due<plan.expires);
   if(plan.expires<=now)return fail('stale');
   if(!plan.enabled)return fail('disabled');
   let widget=null;try{widget=SDK.widgetSnapshot(now,next,{expires:plan.expires})}catch{} // An unavailable clock must not invalidate a valid prayer plan.
   return {status:'accepted',cfg:next,last:accepted,plan,widget,geo:G.label(g)};
  }catch{return fail('calculation-failed')}
 }
 const api={evaluate,horizon,maxAge};if(typeof module==='object')module.exports=api;else root.ISTTravel=api;
})(globalThis);
