'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('istMini',Object.freeze({onSnapshot:cb=>{if(typeof cb==='function')ipcRenderer.on('ist:mini-snapshot',(_e,data)=>cb(data))}}));
