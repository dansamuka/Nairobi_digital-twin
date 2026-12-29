import {createSearch} from './search.js';

const shell=document.querySelector('#app');
// Each site view loads on its first visit.
const views=[
  {id:'cbd',hash:'#cbd',label:'Nairobi CBD',load:host=>import('./cbd.js').then(m=>m.createCbd(host))},
  {id:'campus',hash:'#uon-campus',label:'UoN Main Campus',load:host=>import('./campus.js').then(m=>m.createCampus(host))},
  {id:'mhc',hash:'#mamlaka-ruaka',label:'Mamlaka Hill Chapel, Ruaka',load:host=>import('./mhc.js').then(m=>m.createMhc(host))}
];
const hostId=v=>v.id==='cbd'?'city-view':v.id+'-view';
shell.innerHTML='<nav class="view-tabs" aria-label="Nairobi Digital Twin"><div role="tablist" aria-label="Areas">'+views.map(v=>`<button id="tab-${v.id}" role="tab" aria-controls="${hostId(v)}">${v.label}</button>`).join('')+'</div></nav>'+views.map(v=>`<div id="${hostId(v)}" class="twin-view" role="tabpanel" aria-labelledby="tab-${v.id}"${v.id==='cbd'?'':' hidden'}></div>`).join('');
let activeView;
function selectView(id){
  activeView=id;
  for(const v of views){
    const selected=v.id===id,b=shell.querySelector('#tab-'+v.id);
    shell.querySelector('#'+hostId(v)).hidden=!selected;
    b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;if(selected)b.scrollIntoView({block:'nearest',inline:'nearest'});
    if(!selected)v.view?.setActive(false);
  }
  const v=views.find(x=>x.id===id),host=shell.querySelector('#'+hostId(v));
  if(v.started){v.view?.setActive(true);return v.ready;}
  v.started=true;host.textContent='Loading '+v.label+'…';
  return v.ready=v.load(host).then(view=>{v.view=view;view.setActive(activeView===id);}).catch(err=>{console.error(err);host.textContent=v.label+' viewer unavailable. Reload to retry.';v.started=false;});
}
const route=()=>selectView((views.find(v=>v.hash===location.hash)||views[0]).id);
function navigate(id){const {hash}=views.find(v=>v.id===id);if(location.hash===hash)selectView(id);else location.hash=hash;}
for(const v of views)shell.querySelector('#tab-'+v.id).onclick=()=>navigate(v.id);
shell.querySelector('[role=tablist]').addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();const n=views.length,i=views.findIndex(v=>v.id===activeView);
  const v=views[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowRight'?1:n-1))%n];
  navigate(v.id);shell.querySelector('#tab-'+v.id).focus();
});
window.addEventListener('hashchange',route);
// One search box covers every area; an area that is not open yet is loaded on demand.
const search={catalog:null,async load(){
  search.catalog??=Promise.all([import('../data/cbd-landmarks.json'),import('./campus-data.js'),import('./mhc-data.js'),import('./district-landmarks.js')]).then(([cbd,campus,mhc,outer])=>({cbd:[...cbd.default.landmarks,...outer.districtPlaces],campus:campus.landmarks,mhc:mhc.landmarks})).catch(err=>{search.catalog=null;throw err;});
  const catalog=await search.catalog;
  return views.flatMap(v=>(v.view?.places?.()||catalog[v.id]).map(({id,name,short,area})=>({id,name,short,view:v.id,area:area||v.label})));
}};
createSearch(shell.querySelector('.view-tabs'),{load:search.load,async choose(place){
  const v=views.find(x=>x.id===place.view);if(activeView!==v.id){navigate(v.id);selectView(v.id);}
  await v.ready;v.view?.goTo(place.id);
}});

route();
