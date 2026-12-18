'use strict';
(()=>{
const el=id=>document.getElementById(id);
function progress(n,text){el('bar').style.width=n+'%';el('status').textContent=text}
function locked(text){
 el('title').textContent='需要邀请链接';el('status').textContent=text;
 el('form').hidden=false;el('meter').hidden=true;
}
let busy=false;
async function launch(){
 if(busy)return;
 const ticket=location.hash.slice(1).trim();
 if(!/^[A-Za-z0-9_-]{43}$/.test(ticket))return locked('请使用好友发来的完整链接，保留 # 和后面的密钥。');
 if(!crypto.subtle||!window.DecompressionStream||!window.WebAssembly)return locked('请用新版 Chrome 或 Edge，打开完整的 HTTPS 链接。');
 busy=true;
 el('form').hidden=true;el('meter').hidden=false;el('title').textContent='正在进入游戏';
 let phase=0;
 try{
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(ticket.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt']);
  progress(3,'正在连接…');
  const response=await fetch('./data.bin',{credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error();
  const size=Number(response.headers.get('content-length')),r=response.body.getReader(),parts=[];
  let n=0;
  for(;;){const {done,value}=await r.read();if(done)break;parts.push(value);n+=value.length;progress(5+60*Math.min(1,n/(size||12000000)),'正在下载加密资源　'+(n/1048576).toFixed(1)+' MB')}
  const data=await new Blob(parts).arrayBuffer();parts.length=0;
  progress(68,'正在本机解锁…');phase=1;
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(data,0,12)},key,new Uint8Array(data,12));
  phase=2;progress(73,'正在展开资源…');
  const raw=new Uint8Array(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  let end=raw.indexOf(10);
  const entries=JSON.parse(new TextDecoder().decode(raw.subarray(0,end++))),files=Object.create(null);
  for(const [file,length] of entries){files[file]=raw.subarray(end,end+length);end+=length}
  if(end!==raw.length)throw Error();
  const url=URL.createObjectURL(new Blob([files['run.js']],{type:'text/javascript'}));
  try{let module=await import(url);phase=3;await module.default(files,progress)}finally{URL.revokeObjectURL(url)}
 }catch(ex){
  if(phase>=2)console.error(ex.name,ex.message);
  locked(['资源未能下载，请检查网络后刷新重试。','解锁失败，请核对完整链接，或刷新后重试。','无法打开游戏包，请更新浏览器后重试。',ex.message||'无法打开游戏，请刷新重试。'][phase]);
 }finally{busy=false}
}
el('form').addEventListener('submit',ev=>{ev.preventDefault();let value=el('ticket').value.trim().split('#').pop();el('ticket').value='';if(!/^[A-Za-z0-9_-]{43}$/.test(value))return locked('请粘贴完整邀请链接或正确的密钥。');history.replaceState(null,'','#'+value);launch()});
addEventListener('hashchange',()=>location.reload());launch();
})();
