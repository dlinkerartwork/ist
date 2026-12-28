'use strict';
(function(root){
 const Q=typeof module==='object'?require('./vendor/qrcode.js'):root.qrcode;
 const decode=typeof module==='object'?require('./vendor/jsQR.js'):root.jsQR;
 const P=typeof module==='object'?require('./location-picker.js'):root.ISTLocationPicker;
 function matrix(code){
  if(typeof code!=='string'||!code.startsWith('ISTLOC1:')||code.length>512)throw Error('Kode lokasi tidak valid.');
  const q=Q(0,'M');q.addData(code,'Byte');q.make();const n=q.getModuleCount();
  return Array.from({length:n},(_,y)=>Array.from({length:n},(_,x)=>q.isDark(y,x)));
 }
 function raster(code,scale=6){
  if(!Number.isInteger(scale)||scale<2||scale>16)throw Error('Skala QR tidak valid.');
  const m=matrix(code),size=(m.length+8)*scale,data=new Uint8ClampedArray(size*size*4);data.fill(255);
  for(let y=0;y<m.length;y++)for(let x=0;x<m.length;x++)if(m[y][x])for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){const i=((y+4)*scale+dy)*size*4+((x+4)*scale+dx)*4;data[i]=data[i+1]=data[i+2]=0}
  return {data,width:size,height:size};
 }
 function read(data,width,height,now=Date.now()){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>4000000||data.length!==width*height*4)throw Error('Dimensi gambar QR tidak valid.');
  const r=decode(data,width,height,{inversionAttempts:'attemptBoth'});if(!r)return null;
  if(!r.data.startsWith('ISTLOC1:')||r.data.length>512)throw Error('QR bukan kode lokasi IST.');
  return P.parse(r.data,now);
 }
 const api={matrix,raster,read};if(typeof module==='object')module.exports=api;else root.ISTLocationQR=api;
})(globalThis);
