'use strict';
(function(root){
 function mount({doc=document,onSelect,onStatus}){
  const G=root.ISTGeoPacks,$=id=>doc.getElementById(id);let sequence=0,busy=false,results=[];
  const status=s=>$('geoPackStatus').textContent=s;
  async function refresh(preferred){
   const old=preferred||$('geoPackCountry').value,cs=await G.countries();
   $('geoPackCountry').replaceChildren(new Option('Pilih negara terpasang',''),...cs.map(c=>new Option(c.name+' ('+c.country+') · '+c.count.toLocaleString('id')+' titik · '+c.installed+'/'+c.parts+' bagian',c.country)));
   if(cs.some(c=>c.country===old))$('geoPackCountry').value=old;
   $('geoPackRemove').disabled=busy||!$('geoPackCountry').value;
  }
  let timer=null;
  function invalidate(){sequence++;clearTimeout(timer);results=[];$('geoPackResults').replaceChildren()}
  function query(){invalidate();const id=sequence;timer=setTimeout(async()=>{
    const country=$('geoPackCountry').value,q=$('geoPackSearch').value.trim(),admin=$('geoPackAdmin').value.trim();if(!country||q.length<2||busy)return;
    try{const r=await G.search(country,q,admin);if(id!==sequence)return;results=r.rows;$('geoPackResults').replaceChildren(...results.map((x,i)=>new Option(x.name+' · '+x.feature,String(i))));$('geoPackResults').selectedIndex=-1;status(results.length+' hasil (maks. 30)'+(r.truncated?' · pencarian luas, perjelas nama':'')+(!results.length?' · coba nama lain atau kota bawaan':''))}
    catch(e){if(id===sequence)status(e.message)}
   },200)}
  $('geoPackCountry').onchange=()=>{$('geoPackRemove').disabled=busy||!$('geoPackCountry').value;query()};
  $('geoPackSearch').oninput=query;$('geoPackAdmin').oninput=query;
  $('geoPackResults').onchange=()=>{const r=results[Number($('geoPackResults').value)];if(!r)return;try{onSelect(r);status('Titik GeoNames dipilih; periksa koordinat dan zona, lalu simpan.')}catch(e){onStatus(e.message)}};
  function loading(value){busy=value;$('geoPackImport').disabled=value;$('geoPackRemove').disabled=value||!$('geoPackCountry').value;}
  $('geoPackImport').onclick=()=>$('geoPackFiles').click();
  $('geoPackFiles').onchange=async()=>{
   const files=[...$('geoPackFiles').files];$('geoPackFiles').value='';if(!files.length||busy)return;
   loading(true);invalidate();let count=0,last='',skipped=0;try{
    for(const f of files){if(f.size<1||f.size>G.MAX_BYTES)throw Error('Paket harus JSON maksimum 16 MiB. Ekstrak ZIP terlebih dahulu.');
     status('Mengimpor '+f.name+' ('+(count+skipped+1)+'/'+files.length+')…');
     const r=await G.install(JSON.parse(await f.text()));last=r.country;if(r.already)skipped++;else count++;
    }
    status(count+' bagian terpasang, '+skipped+' sudah ada. Paket parsial tetap dapat dicari.');
   }catch(e){status('Impor berhenti: '+e.message+' · '+count+' bagian sebelumnya tersimpan.')}
   finally{loading(false);try{await refresh(last)}catch(e){status(e.message)}query()}
  };
  $('geoPackRemove').onclick=async()=>{const c=$('geoPackCountry').value;if(busy||!c||!confirm('Hapus seluruh paket '+G.countryName(c)+'? Koordinat lokasi IST yang tersimpan tidak berubah.'))return;loading(true);invalidate();try{await G.remove(c);status('Data negara dihapus.')}catch(e){status(e.message)}finally{loading(false);try{await refresh()}catch(e){status(e.message)}}};
  return {open(){invalidate();refresh().catch(e=>status(e.message))},cancel:invalidate};
 }
 root.ISTGeoPacksUI={mount};
})(globalThis);
