'use strict';
(function(root){
 function mount({doc=document,getCfg,getLocation,onSelect,onStatus,desktop}){
  const P=root.ISTLocationPicker,$=id=>doc.getElementById(id),canvas=$('locationMap'),ctx=canvas.getContext('2d');
  let selected=null,center={lat:0,lon:0},zoom=1,sequence=0;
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
  function links(){if(!selected)return;const {lat,lon}=selected;$('openGoogleMap').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(lat+','+lon);$('openOSM').href='https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=16/'+lat+'/'+lon}
  function select(p,recenter=true){
   sequence++;online.stopCamera();online.closeMap();
   const r=P.proposal(p,Date.now(),Intl.DateTimeFormat().resolvedOptions().timeZone);
   selected=r;if(recenter){center={lat:r.lat,lon:r.lon};zoom=Math.max(zoom,4)}draw();links();
   onSelect(r);onStatus((r.source==='google-center'?'PERHATIAN: pusat tampilan peta, bukan pin. ':'')+(r.accuracy!==null?'Akurasi dilaporkan '+Math.round(r.accuracy)+' m. ':'')+root.ISTGeographic.label(r.geo)+' · periksa koordinat dan zona, lalu simpan.');
  }
  const online=root.ISTLocationOnlineUI.mount({doc,desktop,onSelect:select,onStatus,getPoint:validForm});
  function safe(fn){try{fn()}catch(e){onStatus(e.message)}}
  $('locationSearch').oninput=()=>{sequence++;const results=P.search($('locationSearch').value);$('locationResults').replaceChildren(...results.map((r,i)=>{const o=doc.createElement('option');o.value=String(i);o.textContent=r.name;return o}));$('locationResults').onchange=()=>safe(()=>{const r=results[Number($('locationResults').value)];if(r)select(r)});$('locationResults').selectedIndex=-1};
  $('locationImport').onclick=()=>safe(()=>select(P.parse($('locationPaste').value)));
  $('mapCenter').onclick=()=>safe(()=>{selected=validForm();center={lat:selected.lat,lon:selected.lon};draw();links()});
  $('mapZoomIn').onclick=()=>{zoom=Math.min(512,zoom*2);draw()};
  $('mapZoomOut').onclick=()=>{zoom=Math.max(1,zoom/2);draw()};
  canvas.onclick=e=>safe(()=>{const r=canvas.getBoundingClientRect(),scale=canvas.width/360*zoom;const lon=center.lon+((e.clientX-r.left)*canvas.width/r.width-canvas.width/2)/scale,lat=center.lat-((e.clientY-r.top)*canvas.height/r.height-canvas.height/2)/scale;select(P.point(lat,lon,'map-point'),true)});
  if(root.ISTAndroid){$('openGoogleMap').target='_self';$('openOSM').target='_self'}
  for(const id of ['lat','lon','name','zoneInput','tz','locationMode'])$(id).addEventListener('input',()=>{sequence++;online.stopCamera();online.closeMap()});
  $('windowsLocate').hidden=!desktop;
  $('windowsLocate').onclick=async()=>{const id=++sequence;onStatus('Meminta lokasi Windows…');try{const x=await desktop.locate();if(id!==sequence||!$('dialog').open)return;select(P.point(x.lat,x.lon,'windows-estimate',x.accuracy))}catch(e){if(id===sequence)onStatus('Lokasi Windows tidak tersedia: '+e.message+' · pilih kota/peta.')}};
  $('locationShare').onclick=()=>safe(()=>{const c=getCfg(),l=getLocation();if(l.mode==='automatic'&&(!l.last||Date.now()-l.last.at>86400000))throw Error('Perbarui GPS terlebih dahulu.');const accuracy=l.last&&Math.abs(c.lat-l.last.lat)<.0001&&Math.abs(c.lon-l.last.lon)<.0001?l.last.accuracy:null;$('locationCode').value=P.transfer(c,Date.now(),accuracy);online.showQR($('locationCode').value);$('locationCode').select();onStatus('QR dan kode memuat koordinat lokasi tersimpan. Salin hanya ke perangkat tepercaya di lokasi yang sama.')});
  return {open(){sequence++;selected=validForm();center={lat:selected.lat,lon:selected.lon};zoom=4;draw();links()},cancel(){sequence++;online.cancel()}};
 }
 root.ISTLocationPickerUI={mount};
})(globalThis);
