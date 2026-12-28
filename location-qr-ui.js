'use strict';
(function(root){
 function mount({doc=document,desktop,onSelect}){
  const $=id=>doc.getElementById(id),Q=root.ISTLocationQR;
  let stream=null,scanTimer=null,seq=0;
  const qrStatus=s=>$('qrStatus').textContent=s;
  const android=Boolean(root.ISTAndroid);
  if(android){$('qrCamera').hidden=true;$('qrImageButton').hidden=true;$('qrReceiver').textContent='Tampilkan QR ini di HP, lalu pindai menggunakan kamera atau unggah gambar pada IST di PC.'}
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
  function select(p){if(!p)return false;stopCamera();onSelect(p);qrStatus('QR lokasi valid. Periksa koordinat dan zona, lalu Simpan pengaturan.');return true}
  $('qrCamera').onclick=async()=>{
   if(android||!navigator.mediaDevices?.getUserMedia){qrStatus('Kamera tidak tersedia; unggah gambar QR.');return}
   stopCamera();const id=seq;$('qrCamera').disabled=true;$('qrStop').hidden=false;qrStatus('Meminta izin kamera (tanpa mikrofon)…');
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
   stopCamera();const id=seq,file=$('qrImage').files?.[0];$('qrImage').value='';if(!file)return;
   let img;
   try{if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Gunakan PNG/JPEG/WebP maksimum 8 MiB.');
    img=await createImageBitmap(file);if(id!==seq||!$('dialog').open)return;
    const c=doc.createElement('canvas'),scale=Math.min(1,1600/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0,c.width,c.height);
    if(!select(readCanvas(c)))throw Error('QR tidak ditemukan. Gunakan gambar jelas tanpa potongan.');
   }catch(e){if(id===seq)qrStatus(e.message)}finally{img?.close()}
  };
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){stopCamera()}});
  root.addEventListener('pagehide',()=>{stopCamera()});
  function showQR(code){const x=Q.raster(code),c=$('locationQR');c.width=x.width;c.height=x.height;c.getContext('2d').putImageData(new ImageData(x.data,x.width,x.height),0,0);c.hidden=false}
  function cancel(){stopCamera();const c=$('locationQR');c.hidden=true;c.width=1;c.height=1;$('locationCode').value=''}
  return {showQR,cancel,stopCamera};
 }
 root.ISTLocationQRUI={mount};
})(globalThis);
