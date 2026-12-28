'use strict';
const put=(id,v)=>document.getElementById(id).textContent=v;
let last=null;
function render(){
 const now=Date.now(),s=last;
 if(!s||now<s.generatedAt||now>=s.expiresAt){put('clock','—');put('civil','—');put('next','Jadwal tidak tersedia');put('status','Buka IST untuk memperbarui.');return}
 const e=s.events.find(x=>x.at>=now);
 put('clock',s.clock?.time||'—');put('civil',s.civil+' · '+s.zone);put('next',e?e.name+' · '+e.civil+' · '+e.source:'Tidak ada salat dalam cakupan snapshot');
 put('status','Snapshot regional · '+new Date(s.generatedAt).toLocaleTimeString()+' · bukan jadwal resmi');
}
window.istMini.onSnapshot(s=>{last=s;render()});setInterval(render,1000);render();

document.getElementById('miniClose').onclick=()=>window.istMini.close().catch(console.error);
