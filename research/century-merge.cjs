'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{sites}=require('./century-audit.cjs');
function merge(reports){
 assert(reports.length>0);const first=reports[0],shards=first.shards,rows=reports.flatMap(r=>r.sites);
 assert.equal(reports.length,shards);assert.equal(new Set(reports.map(r=>r.shard)).size,shards);
 for(const r of reports){assert.equal(r.shards,shards);assert.equal(r.first,first.first);assert.equal(r.lastExclusive,first.lastExclusive);assert.deepEqual(r.policy,first.policy);assert.deepEqual(r.runtime,first.runtime);assert.deepEqual(r.sites.map(s=>s.name),sites.filter((_,i)=>i%shards===r.shard).map(s=>s[0]));}
 assert.equal(rows.length,sites.length);assert.equal(new Set(rows.map(r=>r.name)).size,sites.length);
 const days=(Date.parse(first.lastExclusive)-Date.parse(first.first))/86400000;
 for(const s of rows)assert.equal(s.days,days);
 const sum=fn=>rows.reduce((n,r)=>n+fn(r),0),group=keys=>Object.fromEntries([...new Set(rows.flatMap(r=>Object.keys(keys(r))))].sort().map(k=>[k,sum(r=>keys(r)[k]||0)]));
 const mode=k=>({scheduleValid:sum(r=>r[k].scheduleValid),scheduleUnavailable:sum(r=>r[k].scheduleUnavailable),clockValid:sum(r=>r[k].clockValid),clockUnavailable:sum(r=>r[k].clockUnavailable),estimatedSchedules:sum(r=>r[k].estimatedSchedules),mandatoryAnchors:sum(r=>r[k].mandatoryAnchors),optionalAnchors:sum(r=>r[k].optionalAnchors),segments:sum(r=>r[k].segments),continuityChecks:sum(r=>r[k].continuityChecks),continuityMismatches:sum(r=>r[k].continuityMismatches),scheduleErrors:group(r=>r[k].scheduleErrors),clockErrors:group(r=>r[k].clockErrors),missingOptional:group(r=>r[k].missingOptional),minRate:Math.min(...rows.map(r=>r[k].minRate??Infinity)),maxRate:Math.max(...rows.map(r=>r[k].maxRate??-Infinity))});
 return {schema:1,first:first.first,lastExclusive:first.lastExclusive,runtime:first.runtime,policy:first.policy,locationCount:rows.length,dayLocations:sum(r=>r.days),rawMissing:group(r=>r.rawMissing),rawComplete:sum(r=>r.rawComplete),rawOrderInvalid:sum(r=>r.rawOrderInvalid),offsetChanges:sum(r=>r.offsetChanges),civilDateMissing:sum(r=>r.civilDateMissing),strict:mode('strict'),reference:mode('reference'),fajrComparison:{pairs:sum(r=>r.fajrComparison.pairs),unavailable:sum(r=>r.fajrComparison.unavailable),min:Math.min(...rows.map(r=>r.fajrComparison.min??Infinity)),max:Math.max(...rows.map(r=>r.fajrComparison.max??-Infinity)),mean:sum(r=>r.fajrComparison.sum)/Math.max(1,sum(r=>r.fajrComparison.pairs))},sites:rows};
}
if(require.main===module){const dir=process.argv[2]||'century-parts',out=process.argv[3]||'century-summary.json';const reports=fs.readdirSync(dir).filter(n=>/^part-\d+\.json$/.test(n)).map(n=>JSON.parse(fs.readFileSync(path.join(dir,n),'utf8')));const r=merge(reports);fs.writeFileSync(out,JSON.stringify(r,null,2)+'\n');const {sites,...summary}=r;console.log(JSON.stringify(summary,null,2));}
module.exports={merge};
