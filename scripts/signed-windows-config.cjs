'use strict';
const fs=require('node:fs'),path=require('node:path');
function config(base,thumbprint){
 if(typeof thumbprint!=='string'||!/^[0-9a-f]{40}$/i.test(thumbprint))throw Error('Verified CA certificate thumbprint required');
 const c=JSON.parse(JSON.stringify(base));
 c.forceCodeSigning=true;
 c.win={...c.win,signAndEditExecutable:true,signExecutable:true,signtoolOptions:{certificateSha1:thumbprint,signingHashAlgorithms:['sha256'],rfc3161TimeStampServer:'http://timestamp.digicert.com'}};
 c.nsis={...c.nsis,runAfterFinish:false};
 return c;
}
if(require.main===module){
 const root=path.join(__dirname,'..'),pkg=require('../package.json');
 fs.writeFileSync(path.join(root,'ist-signed-build.json'),JSON.stringify(config(pkg.build,process.env.IST_WINDOWS_CERT_SHA1),null,2));
}
module.exports={config};
