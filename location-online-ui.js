'use strict';
(function(root){
 function mount({doc=document,desktop,onSelect,onStatus,getPoint}){
  const $=id=>doc.getElementById(id),C=root.ISTGoogleMapChannel,Q=root.ISTLocationQR;
  let frame=null,nonce=null,origin=null,stream=null,scanTimer=null,seq=0;
  const status=s=>$('googleMapStatus').textContent=s,qrStatus=s=>$('qrStatus').textContent=s;
  const android=Boolean(root.ISTAndroid);
  function closeMap(){nonce=null;origin=null;if(frame){frame.remove();frame=null}$('googleMapStop').hidden=true;$('googleMapStart').hidden=false}
  function openMap(){
   try{
    if(android)throw Error('Google Maps online di Android belum tersedia; gunakan GPS atau tautan peta eksternal.');
    if(!confirm('Buka Google Maps online? Koordinat awal akan dikirim ke halaman peta dan, setelah API dimuat, ke Google.'))return;
    const p=getPoint();if(!C.valid(p))throw Error('Koordinat awal tidak valid.');
    closeMap();stopCamera();nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
    // Never grant same-origin privileges to a map hosted at the parent origin.
    const opaque=root.location.origin===C.ORIGIN;
    origin=opaque?'null':C.ORIGIN;
    const el=doc.createElement('iframe');frame=el;
    el.title='Google Maps - pemilih titik';el.setAttribute('sandbox',opaque?'allow-scripts':'allow-scripts allow-same-origin');
    el.setAttribute('allow',"camera 'none'; microphone 'none'; geolocation 'none'; display-capture 'none'");
    el.referrerPolicy='strict-origin-when-cross-origin';
    const key=nonce;el.addEventListener('load',()=>{if(frame===el&&nonce===key){el.contentWindow.postMessage({type:'IST_MAP_INIT_V1',nonce:key,lat:p.lat,lon:p.lon},opaque?'*':C.ORIGIN);status('Halaman peta dimuat. Masukkan API key di panel. Jika gagal, gunakan peta offline atau koordinat Google Maps.')}});
    el.src=C.URL;$('googleMapFrame').replaceChildren(el);$('googleMapStart').hidden=true;$('googleMapStop').hidden=false;status('Memuat halaman peta HTTPS…');
   }catch(e){closeMap();status(e.message)}
  }
  root.addEventListener('message',e=>{
   const p=C.accept(e,frame?.contentWindow,origin,nonce);
   if(!p||!$('dialog').open)return;
   try{closeMap();onSelect(p);status('Titik Google Maps masuk ke formulir; belum disimpan.')}catch(err){status(err.message)}
  });
  $('googleMapStart').onclick=openMap;$('googleMapStop').onclick=()=>{closeMap();status('Peta ditutup. Gunakan peta offline bila diperlukan.')};
  if(android){$('googleMapStart').hidden=true;$('onlineMapPanel').hidden=true;$('qrCamera').hidden=true;$('qrImageButton').hidden=true;$('qrReceiver').textContent='Tampilkan QR ini di HP, lalu pindai menggunakan kamera atau unggah gambar pada IST di PC.'}
  function stopCamera(){
   seq++;if(scanTimer)clearInterval(scanTimer);scanTimer=null;
   if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
   const v=$('qrVideo');v.pause();v.srcObject=null;v.hidden=true;$('qrStop').hidden=true;$('qrCamera').disabled=false;
   if(desktop)desktop.qrCamera(false).catch(()=>{});
  }
  function readCanvas(canvas){
   const x=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,canvas.width,canvas.height);
   return Q.read(x.data,x.width,x.height);
  }
  function select(p){if(!p)return false;stopCamera();closeMap();onSelect(p);qrStatus('QR lokasi valid. Periksa koordinat dan zona, lalu Simpan pengaturan.');return true}
  $('qrCamera').onclick=async()=>{
   if(android||!navigator.mediaDevices?.getUserMedia){qrStatus('Kamera tidak tersedia; unggah gambar QR.');return}
   stopCamera();closeMap();const id=seq;$('qrCamera').disabled=true;$('qrStop').hidden=false;qrStatus('Meminta izin kamera (tanpa mikrofon)…');
   try{
    if(desktop)await desktop.qrCamera(true);
    const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:960},height:{ideal:720}}});
    if(id!==seq||!$('dialog').open||doc.hidden){s.getTracks().forEach(t=>t.stop());return}
    stream=s;const v=$('qrVideo');v.srcObject=s;v.hidden=false;await v.play();if(id!==seq)return;
    const canvas=doc.createElement('canvas'),start=Date.now();
    scanTimer=setInterval(()=>{if(id!==seq)return;if(Date.now()-start>120000){stopCamera();qrStatus('Pemindaian selesai. Coba lagi atau unggah gambar QR.');return}
     if(!v.videoWidth||!v.videoHeight)return;
     try{const scale=Math.min(1,960/Math.max(v.videoWidth,v.videoHeight));canvas.width=Math.max(1,Math.round(v.videoWidth*scale));canvas.height=Math.max(1,Math.round(v.videoHeight*scale));canvas.getContext('2d',{willReadFrequently:true}).drawImage(v,0,0,canvas.width,canvas.height);select(readCanvas(canvas))}catch(e){stopCamera();qrStatus(e.message)}
    },350);qrStatus('Arahkan kamera ke QR IST di HP.');
   }catch(e){if(id===seq){stopCamera();qrStatus('Kamera tidak tersedia: '+e.message+' · unggah gambar QR.')}}
  };
  $('qrStop').onclick=()=>{stopCamera();qrStatus('Kamera dihentikan.')};
  $('qrImageButton').onclick=()=>{stopCamera();$('qrImage').click()};
  $('qrImage').onchange=async()=>{
   stopCamera();closeMap();const id=seq,file=$('qrImage').files?.[0];$('qrImage').value='';if(!file)return;
   let img;
   try{if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Gunakan PNG/JPEG/WebP maksimum 8 MiB.');
    img=await createImageBitmap(file);if(id!==seq||!$('dialog').open)return;
    const c=doc.createElement('canvas'),scale=Math.min(1,1600/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0,c.width,c.height);
    if(!select(readCanvas(c)))throw Error('QR tidak ditemukan. Gunakan gambar jelas tanpa potongan.');
   }catch(e){if(id===seq)qrStatus(e.message)}finally{img?.close()}
  };
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){stopCamera();closeMap()}});
  root.addEventListener('pagehide',()=>{stopCamera();closeMap()});
  function showQR(code){const x=Q.raster(code),c=$('locationQR');c.width=x.width;c.height=x.height;c.getContext('2d').putImageData(new ImageData(x.data,x.width,x.height),0,0);c.hidden=false}
  function cancel(){stopCamera();closeMap();const c=$('locationQR');c.hidden=true;c.width=1;c.height=1;$('locationCode').value=''}
  return {showQR,cancel,closeMap,stopCamera};
 }
 root.ISTLocationOnlineUI={mount};
})(globalThis);
