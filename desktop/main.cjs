'use strict';
const {app,BrowserWindow,Tray,Menu,Notification,ipcMain,nativeImage,shell,session,powerMonitor}=require('electron');
const path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs'),os=require('node:os');
let smokeAudioDir=null,cameraUntil=0,geoStore=null;
const {createAlarm}=require('./alarm.cjs');
const {createStore,slot}=require('./azan.cjs');
let azanStore=null,alarmSerial=Promise.resolve(),alarmEpoch=0;
const E=require('../engine.js'),SDK=require('../ist-sdk.js');
const DesktopGate=require('./desktop-visibility.cjs');
let mini=null,miniTimer=null,miniGate=null;
function refreshMini(){if(!mini||mini.isDestroyed())return;try{mini.webContents.send('ist:mini-snapshot',currentCfg?SDK.snapshot(Date.now(),currentCfg):null)}catch{mini.webContents.send('ist:mini-snapshot',null)}}
async function toggleMini(){
 if(mini&&!mini.isDestroyed()){mini.close();return false}
 if(process.platform!=='win32')throw Error('Widget desktop IST hanya tersedia di Windows.');
 const w=new BrowserWindow({title:'IST',width:330,height:245,resizable:false,transparent:true,frame:false,hasShadow:false,backgroundColor:'#00000000',alwaysOnTop:false,focusable:false,skipTaskbar:true,minimizable:false,maximizable:false,fullscreenable:false,autoHideMenuBar:true,show:false,webPreferences:{preload:path.join(__dirname,'widget-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});
 mini=w;let ready=false;
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault());w.webContents.on('will-attach-webview',e=>e.preventDefault());
 w.webContents.once('did-finish-load',refreshMini);
 const gate=DesktopGate.monitor(desktop=>DesktopGate.apply(w,desktop,ready));miniGate=gate;
 w.once('ready-to-show',()=>{ready=true;DesktopGate.apply(w,gate.getState(),ready);refreshMini()});
 w.on('closed',()=>{gate.stop();if(mini===w){mini=null;miniGate=null;if(miniTimer)clearInterval(miniTimer);miniTimer=null}});
 miniTimer=setInterval(refreshMini,5000);
 try{await w.loadFile(path.join(__dirname,'widget.html'));if(!await gate.first)throw Error('Layanan widget desktop tidak tersedia.');return !w.isDestroyed()}
 catch(e){if(!w.isDestroyed())w.close();throw e}
}
const entry=path.join(__dirname,'..','index.html'),entryURL=pathToFileURL(entry).href;
const iconPath=path.join(__dirname,'..','icon-192.png');
let win=null,tray=null,quitting=false,timer=null,notifications=new Set(),currentCfg=null;
const smoke=process.argv.includes('--ist-smoke');
const scheduler=createAlarm({notify:showAlarm});
function stopAzan(){alarmEpoch++;if(win&&!win.isDestroyed())win.webContents.send('ist:azan-stop');}
function showAlarm(event){const epoch=alarmEpoch;alarmSerial=alarmSerial.then(async()=>{if(epoch!==alarmEpoch&&event.kind)return;let audio=null;if(event.kind==='entry'&&azanStore)try{audio=await azanStore.audio(event.slot)}catch(e){console.error('Azan read failed',e)}if(epoch!==alarmEpoch&&event.kind)return;const custom=Boolean(audio&&win&&!win.isDestroyed());if(custom&&audio.volume>0&&win&&!win.isDestroyed())win.webContents.send('ist:azan-play',audio);notifyAlarm(event,custom)}).catch(console.error);}
function notifyAlarm(event,custom=false){
 if(Notification.isSupported()){const n=new Notification({title:event.title,body:event.body,icon:iconPath,silent:custom});notifications.add(n);n.on('close',()=>notifications.delete(n));n.on('failed',()=>notifications.delete(n));n.on('click',()=>{notifications.delete(n);show()});n.show();}
 if(win&&!win.isDestroyed())win.webContents.send('ist:alarm',event);
}
function show(){if(!win||win.isDestroyed())createWindow();win.show();if(win.isMinimized())win.restore();win.focus()}
function trusted(e){if(!win||e.sender!==win.webContents||e.senderFrame?.url!==entryURL)throw Error('Untrusted IPC sender')}
function login(){return process.platform==='win32'&&app.isPackaged&&app.getLoginItemSettings({args:['--tray']}).openAtLogin}
function refreshMenu(){if(!tray)return;tray.setContextMenu(Menu.buildFromTemplate([
 {label:'Buka IST Clock',click:show},
 {label:'Tampilkan / tutup widget IST',click:()=>toggleMini().catch(e=>{console.error(e);if(Notification.isSupported())new Notification({title:'IST',body:e.message}).show()})},
 {label:'Mulai saat masuk Windows',type:'checkbox',enabled:process.platform==='win32'&&app.isPackaged,checked:login(),click:item=>{app.setLoginItemSettings({openAtLogin:item.checked,args:['--tray']});refreshMenu()}},
 {label:'Tes notifikasi',click:()=>showAlarm({title:'IST Clock v1',body:'Tes notifikasi Windows'})},
 {label:'Hentikan audio azan',click:stopAzan},
 {type:'separator'},{label:'Keluar sepenuhnya',click:()=>app.quit()}
 ]))}
function createWindow(){
 win=new BrowserWindow({title:'IST Clock v1',width:520,height:850,minWidth:360,minHeight:480,show:false,autoHideMenuBar:true,backgroundColor:'#0b1626',icon:iconPath,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false,autoplayPolicy:'no-user-gesture-required'}});
 win.webContents.setWindowOpenHandler(({url})=>{try{const u=new URL(url);if(u.protocol==='https:')void shell.openExternal(u.href).catch(()=>{});}catch{}return {action:'deny'}});
 win.webContents.on('will-navigate',(e,url)=>{if(url!==entryURL)e.preventDefault()});
 win.webContents.on('will-attach-webview',e=>e.preventDefault());
 win.on('hide',()=>{cameraUntil=0;win?.webContents.executeJavaScript("document.getElementById('qrStop')?.click()").catch(()=>{})});
 win.on('close',e=>{if(!quitting&&!smoke){e.preventDefault();win.hide()}});
 win.on('closed',()=>{win=null});
 win.webContents.on('did-fail-load',(_e,code,desc,_url,main)=>{if(smoke&&main){console.error(code,desc);app.exit(1)}});
 win.loadFile(entry).catch(e=>{console.error(e);if(smoke)app.exit(1)});
 if(smoke){
  const deadline=setTimeout(()=>{console.error('smoke timeout');app.exit(1)},90000);
  win.webContents.once('did-finish-load',async()=>{try{
   const ok=await win.webContents.executeJavaScript("Boolean(window.istDesktop && document.getElementById('clock') && window.Engine && Engine.fixed.join(',')==='240,720,900,1080,1140' && !document.getElementById('error').textContent)");
   if(!ok)throw Error('Renderer smoke assertion failed');
   const previewOK=await win.webContents.executeJavaScript("(()=>{const before=localStorage.getItem('ist-settings-v2');document.querySelector('[data-tab=universal]').click();document.getElementById('uInstant').value='2026-12-28T03:00:00';document.getElementById('uApply').click();const ok=window.ISTUniversalPreview&&!ISTUniversalPreview.gate().allowed&&document.getElementById('uCompare').children.length===5&&document.getElementById('uHijri').textContent.includes('Rajab')&&document.getElementById('uError').hidden&&localStorage.getItem('ist-settings-v2')===before;document.querySelector('[data-tab=home]').click();return Boolean(ok)})()");
   if(!previewOK)throw Error('Universal preview smoke assertion failed');
   const geoOK=await win.webContents.executeJavaScript("(()=>{const before=localStorage.getItem('ist-settings-v2');document.getElementById('settings').click();document.getElementById('lat').value='-6.97';document.getElementById('lon').value='110.42';document.getElementById('geoCheck').click();const ok=document.getElementById('zoneInput').value==='Asia/Jakarta'&&document.getElementById('geoFormInfo').textContent.includes('Semarang')&&localStorage.getItem('ist-settings-v2')===before;return new Promise(resolve=>{document.getElementById('dialog').addEventListener('close',()=>resolve(Boolean(ok)),{once:true});document.getElementById('close').click()})})()");
   if(!geoOK)throw Error('Geographic timezone smoke assertion failed');
   const priorityOK=await win.webContents.executeJavaScript("(()=>{const before=localStorage.getItem('ist-settings-v2'),$=id=>document.getElementById(id);$('settings').click();const ids=['locationDeviceStep','locationQRStep','locationCityStep','locationMapStep','locationExtraStep'];const ordered=ids.slice(1).every((id,i)=>$(ids[i]).compareDocumentPosition($(id))&Node.DOCUMENT_POSITION_FOLLOWING);$('locationSearch').value='Semarang';$('locationSearch').dispatchEvent(new Event('input'));const opts=Array.from($('locationResults').options),o=opts.find(x=>x.textContent.includes('Semarang'));if(o){$('locationResults').value=o.value;$('locationResults').dispatchEvent(new Event('change'))}const ok=ordered&&$('gps').hidden&&!$('windowsLocate').hidden&&!$('locationMapStep').open&&!$('locationExtraStep').open&&Boolean(o)&&$('locationMode').value==='fixed'&&$('locationQuality').textContent.includes('Belum terukur')&&localStorage.getItem('ist-settings-v2')===before;return new Promise(resolve=>{$('dialog').addEventListener('close',()=>resolve(Boolean(ok)),{once:true});$('close').click()})})()");
   if(!priorityOK)throw Error('Location priority/city fallback smoke failed');
   console.log('IST location priority/city fallback smoke PASS');
   const pickerOK=await win.webContents.executeJavaScript("(()=>{const before=localStorage.getItem('ist-settings-v2');document.getElementById('settings').click();document.getElementById('locationPaste').value='-7.2575,112.7521';document.getElementById('locationImport').click();const ok=Number(document.getElementById('lon').value)===112.7521&&document.getElementById('zoneInput').value==='Asia/Jakarta'&&document.getElementById('locationMode').value==='fixed'&&localStorage.getItem('ist-settings-v2')===before;return new Promise(resolve=>{document.getElementById('dialog').addEventListener('close',()=>resolve(Boolean(ok)),{once:true});document.getElementById('close').click()})})()");
   if(!pickerOK)throw Error('Precise location picker smoke assertion failed');
   const qrOK=await win.webContents.executeJavaScript("(()=>{const before=localStorage.getItem('ist-settings-v2');document.getElementById('settings').click();document.getElementById('locationQRStep').open=true;document.getElementById('locationShare').click();const c=document.getElementById('locationQR'),v=c.getContext('2d').getImageData(0,0,c.width,c.height),p=ISTLocationQR.read(v.data,v.width,v.height);const ok=!c.hidden&&p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&p.source==='phone-transfer'&&localStorage.getItem('ist-settings-v2')===before;return new Promise(resolve=>{document.getElementById('dialog').addEventListener('close',()=>resolve(Boolean(ok&&c.hidden)),{once:true});document.getElementById('close').click()})})()");
   if(!qrOK)throw Error('Offline location QR renderer smoke assertion failed');
   console.log('IST desktop QR renderer round trip PASS');
   const geoPackOK=await win.webContents.executeJavaScript("(async()=>{const G=ISTGeoPacks,p={schema:G.SCHEMA,source:'GeoNames',country:'ZZ',snapshot:'a'.repeat(64),part:1,parts:2,rows:[[1,'IST Synthetic Village',['Village test'],-6.9,110.4,'P.PPL',['Test District'],'Asia/Jakarta']]};await G.remove('ZZ');try{const a=await G.install(p),b=await G.install(p),r=await G.search('ZZ','village','Test District');let conflict=false;try{await G.install({...p,snapshot:'b'.repeat(64)})}catch{conflict=true}let duplicate=false;try{await G.install({...p,part:2})}catch{duplicate=true}const cs=await G.countries(),c=cs.find(x=>x.country==='ZZ');return !a.already&&b.already&&r.rows.length===1&&r.rows[0].lat===-6.9&&conflict&&duplicate&&c.installed===1&&c.parts===2&&c.count===1}finally{await G.remove('ZZ')}})()");
   if(!geoPackOK)throw Error('GeoNames IndexedDB transaction/search smoke failed');
   console.log('IST GeoNames IndexedDB import, duplicate guard and search PASS');
   if(process.env.IST_REQUIRE_WORLD==='1'){
    const worldOK=await win.webContents.executeJavaScript("(async()=>{const n=ISTNativeGeo,m=await n.list();if(m.countries.length<240||m.total_places<5000000)return false;for(const [c,q] of [['ID','Jakarta'],['GB','London'],['JP','Tokyo'],['US','New York']]){const r=await n.search(c,q,'');if(!r.rows.length||!r.rows.every(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)))return false}const d=document.getElementById('dialog'),$=id=>document.getElementById(id);$('settings').click();for(let i=0;i<50&&$('geoPackCountry').options.length<240;i++)await new Promise(r=>setTimeout(r,100));const ok=$('geoPackCountry').options.length>=241&&$('geoWorldInfo').textContent.includes('tanpa impor');await new Promise(r=>{d.addEventListener('close',r,{once:true});$('close').click()});return ok})()");
    if(!worldOK)throw Error('Bundled worldwide geographic search smoke failed');
    console.log('IST worldwide geographic catalogue, native SQLite searches and selector PASS');
   }
   const audioOK=await win.webContents.executeJavaScript("(async()=>{const b=new Uint8Array(8044),v=new DataView(b.buffer),tag=(p,s)=>{for(let i=0;i<s.length;i++)b[p+i]=s.charCodeAt(i)};tag(0,'RIFF');v.setUint32(4,b.length-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);tag(36,'data');v.setUint32(40,8000,true);b.fill(128,44);const d=window.istDesktop;await d.azanSave(0,'smoke.wav',b,1000);await d.azanVolume(0,40);const info=await d.azanInfo(0),a=await d.azanTest(0),url=URL.createObjectURL(new Blob([a.bytes],{type:a.mime}));try{const audio=new Audio();const duration=await new Promise((resolve,reject)=>{audio.onloadedmetadata=()=>resolve(audio.duration);audio.onerror=()=>reject(Error('WAV decode failed'));audio.src=url;audio.load()});await d.azanStop();const restored=await d.azanRemove(0);return info.name==='smoke.wav'&&info.source==='custom'&&info.volume===40&&Math.abs(duration-1)<.01&&restored.source!=='custom'&&(restored.source==='none'||restored.name==='Adzan_Subuh.mp3')&&!document.getElementById('azanPanel').hidden}catch(e){throw e}finally{URL.revokeObjectURL(url)}})()");
   if(!audioOK)throw Error('Desktop audio IPC and WAV metadata smoke assertion failed');
   console.log('IST desktop audio IPC/metadata smoke PASS');
   const defaultAudioOK=await win.webContents.executeJavaScript("(async()=>{const d=window.istDesktop,infos=await Promise.all([0,1,2,3,4].map(n=>d.azanInfo(n)));if(infos.every(x=>x.source==='none'))return 'pending';if(!infos.every((x,n)=>x.source==='default'&&x.name===(n===0?'Adzan_Subuh.mp3':'Adzan.mp3')))return 'failed';for(const n of [0,1]){const a=await d.azanTest(n),url=URL.createObjectURL(new Blob([a.bytes],{type:a.mime}));try{const audio=new Audio();const duration=await new Promise((resolve,reject)=>{audio.onloadedmetadata=()=>resolve(audio.duration);audio.onerror=()=>reject(Error('Default MP3 decode failed'));audio.src=url;audio.load()});if(Math.abs(duration-(n===0?280.051:203.277))>3)return 'failed'}finally{URL.revokeObjectURL(url)}}return 'pass'})()");
   if(defaultAudioOK==='failed')throw Error('Bundled azan selection or decoder smoke failed');
   console.log(defaultAudioOK==='pass'?'IST desktop bundled azan metadata smoke PASS':'IST desktop original bundled MP3 assets PENDING');
   await win.webContents.executeJavaScript("window.istDesktop.mini()");
   const miniWindow=mini;if(!miniWindow)throw Error('Mini window missing');
   if(miniWindow.webContents.isLoading())await new Promise(resolve=>miniWindow.webContents.once('did-finish-load',resolve));
   refreshMini();
   const miniOK=await miniWindow.webContents.executeJavaScript("new Promise(resolve=>setTimeout(()=>resolve(Boolean(window.istMini&&!window.istDesktop&&document.title==='IST'&&document.querySelector('header span').textContent==='IST'&&document.getElementById('status').textContent.includes('Snapshot regional')&&getComputedStyle(document.body).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(document.documentElement).backgroundColor==='rgba(0, 0, 0, 0)')),500))");
   if(!miniOK||miniWindow.isResizable()||miniWindow.isAlwaysOnTop()||miniWindow.isFocusable()||miniWindow.getTitle()!=='IST'||!miniGate)throw Error('Desktop-only widget configuration smoke failed');if(miniGate.getState()===false&&miniWindow.isVisible())throw Error('Widget visible while desktop inactive');const miniClosed=new Promise(resolve=>miniWindow.once('closed',resolve));miniWindow.webContents.executeJavaScript("document.getElementById('miniClose').click();true").catch(()=>{});await miniClosed;
   console.log('IST desktop-only widget snapshot and native gate smoke PASS');
   console.log('IST desktop smoke PASS');clearTimeout(deadline);app.exit(0);
  }catch(e){console.error(e);app.exit(1)}});
 }else if(!process.argv.includes('--tray'))win.once('ready-to-show',()=>win?.show());
}
if(!app.requestSingleInstanceLock()){app.quit()}else{
 app.on('second-instance',()=>{if(app.isReady())show()});
 app.on('before-quit',()=>{quitting=true;if(timer)clearInterval(timer);if(miniTimer)clearInterval(miniTimer);miniGate?.stop();geoStore?.close();stopAzan()});
 app.on('window-all-closed',()=>{if(smoke)app.quit()});
 app.whenReady().then(()=>{
  if(process.platform==='win32')app.setAppUserModelId('com.dlinkerartwork.ist');
  const cameraFrame=(wc,d)=>Boolean(win&&wc===win.webContents&&win.isVisible()&&win.isFocused()&&Date.now()<cameraUntil&&d?.isMainFrame===true&&d.requestingUrl===entryURL);
  session.defaultSession.setPermissionRequestHandler((wc,permission,callback,d)=>callback(permission==='media'&&cameraFrame(wc,d)&&Array.isArray(d.mediaTypes)&&d.mediaTypes.length===1&&d.mediaTypes[0]==='video'));
  session.defaultSession.setPermissionCheckHandler((wc,permission,_origin,d)=>permission==='media'&&cameraFrame(wc,d)&&d.mediaType==='video');
  ipcMain.handle('ist:qr-camera',(e,enabled)=>{trusted(e);if(enabled!==true){cameraUntil=0;return false}if(!win.isVisible()||!win.isFocused())throw Error('Buka jendela IST untuk memindai QR.');cameraUntil=Date.now()+150000;return true});
  // All local app files remain offline. External links are opened outside Electron.
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_details,callback)=>callback({cancel:true}));
  if(smoke){smokeAudioDir=fs.mkdtempSync(path.join(os.tmpdir(),'ist-azan-smoke-'));app.on('quit',()=>{try{fs.rmSync(smokeAudioDir,{recursive:true,force:true})}catch{}})}
  azanStore=createStore(smoke?smokeAudioDir:path.join(app.getPath('userData'),'azan-v1'),path.join(__dirname,'..','assets','azan'));
  ipcMain.handle('ist:sync',(e,cfg,dual)=>{trusted(e);if(!cfg||typeof cfg!=='object'||JSON.stringify(cfg).length>130000)throw Error('Invalid settings');const next=E.validate({...E.defaults,...cfg});if(!next.alarm||(currentCfg&&['lat','lon','zone','tz'].some(k=>currentCfg[k]!==next[k])))stopAzan();currentCfg=next;scheduler.configure(currentCfg,dual===true);refreshMini();return true});
  ipcMain.handle('ist:azan-info',(e,n)=>{trusted(e);return azanStore.info(slot(n))});
  ipcMain.handle('ist:azan-save',(e,n,name,bytes,duration)=>{trusted(e);return azanStore.save(slot(n),name,bytes,duration)});
  ipcMain.handle('ist:azan-volume',(e,n,v)=>{trusted(e);return azanStore.volume(slot(n),v)});
  ipcMain.handle('ist:azan-remove',(e,n)=>{trusted(e);stopAzan();return azanStore.remove(slot(n))});
  ipcMain.handle('ist:azan-test',(e,n)=>{trusted(e);return azanStore.audio(slot(n))});
  ipcMain.handle('ist:azan-stop',e=>{trusted(e);stopAzan();return true});
  geoStore=require('./geo-store.cjs').createGeoStore(app.isPackaged?path.join(process.resourcesPath,'geography'):path.join(__dirname,'..','assets','geography'));
  ipcMain.handle('ist:geo-catalog',e=>{trusted(e);return geoStore.catalog()});
  ipcMain.handle('ist:geo-search',(e,c,q,a)=>{trusted(e);return geoStore.search(c,q,a)});
  ipcMain.handle('ist:locate',e=>{trusted(e);if(!win.isVisible()||!win.isFocused())throw Error('Buka jendela IST untuk meminta lokasi.');return require('./location.cjs').locate()});
  ipcMain.handle('ist:mini-close',e=>{if(!mini||e.sender!==mini.webContents||e.senderFrame?.url!==pathToFileURL(path.join(__dirname,'widget.html')).href)throw Error('Untrusted widget IPC');mini.close();return true});
  ipcMain.handle('ist:mini',e=>{trusted(e);return toggleMini()});
  ipcMain.handle('ist:test',e=>{trusted(e);showAlarm({title:'IST Clock v1',body:'Tes notifikasi Windows'});return Notification.isSupported()});
  ipcMain.handle('ist:status',e=>{trusted(e);return {supported:Notification.isSupported(),autostart:login()}});
  if(!smoke){const icon=nativeImage.createFromPath(iconPath);if(icon.isEmpty())throw Error('Tray icon missing');tray=new Tray(icon.resize({width:20,height:20}));tray.setToolTip('IST Clock v1');tray.on('double-click',show);refreshMenu();timer=setInterval(()=>scheduler.tick(),1000);powerMonitor.on('resume',()=>scheduler.tick())}
  createWindow();
 }).catch(e=>{console.error(e);app.exit(1)});
}
