'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const expected={
 'assets/branding/ist-clock.png':'5bb22ab578c3b91ffc35aa662f5fdd124900e69586d23b37bd33a4272fa33cce',
 'assets/branding/ist-clock.ico':'ac1ff0afd257be495bfec3877044241f1b0bb6874ab6f876aa67607b6a3e3fbf',
 'icon-192.png':'c6767d9469c9d902c32bdb9fb410211c053531ae0f4b1134224b86409884a501',
 'icon-512.png':'70679ca014c603aad9003cb68ba9b1f4ec0c4b146c9f944836ab8a94528a5e1a'
};
const abs=f=>path.join(__dirname,f);
const configured=fs.existsSync(abs('assets/branding/ist-clock.png'))||fs.existsSync(abs('assets/branding/ist-clock.ico'));
const pkg=JSON.parse(fs.readFileSync(abs('package.json'),'utf8'));
assert.equal(pkg.build.win.icon,'icon-512.png');assert.equal(pkg.build.win.signAndEditExecutable,true);assert.equal(pkg.build.win.signExecutable,false);
assert(fs.readFileSync(abs('android/app/src/main/AndroidManifest.xml'),'utf8').includes('android:icon="@drawable/ist_launcher"'));
assert(fs.readFileSync(abs('android/app/build.gradle'),'utf8').includes("generated/istIconRes/drawable-nodpi"));
if(configured){
 for(const [f,h] of Object.entries(expected)){assert(fs.existsSync(abs(f)),f+' missing');const b=fs.readFileSync(abs(f));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),h,f+' differs from approved icon');}
 for(const n of [192,512]){const b=fs.readFileSync(abs('icon-'+n+'.png'));assert.equal(b.readUInt32BE(16),n);assert.equal(b.readUInt32BE(20),n);assert.equal(b[25],6,'Expected RGBA PNG')}
 console.log('Approved transparent launcher artwork and build configuration PASS');
}else{if(process.argv.includes('--require-assets'))throw Error('Approved artwork overlay has not been uploaded');console.log('Launcher configuration PASS; APPROVED ICON BINARY UPLOAD PENDING')}
