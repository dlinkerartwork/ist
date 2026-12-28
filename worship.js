(function(root){'use strict';
const E=typeof module==='object'?require('./engine.js'):root.Engine,D=E.DAY,M=E.MIN;
const months=['Muharam','Safar','Rabiulawal','Rabiulakhir','Jumadilawal','Jumadilakhir','Rajab','Syakban','Ramadan','Syawal','Zulkaidah','Zulhijah'];
const defaults={method:'umalqura',official:null};
const formatters=new Map(),iso=d=>new Date(d).toISOString().slice(0,10);
function locationKey(c){return JSON.stringify([c.name,c.lat,c.lon,c.zone,c.zone==='manual'?c.tz:null])}
function parseStarts(csv){
 if(typeof csv!=='string'||csv.length>40000)throw Error('Data awal bulan tidak valid.');
 const rows=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 if(rows.shift()?.trim()!=='date,hijriYear,hijriMonth'||rows.length<2||rows.length>121)throw Error('Header date,hijriYear,hijriMonth; 2–121 awal bulan berurutan, termasuk awal bulan penutup.');
 const out=rows.map(line=>{const x=line.split(',').map(v=>v.trim());if(x.length!==3||!/^\d{4}-\d{2}-\d{2}$/.test(x[0])||!/^\d{1,4}$/.test(x[1])||!/^\d{1,2}$/.test(x[2]))throw Error('Format baris awal bulan salah.');const d=Date.parse(x[0]+'T00:00:00Z'),year=+x[1],month=+x[2];if(!Number.isFinite(d)||iso(d)!==x[0]||d<Date.UTC(1901,0,1)||d>=Date.UTC(2100,0,1)||year<1||month<1||month>12)throw Error('Tanggal awal bulan salah.');return {d,year,month};});
 for(let i=1;i<out.length;i++){const a=out[i-1],b=out[i];if(![29,30].includes((b.d-a.d)/D)||b.year*12+b.month!==a.year*12+a.month+1)throw Error('Bulan harus berurutan, panjang 29 atau 30 hari.');}
 return out;
}
function makeOfficial(csv,source,c){if(typeof source!=='string'||!source.trim()||source.length>250||/[\r\n]/.test(source))throw Error('Isi nama/URL otoritas (maks. 250 karakter).');parseStarts(csv);return {csv,source:source.trim(),location:locationKey(c)}}
function validateSettings(s,c){if(!['umalqura','tabular','official'].includes(s.method))throw Error('Metode kalender tidak valid.');if(s.method==='official'){if(!s.official||s.official.location!==locationKey(c))throw Error('Kalender rujukan tidak cocok dengan lokasi; pilih ulang atau impor kembali.');return {method:s.method,official:makeOfficial(s.official.csv,s.official.source,c)}}return {method:s.method,official:s.official||null}}
const officialCache=new WeakMap();
function hijriDate(d,c,s=defaults){
 if(s.method==='official'){const o=s.official;if(!o||o.location!==locationKey(c))return null;let rows=officialCache.get(o);if(!rows){rows=parseStarts(o.csv);officialCache.set(o,rows)}const i=rows.findIndex((a,i)=>i<rows.length-1&&d>=a.d&&d<rows[i+1].d);if(i<0)return null;const a=rows[i];return {year:a.year,month:a.month,day:(d-a.d)/D+1,source:'imported',label:o.source,monthLength:(rows[i+1].d-a.d)/D};}
 const cal=s.method==='tabular'?'islamic-civil':'islamic-umalqura';
 if(!formatters.has(cal))formatters.set(cal,new Intl.DateTimeFormat('en-u-ca-'+cal+'-nu-latn',{calendar:cal,numberingSystem:'latn',timeZone:'UTC',year:'numeric',month:'numeric',day:'numeric'}));
 const fm=formatters.get(cal);if(fm.resolvedOptions().calendar!==cal)return null;
 const x=Object.fromEntries(fm.formatToParts(d+(c.hijri||0)*D+12*3600000).map(v=>[v.type,v.value]));
 const r={year:+x.year,month:+x.month,day:+x.day,source:'estimate',label:s.method==='tabular'?'Hijriah tabular':'Umm al-Qura perangkat'};
 return Number.isInteger(r.year)&&r.month>=1&&r.month<=12&&r.day>=1&&r.day<=30?r:null;
}
function atInstant(t,d,c,s,schedule,previous=null){
 // Use actual calculated sunset where available, reference sunset when selected,
 // and published Maghrib as a clearly named proxy for imported prayer schedules.
 const sunset=schedule?(schedule.source.includes('imported')?schedule.times[3]:schedule.solarSet):NaN;
 if(!Number.isFinite(sunset))return {date:null,boundary:'unavailable'};
 const prior=previous?(previous.source.includes('imported')?previous.times[3]:previous.solarSet):NaN;
 return {date:hijriDate(d+(t>=sunset?D:Number.isFinite(prior)&&t<prior?-D:0),c,s),boundary:schedule.source.includes('imported')?'Magrib jadwal impor':schedule.source.includes('reference')?'Terbenam referensi':'Terbenam hasil hisab'};
}
function label(h){return h?h.day+' '+months[h.month-1]+' '+h.year+' H':'Tidak tersedia'}
function events(d,h){
 const weekday=new Date(d).getUTCDay(),items=[];
 const add=(id,name,kind,note='')=>items.push({id,name,kind,note});
 if(weekday===5)add('friday','Salat Jumat','prayer','Waktu dan pelaksanaan mengikuti masjid/otoritas setempat.');
 if(!h)return items;
 const m=h.month,n=h.day,blocked=(m===10&&n===1)||(m===12&&n>=10&&n<=13);
 if(m===1&&n===1)add('newyear','Tahun Baru Hijriah','event');
 if(m===3&&n===12)add('mawlid','Peringatan Maulid Nabi','event','Tanggal peringatan yang lazim, dapat berbeda menurut tradisi.');
 if(m===7&&n===27)add('isra','Peringatan Isra Mikraj','event','Tanggal peringatan yang lazim, bukan tanggal sejarah yang pasti.');
 if(m===8&&n===15)add('nisfu','Nisfu Syakban','event');
 if(m===9&&n===1)add('ramadan','Awal Ramadan','event');
 if(m===9&&n===17)add('nuzul','Peringatan Nuzululquran','event','Tradisi peringatan 17 Ramadan; tanggal sejarah tidak dipastikan.');
 if(m===9&&n>=21)add('lastnights','Sepuluh malam terakhir Ramadan (perkiraan)','event','Lailatulqadar tidak ditentukan tanggal pasti; mulai pencarian sejak malam 21.');
 if(m===10&&n===1)add('eidfitr','Idulfitri','event','Salat Id mengikuti jadwal setempat.');
 if(m===12&&n===8)add('tarwiyah','Hari Tarwiyah','event');
 if(m===12&&n===9)add('arafah','Hari Arafah','event','Wukuf mengikuti jadwal resmi Arab Saudi; tanggal setempat dapat berbeda.');
 if(m===12&&n===10)add('eidadha','Iduladha','event','Salat Id dan waktu kurban mengikuti ketentuan setempat.');
 if(m===12&&n>=11&&n<=13)add('tashriq','Hari Tasyrik','event');
 if(blocked){add('no-fast','Larangan puasa','restriction','Hari raya/Tasyrik; pengecualian fikih tertentu berlaku pada Tasyrik.');return items}
 if(m===9){add('ramadan-fast','Puasa Ramadan','fast','Batas puasa Subuh hingga Magrib; uzur mengikuti fikih.');return items}
 if(weekday===1||weekday===4)add('mon-thu','Puasa Senin–Kamis','fast');
 if(n>=13&&n<=15)add('white-days','Ayyamul Bidh','fast');
 if(m===1&&n===9)add('tasua','Puasa Tasua','fast');
 if(m===1&&n===10)add('ashura','Puasa Asyura','fast');
 if(m===12&&n===9)add('arafah-fast','Puasa Arafah','fast','Bagi yang tidak berhaji; ikuti penetapan setempat.');
 if(m===10&&n>1)add('shawwal','Kesempatan puasa enam hari Syawal','fast','Enam hari pilihan, bukan setiap hari wajib.');
 return items;
}
function daily(d,c,data){
 const a=data||E.anchors(d,c),t=a.today,prev=a.days[0],next=a.days[2],s=E.sunnahWindows(d,c,a);
 const marker=(id,name,time,note)=>({id,name,time,ist:E.state(time,a).ist,note});
 const night=(x,y)=>({firstEnd:x.times[3]+(y.times[0]-x.times[3])/3,mid:x.times[3]+(y.times[0]-x.times[3])/2});
 const p=night(prev,t),n=night(t,next);
 return {imsak:marker('imsak','Imsak',t.times[0]-10*M,'Kehati-hatian 10 menit; puasa mulai Subuh.'),isyraq:s.duha.available?marker('isyraq','Isyraq / awal Duha',s.duha.start,'Awal Duha, bukan jangkar baru.'):null,previousNight:[marker('first','Akhir sepertiga malam pertama',p.firstEnd,'Dari Magrib hingga Subuh.'),marker('mid','Pertengahan malam syar’i',p.mid,'Bukan selalu tengah malam sipil.')],nextNight:[marker('first','Akhir sepertiga malam pertama',n.firstEnd,'Dari Magrib hingga Subuh.'),marker('mid','Pertengahan malam syar’i',n.mid,'Bukan selalu tengah malam sipil.')],fast:{start:t.times[0],end:t.times[3]}};
}
function qibla(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||Math.abs(lat)===90)return null;
 const R=Math.PI/180,p=lat*R,k=21.4225*R,l=(39.8262-lon)*R;
 const y=Math.sin(l)*Math.cos(k),x=Math.cos(p)*Math.sin(k)-Math.sin(p)*Math.cos(k)*Math.cos(l);
 if(Math.hypot(x,y)<1e-8)return null;
 return (Math.atan2(y,x)/R+360)%360;
}
function month(d,c,s){const first=new Date(d);first.setUTCDate(1);const a=first.getTime();first.setUTCMonth(first.getUTCMonth()+1);return Array.from({length:(first.getTime()-a)/D},(_,i)=>{const day=a+i*D,h=hijriDate(day,c,s);return {d:day,h,events:events(day,h)}})}
const api={defaults,months,makeOfficial,validateSettings,parseStarts,hijriDate,atInstant,label,events,daily,qibla,month};if(typeof module==='object')module.exports=api;else root.Worship=api;
})(globalThis);
