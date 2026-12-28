'use strict';
const $=id=>document.getElementById(id);
let context=null,map=null,selected=null,marker=null,loading=false,failed=false;
function valid(p){return p&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180}
function status(s){$('status').textContent=s}
window.addEventListener('message',e=>{
 const d=e.data;
 if(e.source!==parent||!d||d.type!=='IST_MAP_INIT_V1'||typeof d.nonce!=='string'||!/^[a-f0-9]{32}$/.test(d.nonce)||!valid(d)||context)return;
 context={nonce:d.nonce,origin:e.origin,lat:d.lat,lon:d.lon};status('Masukkan API key browser untuk menampilkan peta.');
});
window.gm_authFailure=()=>{failed=true;status('Autentikasi Google Maps gagal. Periksa API key, billing dan pembatasan domain. Tutup lalu buka kembali peta IST.');$('use').disabled=true};
window.istGoogleReady=async()=>{
 try{
  if(!context||failed)return;
  const {Map}=await google.maps.importLibrary('maps');
  const {AdvancedMarkerElement}=await google.maps.importLibrary('marker');
  $('map').hidden=false;$('controls').hidden=false;
  map=new Map($('map'),{center:{lat:context.lat,lng:context.lon},zoom:17,mapId:'DEMO_MAP_ID',mapTypeControl:true,streetViewControl:false,fullscreenControl:false,clickableIcons:false});
  marker=new AdvancedMarkerElement({map,position:{lat:context.lat,lng:context.lon}});
  function choose(lat,lon){if(!valid({lat,lon})||failed)return;selected={lat,lon};marker.position={lat,lng:lon};$('point').textContent=lat.toFixed(7)+', '+lon.toFixed(7);$('use').disabled=false;}
  map.addListener('click',e=>{if(e.latLng)choose(e.latLng.lat(),e.latLng.lng())});
  choose(context.lat,context.lon);$('setup').hidden=true;status('Klik titik rumah/masjid, lalu pilih Gunakan titik ini. Peta dapat digeser dan diperbesar.');
 }catch(e){status('Peta tidak tersedia. Periksa koneksi dan API key.');$('use').disabled=true}
};
$('load').onclick=()=>{
 if(!context||loading)return;
 const key=$('key').value.trim();
 if(!/^[A-Za-z0-9_-]{15,128}$/.test(key)){status('Masukkan API key browser yang valid.');return}
 loading=true;$('load').disabled=true;$('key').value='';status('Memuat Google Maps…');
 const script=document.createElement('script');
 script.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&callback=istGoogleReady&loading=async&v=quarterly';
 script.async=true;script.onerror=()=>{failed=true;status('Gagal memuat Google Maps. Periksa koneksi. Tutup dan buka lagi peta IST.')};
 document.head.appendChild(script);
 setTimeout(()=>{if(!map&&!failed){failed=true;status('Google Maps belum siap. Tutup dan coba lagi.')}},30000);
};
$('use').onclick=()=>{if(!context||!selected||failed)return;parent.postMessage({type:'IST_MAP_POINT_V1',nonce:context.nonce,...selected},context.origin==='null'?'*':context.origin);$('use').disabled=true;status('Titik dikirim ke formulir IST. Periksa dan simpan di aplikasi.')};
