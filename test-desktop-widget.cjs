'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{script,apply,monitor}=require('./desktop/desktop-visibility.cjs');
let visible=false,show=0,hide=0;
const w={isDestroyed:()=>false,isVisible:()=>visible,showInactive:()=>{visible=true;show++},hide:()=>{visible=false;hide++}};
apply(w,true,false);assert.equal(show,0);
apply(w,false,true);assert.equal(show,0);
apply(w,true,true);assert.equal(show,1);
apply(w,true,true);assert.equal(show,1);
apply(w,false,true);assert.equal(hide,1);
apply(w,null,true);assert.equal(hide,1);
apply(w,true,true);assert.equal(show,2);
apply(w,false,true);assert.equal(visible,false);
const s=script(123);assert(s.includes('GetForegroundWindow')&&s.includes('GetShellWindow')&&s.includes('f!=s')&&s.includes('Monitor(123)'));assert.throws(()=>script('1;bad'));
const main=fs.readFileSync('desktop/main.cjs','utf8'),html=fs.readFileSync('desktop/widget.html','utf8'),pkg=require('./package.json');
assert(main.includes("title:'IST',width:330")&&main.includes('alwaysOnTop:false,focusable:false,skipTaskbar:true'));
assert(html.includes('<title>IST</title>')&&html.includes('<span>IST</span>')&&!html.includes('IST MINI'));
assert(pkg.build.files.includes('desktop/desktop-visibility.cjs'));
console.log('Desktop visibility transitions, native shell guard, title and packaging PASS');

const {EventEmitter}=require('node:events');
async function heartbeat(){
 const child=new EventEmitter();child.stdout=new EventEmitter();child.stdout.setEncoding=()=>{};child.killed=false;child.kill=()=>{child.killed=true};
 const states=[],m=monitor(v=>states.push(v),{platform:'win32',spawnProcess:(_exe,args)=>{assert(args.includes('-EncodedCommand'));assert(Buffer.from(args.at(-1),'base64').toString('utf16le').includes('IstDesktopGate'));return child}});
 child.stdout.emit('data','desk');child.stdout.emit('data','top\r\n');assert.equal(await m.first,true);assert.equal(m.getState(),true);
 child.stdout.emit('data','other\r\n');assert.equal(m.getState(),false);child.stdout.emit('data','desktop\n');assert.equal(m.getState(),true);
 child.emit('exit',1);assert.equal(m.getState(),false);assert(child.killed);assert.deepEqual(states,[true,false,true,false]);
 console.log('Desktop gate fragmented heartbeat, shell transitions and fail-closed exit PASS');
}
heartbeat().catch(e=>{console.error(e);process.exitCode=1});
