'use strict';
const E=require('../engine.js'),C=require('./uhc-candidate.cjs'),S=require('./uhs-candidate.json'),spec=require('./universal-spec.json');
const D=E.DAY,iso=t=>new Date(t).toISOString().slice(0,10);
const expectedErrors=/^(Fenomena Matahari tidak lengkap|Jadwal tidak valid|Jadwal referensi tidak valid|Terbit, Asar atau terbenam tidak tersedia|Malam sebelum Subuh tidak valid|Malam setelah Magrib tidak valid|Hasil estimasi tidak berurutan|Urutan salat tidak valid|Urutan jangkar IST tambahan tidak valid|Waktu di luar rentang)/;
function verifySpec(){
 if(spec.productionEnabled||S.productionEnabled||C.spec.productionEnabled||spec.approval!=='not-approved')throw Error('Research contract cannot enable production');
 if(spec.components.hisab!==S.id||spec.components.calendar!==C.spec.id||C.spec.companion!==S.id)throw Error('Candidate mismatch');
 const mandatory=spec.time.anchors.filter(x=>x.kind==='mandatory').map(x=>x.minute),optional=Object.fromEntries(spec.time.anchors.filter(x=>x.kind==='optional').map(x=>[x.id,x.minute]));
 if(JSON.stringify(mandatory)!==JSON.stringify(E.fixed)||Object.keys(E.extraFixed).length!==Object.keys(optional).length||Object.entries(optional).some(([id,m])=>E.extraFixed[id]!==m))throw Error('Anchor mismatch');
 if(spec.time.rateWarning.min!==E.stabilityBounds.min||spec.time.rateWarning.max!==E.stabilityBounds.max||spec.time.rateWarning.clamp)throw Error('Rate policy mismatch');
 return true;
}
function configuration(location,mode='strict'){
 verifySpec();
 if(!['strict',...spec.modes.experimental.explicitAlternatives].includes(mode))throw Error('Unsupported research policy');
 if(!location||typeof location.name!=='string'||!location.name.trim()||typeof location.zone!=='string'||!Number.isFinite(location.lat)||!Number.isFinite(location.lon)||!Number.isFinite(location.tz))throw Error('Explicit location required');
 const {name,lat,lon,zone,tz}=location;
 return E.validate({...E.defaults,name,lat,lon,zone,tz,...S.candidate,offsets:S.candidate.offsets.slice(),profile:'custom',timetable:null,hijri:0,alarm:false,globalMode:mode});
}
function inverse(m,data){
 if(!Number.isFinite(m))throw Error('Invalid IST minute');
 const a=data.clock||data.a;
 if(!Array.isArray(a)||a.length<2||a.some((x,i)=>!Number.isFinite(x.m)||!Number.isFinite(x.t)||i&&(x.m<=a[i-1].m||x.t<=a[i-1].t)))throw Error('Invalid anchor window');
 if(m<a[0].m||m>a.at(-1).m)return null;
 const i=a.findIndex(x=>x.m>=m);
 if(a[i].m===m)return a[i].t;
 const l=a[i-1],r=a[i];return l.t+(m-l.m)/(r.m-l.m)*(r.t-l.t);
}
function snapshot(t,location,table,mode='strict'){
 if(!Number.isFinite(t)||t<Date.UTC(1901,0,2)||t>=Date.UTC(2099,11,30))throw Error('UTC instant outside research range');
 const c=configuration(location,mode),d=E.day(t,c);
 if(!table||table.candidateId!==C.spec.id||table.certified!==false||table.productionEnabled!==false||table.kind!=='research-calendar-not-official'||!Array.isArray(table.months))throw Error('Research calendar required');
 const result={standard:spec.id,hisab:S.id,calendar:C.spec.id,kind:'research-preview',official:false,productionEnabled:false,alarmScheduling:false,utc:new Date(t).toISOString(),civil:{date:iso(d),time:E.civil(t,c,true),zone:c.zone,offsetHours:E.offset(t,c)},location:{name:c.name,lat:c.lat,lon:c.lon,zone:c.zone,tz:c.tz},policy:{...S.candidate,globalMode:mode,offsets:c.offsets.slice()},solar:null,hijri:null};
 try{
  const a=E.anchors(d,c),s=E.state(t,a),v=E.segmentStability(s.prev,s.next);
  result.solar={status:'available',cycleDate:iso(d),istDate:iso(s.istDate),ist:E.fmt(s.ist,true),unwrappedMinutes:s.ist,rate:s.rate,rateStatus:v.status,activeInterval:{from:s.prev.name,to:s.next.name,fromSource:s.prev.source,toSource:s.next.source},prayers:a.today.times.map((x,i)=>({name:E.names[i],ist:E.fmt(E.fixed[i]),utc:new Date(x).toISOString(),civil:E.civilOnCycle(x,c,d),source:a.today.source[i]})),optional:a.additional.map(x=>({id:x.id,available:x.available,source:x.source,utc:x.available?new Date(x.t).toISOString():null,reason:x.reason||null}))};
 }catch(e){if(!expectedErrors.test(e.message))throw e;result.solar={status:'unavailable',reason:e.message}}
 const h=C.atInstant(table,t,c);result.hijri={status:h.date?'available':'unavailable',boundary:h.boundary,date:h.date,sunsetUtc:h.sunsetUtc??null,official:false};
 return result;
}
function productionGate(){return {allowed:false,standard:spec.id,open:{...spec.gates},reason:'Research-only candidate; code cannot authorize production or alarms.'}}
module.exports={spec,verifySpec,configuration,inverse,snapshot,productionGate};
