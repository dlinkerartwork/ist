'use strict';
(function(root){
 function mount({doc=document,onSelect,onStatus}){
  const G=root.ISTGeoPacks,N=root.ISTNativeGeo,$=id=>doc.getElementById(id);let sequence=0,busy=false,results=[],bundled=new Map(),imported=new Map(),queue=Promise.resolve(),refreshId=0;
  const status=s=>$('geoPackStatus').textContent=s;
  function controls(){$('geoPackImport').disabled=busy;$('geoPackRemove').disabled=busy||!imported.has($('geoPackCountry').value)}
  async function refresh(preferred){
   const id=++refreshId,old=preferred||$('geoPackCountry').value;let manifest={countries:[],total_places:0},cs=[],errors=[];
   try{manifest=await N.list()}catch(e){errors.push('Bawaan: '+e.message)}
   try{cs=await G.countries()}catch(e){errors.push('Paket tambahan: '+e.message)}
   if(id!==refreshId)return;
   bundled=new Map(manifest.countries.map(x=>[x.country,x]));imported=new Map(cs.map(x=>[x.country,x]));
   const codes=[...new Set([...bundled.keys(),...imported.keys()])].sort((a,b)=>G.countryName(a).localeCompare(G.countryName(b),'id'));
   $('geoPackCountry').replaceChildren(new Option('Pilih negara / wilayah',''),...codes.map(c=>{const b=bundled.get(c),i=imported.get(c);return new Option(G.countryName(c)+' ('+c+') · '+(b?b.count.toLocaleString('id')+' bawaan':'')+(i?(b?' + ':'')+i.count.toLocaleString('id')+' tambahan ('+i.installed+'/'+i.parts+')':''),c)}));
   if(codes.includes(old))$('geoPackCountry').value=old;
   $('geoWorldInfo').textContent=bundled.size?bundled.size+' negara/wilayah · '+manifest.total_places.toLocaleString('id')+' titik bawaan · tanpa impor, tanpa internet.':(root.ISTAndroid||root.istDesktop?'Database dunia belum tersedia pada build ini.':'Versi web: impor paket negara bila diperlukan.');
   if(errors.length)$('geoWorldInfo').textContent+=' '+errors.join(' · ');
   if(bundled.size)$('geoPackPanel').open=true;
   controls();
  }
  let timer=null;
  function invalidate(){sequence++;clearTimeout(timer);results=[];$('geoPackResults').replaceChildren()}
  function query(){invalidate();const id=sequence;timer=setTimeout(()=>{
    queue=queue.catch(()=>{}).then(async()=>{
      const country=$('geoPackCountry').value,q=$('geoPackSearch').value.trim(),admin=$('geoPackAdmin').value.trim();if(id!==sequence||!country||q.length<2||busy)return;
      status('Mencari offline…'+(root.ISTAndroid&&bundled.has(country)?' Pencarian pertama negara dapat menyiapkan cache lokal.':''));
      try{
       let rows=[],truncated=false,warning='';
       if(bundled.has(country)){try{const r=await N.search(country,q,admin);rows=r.rows.map(x=>N.display(x,country,G.countryName));truncated=r.truncated}catch(e){if(!imported.has(country))throw e;warning='Database bawaan: '+e.message}}
       if(id!==sequence)return;
       if(imported.has(country)){try{const r=await G.search(country,q,admin),ids=new Set(rows.map(x=>x.id));rows.push(...r.rows.filter(x=>!ids.has(x.id)));truncated=truncated||r.truncated}catch(e){if(!rows.length)throw e;warning+=' Paket tambahan: '+e.message}}
       if(id!==sequence)return;results=rows.slice(0,30);$('geoPackResults').replaceChildren(...results.map((x,i)=>new Option(x.name+' · '+x.feature,String(i))));$('geoPackResults').selectedIndex=-1;
       status(results.length+' hasil (maks. 30)'+(truncated||rows.length>30?' · perjelas nama/filter wilayah':'')+(!results.length?' · coba nama lain atau peta offline':'')+(warning?' · '+warning:''));
      }catch(e){if(id===sequence)status(e.message)}
    });
   },200)}
  $('geoPackCountry').onchange=()=>{controls();query()};
  $('geoPackSearch').oninput=query;$('geoPackAdmin').oninput=query;
  $('geoPackResults').onchange=()=>{if($('geoPackResults').selectedIndex<0)return;const r=results[Number($('geoPackResults').value)];if(!r)return;try{onSelect(r);status('Titik GeoNames dipilih; periksa koordinat dan zona, lalu simpan.')}catch(e){onStatus(e.message)}};
  function loading(value){busy=value;controls()}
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
  $('geoPackRemove').onclick=async()=>{const c=$('geoPackCountry').value;if(busy||!imported.has(c)||!confirm('Hapus paket tambahan '+G.countryName(c)+'? Database bawaan dan koordinat IST tersimpan tidak berubah.'))return;loading(true);invalidate();try{await G.remove(c);status('Paket tambahan dihapus.')}catch(e){status(e.message)}finally{loading(false);try{await refresh(c)}catch(e){status(e.message)}}};
  return {open(){invalidate();refresh().catch(e=>status(e.message))},cancel(){invalidate();refreshId++}};
 }
 root.ISTGeoPacksUI={mount};
})(globalThis);
