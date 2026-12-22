(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=s=>[...document.querySelectorAll(s)].filter(e=>!e.closest('#ap,.apx'));
const el=(t,a={},...k)=>{const e=Object.assign(document.createElement(t),a);e.append(...k);return e};
const WIN={w_card:['Tarjetas','.card,.tile,[class$="-card"]:not(.settings-card)'],w_sheet:['Hojas y modales','.sheet-box,.settings-card,dialog'],w_panel:['Paneles','#panel,main section']};
const NAMES={top:'Barra superior',bot:'Barra inferior',bg:'Fondo general',...Object.fromEntries(Object.entries(WIN).map(([k,v])=>[k,v[0]])),ico:'Iconos y sombra'};
const img=()=>({src:'',x:0,y:0,s:1,r:0,o:1});
const bar=()=>({on:true,size:'',o:1,c:'',bo:1,bg:img(),icons:[],logos:[]});
const win=()=>({hide:false,frame:'',fc:'#8b3dff',fo:1,w:1,rad:12,c:'#150f1d',o:1,paint:false});
const fresh=()=>({top:bar(),bot:bar(),bg:{c:'',bg:img()},w_card:win(),w_sheet:win(),w_panel:win(),ico:{mode:'',c:'#8b3dff',o:.7,s:8,io:1}});
let S=fresh(),saved=JSON.stringify(S),hist=[],fut=[],prev=saved,sel='top',item=null,open=false,imgs={};
const db=new Promise((ok,no)=>{const q=indexedDB.open('apariencia',1);q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onsuccess=()=>ok(q.result);q.onerror=no});
const idb=async(m,v)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction('k',m),st=t.objectStore('k'),q=v?st.put(v,'cfg'):st.get('cfg');t.oncomplete=()=>ok(q.result);t.onerror=no})};
const rgba=(h,a)=>`rgba(${[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))},${a})`;
const safe=u=>u&&!/^\s*(javascript|data|vbscript):/i.test(u)?u:'';
const sheet=el('style');
sheet.textContent=`.apx{pointer-events:none;position:absolute;inset:0;overflow:hidden;z-index:-1}.apx img{position:absolute;left:50%;top:50%;min-width:100%;min-height:100%;object-fit:cover;max-width:none}
#apbg{position:fixed}#apbot{position:fixed;left:0;right:0;bottom:0;z-index:40;display:flex;justify-content:space-around;align-items:center;padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
.apg{display:flex;gap:6px}.apic{display:inline-grid;place-items:center;width:1.8em;height:1.8em;position:relative;isolation:isolate;text-decoration:none;color:inherit}.aplogo{position:absolute;left:50%;top:50%;z-index:2}
#apbtn{position:fixed;left:10px;bottom:80px;z-index:9998;font-size:20px;border-radius:50%;width:44px;height:44px}
#ap{position:fixed;z-index:9999;left:0;right:0;bottom:0;max-height:42vh;overflow:auto;background:#17121f;color:#fff;padding:10px;font:14px system-ui;border-top:2px solid #8b3dff}
#ap label{display:flex;justify-content:space-between;gap:8px;margin:7px 0;align-items:center}#ap input[type=range]{flex:1;max-width:65%}#ap button,#ap select{min-height:36px;margin:2px}
@media(min-width:800px){#ap{left:auto;top:0;width:320px;max-height:none}html.apopen body{margin-right:320px}html.apopen #apbot{right:320px}}`;
const layer=(host,c,id)=>{let l=host.querySelector(':scope>.apx');if(!c.src){l?.remove();return}if(!l){l=el('div',{className:'apx'},el('img',{alt:''}));if(id)l.id=id;host.prepend(l)}const i=l.firstChild;if(i.dataset.k!==c.src){i.src=imgs[c.src]||'';i.dataset.k=c.src}i.style.cssText=`opacity:${c.o};transform:translate(calc(-50% + ${c.x}px),calc(-50% + ${c.y}px)) scale(${c.s}) rotate(${c.r}deg)`};
const icon=d=>{const a=el('a',{className:'apic',textContent:d.t});if(safe(d.u))a.href=d.u;return a};
const topEl=()=>$$('header.bar,header.top,.top')[0];
function bars(){for(const k of['top','bot']){const c=S[k];let h=k==='top'?topEl():$('#barra')||$('#apbot');
const used=c.icons.length||c.logos.length||c.bg.src||c.c||(open&&sel===k);
if(!h){if(!used)continue;h=el(k==='top'?'header':'nav',{id:'ap'+k,className:k==='top'?'top':''});k==='top'?document.body.prepend(h):document.body.append(h)}
h.style.display=c.on?'':'none';h.style.isolation='isolate';if(!/fixed|sticky|absolute/.test(getComputedStyle(h).position))h.style.position='relative';
h.style.minHeight=h.style.fontSize='';if(c.size){h.style.minHeight={p:44,m:60,g:80}[c.size]+'px';h.style.fontSize={p:13,m:16,g:20}[c.size]+'px'}
h.style.opacity=c.bo;h.style.backgroundColor=c.c?rgba(c.c,c.o):'';layer(h,c.bg);
h.querySelectorAll(':scope>.apg,:scope>.aplogo').forEach(e=>e.remove());
if(k==='top'){for(const side of['L','R']){const g=el('span',{className:'apg'},...c.icons.filter(i=>i.side===side).map(icon));if(g.children.length)side==='L'?h.prepend(g):h.append(g)}}else if(c.icons.length)h.append(...c.icons.map(d=>el('span',{className:'apg'},icon(d))));
c.logos.forEach((g,n)=>{const i=el('img',{src:imgs[g.src],alt:'Logotipo'}),a=el('a',{className:'aplogo'},i);i.style.height=g.h+'px';i.style.display='block';a.style.cssText=`opacity:${g.o};transform:translate(calc(-50% + ${g.x}px),calc(-50% + ${g.y}px)) rotate(${g.r}deg)`;if(safe(g.u)){a.href=g.u;a.target='_blank';a.rel='noopener'}a.dataset.n=n;a.dataset.bar=k;h.append(a)})}}
function apply(){bars();
let b=$('#apbg');if(S.bg.bg.src){if(!b){b=el('div',{id:'apbg'});b.style.cssText='position:fixed;inset:0;z-index:-1;pointer-events:none';document.body.prepend(b)}layer(b,S.bg.bg)}else b?.remove();
document.body.style.isolation='isolate';document.body.style.backgroundColor=S.bg.c;
for(const[k,[,q]]of Object.entries(WIN)){const c=S[k];for(const e of $$(q)){const s=e.style;s.display=c.hide?'none':'';if(c.frame){s.border=c.frame==='none'?'0':`${c.w}px ${c.frame} ${rgba(c.fc,c.fo)}`;s.borderRadius=c.rad+'px'}else s.border=s.borderRadius='';s.backgroundColor=c.paint?rgba(c.c,c.o):''}}
const I=S.ico,col=rgba(I.c,I.o),ic='.apic,#barra>*';
let css=`${ic}{opacity:${I.io}}`;
if(I.mode==='forma')css+=`${ic}{filter:drop-shadow(0 0 ${I.s}px ${col})}`;
else if(I.mode)css+=`${ic}{position:relative;isolation:isolate}:is(${ic})::before{content:"";position:absolute;left:50%;top:50%;width:calc(1.6em + ${I.s}px);height:calc(1.6em + ${I.s}px);transform:translate(-50%,-50%);z-index:-1;background:${col};${I.mode==='circulo'?'border-radius:50%':I.mode==='triangulo'?'clip-path:polygon(50% 0,100% 100%,0 100%)':''}}`;
dyn.textContent=css}
const dyn=el('style');
const commit=()=>{const n=JSON.stringify(S);if(n!==prev){hist.push(prev);if(hist.length>60)hist.shift();fut=[];prev=n}};
const jump=(a,b)=>{if(!a.length)return;b.push(prev);prev=a.pop();S=JSON.parse(prev);item=null;apply();panel()};
const load=(f)=>new Promise((ok,no)=>{const i=new Image,u=URL.createObjectURL(f);i.onload=()=>{const k=Math.min(1,1600/Math.max(i.width,i.height)),c=el('canvas',{width:i.width*k,height:i.height*k});c.getContext('2d').drawImage(i,0,0,c.width,c.height);const id='i'+Date.now();imgs[id]=c.toDataURL('image/webp',.85);URL.revokeObjectURL(u);ok(id)};i.onerror=no;i.src=u});
const row=(t,c)=>el('label',{},t,c);
const rng=(t,o,p,a,b,st=1)=>{const i=el('input',{type:'range',min:a,max:b,step:st,value:o[p]});i.oninput=()=>{o[p]=+i.value;apply()};i.onchange=commit;return row(t,i)};
const set=(o,p,v)=>{o[p]=v;commit();apply();panel()};
const pick=(t,o,p,l)=>{const s=el('select',{},...l.map(([v,n])=>new Option(n,v)));s.value=o[p];s.onchange=()=>set(o,p,typeof o[p]==='boolean'?s.value==='true':s.value);return row(t,s)};
const color=(t,o,p,also)=>{const i=el('input',{type:'color',value:o[p]||'#0b0710'});i.oninput=()=>{o[p]=i.value;if(also)o[also]=true;apply()};i.onchange=commit;return row(t,i)};
const file=(t,fn)=>{const i=el('input',{type:'file',accept:'image/*'});i.onchange=async()=>{try{fn(await load(i.files[0]));commit();apply();panel()}catch{alert('No se pudo abrir la imagen')}};return row(t,i)};
const btn=(t,f)=>el('button',{type:'button',textContent:t,onclick:f});
const yes=[['true','Activada'],['false','Desactivada']];
const tools=(c,max=4)=>[rng('Zoom',c,'s',.2,max,.01),rng('Rotación',c,'r',-180,180),rng('Horizontal',c,'x',-600,600),rng('Vertical',c,'y',-600,600),rng('Opacidad',c,'o',0,1,.05),btn('Reencuadrar',()=>{Object.assign(c,{x:0,y:0,s:1,r:0});commit();apply();panel()})];
function body(){const c=S[sel];
if(sel==='ico')return[pick('Modo de sombra',c,'mode',[['','Sin cambios'],['forma','Forma'],['circulo','Círculo'],['cuadrado','Cuadrado'],['triangulo','Triángulo']]),color('Color',c,'c'),rng('Opacidad sombra',c,'o',0,1,.05),rng('Tamaño',c,'s',0,30),rng('Opacidad iconos',c,'io',0,1,.05)];
if(sel==='bg')return[color('Color',c,'c'),file('Imagen',id=>c.bg={...img(),src:id}),...(c.bg.src?[...tools(c.bg),btn('Quitar imagen',()=>set(c,'bg',img()))]:[])];
if(sel[0]==='w')return[el('small',{textContent:$$(WIN[sel][1]).length+' en esta página'}),pick('Ventana',c,'hide',[['false','Visible'],['true','Oculta']]),pick('Marco',c,'frame',[['','Original'],['solid','Línea'],['double','Doble'],['dashed','Discontinuo'],['none','Sin marco']]),color('Color marco',c,'fc'),rng('Grosor',c,'w',0,12),rng('Esquinas',c,'rad',0,40),rng('Opacidad marco',c,'fo',0,1,.05),color('Color fondo',c,'c','paint'),rng('Opacidad fondo',c,'o',0,1,.05)];
const max=sel==='top'?6:7,L=c.icons;
const add=side=>{if(L.length>=max||(side&&L.filter(i=>i.side===side).length>=3))return alert('Máximo alcanzado');const t=prompt('Icono (emoji o texto corto)','★');if(!t)return;L.push({t,u:prompt('Enlace (opcional)','')||'',side});commit();apply();panel()};
const g=c.logos[item];
return[pick('Visible',c,'on',yes),pick('Tamaño',c,'size',[['','Original'],['p','Pequeño'],['m','Mediano'],['g','Grande']]),rng('Opacidad barra',c,'bo',.1,1,.05),color('Color fondo',c,'c'),rng('Opacidad color',c,'o',0,1,.05),
...(sel==='top'?[btn('+ Icono izq.',()=>add('L')),btn('+ Icono der.',()=>add('R'))]:[btn('+ Icono',()=>add(''))]),
...L.map((d,n)=>row(d.t+(d.side==='L'?' izq.':d.side?' der.':''),el('span',{},btn('↑',()=>{if(n){[L[n-1],L[n]]=[d,L[n-1]];commit();apply();panel()}}),btn('✎',()=>{d.t=prompt('Icono',d.t)||d.t;d.u=prompt('Enlace',d.u)??d.u;commit();apply();panel()}),btn('✕',()=>{L.splice(n,1);commit();apply();panel()})))),
file('Imagen de fondo',id=>{c.bg={...img(),src:id};item=null}),...(c.bg.src&&!g?[...tools(c.bg),btn('Quitar fondo',()=>set(c,'bg',img()))]:[]),
file('Añadir logotipo',id=>{c.logos.push({src:id,x:0,y:0,h:32,r:0,o:1,u:''});item=c.logos.length-1}),
...c.logos.map((_,n)=>btn('Logo '+(n+1),()=>{item=item===n?null:n;panel()})),
...(g?[rng('Tamaño logo',g,'h',12,200),rng('Rotación',g,'r',-180,180),rng('Horizontal',g,'x',-400,400),rng('Vertical',g,'y',-100,100),rng('Opacidad',g,'o',0,1,.05),btn('Enlace',()=>{g.u=prompt('URL',g.u)??g.u;commit();apply()}),btn('Borrar logo',()=>{c.logos.splice(item,1);item=null;commit();apply();panel()})]:[])]}
function panel(){const p=$('#ap');if(!p)return;const y=p.scrollTop,s=el('select',{},...Object.entries(NAMES).map(([v,n])=>new Option(n,v)));s.value=sel;s.onchange=()=>{sel=s.value;item=null;apply();panel()};
p.replaceChildren(el('div',{},btn('Guardar',async()=>{try{const used=JSON.stringify(S),keep=Object.fromEntries(Object.entries(imgs).filter(([k])=>used.includes(k)));await idb('readwrite',{S,imgs:keep});saved=used;close()}catch{alert('No se pudo guardar')}}),btn('Cancelar',()=>{S=JSON.parse(saved);close()}),btn('↶',()=>jump(hist,fut)),btn('↷',()=>jump(fut,hist)),btn('Restablecer',()=>{if(confirm('¿Volver al diseño original? Pulsa Guardar para confirmarlo.')){S=fresh();item=null;commit();apply();panel()}})),row('Elemento',s),...body());p.scrollTop=y}
function close(){open=false;$('#ap').remove();document.documentElement.classList.remove('apopen');prev=JSON.stringify(S);hist=[];fut=[];apply()}
const pts=new Map;let last;
const target=()=>item!=null&&S[sel]?.logos?S[sel].logos[item]:S[sel]?.bg?.src?S[sel].bg:null;
const measure=()=>{const[a,b]=[...pts.values()];return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y),a:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI}:{x:a.x,y:a.y}};
addEventListener('pointerdown',e=>{if(!open||e.target.closest('#ap,#apbtn'))return;const lg=e.target.closest('.aplogo');if(lg){sel=lg.dataset.bar;item=+lg.dataset.n;panel()}if(!target())return;e.preventDefault();pts.set(e.pointerId,{x:e.clientX,y:e.clientY});last=measure()},true);
addEventListener('pointermove',e=>{const t=target();if(!pts.has(e.pointerId)||!t)return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const m=measure();t.x+=m.x-last.x;t.y+=m.y-last.y;if(m.d&&last.d){const f=m.d/last.d;'h'in t?t.h=Math.max(12,Math.min(200,t.h*f)):t.s=Math.max(.2,Math.min(4,t.s*f));t.r+=((m.a-last.a+540)%360)-180}last=m;apply()},true);
const up=e=>{if(!pts.delete(e.pointerId))return;if(pts.size)last=measure();else{commit();panel()}};addEventListener('pointerup',up,true);addEventListener('pointercancel',up,true);
addEventListener('touchmove',e=>{if(pts.size)e.preventDefault()},{passive:false});
addEventListener('click',e=>{if(!open||e.target.closest('#ap,#apbtn'))return;e.preventDefault();e.stopPropagation();const k=topEl()?.contains(e.target)?'top':e.target.closest('#barra,#apbot')?'bot':Object.keys(WIN).find(k=>e.target.closest(WIN[k][1]));if(k&&k!==sel){sel=k;item=null;panel()}},true);
addEventListener('dragstart',e=>open&&e.preventDefault(),true);
(async()=>{document.head.append(sheet,dyn);try{const d=await idb('readonly');if(d){imgs=d.imgs;const f=fresh();for(const k in f)f[k]={...f[k],...d.S[k]};S=f}}catch{}saved=prev=JSON.stringify(S);
document.body.append(el('button',{id:'apbtn',type:'button',textContent:'🎨',ariaLabel:'Editar apariencia',onclick:()=>{if(open)return;open=true;document.documentElement.classList.add('apopen');document.body.append(el('div',{id:'ap'}));apply();panel()}}));
if(saved!==JSON.stringify(fresh())){apply();let t;const mo=new MutationObserver(()=>{clearTimeout(t);t=setTimeout(()=>{if(pts.size)return;mo.disconnect();apply();go()},150)}),go=()=>mo.observe($('#vista')||$('main')||document.createElement('i'),{childList:true,subtree:true});go()}})();
})();
