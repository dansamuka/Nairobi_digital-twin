// Production browser smoke test using installed Chrome/Chromium and Node's
// DevTools WebSocket. No new runtime or npm dependency.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,extname,sep} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const chrome=process.env.CHROME_BIN||['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium'].find(existsSync);
assert(chrome,'Set CHROME_BIN to an installed Chrome/Chromium executable');
const root=resolve('dist'),profile=await mkdtemp(join(tmpdir(),'uon-browser-'));
const server=createServer(async(req,res)=>{
  try{
    const pathname=new URL(req.url,'http://localhost').pathname;
    const file=resolve(root,'.'+decodeURIComponent(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(root+sep))throw Error('Invalid path');
    const content=await readFile(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'})[extname(file)]||'application/octet-stream'});res.end(content);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/';
const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--window-size=920,620','--remote-debugging-port=0','--remote-allow-origins=*','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
let browserLog='',childExited=false;child.stderr.on('data',d=>{browserLog=(browserLog+d).slice(-5000);});child.on('exit',()=>childExited=true);
let socket,sequence=0;
const pending=new Map(),errors=[];
async function until(fn,label,timeout=120_000){
  const start=Date.now();
  while(Date.now()-start<timeout){
    if(childExited)throw Error('Chrome exited: '+browserLog);
    if(await fn())return;
    await delay(200);
  }
  throw Error('Timed out: '+label);
}
function command(method,params={}){
  const id=++sequence;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{pending.delete(id);reject(Error('DevTools timed out: '+method));},120_000);
    pending.set(id,{resolve:result=>{clearTimeout(timer);resolve(result);},reject:error=>{clearTimeout(timer);reject(error);}});
    socket.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression){
  const res=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description||res.exceptionDetails.text);
  return res.result.value;
}
try{
  const file=join(profile,'DevToolsActivePort');
  await until(()=>existsSync(file),'Chrome startup',30_000);
  const [port]=(await readFile(file,'utf8')).split('\n');
  const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  const tab=tabs.find(t=>t.type==='page');assert(tab?.webSocketDebuggerUrl);
  socket=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
  socket.addEventListener('message',event=>{
    const m=JSON.parse(event.data);
    if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);}
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value||a.description).join(' '));
  });
  await command('Runtime.enable');await command('Page.enable');await command('Network.enable');
  // Every view must start offline: maps are pinned in the build.
  await command('Network.setBlockedURLs',{urls:['https://*']});
  await command('Page.navigate',{url:url+'#uon-campus'});
  await until(()=>evaluate("document.querySelector('#campus-view .campus-source')?.dataset.mode === 'snapshot'"),'campus snapshot and WebGL initialization');
  assert(await evaluate("document.querySelector('#tab-campus').getAttribute('aria-selected')==='true' && !!document.querySelector('#campus-view .campus-viewport canvas')"));
  assert(await evaluate("document.querySelector('#campus-view .campus-confidence').textContent.includes('492 context')"));
  const click=(sel,text)=>evaluate(`(() => {const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.textContent.includes(${JSON.stringify(text)}));if(!b)return false;b.click();return true;})()`);
  assert(await click('#campus-view .campus-presets button','Uhuru Highway · roundabout'));
  assert(await evaluate("(()=>{const b=document.querySelector('#campus-view [data-layer=underground]');b.click();const on=b.checked;b.click();return on&&!b.checked})()"));
  assert(await click('#campus-view .campus-list button','Hyslop'));
  assert(await evaluate("document.querySelector('#campus-view .campus-inspector h2').textContent.includes('Hyslop') && !document.querySelector('#campus-view .campus-inspector').classList.contains('hidden')"));
  await evaluate("document.querySelector('#campus-view .campus-inspector .inspector-close').click()");
  assert(await click('#campus-view .campus-presets button','Uhuru Highway · roundabout'));
  // Exercise tab navigation and reuse of the canvas without creating a
  // second renderer.
  await evaluate("document.querySelector('#tab-cbd').click()");
  await until(()=>evaluate("!!document.querySelector('#city-view canvas') && document.querySelector('#tab-cbd').getAttribute('aria-selected')==='true'"),'CBD tab');
  await until(()=>evaluate("document.querySelector('#city-view .campus-source')?.dataset.mode === 'snapshot'"),'CBD snapshot, streets and traffic',240_000);
  assert(await evaluate("document.querySelector('#city-view .campus-confidence').textContent.includes('22 landmarks on mapped outlines')"));
  assert(await click('#city-view .campus-list button','Times Tower'));
  assert(await evaluate("document.querySelector('#city-view .campus-inspector h2').textContent==='Times Tower' && document.querySelector('#city-view .interior-enter').hidden"));
  assert(await click('#city-view .campus-list button','Kenyatta International'));
  await evaluate("document.querySelector('#city-view .interior-enter').click()");
  assert(await evaluate("document.querySelector('#city-view').classList.contains('interior-open') && document.querySelectorAll('#cbd-interior-floor option').length===5"));
  await evaluate("document.querySelector('#city-view .interior-back').click()");
  assert(await evaluate("!document.querySelector('#city-view').classList.contains('interior-open')"));
  await evaluate("(()=>{const l=document.querySelector('#city-view .campus-light');l.value=19.5;l.oninput();const w=document.querySelector('.cbd-weather');w.value='rain';w.onchange();})()");
  await until(()=>evaluate("document.querySelector('#city-view .campus-time').textContent==='19:30'"),'evening lighting');
  assert(await click('#city-view .campus-presets button','City Square'));
  // A district loads on request, brings its landmark buttons and answers a click on one.
  assert(await click('#city-view .cbd-districts button','Upper Hill'));
  await until(()=>evaluate("document.querySelectorAll('#city-view [data-places=upper-hill] button').length===13&&!document.querySelector('#city-view [data-district=upper-hill][aria-busy]')"),'Upper Hill',240_000);
  assert(await click('#city-view [data-places=upper-hill] button','Britam Tower'));
  await until(()=>evaluate("document.querySelector('#city-view .campus-inspector h2').textContent==='Britam Tower'"),'Britam Tower inspector');
  assert(await click('#city-view .cbd-districts button','Ruaka'));
  await until(()=>evaluate("[...document.querySelectorAll('#city-view [data-places=ruaka] button')].some(b=>b.textContent.includes('Mamlaka'))&&!document.querySelector('#city-view [data-district=ruaka][aria-busy]')"),'Ruaka',240_000);
  // The chapel's hall opens in the city view, and Home leaves it again.
  assert(await click('#city-view [data-places=ruaka] button','Mamlaka Hill Chapel'));
  await until(()=>evaluate("document.querySelector('#city-view .campus-inspector h2').textContent.includes('Mamlaka')&&!document.querySelector('#city-view .interior-enter').hidden"),'chapel inspector');
  assert(await evaluate("[...document.querySelectorAll('#city-view [data-places=ruaka] button')].some(b=>b.textContent==='Sunday worship')"));
  await evaluate("document.querySelector('#city-view .interior-enter').click()");await delay(3000);
  await evaluate("document.querySelector('#city-view .nav-home').click()");
  await evaluate("document.querySelector('#tab-campus').click()");
  await until(()=>evaluate("document.querySelector('#tab-campus').getAttribute('aria-selected')==='true' && document.querySelectorAll('#campus-view .campus-viewport canvas').length===1"),'return to campus');
  assert.deepEqual(errors,[],'Unexpected JavaScript/console errors');
  console.log('OK: production browser campus WebGL init, snapshot counts, preset, underground overlay toggle, Hyslop inspector, CBD snapshot, landmark inspector, KICC interior, evening rain, Upper Hill and Ruaka on demand and tab switching');
}catch(error){console.error(browserLog);throw error;}
finally{
  socket?.close();child.kill();server.close();await delay(300);await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100}).catch(()=>{});
}
