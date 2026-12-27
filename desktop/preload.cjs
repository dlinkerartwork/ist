'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('istDesktop',Object.freeze({
 sync:cfg=>ipcRenderer.invoke('ist:sync',cfg),
 test:()=>ipcRenderer.invoke('ist:test'),
 status:()=>ipcRenderer.invoke('ist:status'),
 onAlarm:callback=>{if(typeof callback==='function')ipcRenderer.on('ist:alarm',(_e,event)=>callback(event))}
}));
