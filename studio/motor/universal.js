/* STUDIO Universal Workspace — shared shell and per-editor preferences */
(()=>{'use strict';
const $=s=>document.querySelector(s), editor=document.body.dataset.editor||'';
const names={comics:'Cómics',cromos:'Cromos',ropa:'Diseño de ropa',logos:'Logotipos',carteles:'Carteles y flyers',personajes:'Personajes',fotografia:'Fotografía',portadas:'Portadas musicales',animacion:'Animación 2D',editorial:'Diseño editorial','3d':'Diseño 3D'};
const tools=[...document.querySelectorAll('.tools [data-tool]')];
const prefKey='studio-tools-'+editor;
let prefs={};try{prefs=JSON.parse(localStorage.getItem(prefKey)||'{}')}catch{}
function applyTools(){tools.forEach(b=>{const hidden=prefs.hidden?.includes(b.dataset.tool);b.hidden=!!hidden});const order=prefs.order||[];if(order.length){const parent=tools[0]?.parentElement;order.forEach(k=>{const b=tools.find(x=>x.dataset.tool===k);if(b)parent.appendChild(b)})}}
applyTools();
const menu=$('#studioMenu'), settings=$('#toolSettings'), props=$('.props');
$('#menuToggle')?.addEventListener('click',()=>menu.hidden=!menu.hidden);
$('#propsToggle')?.addEventListener('click',()=>props?.classList.toggle('props-open'));
$('#settingsOpen')?.addEventListener('click',()=>{menu.hidden=true;openSettings()});
function openSettings(){if(!settings)return;settings.hidden=false;const list=$('#toolConfigList');list.innerHTML='';[...document.querySelectorAll('.tools [data-tool]')].forEach(b=>{const row=document.createElement('label');row.className='tool-config-row';const cb=document.createElement('input');cb.type='checkbox';cb.checked=!prefs.hidden?.includes(b.dataset.tool);cb.dataset.tool=b.dataset.tool;row.append(cb,document.createTextNode(' '+(b.title||b.dataset.tool)));list.append(row)});}
$('#settingsClose')?.addEventListener('click',()=>settings.hidden=true);
$('#settingsSave')?.addEventListener('click',()=>{const hidden=[...$('#toolConfigList').querySelectorAll('input:not(:checked)')].map(x=>x.dataset.tool);prefs.hidden=hidden;localStorage.setItem(prefKey,JSON.stringify(prefs));applyTools();settings.hidden=true});
$('#settingsReset')?.addEventListener('click',()=>{prefs={};localStorage.removeItem(prefKey);applyTools();openSettings()});
$('#undoTop')?.addEventListener('click',()=>$ ('#undo')?.click());
$('#redoTop')?.addEventListener('click',()=>$ ('#redo')?.click());
$('#downloadTop')?.addEventListener('click',()=>$ ('#export')?.click());
$('#saveTop')?.addEventListener('click',()=>$ ('#save')?.click());
$('#loadTop')?.addEventListener('click',()=>$ ('#load')?.click());
$('#closeProject')?.addEventListener('click',()=>location.href='../index.html');
$('#closeMenu')?.addEventListener('click',()=>location.href='../index.html');
$('#newAction')?.addEventListener('click',()=>{const w=prompt('Anchura del documento (px)','1200'),h=prompt('Altura del documento (px)','1600');if(w&&h&&+w>0&&+h>0)location.href=location.pathname+`?width=${+w}&height=${+h}`});
$('#saveAsAction')?.addEventListener('click',()=>{const n=prompt('Nombre del proyecto',names[editor]||editor);if(!n)return;localStorage.setItem('studio-name-'+editor,n);$('#save')?.click();const raw=localStorage.getItem('studio-'+editor);if(raw){const p=JSON.parse(raw);p.meta={...(p.meta||{}),name:n};localStorage.setItem('studio-'+editor,JSON.stringify(p));}});
$('#profileAction')?.addEventListener('click',()=>alert('Perfil local de STUDIO: la gestión de cuentas no está incluida en esta versión.'));
$('#saveTemplateAction')?.addEventListener('click',()=>{const name=prompt('Nombre de la plantilla',names[editor]||editor);if(!name)return;let all={};try{all=JSON.parse(localStorage.getItem('studio-templates')||'{}')}catch{};all[editor]={name,editor,created:new Date().toISOString()};localStorage.setItem('studio-templates',JSON.stringify(all));alert('Plantilla registrada. Se conserva el proyecto guardado como base.');});
// Add project metadata after the engine's existing save operation.
$('#save')?.addEventListener('click',()=>{try{const key='studio-'+editor,raw=localStorage.getItem(key);if(!raw)return;const p=JSON.parse(raw);p.meta={...(p.meta||{}),name:localStorage.getItem('studio-name-'+editor)||names[editor]||editor,type:editor,modified:new Date().toISOString(),format:`${p.w} × ${p.h}`};localStorage.setItem(key,JSON.stringify(p));localStorage.setItem('studio-project-index',JSON.stringify({...JSON.parse(localStorage.getItem('studio-project-index')||'{}'),[editor]:p.meta}))}catch{}});
// Zoom controls scale the visible paper without changing document pixels.
let zoom=1;function setZoom(v){zoom=Math.max(.2,Math.min(4,v));const p=$('#paper');if(p){p.style.transform=`scale(${zoom})`;p.style.transformOrigin='center center';$('#zoomValue').textContent=Math.round(zoom*100)+'%'}}
$('#zoomIn')?.addEventListener('click',()=>setZoom(zoom+.1));$('#zoomOut')?.addEventListener('click',()=>setZoom(zoom-.1));$('#zoomFit')?.addEventListener('click',()=>setZoom(1));
})();
