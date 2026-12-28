'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('istMini',Object.freeze({close:()=>ipcRenderer.invoke('ist:mini-close'),onSnapshot:cb=>{if(typeof cb==='function')ipcRenderer.on('ist:mini-snapshot',(_e,data)=>cb(data))}}));
