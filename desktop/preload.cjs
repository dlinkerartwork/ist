'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('istDesktop',Object.freeze({
 sync:(cfg,dual)=>ipcRenderer.invoke('ist:sync',cfg,dual),
 azanInfo:n=>ipcRenderer.invoke('ist:azan-info',n),
 azanSave:(n,name,bytes,duration)=>ipcRenderer.invoke('ist:azan-save',n,name,bytes,duration),
 azanVolume:(n,v)=>ipcRenderer.invoke('ist:azan-volume',n,v),
 azanRemove:n=>ipcRenderer.invoke('ist:azan-remove',n),
 azanTest:n=>ipcRenderer.invoke('ist:azan-test',n),
 azanStop:()=>ipcRenderer.invoke('ist:azan-stop'),
 onAzan:cb=>{if(typeof cb==='function')ipcRenderer.on('ist:azan-play',(_e,data)=>cb(data))},
 onAzanStop:cb=>{if(typeof cb==='function')ipcRenderer.on('ist:azan-stop',()=>cb())},
 qrCamera:enabled=>ipcRenderer.invoke('ist:qr-camera',enabled),
 geoCatalog:()=>ipcRenderer.invoke('ist:geo-catalog'),
 geoSearch:(country,query,admin)=>ipcRenderer.invoke('ist:geo-search',country,query,admin),
 locate:()=>ipcRenderer.invoke('ist:locate'),
 mini:()=>ipcRenderer.invoke('ist:mini'),
 test:()=>ipcRenderer.invoke('ist:test'),
 status:()=>ipcRenderer.invoke('ist:status'),
 onAlarm:callback=>{if(typeof callback==='function')ipcRenderer.on('ist:alarm',(_e,event)=>callback(event))}
}));
