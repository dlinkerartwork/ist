'use strict';
// Local bridge for consumers that can run Node. No network or alarm writes.
const fs=require('node:fs'),S=require('../ist-sdk.js');
try{
 const file=process.argv[2];if(!file||fs.statSync(file).size>24000)throw Error('Provide a bounded IST-snapshot.json');
 const s=JSON.parse(fs.readFileSync(file,'utf8')),now=Date.now();
 if(s.schema!=='ist.regional.snapshot.v1'||s.mode!=='regional'||s.alarmScheduling!==false||s.official!==false||!Number.isSafeInteger(s.generatedAt)||!Number.isSafeInteger(s.expiresAt)||s.expiresAt-s.generatedAt>7200000||now<s.generatedAt||now>=s.expiresAt||!Array.isArray(s.events))throw Error('Snapshot expired or invalid');
 const event=S.next(s,now);
 console.log(JSON.stringify({status:'available',clockSnapshot:s.clock?.time??null,generatedAt:s.generatedAt,expiresAt:s.expiresAt,nextPrayer:event?{name:event.name,utc:event.utc,source:event.source}:null}));
}catch(e){console.log(JSON.stringify({status:'unavailable',reason:e.message}));process.exitCode=1}
