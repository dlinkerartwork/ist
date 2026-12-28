'use strict';
const {execFile}=require('node:child_process'),path=require('node:path');
const SCRIPT="$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Device; $w=New-Object System.Device.Location.GeoCoordinateWatcher; try { if(-not $w.TryStart($false,[TimeSpan]::FromSeconds(12))){throw 'Location provider unavailable'}; $end=[DateTime]::UtcNow.AddSeconds(5); do {$p=$w.Position; if(-not $p.Location.IsUnknown){break}; Start-Sleep -Milliseconds 250}while([DateTime]::UtcNow -lt $end); if($p.Location.IsUnknown){throw 'Location unknown'}; if(([DateTimeOffset]::UtcNow-$p.Timestamp).TotalSeconds -gt 120){throw 'Location stale'}; @{lat=$p.Location.Latitude;lon=$p.Location.Longitude;accuracy=$p.Location.HorizontalAccuracy}|ConvertTo-Json -Compress }finally{$w.Stop();$w.Dispose()}";
function parse(s){const p=JSON.parse(s.trim());if(!Number.isFinite(p.lat)||Math.abs(p.lat)>90||!Number.isFinite(p.lon)||Math.abs(p.lon)>180||!Number.isFinite(p.accuracy)||p.accuracy<0||p.accuracy>100000)throw Error('Windows tidak memberikan koordinat/akurasi valid.');return {lat:p.lat,lon:p.lon,accuracy:p.accuracy}}
let pending=false;
function locate(){
 if(process.platform!=='win32')return Promise.reject(Error('Hanya Windows.'));
 if(pending)return Promise.reject(Error('Permintaan lokasi sedang berjalan.'));
 pending=true;
 return new Promise((resolve,reject)=>{
  const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  execFile(exe,['-NoLogo','-NoProfile','-NonInteractive','-Command',SCRIPT],{windowsHide:true,timeout:23000,maxBuffer:8192},(err,stdout)=>{pending=false;if(err)return reject(Error('Periksa izin Location Services Windows.'));try{resolve(parse(stdout))}catch(e){reject(e)}});
 });
}
module.exports={locate,parse};
