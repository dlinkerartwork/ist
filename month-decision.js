(function(root){'use strict';
const A=typeof module==='object'?require('./vendor/astronomy.min.js'):root.Astronomy,E=typeof module==='object'?require('./engine.js'):root.Engine,L=typeof module==='object'?require('./lunar.js'):root.Lunar,W=typeof module==='object'?require('./worship.js'):root.Worship,D=E.DAY;
const iso=t=>new Date(t).toISOString().slice(0,10);
const sites={
 indonesia:[['Sabang',5.89,95.32,'Asia/Jakarta'],['Medan',3.59,98.67,'Asia/Jakarta'],['Padang',-.95,100.35,'Asia/Jakarta'],['Jakarta',-6.21,106.85,'Asia/Jakarta'],['Semarang',-6.97,110.42,'Asia/Jakarta'],['Surabaya',-7.25,112.75,'Asia/Jakarta'],['Pontianak',-.03,109.34,'Asia/Pontianak'],['Makassar',-5.14,119.41,'Asia/Makassar'],['Kupang',-10.18,123.6,'Asia/Makassar'],['Manado',1.49,124.84,'Asia/Makassar'],['Ambon',-3.7,128.18,'Asia/Jayapura'],['Jayapura',-2.53,140.72,'Asia/Jayapura'],['Merauke',-8.49,140.4,'Asia/Jayapura']],
 malaysia:[['Langkawi',6.35,99.8,'Asia/Kuala_Lumpur'],['Kuala Lumpur',3.14,101.69,'Asia/Kuala_Lumpur'],['Johor Bahru',1.49,103.74,'Asia/Kuala_Lumpur'],['Kuching',1.55,110.36,'Asia/Kuching'],['Kota Kinabalu',5.98,116.07,'Asia/Kuching']],
 brunei:[['Bandar Seri Begawan',4.9,114.94,'Asia/Brunei']],singapore:[['Singapura',1.35,103.82,'Asia/Singapore']]
};
const america=[['Alaska — titik rujukan maklumat 1447',56+48/60+49/3600,-(158+51/60+44/3600),'America/Anchorage'],['Anchorage',61.22,-149.9,'America/Anchorage'],['Nome',64.5,-165.4,'America/Anchorage'],['Vancouver',49.28,-123.12,'America/Vancouver'],['Seattle',47.61,-122.33,'America/Los_Angeles'],['San Francisco',37.77,-122.42,'America/Los_Angeles'],['Los Angeles',34.05,-118.24,'America/Los_Angeles'],['Tijuana',32.51,-117.04,'America/Tijuana'],['Lima',-12.05,-77.04,'America/Lima'],['Santiago',-33.45,-70.67,'America/Santiago']];
function date(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error('Tanggal harus YYYY-MM-DD.');const t=Date.parse(s+'T00:00:00Z');if(!Number.isFinite(t)||iso(t)!==s||t<Date.UTC(1901,0,4)||t>Date.UTC(2099,10,30))throw Error('Tanggal di luar cakupan keputusan.');return t}
function seed(input){const d=date(input.start),year=Number(input.year),month=Number(input.month);if(!Number.isInteger(year)||year<1||year>9998||!Number.isInteger(month)||month<1||month>12)throw Error('Tahun/bulan Hijriah salah.');return {d,year,month,day29:d+28*D,cutoff:d+29*D,nextYear:month===12?year+1:year,nextMonth:month===12?1:month+1};}
function conjunction(d){const r=A.SearchMoonPhase(0,new Date(d-3*D),7);return r?r.date.getTime():null}
function siteCfg(s){return {name:s[0],lat:s[1],lon:s[2],zone:s[3],tz:0}}
function measure(d,c,j){
 const r=L.hilal(d,c);if(!r.available)return {name:c.name,lat:c.lat,lon:c.lon,available:false,reason:r.reason};
 const eq=A.Equator(A.Body.Moon,new Date(r.sunset),new A.Observer(c.lat,c.lon,0),true,true);
 const upper=r.height+Math.asin(1737.4/(eq.dist*149597870.7))*180/Math.PI,after=j!==null&&j<=r.sunset&&r.sunset-j<4*D;
 return {name:c.name,lat:c.lat,lon:c.lon,available:true,sunset:r.sunset,height:r.height,elongation:r.elongation,upper,after,mabims:after&&r.height>=3&&r.elongation>=6.4,khgtHeight:r.altitudes.geocentricGeometric,khgt:after&&r.altitudes.geocentricGeometric>=5&&r.elongation>=8,wujud:after&&upper>0};
}
function result(s,length,status,extra={}){return {...s,length,start:length===null?null:s.d+length*D,status,...extra}}
function region(input,c){
 const s=seed(input),j=conjunction(s.day29),group=input.region||'indonesia',selected=group==='local'?[c]:sites[group]?.map(siteCfg);
 if(!selected)throw Error('Wilayah tidak dikenal.');
 if(j===null)return result(s,null,'unresolved',{method:'mabims',reason:'Ijtimak sekitar tanggal 29 tidak ditemukan; periksa awal bulan.'});
 const rows=selected.map(x=>measure(s.day29,x,j)),valid=rows.filter(x=>x.available),matched=valid.filter(x=>x.mabims).length,length=matched?29:valid.length===rows.length?30:null;
 return result(s,length,length===null?'unresolved':'estimate',{method:'mabims',region:group,conjunction:j,rows,matched,reason:matched?'Ambang terpenuhi pada sampel.':length===30?'Tidak terpenuhi pada sampel; proyeksi 30 hari, bukan bukti seluruh wilayah.':'Data sampel tidak lengkap.'});
}
function wujud(input,c){const s=seed(input),j=conjunction(s.day29),r=measure(s.day29,c,j),length=j!==null&&r.available?(r.wujud?29:30):null;return result(s,length,length===null?'unresolved':'estimate',{method:'wujud',conjunction:j,rows:[r],matched:r.wujud?1:0,reason:'Pendekatan lokal: ijtimak sebelum terbenam dan perkiraan piringan atas Bulan di atas ufuk. Bukan keputusan organisasi.'})}
function khgt(input){
 const s=seed(input),j=conjunction(s.day29);
 if(j===null)return result(s,null,'unresolved',{method:'khgt',reason:'Ijtimak sekitar tanggal 29 tidak ditemukan.'});
 const rows=[];
 for(let lat=-60;lat<=60;lat+=20)for(let lon=-180;lon<180;lon+=30){const r=measure(s.day29,{name:lat+', '+lon,lat,lon,zone:'manual',tz:0},j);if(r.available&&r.sunset>=s.day29&&r.sunset<s.cutoff&&r.khgt)rows.push(r);}
 if(rows.length)return result(s,29,'estimate',{method:'khgt',rule:'PKG1-sample',conjunction:j,rows,matched:rows.length,reason:'Sampel global memenuhi 5°/8° sebelum batas UTC. Bukan pemindaian dunia lengkap.'});
 // Dawn proxy: search the NZ civil date following day 29, at Wellington, -18 degrees.
 const dawnEvent=A.SearchAltitude(A.Body.Sun,new A.Observer(-41.2865,174.7762,0),+1,new Date(s.day29+8*3600000),1,-18);
 const dt=dawnEvent?.date.getTime(),dawn=Number.isFinite(dt)&&E.day(dt,{zone:'Pacific/Auckland'})===s.cutoff?dt:null;
 const west=america.map(site=>measure(s.day29,siteCfg(site),j));
 const matches=west.filter(r=>r.available&&r.sunset>=s.cutoff&&r.khgt);
 if(dawn!==null&&j<dawn&&matches.length)return result(s,29,'estimate',{method:'khgt',rule:'PKG2-sample',conjunction:j,dawn,rows:matches,matched:matches.length,reason:'Sampel Amerika memenuhi 5°/8° sesudah batas UTC, ijtimak sebelum perkiraan fajar Wellington. Perlu validasi aturan resmi.'});
 return result(s,null,'unresolved',{method:'khgt',rule:'no-sampled-match',conjunction:j,dawn,rows:west,matched:0,reason:'Tidak ditemukan kecocokan yang cukup pada sampel. Bukan bukti kriteria gagal di seluruh dunia; gunakan kalender KHGT terbitan resmi.'});
}
function reported(input){const s=seed(input),source=String(input.source||'').trim();if(!source||source.length>250||/[\r\n]/.test(source))throw Error('Cantumkan sumber laporan/keputusan.');if(input.method==='rukyat'){if(!['seen','not-seen','pending'].includes(input.outcome))throw Error('Status rukyat tidak valid.');return result(s,input.outcome==='seen'?29:input.outcome==='not-seen'?30:null,'reported',{method:'rukyat',source,reason:'Laporan pengguna, bukan verifikasi kesaksian atau keputusan resmi.'})}const actual=date(input.officialDate),length=(actual-s.d)/D;if(![29,30].includes(length))throw Error('Keputusan harus menghasilkan bulan 29 atau 30 hari.');return result(s,length,'reported',{method:'authority',source,reason:'Tanggal keputusan yang dimasukkan pengguna; sumber tidak diautentikasi aplikasi.'})}
function decide(input,c){switch(input.method){case'mabims':return region(input,c);case'wujud':return wujud(input,c);case'khgt':return khgt(input);case'rukyat':case'authority':return reported(input);default:throw Error('Metode tidak valid.')}}
function draft(r){if(!Number.isFinite(r.start))throw Error('Belum ada prediksi/keputusan tanggal.');const csv='date,hijriYear,hijriMonth\n'+iso(r.d)+','+r.year+','+r.month+'\n'+iso(r.start)+','+r.nextYear+','+r.nextMonth;W.parseStarts(csv);return csv}
const api={decide,draft,sites};if(typeof module==='object')module.exports=api;else root.MonthDecision=api;
})(globalThis);
