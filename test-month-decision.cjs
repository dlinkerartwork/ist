const assert=require('node:assert/strict'),E=require('./engine.js'),W=require('./worship.js'),M=require('./month-decision.js');
const c=E.defaults,seed={start:'2026-01-20',year:1447,month:8},iso=t=>t===null?null:new Date(t).toISOString().slice(0,10);
const r=M.decide({...seed,method:'mabims',region:'indonesia'},c);assert.equal(r.rows.length,13);assert.equal(r.matched,0);assert.equal(iso(r.start),'2026-02-19');
const eid=M.decide({start:'2026-02-19',year:1447,month:9,method:'mabims',region:'indonesia'},c);assert.equal(iso(eid.start),'2026-03-21');
const k=M.decide({...seed,method:'khgt'},c);assert(k.status==='unresolved'||iso(k.start)==='2026-02-18');if(k.status==='unresolved')assert.equal(k.start,null);else assert(k.matched>0);
const w=M.decide({...seed,method:'wujud'},c);assert.equal(w.length,30);
const a=M.decide({...seed,method:'authority',officialDate:'2026-02-19',source:'Kemenag reference'},c);assert.equal(a.status,'reported');assert.equal(a.length,30);assert.equal(W.parseStarts(M.draft(a)).length,2);
for(const [outcome,length] of [['seen',29],['not-seen',30],['pending',null]]){const r=M.decide({...seed,method:'rukyat',outcome,source:'Synthetic report'},c);assert.equal(r.length,length);if(length===null)assert.throws(()=>M.draft(r))}
assert.throws(()=>M.decide({...seed,method:'authority',officialDate:'2026-02-20',source:'test'},c));assert.throws(()=>M.decide({...seed,method:'rukyat',outcome:'seen',source:''},c));assert.throws(()=>M.decide({...seed,start:'2026-02-30',method:'wujud'},c));
const rollover=M.decide({start:'2026-05-18',year:1447,month:12,method:'authority',officialDate:'2026-06-16',source:'synthetic'},c);assert.equal(rollover.nextYear,1448);assert.equal(rollover.nextMonth,1);
const polar=M.decide({...seed,method:'mabims',region:'local'},{...c,lat:90,lon:0,zone:'manual',tz:0});assert.equal(polar.start,null);
console.log(JSON.stringify({regionalRamadan:iso(r.start),regionalSyawal:iso(eid.start),khgtRamadan:iso(k.start),khgtStatus:k.status,khgtRule:k.rule,alaska:k.rows[0],nzDawn:k.dawn,wujud:w.length,rukyat:'PASS',authority:'PASS',draft:'PASS',rollover:'PASS',polar:'PASS'}));
