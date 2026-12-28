(function(root){'use strict';const S=typeof module==='object'?require('./solar.js'):root.IST, D=S.DAY,M=S.MIN,G=typeof module==='object'?require('./global.js'):root.ISTGlobal,P=typeof module==='object'?require('./profiles.js'):root.ISTProfiles,T=typeof module==='object'?require('./timetable.js'):root.ISTTimetable;
const cities=[['Semarang',-6.9667,110.4167,'Asia/Jakarta',7],['Jakarta',-6.2088,106.8456,'Asia/Jakarta',7],['Yogyakarta',-7.7956,110.3695,'Asia/Jakarta',7],['Surabaya',-7.2575,112.7521,'Asia/Jakarta',7],['Bandung',-6.9175,107.6191,'Asia/Jakarta',7],['Medan',3.5952,98.6722,'Asia/Jakarta',7],['Makassar',-5.1477,119.4327,'Asia/Makassar',8],['Denpasar',-8.65,115.2167,'Asia/Makassar',8],['Jayapura',-2.5337,140.7181,'Asia/Jayapura',9],['Makkah',21.4225,39.8262,'Asia/Riyadh',3],['London',51.5074,-.1278,'Europe/London',0],['Sydney',-33.8688,151.2093,'Australia/Sydney',10],['Tromsø',69.6492,18.9553,'Europe/Oslo',1],['Longyearbyen',78.2232,15.6469,'Europe/Oslo',1],['Reykjavík',64.1466,-21.9426,'Atlantic/Reykjavik',0],['Ushuaia',-54.8019,-68.303,'America/Argentina/Ushuaia',-3],['Auckland',-36.8485,174.7633,'Pacific/Auckland',12],['Kathmandu',27.7172,85.324,'Asia/Kathmandu',5.75]];
const defaults={name:'Semarang',lat:-6.9667,lon:110.4167,zone:'Asia/Jakarta',tz:7,fajr:20,isha:18,asr:1,margin:2,offsets:[0,0,0,0,0],theme:'dark',hijri:0,alarm:false,lead:0,globalMode:'strict',referenceLat:45,profile:'custom',ishaInterval:0,timetable:null};
const fm=new Map();function formatter(zone){if(!fm.has(zone))fm.set(zone,new Intl.DateTimeFormat('en-CA',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));return fm.get(zone)}
function parts(t,c){if(c.zone==='manual'){const a=new Date(t+c.tz*3600000);return [a.getUTCFullYear(),a.getUTCMonth()+1,a.getUTCDate(),a.getUTCHours(),a.getUTCMinutes(),a.getUTCSeconds()]}const p=Object.fromEntries(formatter(c.zone).formatToParts(t).map(x=>[x.type,x.value]));return ['year','month','day','hour','minute','second'].map(k=>Number(p[k]));}
function day(t,c){const p=parts(t,c);return Date.UTC(p[0],p[1]-1,p[2]);}function offset(t,c){if(c.zone==='manual')return c.tz;const p=parts(t,c);return (Date.UTC(p[0],p[1]-1,p[2],p[3],p[4],p[5])-Math.floor(t/1000)*1000)/3600000;}
const pad=n=>String(n).padStart(2,'0'),mod=(a,b)=>(a%b+b)%b;function fmt(v,seconds=false){const s=mod(Math.floor(v*60+1e-6),86400);return pad(Math.floor(s/3600))+':'+pad(Math.floor(s/60)%60)+(seconds?':'+pad(s%60):'')}
function civil(t,c,seconds=false){const p=parts(t,c);return pad(p[3])+':'+pad(p[4])+(seconds?':'+pad(p[5]):'')}
// A schedule is named by the civil date of local solar transit, not by every event's wall date.
function civilOnCycle(t,c,d){const n=(day(t,c)-d)/D;return civil(t,c)+(n?' ('+(n>0?'+':'')+n+'h)':'')}
function rawDay(d,c){const tz=offset(d+12*3600000,c),base=d-tz*3600000;const lon=c.lon+360*Math.round((15*tz-c.lon)/360);return S.rawSchedule(base,{...c,tz,lon});}
function calculatedSchedule(d,c){const raw=rawDay(d,c),mode=c.globalMode||'strict',r=G.resolve(raw,rawDay(d-D,c),rawDay(d+D,c),c,()=>rawDay(d,{...c,lat:Math.sign(c.lat||1)*Math.min(Math.abs(c.lat),c.referenceLat??45)})),times=r.times.map((t,i)=>Math.ceil(t/M)*M+(c.margin||0)*M+(c.offsets?.[i]||0)*M);if(!(times[0]<r.rise&&r.rise<times[1])||!times.every((t,i)=>!i||t>times[i-1])||day(raw.times[1],c)!==d||times.some(t=>Math.abs(day(t,c)-d)>D))throw Error('Jadwal tidak valid. Periksa lokasi, zona waktu dan koreksi.');const basis=r.source.includes('reference')?rawDay(d,{...c,lat:Math.sign(c.lat||1)*Math.min(Math.abs(c.lat),c.referenceLat??45)}):raw;return {times,rise:r.rise,d,source:r.source,solarNoon:basis.times[1],duhaRise:basis.duha,solarSet:basis.times[3],lowSun:basis.lowSun};}
const timeApi={day,offset,civil};
function importTimetable(csv,source,c){return T.make(csv,source,c,timeApi)}
function compareTimetable(csv,c){return T.compare(T.parse(csv,c,timeApi),d=>calculatedSchedule(d,c))}
function schedule(d,c){if(c.timetable){const r=T.rowsFor(c,timeApi).get(d);if(!r)throw Error('Tanggal tidak tersedia dalam jadwal impor. Tidak ada fallback otomatis.');return r;}return calculatedSchedule(d,c)}
const extraFixed=Object.freeze({lastThird:60,rise:330,duha:360,noonCaution:705,sunsetCaution:1050});
const extraNames=Object.freeze({lastThird:'Sepertiga malam terakhir',rise:'Matahari terbit (Syuruq)',duha:'Awal Duha',noonCaution:'Awal zona menjelang Zuhur',sunsetCaution:'Awal zona menjelang terbenam'});
function duhaBounds(d,c,today){
 const imported=today.source.includes('imported');
 let start=imported?today.rise+28*M:Math.max(today.rise+20*M,today.duhaRise);
 let end=imported?today.times[1]-15*M:Math.min(today.solarNoon-10*M,today.times[1]-10*M);
 if(imported){const raw=rawDay(d,c);if(Number.isFinite(raw.duha))start=Math.max(start,raw.duha);if(Number.isFinite(raw.times[1]))end=Math.min(end,raw.times[1]-10*M)}
 start=Math.ceil(start/M)*M;end=Math.floor(end/M)*M;
 return {start,end,available:Number.isFinite(start)&&Number.isFinite(end)&&start>today.rise&&start>today.times[0]&&start<end&&end<today.times[1]};
}
function sunsetBounds(d,c,today){
 const raw=today.source.includes('imported')?rawDay(d,c):null;
 const set=raw?raw.times[3]:today.solarSet,low=raw?raw.lowSun:today.lowSun;
 return {set,start:Number.isFinite(low)&&Number.isFinite(set)?Math.floor(Math.min(low,set-20*M)/M)*M:NaN};
}
function thirdStart(a,b){return Math.ceil((a.times[3]+(b.times[0]-a.times[3])*2/3)/M)*M}
function expandClock(days,c,a){
 const added=[],byDay=[];
 for(let i=0;i<days.length;i++){
  const today=days[i],prev=days[i-1],d=today.d,base=(i-1)*1440;
  const duha=duhaBounds(d,c,today),sunset=sunsetBounds(d,c,today);
  const source=today.source.includes('imported')?'imported-estimate':today.source.includes('reference')?'reference':'solar-estimate';
  const possible=[
   ['lastThird',prev?thirdStart(prev,today):NaN,prev?.times[4],today.times[0],prev&&[...prev.source,...today.source].every(x=>x==='solar')?'schedule':'schedule-estimate'],
   ['rise',today.rise,today.times[0],today.times[1],today.source.includes('imported')?'imported':today.source.includes('reference')?'reference':'solar'],
   ['duha',duha.available?duha.start:NaN,today.rise,today.times[1],source],
   ['noonCaution',duha.available?duha.end:NaN,duha.start,today.times[1],source],
   ['sunsetCaution',sunset.start,today.times[2],today.times[3],source]
  ];
  const status=possible.map(([id,t,lo,hi,origin])=>{
   const m=base+extraFixed[id],name=extraNames[id];
   const available=[t,lo,hi].every(Number.isFinite)&&lo<t&&t<hi;
   const entry={id,t,m,name,source:origin,available,kind:'optional',reason:available?null:'Fenomena tidak tersedia atau urutan jangkar bertabrakan.'};
   if(available)added.push(entry);
   return entry;
  });
  byDay.push(status);
 }
 const clock=[...a,...added].sort((x,y)=>x.m-y.m);
 if(!clock.every((x,i)=>!i||(x.t>clock[i-1].t&&x.m>clock[i-1].m)))throw Error('Urutan jangkar IST tambahan tidak valid.');
 return {clock,additional:byDay[1]};
}
function anchors(d,c){return anchorsFromDays(d,c,[-1,0,1].map(i=>schedule(d+i*D,c)));}
function anchorsFromDays(d,c,days){if(!Array.isArray(days)||days.length!==3||days.some((x,i)=>!x||x.d!==d+(i-1)*D))throw Error('Tiga hari jadwal berurutan diperlukan.');const a=days.flatMap((x,i)=>x.times.map((t,j)=>({t,m:(i-1)*1440+S.fixed[j],name:S.names[j],j,source:x.source[j]})));if(!a.every((x,i)=>!i||x.t>a[i-1].t))throw Error('Urutan salat tidak valid.');return {a,today:days[1],days,...expandClock(days,c,a)};}
// Provisional engineering diagnostic, not a religious rule or a rate clamp.
const stabilityBounds=Object.freeze({min:0.2,max:5});
function segmentStability(prev,next,bounds=stabilityBounds){
 const durationMs=next.t-prev.t,spanMinutes=next.m-prev.m;
 if(!Number.isFinite(durationMs)||!Number.isFinite(spanMinutes)||durationMs<=0||spanMinutes<=0)throw Error('Segmen IST tidak valid.');
 if(!Number.isFinite(bounds.min)||!Number.isFinite(bounds.max)||bounds.min<=0||bounds.max<bounds.min)throw Error('Batas penelitian laju tidak valid.');
 const rate=spanMinutes*M/durationMs;
 return {durationMs,spanMinutes,rate,status:rate>bounds.max?'fast':rate<bounds.min?'slow':'within',mandatoryOnly:prev.kind!=='optional'&&next.kind!=='optional'};
}
function state(t,data){const a=data.clock||data.a,{today}=data;let i=a.findIndex(x=>x.t>t)-1;if(i<0||i>=a.length-1)throw Error('Waktu di luar rentang');const prev=a[i],next=a[i+1],f=(t-prev.t)/(next.t-prev.t);const ist=prev.m+f*(next.m-prev.m);return {prev,next,f,ist,istDate:Number.isFinite(today?.d)?today.d+Math.floor(ist/1440)*D:null,rate:(next.m-prev.m)*M/(next.t-prev.t),today};}
// Worship windows share boundaries with optional clock anchors.
function sunnahWindows(d,c,data=anchors(d,c)){
 const [yesterday,today,tomorrow]=data.days;
 const up=t=>Math.ceil(t/M)*M,down=t=>Math.floor(t/M)*M;
 function window(id,name,start,end,source,note){
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)return {id,name,available:false,note:'Rentang tidak tersedia.'};
  const a=state(start,data).ist,b=state(end,data).ist;
  return {id,name,available:true,start,end,startIST:a,endIST:b,source,note};
 }
 const imported=today.source.includes('imported'),reference=today.source.includes('reference');
 // Imported tables have no exact solar transit or 5-degree timestamp. Use an explicit approximation.
 const {start,end,available}=duhaBounds(d,c,today);
 const duha=available?window('duha','Duha',start,end,imported?'imported-estimate':reference?'reference':'solar-estimate','Awal dan akhir perkiraan; ikuti rujukan setempat.'):{id:'duha',name:'Duha',available:false,note:'Fenomena atau rentang Duha tidak tersedia.'};
 function night(a,b){
  const maghrib=a.times[3],isha=a.times[4],fajr=b.times[0],lastThird=thirdStart(a,b);
  const estimated=[...a.source,...b.source].some(x=>x!=='solar');
  const source=estimated?'schedule-estimate':'schedule';
  return [
   window('tahajjud','Tahajud · waktu utama',Math.max(isha,lastThird),fajr,source,'Setelah Isya dan tidur; sepertiga malam terakhir dari Magrib hingga Subuh.'),
   window('witir','Witir',isha,fajr,source,'Setelah melaksanakan Isya; selesai sebelum Subuh.')
  ];
 }
 return {duha,previousNight:night(yesterday,today),nextNight:night(today,tomorrow)};
}
// Solar markers and caution windows; selected boundaries also serve as optional anchors.
function prayerRestrictions(d,c,data=anchors(d,c)){
 const t=data.today,imported=t.source.includes('imported'),reference=t.source.includes('reference');
 const raw=imported?rawDay(d,c):null;
 const source=imported?'imported-estimate':reference?'reference':'solar-estimate';
 const noon=imported?raw.times[1]:t.solarNoon,set=imported?raw.times[3]:t.solarSet,low=imported?raw.lowSun:t.lowSun;
 const down=x=>Math.floor(x/M)*M,up=x=>Math.ceil(x/M)*M;
 const marker=(id,name,time,origin)=>Number.isFinite(time)&&time>=data.a[0].t&&time<data.a.at(-1).t?{id,name,available:true,time,ist:state(time,data).ist,source:origin}:{id,name,available:false};
 function range(id,name,start,end,kind,note){
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end||start<data.a[0].t||end>=data.a.at(-1).t)return {id,name,available:false,kind,note};
  return {id,name,available:true,start,end,startIST:state(start,data).ist,endIST:state(end,data).ist,kind,source,note};
 }
 const duha=sunnahWindows(d,c,data).duha;
 const morningEnd=duha.available?duha.start:NaN;
 // Conservative UI margins, not exact legal boundaries. Respect physical sunset separately from Maghrib.
 const noonStart=duha.available?duha.end:NaN;
 const noonEnd=up(Math.max(noon+M,t.times[1]));
 const sunsetStart=sunsetBounds(d,c,t).start;
 const sunsetEnd=up(set);
 const windows=[
  range('after-fajr','Setelah salat Subuh',t.times[0],morningEnd,'conditional','Mulai setelah benar-benar melaksanakan Subuh, bukan saat azan. Rentang jadwal hanya batas kemungkinan.'),
  range('sunrise','Saat Matahari terbit',down(t.rise),morningEnd,'solar','Perkiraan dari terbit hingga Matahari cukup tinggi; memakai batas awal Duha.'),
  range('transit','Sekitar istiwa / zawal',noonStart,noonEnd,'solar','Zona hati-hati; batas awal memakai akhir Duha, akhir tidak sebelum kulminasi lewat. Ada perbedaan pengecualian fikih.'),
  range('after-asr','Setelah salat Asar',t.times[2],sunsetEnd,'conditional','Mulai setelah benar-benar melaksanakan Asar, bukan saat azan. Rentang jadwal hanya batas kemungkinan.'),
  range('sunset','Menjelang Matahari terbenam',sunsetStart,sunsetEnd,'solar','Perkiraan: Matahari turun ke 5 derajat atau 20 menit sebelum terbenam, mana yang lebih awal; bukan definisi fikih universal.')
 ];
 return {markers:[marker('rise','Matahari terbit (Syuruq)',t.rise,imported?'imported':reference?'reference':'solar'),marker('noon','Kulminasi (Istiwa)',noon,source),marker('set','Matahari terbenam',set,source)],windows,source};
}
function month(d,c){const dt=new Date(d),y=dt.getUTCFullYear(),m=dt.getUTCMonth(),first=Date.UTC(y,m,1),last=Date.UTC(y,m+1,1);return Array.from({length:(last-first)/D},(_,i)=>{const d=first+i*D;try{return schedule(d,c)}catch(e){return {d,error:e.message}}});}
function ics(rows,c,lead){const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');const esc=s=>String(s).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m);const now=stamp(Date.now()),l=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//IST Clock//Calendar v1//ID','CALSCALE:GREGORIAN'];for(const r of rows){if(r.error)continue;r.times.forEach((t,i)=>{l.push('BEGIN:VEVENT','UID:'+t+'-'+i+'@ist-clock.local','DTSTAMP:'+now,'DTSTART:'+stamp(t),'DTEND:'+stamp(t+5*M),'SUMMARY:'+esc('Salat '+S.names[i]),'DESCRIPTION:'+esc('Metode '+r.source[i]+' | '+(r.source[i]==='imported'?'Sumber impor: '+c.timetable.source:'Profil '+P.get(P.normalize(c).profile).label)+' | '+c.name+' | IST '+fmt(S.fixed[i])+' | Verifikasi jadwal setempat.'),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc('Salat '+S.names[i]),'TRIGGER:'+ (lead?'-PT'+lead+'M':'PT0M'),'END:VALARM','END:VEVENT')})}l.push('END:VCALENDAR');return l.join('\r\n')+'\r\n';}
function validate(c){c=P.normalize(c);if(!Number.isInteger(c.ishaInterval)||c.ishaInterval<0||c.ishaInterval>180)throw Error('Interval Isya harus 0–180 menit.');if(!c.name||!Number.isFinite(c.lat)||Math.abs(c.lat)>90||!Number.isFinite(c.lon)||Math.abs(c.lon)>180||!Number.isFinite(c.tz)||c.tz< -12||c.tz>14||![1,2].includes(c.asr)||![c.fajr,c.isha].every(x=>Number.isFinite(x)&&x>=10&&x<=25)||!Number.isInteger(c.margin)||c.margin<0||c.margin>15||!Array.isArray(c.offsets)||c.offsets.length!==5||!c.offsets.every(x=>Number.isInteger(x)&&x>=-15&&x<=15)||!['dark','light','auto'].includes(c.theme)||![-2,-1,0,1,2].includes(c.hijri)||![0,5,10,15].includes(c.lead))throw Error('Pengaturan tidak valid.');if(!G.methods.includes(c.globalMode||'strict')||!Number.isFinite(c.referenceLat??45)||(c.referenceLat??45)<1||(c.referenceLat??45)>45)throw Error('Metode global atau lintang referensi tidak valid.');if(c.zone!=='manual')formatter(c.zone);if(c.timetable){if(c.timetable.location!==T.locationKey(c))throw Error('Nonaktifkan jadwal impor sebelum mengubah lokasi.');c.timetable=importTimetable(c.timetable.csv,c.timetable.source,c);}return c;}
const api={...S,...P,importTimetable,compareTimetable,calculatedSchedule,rawDay,anchorsFromDays,segmentStability,stabilityBounds,timetableHeader:T.HEADER,sunnahWindows,prayerRestrictions,extraFixed,extraNames,cities,defaults,parts,day,offset,fmt,civil,civilOnCycle,schedule,anchors,state,month,ics,validate};if(typeof module==='object')module.exports=api;else root.Engine=api;})(globalThis);
