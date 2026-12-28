'use strict';
const {spawn}=require('node:child_process'),path=require('node:path');
const SCRIPT="$ErrorActionPreference='Stop'\nAdd-Type -TypeDefinition @'\nusing System;\nusing System.Diagnostics;\nusing System.Runtime.InteropServices;\nusing System.Text;\npublic static class IstDesktopGate {\n [DllImport(\"user32.dll\")] static extern IntPtr GetForegroundWindow();\n [DllImport(\"user32.dll\")] static extern IntPtr GetShellWindow();\n [DllImport(\"user32.dll\")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);\n [DllImport(\"user32.dll\", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd, StringBuilder name, int max);\n public static bool IsDesktop() {\n  IntPtr fg=GetForegroundWindow(), shell=GetShellWindow();\n  if(fg==IntPtr.Zero||shell==IntPtr.Zero) return false;\n  uint f,s;\n  GetWindowThreadProcessId(fg,out f); GetWindowThreadProcessId(shell,out s);\n  if(f==0||s==0||f!=s) return false;\n  if(fg==shell) return true;\n  StringBuilder name=new StringBuilder(128);\n  if(GetClassName(fg,name,name.Capacity)==0) return false;\n  string n=name.ToString();\n  return n==\"Progman\"||n==\"WorkerW\";\n }\n public static void Monitor(int parent) {\n  using(Process p=Process.GetProcessById(parent)) {\n   while(!p.HasExited) {\n    Console.WriteLine(IsDesktop()?\"desktop\":\"other\");\n    Console.Out.Flush();\n    System.Threading.Thread.Sleep(250);\n   }\n  }\n }\n}\n'@\n";
function script(pid){
 if(!Number.isSafeInteger(pid)||pid<1)throw Error('Invalid parent PID');
 return SCRIPT+"\n[IstDesktopGate]::Monitor("+pid+")";
}
function apply(window,desktop,ready){
 if(!window||window.isDestroyed())return;
 if(desktop===true&&ready===true){if(!window.isVisible())window.showInactive()}
 else if(window.isVisible())window.hide();
}
function monitor(onState,{spawnProcess=spawn,platform=process.platform,now=Date.now}={}){
 let child=null,timer=null,closed=false,state=null,last=now(),buffer='',settle;
 const first=new Promise(resolve=>settle=resolve);
 function publish(value){state=value;onState(value)}
 function stop(){if(closed)return;closed=true;if(timer)clearInterval(timer);if(child&&!child.killed)child.kill();publish(false);settle(false)}
 if(platform!=='win32'){publish(false);settle(false);return {first,stop,getState:()=>state}}
 try{
  const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  child=spawnProcess(exe,['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script(process.pid),'utf16le').toString('base64')],{windowsHide:true,stdio:['ignore','pipe','ignore']});
  child.stdout.setEncoding('utf8');child.stdout.on('data',chunk=>{
   if(closed)return;buffer+=chunk;
   if(buffer.length>4096){stop();return}
   let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i).trim();buffer=buffer.slice(i+1);if(line!=='desktop'&&line!=='other')continue;last=now();publish(line==='desktop');settle(true)}
  });
  child.on('error',stop);child.on('exit',stop);
  timer=setInterval(()=>{if(state===null){if(now()-last>12000)stop()}else if(now()-last>1500)stop()},500);timer.unref?.();
 }catch(e){stop()}
 return {first,stop,getState:()=>state};
}
module.exports={script,apply,monitor};
