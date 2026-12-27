(function(root){'use strict';
// Presets are calculation parameters, not official published timetables.
// Asr, margins, offsets and high-latitude policy remain independently configurable.
const profiles=Object.freeze({
 custom:Object.freeze({label:'Kustom'}),
 kemenag:Object.freeze({label:'Indonesia — Kemenag (parameter)',fajr:20,isha:18,ishaInterval:0,source:'https://jurnalbimasislam.kemenag.go.id/index.php/jbi/article/view/166'}),
 mwl:Object.freeze({label:'Muslim World League',fajr:18,isha:17,ishaInterval:0,source:'https://praytimes.org/docs/methods'}),
 ummalqura:Object.freeze({label:'Umm al-Qura — 90 menit',fajr:18.5,isha:18,ishaInterval:90,source:'https://praytimes.org/docs/methods'}),
 ummalquraRamadan:Object.freeze({label:'Umm al-Qura — Ramadan 120 menit (manual)',fajr:18.5,isha:18,ishaInterval:120,source:'https://praytimes.org/docs/methods'}),
 isna:Object.freeze({label:'ISNA — konvensi 15°',fajr:15,isha:15,ishaInterval:0,source:'https://praytimes.org/docs/methods'}),
 egypt:Object.freeze({label:'Egyptian General Authority of Survey',fajr:19.5,isha:17.5,ishaInterval:0,source:'https://praytimes.org/docs/methods'}),
 karachi:Object.freeze({label:'University of Islamic Sciences, Karachi',fajr:18,isha:18,ishaInterval:0,source:'https://praytimes.org/docs/methods'}),
 jakim:Object.freeze({label:'Malaysia — JAKIM (parameter sejak 2019/2020)',fajr:18,isha:18,ishaInterval:0,source:'https://jupem.gov.my/ms/info-semasa/pengumuman/18'}),
 muis:Object.freeze({label:'Singapura — MUIS (parameter)',fajr:20,isha:18,ishaInterval:0,source:'https://fiqhcouncil.org/the-suggested-calculation-method-for-fajr-and-isha/'})
});
function get(id){if(!Object.hasOwn(profiles,id))throw Error('Profil hisab tidak dikenal.');return profiles[id]}
function apply(c,id){const p=get(id);return id==='custom'?{...c,profile:id}:{...c,profile:id,fajr:p.fajr,isha:p.isha,ishaInterval:p.ishaInterval}}
function normalize(c){const id=c.profile??'custom',p=get(id),interval=c.ishaInterval??0;return {...c,ishaInterval:interval,profile:id==='custom'||(p.fajr===c.fajr&&p.ishaInterval===interval&&(interval!==0||p.isha===c.isha))?id:'custom'}}
const api={profiles,get,apply,normalize};if(typeof module==='object')module.exports=api;else root.ISTProfiles=api;
})(globalThis);
