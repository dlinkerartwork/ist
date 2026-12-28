'use strict';
(function(root){
 const E=root.Engine,P=root.ISTUniversalPreview;
 const names=['Muharam','Safar','Rabiulawal','Rabiulakhir','Jumadilawal','Jumadilakhir','Rajab','Syakban','Ramadan','Syawal','Zulkaidah','Zulhijah'];
 const labels={lastThird:'Sepertiga malam terakhir',rise:'Terbit',duha:'Duha',noonCaution:'Menjelang kulminasi',sunsetCaution:'Menjelang terbenam'};
 const sources={solar:'Hisab lokal',reference:'Estimasi referensi',angle:'Estimasi sudut',seventh:'Estimasi 1/7',imported:'Impor regional','solar-estimate':'Penanda perkiraan',schedule:'Turunan jadwal'};
 const evidence={'sample-positive':'PKG1 · sampel positif','proxy-positive':'PKG2 · pendekatan',provisional:'Provisional · belum terbukti negatif global'};
 const src=x=>sources[x]||x||'—',certainty=x=>evidence[x]||x||'—';
 function parseUTC(s){
  if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/.test(s))throw Error('Masukkan tanggal dan jam UTC yang valid.');
  const v=s.length===16?s+':00':s,t=Date.parse(v+'Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,19)!==v)throw Error('Tanggal atau jam UTC tidak valid.');return t;
 }
 function comparison(t,regional,preview){
  const d=E.day(t,regional);let r=null,error=null;
  try{r=E.schedule(d,regional)}catch(e){error=e.message}
  const rows=E.names.map((name,i)=>{
   const a=r?.times[i],b=preview.solar.status==='available'?preview.solar.prayers[i]:null;
   const delta=Number.isFinite(a)&&b?(Date.parse(b.utc)-a)/E.MIN:null;
   return {name,ist:E.fmt(E.fixed[i]),regional:Number.isFinite(a)?E.civilOnCycle(a,regional,d)+' · '+src(r.source[i]):'—',candidate:b?.civil||'—',delta,source:b?src(b.source):'—'};
  });
  return {rows,error};
 }
 function mount(getRegional,doc=document){
  const $=id=>doc.getElementById(id),put=(id,v)=>{$(id).textContent=v};
  let live=true,manual=null,lastSecond=null,lastCfg=null,lastMode=null;
  const input=$('uInstant'),mode=$('uMode');
  put('uCoverage','Cakupan label tanggal Hijriah C1: '+P.coverage.first+' sampai sebelum '+P.coverage.lastExclusive+' (awal bulan terakhir adalah sentinel). Bukan kalender resmi.');
  function rows(id,items,tag='tr'){
   $(id).replaceChildren(...items.map(cells=>{const r=doc.createElement(tag);if(tag==='div')r.className='prayer';for(const v of cells){const cell=doc.createElement(tag==='tr'?'td':'span');cell.textContent=String(v);r.append(cell)}return r}));
  }
  function clear(){for(const k of ['uClock','uCivil','uUtc','uDate','uHijri','uCertainty','uRate','uRegionalStatus'])put(k,'—');rows('uCompare',[]);rows('uOptional',[],'div')}
  function tick(now=Date.now(),force=false){
   const regional=getRegional(),t=live?now:manual;
   if(t===null)return;
   const second=Math.floor(t/1000);
   if(!force&&second===lastSecond&&regional===lastCfg&&mode.value===lastMode)return;
   lastSecond=second;lastCfg=regional;lastMode=mode.value;
   try{
    const x=P.snapshot(t,regional,mode.value);
    $('uError').hidden=true;put('uError','');put('uPlace',x.location.name+' · '+x.location.zone);
    put('uCivil',x.civil.date+' · '+x.civil.time+' (UTC'+(x.civil.offsetHours>=0?'+':'')+x.civil.offsetHours+')');
    put('uUtc',x.utc);if(live)input.value=new Date(t).toISOString().slice(0,19);
    const s=x.solar;put('uClock',s.status==='available'?s.ist:'--:--:--');
    put('uDate',s.status==='available'?'Tanggal IST '+s.istDate:'Jam C1 tidak tersedia: '+s.reason);
    put('uRate',s.status==='available'?'Laju '+s.rate.toFixed(3)+'× · '+(s.rateStatus==='within'?'dalam ambang penelitian':'ekstrem; gunakan durasi UTC')+' · '+s.activeInterval.from+' → '+s.activeInterval.to:'—');
    const h=x.hijri.date;put('uHijri',h?h.day+' '+names[h.month-1]+' '+h.year+' H · kandidat':'Hijriah C1 tidak tersedia');
    put('uCertainty',h?'Awal: '+certainty(h.startCertainty)+' | Akhir: '+certainty(h.endCertainty)+' · Batas terbenam '+x.hijri.sunsetUtc:(x.hijri.boundary==='unavailable'?'Batas terbenam lokal tidak tersedia.':'Tanggal di luar cakupan kalender kandidat.'));
    const c=comparison(t,regional,x);put('uRegionalStatus',c.error?'Jadwal regional tidak tersedia: '+c.error:'Jadwal regional memakai pengaturan aktif tanpa perubahan.');
    rows('uCompare',c.rows.map(r=>[r.name+' '+r.ist,r.regional,r.candidate,r.delta===null?'—':(r.delta>0?'+':'')+Number(r.delta.toFixed(2)),r.source]));
    rows('uOptional',s.status==='available'?s.optional.map(a=>[labels[a.id]||a.id,a.available?E.civilOnCycle(Date.parse(a.utc),regional,E.day(t,regional)):'—',a.available?src(a.source):'Tidak tersedia'+(a.reason?' · '+a.reason:'')]):[],'div');
   }catch(e){clear();$('uError').hidden=false;put('uError',e.message)}
  }
  $('uLive').onclick=()=>{live=true;manual=null;$('uLive').setAttribute('aria-pressed','true');tick(Date.now(),true)};
  $('uApply').onclick=()=>{try{manual=parseUTC(input.value);live=false;$('uLive').setAttribute('aria-pressed','false');tick(Date.now(),true)}catch(e){live=false;manual=null;$('uLive').setAttribute('aria-pressed','false');clear();$('uError').hidden=false;put('uError',e.message)}};
  // Freeze the live input as soon as the user starts editing it.
  input.oninput=()=>{if(live){live=false;manual=null;$('uLive').setAttribute('aria-pressed','false')}};
  mode.onchange=()=>tick(Date.now(),true);
  return {tick};
 }
 const api={mount,parseUTC,comparison};if(typeof module==='object')module.exports=api;else root.ISTUniversalUI=api;
})(globalThis);
