(function(root){'use strict';
// UTC milliseconds. No fallback is selected implicitly.
const methods=['strict','angle','seventh','reference'];
function resolve(raw,previous,next,c,reference){
 const mode=c.globalMode||'strict', valid=Number.isFinite;
 if(!methods.includes(mode))throw Error('Metode global tidak valid.');
 const make=(r,source)=>({times:r.times.slice(),rise:r.rise,source:r.times.map(()=>source)});
 if(!(mode==='reference'&&Math.abs(c.lat)>(c.referenceLat??45))&&raw.times.every(valid)&&valid(raw.rise)&&raw.times[0]<raw.rise&&raw.rise<raw.times[1]&&raw.times.every((t,i)=>!i||t>raw.times[i-1]))return make(raw,'solar');
 if(mode==='reference'){
  if(typeof reference!=='function')throw Error('Referensi tidak tersedia.');
  const r=reference();if(!r.times.every(valid)||!valid(r.rise)||!(r.times[0]<r.rise&&r.rise<r.times[1])||!r.times.every((t,i)=>!i||t>r.times[i-1]))throw Error('Jadwal referensi tidak valid.');
  return make(r,'reference');
 }
 if(mode==='strict')throw Error('Fenomena Matahari tidak lengkap. Pilih metode estimasi yang disetujui setempat.');
 const r=make(raw,'solar'), fraction=a=>mode==='seventh'?1/7:a/60;
 if(!valid(r.rise)||!r.times.slice(1,4).every(valid))throw Error('Terbit, Asar atau terbenam tidak tersedia. Metode referensi diperlukan.');
 if(!valid(r.times[0])){const night=r.rise-previous.times[3];if(!valid(night)||night<=0||night>=86400000)throw Error('Malam sebelum Subuh tidak valid.');r.times[0]=r.rise-night*fraction(c.fajr);r.source[0]=mode;}
 if(!valid(r.times[4])){const night=next.rise-r.times[3];if(!valid(night)||night<=0||night>=86400000)throw Error('Malam setelah Magrib tidak valid.');r.times[4]=r.times[3]+night*fraction(c.isha);r.source[4]=mode;}
 if(!(r.times[0]<r.rise&&r.rise<r.times[1])||!r.times.every((t,i)=>valid(t)&&(!i||t>r.times[i-1])))throw Error('Hasil estimasi tidak berurutan.');
 return r;
}
const api={methods,resolve};if(typeof module==='object')module.exports=api;else root.ISTGlobal=api;})(globalThis);
