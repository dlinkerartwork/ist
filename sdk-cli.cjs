'use strict';
const fs=require('node:fs'),S=require('./ist-sdk.js');
try{
 const [file,instant]=process.argv.slice(2);
 if(!file||process.argv.length>4)throw Error('Usage: node sdk-cli.cjs settings.json [UTC_ISO]');
 if(fs.statSync(file).size>250000)throw Error('Settings file too large');
 const c=JSON.parse(fs.readFileSync(file,'utf8')),t=instant===undefined?Date.now():Date.parse(instant);
 if(instant!==undefined&&(!instant.endsWith('Z')||!Number.isFinite(t)))throw Error('Explicit UTC ISO timestamp required');
 process.stdout.write(JSON.stringify(S.snapshot(t,c),null,2)+'\n');
}catch(e){console.error(e.message);process.exitCode=1}
