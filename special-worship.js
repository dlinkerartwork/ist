(function(root){'use strict';
const E=typeof module==='object'?require('./engine.js'):root.Engine,W=typeof module==='object'?require('./worship.js'):root.Worship,D=E.DAY;
const iso=t=>new Date(t).toISOString().slice(0,10);
function parseDate(s){if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s))throw Error('Gunakan tanggal YYYY-MM-DD.');const t=Date.parse(s+'T00:00:00Z');if(!Number.isFinite(t)||iso(t)!==s||t<Date.UTC(1901,0,1)||t>=Date.UTC(2100,0,1))throw Error('Tanggal tidak valid.');return t}
function fastPlan(d,h,daudStart=''){
 if(!h||W.events(d,h).some(x=>x.kind==='restriction'))return null;
 if(h.month===9)return 'Ramadan';
 if(!daudStart)return null;
 const n=(d-parseDate(daudStart))/D;
 if(n<0||n%2!==0||h.month===8&&h.day>=16)return null;
 return 'Daud (rencana)';
}
function plan(d,c,s,daudStart=''){
 const h=W.hijriDate(d,c,s),next=W.hijriDate(d+D,c,s),items=[];
 const add=(id,name,note,start=null,end=null)=>items.push({id,name,note,start,end});
 let a=null,duha=null;try{a=E.anchors(d,c);duha=E.sunnahWindows(d,c,a).duha}catch{}
 const t=a?.today,prev=a?.days[0],tom=a?.days[2];
 if(new Date(d).getUTCDay()===5)add('friday','Salat Jumat','Rentang panduan Zuhur sampai sebelum Asar; jam khutbah dan jamaah mengikuti masjid. Ada perbedaan fikih.',t?.times[1]??null,t?.times[2]??null);
 if(h?.month===9)add('tarawih-prev','Tarawih malam sebelumnya','Setelah melaksanakan Isya malam sebelumnya hingga Subuh.',prev?.times[4]??null,t?.times[0]??null);
 if(next?.month===9)add('tarawih-next','Tarawih malam ini','Setelah melaksanakan Isya hingga Subuh besok.',t?.times[4]??null,tom?.times[0]??null);
 if(next?.month===9&&next.day===17)add('nuzul-night','Malam peringatan Nuzululquran','Tradisi peringatan 17 Ramadan, bukan kepastian tanggal sejarah.');
 if(next?.month===9&&next.day>=21)add('last-nights','Malam-malam akhir Ramadan','Lailatulqadar tidak ditentukan tanggal pasti.');
 if((h?.month===10&&h.day===1)||(h?.month===12&&h.day===10))add('eid',h.month===10?'Salat Idulfitri':'Salat Iduladha','Rentang kehati-hatian Duha; jam pelaksanaan ditentukan masjid.',duha?.available?duha.start:null,duha?.available?duha.end:null);
 if(h?.month===9)add('fitrah','Zakat fitrah','Persiapkan dan tunaikan sesuai ketentuan setempat sebelum salat Idulfitri; awal waktu berbeda menurut mazhab.');
 if(h?.month===10&&h.day===1)add('fitrah-eid','Zakat fitrah sebelum salat Id','Waktu utama setelah fajar hingga sebelum pelaksanaan salat Id. Ikuti amil setempat.',t?.times[0]??null,null);
 if(h?.month===12&&h.day>=10&&h.day<=13){const sunset=t?(t.source.includes('imported')?t.times[3]:t.solarSet):null;add('kurban','Panduan waktu kurban',h.day===10?'Mulai setelah salat Iduladha sesuai ketentuan setempat.':h.day===13?'Hari terakhir menurut pendapat sampai 13 Zulhijah; mazhab lain sampai 12.':'Hari Tasyrik; batas akhir berbeda menurut mazhab.',null,h.day===13&&Number.isFinite(sunset)?sunset:null)}
 const fast=fastPlan(d,h,daudStart);if(fast)add('fast','Puasa '+fast,'Rencana, bukan penetapan kewajiban pribadi; cek kalender, kondisi dan fikih.',t?.times[0]??null,t?.times[3]??null);
 return {h,next,items,fast,source:h?.source||'unavailable'};
}
function hajj(start,source){
 const d=parseDate(start);if(typeof source!=='string'||!source.trim()||source.length>250||/[\r\n]/.test(source))throw Error('Isi sumber tanggal 1 Zulhijah Arab Saudi.');
 return ['Tarwiyah / persiapan Armuzna','Arafah: wukuf; malam berikutnya Muzdalifah','Hari Nahar: Mina, jumrah dan rangkaian manasik','Tasyrik: Mina dan jumrah','Tasyrik: pilihan nafar awal sesuai aturan','Tasyrik: nafar tsani sesuai aturan'].map((name,i)=>({date:iso(d+(i+7)*D),day:i+8,name,source:source.trim(),zone:'Asia/Riyadh'}));
}
function reminders(d,c,s,daudStart,mode,lead=30){
 if(!['ramadan','daud','both'].includes(mode)||![0,10,30,60].includes(lead))throw Error('Pilihan pengingat tidak valid.');
 if(mode!=='ramadan'&&!daudStart)throw Error('Isi tanggal mulai pola Daud.');if(daudStart)parseDate(daudStart);
 const rows=W.month(d,c,s),stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//IST Clock//Fasting plan v1//ID','CALSCALE:GREGORIAN'];let count=0,missing=0;
 for(const r of rows){const kind=fastPlan(r.d,r.h,daudStart);if(!r.h){missing++;continue}if(!kind||mode==='ramadan'&&kind!=='Ramadan'||mode==='daud'&&kind==='Ramadan')continue;
 let a;try{a=E.schedule(r.d,c)}catch{missing++;continue}
 const start=a.times[0],end=a.times[3];count++;lines.push('BEGIN:VEVENT','UID:fast-'+start+'@ist-clock.local','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(start),'DTEND:'+stamp(end),'SUMMARY:Puasa '+kind,'DESCRIPTION:Rencana IST. Verifikasi kalender dan jadwal lokal.','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Pengingat persiapan puasa','TRIGGER:'+(lead?'-PT'+lead+'M':'PT0M'),'END:VALARM','END:VEVENT');}
 lines.push('END:VCALENDAR');return {ics:lines.join('\r\n')+'\r\n',count,missing};
}
const api={parseDate,fastPlan,plan,hajj,reminders};if(typeof module==='object')module.exports=api;else root.SpecialWorship=api;
})(globalThis);
