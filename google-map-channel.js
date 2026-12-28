'use strict';
(function(root){
 const ORIGIN='https://dlinkerartwork.github.io',URL=ORIGIN+'/ist/google-map-picker.html';
 function valid(p){return p&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180}
 function accept(event,frame,origin,nonce){
  const d=event.data;
  if(!nonce||event.source!==frame||event.origin!==origin||!d||d.type!=='IST_MAP_POINT_V1'||d.nonce!==nonce||!valid(d))return null;
  return {lat:d.lat,lon:d.lon,source:'google-map',accuracy:null};
 }
 const api={ORIGIN,URL,valid,accept};if(typeof module==='object')module.exports=api;else root.ISTGoogleMapChannel=api;
})(globalThis);
