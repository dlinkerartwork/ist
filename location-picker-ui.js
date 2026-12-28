'use strict';
(function(root){
 function mount({doc=document,getCfg,getLocation,onSelect,onStatus,desktop,getQuality=()=>null}){
  const P=root.ISTLocationPicker,$=id=>doc.getElementById(id),canvas=$('locationMap'),ctx=canvas.getContext('2d');
  let selected=null,center={lat:0,lon:0},zoom=1,sequence=0;
  function showQuality(p){const q=P.quality(p);$('locationQuality').textContent=q.label;$('locationRadius').value=q.radius===null?5:Math.max(.1,q.radius/1000);$('locationSensitivityResult').textContent='';}
  if(desktop){$('locationPicker').insertBefore($('locationQRStep'),$('locationCityStep'));$('locationQRTitle').textContent='2. QR lokasi dari GPS HP';$('locationCityTitle').textContent='3. Cari nama kota';$('locationMapTitle').textContent='4. Pilih titik pada peta offline';}
  const validForm=()=>{if(!$('lat').value.trim()||!$('lon').value.trim())throw Error('Isi koordinat terlebih dahulu.');return P.point(Number($('lat').value),Number($('lon').value))};
  function draw(){
   const w=canvas.width,h=canvas.height,scale=w/360*zoom;
   ctx.fillStyle='#142a40';ctx.fillRect(0,0,w,h);
   const x=lon=>w/2+(lon-center.lon)*scale,y=lat=>h/2-(lat-center.lat)*scale;
   ctx.fillStyle='#496d58';ctx.strokeStyle='#71927b';ctx.lineWidth=.7;
   for(const polygon of root.ISTLand||[]){ctx.beginPath();for(const ring of polygon){ring.forEach(([lon,lat],i)=>i?ctx.lineTo(x(lon),y(lat)):ctx.moveTo(x(lon),y(lat)));ctx.closePath()}ctx.fill('evenodd');ctx.stroke()}
   ctx.strokeStyle='#8ca4bd44';ctx.lineWidth=1;
   const step=zoom>=16?1:zoom>=4?5:30;
   for(let l=-180;l<=180;l+=step){ctx.beginPath();ctx.moveTo(x(l),0);ctx.lineTo(x(l),h);ctx.stroke()}
   for(let l=-90;l<=90;l+=step){ctx.beginPath();ctx.moveTo(0,y(l));ctx.lineTo(w,y(l));ctx.stroke()}
   if(selected){ctx.beginPath();ctx.arc(x(selected.lon),y(selected.lat),5,0,Math.PI*2);ctx.fillStyle='#ffba55';ctx.fill();ctx.strokeStyle='#fff';ctx.stroke()}
   $('mapCoordinates').textContent=selected?selected.lat.toFixed(5)+', '+selected.lon.toFixed(5)+' · peta referensi, bukan peta jalan':'Klik peta untuk memilih titik.';
  }
  function select(p,recenter=true){
   sequence++;qr.stopCamera();
   const r=P.proposal(p,Date.now(),Intl.DateTimeFormat().resolvedOptions().timeZone);
   selected=r;if(recenter){center={lat:r.lat,lon:r.lon};zoom=Math.max(zoom,4)}draw();
   onSelect(r);showQuality(r);onStatus((r.accuracy!==null?'Akurasi dilaporkan '+Math.round(r.accuracy)+' m. ':'')+root.ISTGeographic.label(r.geo)+' · periksa koordinat dan zona, lalu simpan.');
  }
  const qr=root.ISTLocationQRUI.mount({doc,desktop,onSelect:select});
  const packs=root.ISTGeoPacksUI.mount({doc,onSelect:select,onStatus});
  function safe(fn){try{fn()}catch(e){onStatus(e.message)}}
  $('locationSearch').oninput=()=>{sequence++;const results=P.search($('locationSearch').value);$('locationResults').replaceChildren(...results.map((r,i)=>{const o=doc.createElement('option');o.value=String(i);o.textContent=r.name;return o}));$('locationResults').onchange=()=>safe(()=>{const r=results[Number($('locationResults').value)];if(r)select(r)});$('locationResults').selectedIndex=-1;if($('locationSearch').value.trim().length>=2&&!results.length)onStatus('Kota tidak ditemukan. Pilih titik pada peta offline.');};
  $('locationImport').onclick=()=>safe(()=>select(P.parse($('locationPaste').value)));
  $('mapCenter').onclick=()=>safe(()=>{selected=validForm();center={lat:selected.lat,lon:selected.lon};draw()});
  $('mapZoomIn').onclick=()=>{zoom=Math.min(512,zoom*2);draw()};
  $('mapZoomOut').onclick=()=>{zoom=Math.max(1,zoom/2);draw()};
  const pointers=new Map();let moved=false,started=null,lastPair=null;
  function xy(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height}}
  function view(){return {...center,zoom}}
  function transform(from,to,ratio){const v=P.mapGesture(view(),from,to,ratio,canvas.width,canvas.height);center={lat:v.lat,lon:v.lon};zoom=v.zoom;draw()}
  function pair(){const a=[...pointers.values()].slice(0,2);return a.length===2?{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}:null}
  function clearPointers(){pointers.clear();started=null;lastPair=null;moved=true}
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();const p=xy(e);if(!pointers.size){started=p;moved=false}pointers.set(e.pointerId,p);try{canvas.setPointerCapture(e.pointerId)}catch{}if(pointers.size>1){moved=true;lastPair=pair()}});
  canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const prev=pointers.get(e.pointerId),p=xy(e);pointers.set(e.pointerId,p);
   if(pointers.size>=2){const q=pair();if(q&&lastPair&&lastPair.d>1&&q.d>1)transform(lastPair,q,q.d/lastPair.d);lastPair=q;return}
   if(started&&!moved&&Math.hypot(p.x-started.x,p.y-started.y)>8)moved=true;
   if(moved)transform(prev,p,1);
  });
  canvas.addEventListener('pointerup',e=>{if(!pointers.has(e.pointerId))return;const tap=pointers.size===1&&!moved,p=xy(e);pointers.delete(e.pointerId);lastPair=pair();if(!pointers.size){started=null;if(tap)safe(()=>{const c=P.mapPoint(view(),p,canvas.width,canvas.height);select(P.point(c.lat,c.lon,'map-point'),true)})}});
  canvas.addEventListener('pointercancel',clearPointers);canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))clearPointers()});
  canvas.addEventListener('wheel',e=>{e.preventDefault();const p=xy(e);transform(p,p,Math.exp(Math.max(-1,Math.min(1,-e.deltaY*.002))))},{passive:false});
  for(const id of ['lat','lon','name','zoneInput','tz','locationMode'])$(id).addEventListener('input',()=>{sequence++;qr.stopCamera()});
  $('windowsLocate').hidden=!desktop;
  $('windowsLocate').onclick=async()=>{const id=++sequence;onStatus('Meminta lokasi Windows…');try{const x=await desktop.locate();if(id!==sequence||!$('dialog').open)return;select(P.point(x.lat,x.lon,'windows-estimate',x.accuracy));if(x.accuracy>1000){$('locationQRStep').open=true;onStatus('Perkiraan Windows lebih dari 1 km. Disarankan QR dari GPS HP di lokasi yang sama sebelum menyimpan.')}}catch(e){if(id===sequence){$('locationQRStep').open=true;onStatus('Lokasi Windows tidak tersedia: '+e.message+' · coba QR GPS HP di lokasi yang sama, lalu cari kota atau peta offline.')}}};
  $('locationShare').onclick=()=>safe(()=>{const c=getCfg(),l=getLocation();if(l.mode==='automatic'&&(!l.last||Date.now()-l.last.at>86400000))throw Error('Perbarui GPS terlebih dahulu.');const accuracy=P.quality(getQuality()).radius;$('locationCode').value=P.transfer(c,Date.now(),accuracy);qr.showQR($('locationCode').value);$('locationCode').select();onStatus('QR dan kode memuat koordinat lokasi tersimpan. Salin hanya ke perangkat tepercaya di lokasi yang sama.')});
  $('locationSensitivity').onclick=()=>safe(()=>{const p=validForm(),c={...getCfg(),...p,zone:$('zoneInput').value.trim(),tz:Number($('tz').value)},r=P.sensitivity(root.Engine,c,Date.now(),Number($('locationRadius').value));$('locationSensitivityResult').textContent=r.events.map(e=>e.name+': '+(e.maxSeconds===null?'tidak tersedia':e.maxSeconds.toFixed(1)+' dtk')+(e.missing?' ('+e.missing+' sampel tidak tersedia)':'')).join(' · ')+' — 16 sampel, bukan batas maksimum terjamin; tanpa margin, pembulatan, estimasi kutub atau jadwal impor.'});
  for(const id of ['lat','lon'])$(id).addEventListener('input',()=>showQuality({source:'manual'}));
  return {showQuality,open(){sequence++;clearPointers();packs.open();$('locationSearch').value='';$('locationResults').replaceChildren();$('locationMapStep').open=false;$('locationExtraStep').open=false;$('locationQRStep').open=false;showQuality(getQuality());selected=validForm();center={lat:selected.lat,lon:selected.lon};zoom=4;draw()},cancel(){sequence++;clearPointers();qr.cancel();packs.cancel()}};
 }
 root.ISTLocationPickerUI={mount};
})(globalThis);
