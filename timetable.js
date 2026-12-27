(function(root){'use strict';
const HEADER='date,fajr,sunrise,dhuhr,asr,maghrib,isha',DAY=86400000,MIN=60000;
function locationKey(c){return JSON.stringify([c.name,c.lat,c.lon,c.zone,c.zone==='manual'?c.tz:null])}
function parse(csv,c,api){
 if(typeof csv!=='string'||csv.length>100000)throw Error('CSV terlalu besar atau tidak valid.');
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 if(lines.shift()?.trim().toLowerCase()!==HEADER||lines.length<1||lines.length>366)throw Error('Gunakan header '+HEADER+' dan 1–366 hari.');
 const rows=new Map();
 for(const line of lines){const cells=line.split(',').map(s=>s.trim());if(cells.length!==7||!/^\d{4}-\d{2}-\d{2}$/.test(cells[0]))throw Error('Baris CSV tidak valid.');
 const d=Date.parse(cells[0]+'T00:00:00Z');if(!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==cells[0]||d<Date.UTC(1901,0,1)||d>=Date.UTC(2100,0,1)||rows.has(d))throw Error('Tanggal tidak valid atau duplikat: '+cells[0]);
 const offsets=new Set([-2,-1,0,1,2].map(x=>api.offset(d+x*DAY,c)));const values=cells.slice(1).map(s=>{
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Gunakan jam 24 jam HH:mm: '+s);
 const [h,m]=s.split(':').map(Number),wall=d+(60*h+m)*MIN;
 const matches=[...offsets].map(o=>wall-o*3600000).filter(t=>api.day(t,c)===d&&api.civil(t,c)===s);
 if(matches.length!==1)throw Error('Jam lokal tidak ada atau ambigu (DST): '+cells[0]+' '+s);return matches[0]});
 if(!values.every((v,i)=>!i||v>values[i-1]))throw Error('Urutan Subuh–Terbit–Zuhur–Asar–Magrib–Isya tidak valid: '+cells[0]);
 const [fajr,rise,dhuhr,asr,maghrib,isha]=values;rows.set(d,{d,rise,times:[fajr,dhuhr,asr,maghrib,isha],source:Array(5).fill('imported')});}
 return rows;
}
function make(csv,source,c,api){if(typeof source!=='string'||!source.trim()||source.trim().length>250||/[\r\n]/.test(source))throw Error('Isi nama atau URL sumber jadwal (maksimal 250 karakter).');parse(csv,c,api);return {csv,source:source.trim(),location:locationKey(c)}}
const cache=new WeakMap();
function rowsFor(c,api){const t=c.timetable;if(!t||t.location!==locationKey(c))throw Error('Jadwal impor tidak cocok dengan lokasi. Impor ulang atau nonaktifkan.');const old=cache.get(c);if(old&&old.csv===t.csv&&old.location===t.location)return old.rows;const rows=parse(t.csv,c,api);cache.set(c,{csv:t.csv,location:t.location,rows});return rows}
function compare(rows,calculate){const details=[],failures=[];for(const [d,r] of rows){let a;try{a=calculate(d)}catch(e){failures.push({date:new Date(d).toISOString().slice(0,10),error:e.message});continue}r.times.forEach((t,i)=>details.push({date:new Date(d).toISOString().slice(0,10),prayer:i,delta:(a.times[i]-t)/MIN,calculated:a.times[i],reference:t}));}const abs=details.map(x=>Math.abs(x.delta)),n=abs.length;return {count:n,mae:n?abs.reduce((a,b)=>a+b,0)/n:null,max:n?Math.max(...abs):null,early:details.filter(x=>x.delta<0).length,within2:abs.filter(v=>v<=2).length,details,failures}}
const api={HEADER,locationKey,parse,make,rowsFor,compare};if(typeof module==='object')module.exports=api;else root.ISTTimetable=api;
})(globalThis);
