const BASE=new URL('.',document.currentScript.src).href;
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=s=>[...document.querySelectorAll(s)].filter(e=>!e.closest('#ap,.apx'));
const el=(t,a={},...k)=>{const e=Object.assign(document.createElement(t),a);e.append(...k);return e};
const WIN={w_card:['Tarjetas','.card,.tile,[class$="-card"]:not(.settings-card)'],w_sheet:['Hojas y modales','.sheet-box,.settings-card,dialog'],w_panel:['Paneles','#panel,main section']};
const NAMES={top:'Barra superior',bot:'Barra inferior',bg:'Fondo general',...Object.fromEntries(Object.entries(WIN).map(([k,v])=>[k,v[0]])),ico:'Iconos y sombra'};
const FONTS=['Inter','Roboto','Montserrat','Poppins','Oswald','Bebas Neue','Anton','Playfair Display','Permanent Marker','Pacifico','Bangers','Orbitron'];
const ZONES={all:['Todos los textos',''],tit:['Títulos','h1,h2,h3,b'],sup:['Barra superior','.top,header.bar,#aptop'],inf:['Pestañas','#barra,#apbot'],bot:['Botones y enlaces','button,a']};
document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:'https://fonts.googleapis.com/css2?'+FONTS.map(f=>'family='+f.replace(/ /g,'+')).join('&')+'&display=swap'}));
let zn='all';
const img=()=>({src:'',x:0,y:0,s:1,r:0,o:1});
const bar=()=>({on:true,size:'',o:1,c:'',bo:1,bg:img(),icons:[],logos:[]});
const win=()=>({hide:false,frame:'',fc:'#8b3dff',fo:1,w:1,rad:12,c:'#150f1d',o:1,paint:false});
const fresh=()=>({top:bar(),bot:bar(),bg:{c:'',bg:img()},w_card:win(),w_sheet:win(),w_panel:win(),txt:{},pes:{shape:'',c:'',items:{},order:[]},ico:{mode:'',c:'#8b3dff',o:.7,s:8,io:1}});
let S=fresh(),saved=JSON.stringify(S),hist=[],fut=[],prev=saved,sel='top',item=null,open=false,imgs={};
const db=new Promise((ok,no)=>{const q=indexedDB.open('apariencia',1);q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onsuccess=()=>ok(q.result);q.onerror=no});
const idb=async(m,v)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction('k',m),st=t.objectStore('k'),q=v?st.put(v,'cfg'):st.get('cfg');t.oncomplete=()=>ok(q.result);t.onerror=no})};
const rgba=(h,a)=>`rgba(${[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))},${a})`;
const safe=u=>u&&!/^\s*(javascript|data|vbscript):/i.test(u)?u:'';
const sheet=el('style');
sheet.textContent=`.apx{pointer-events:none;position:absolute;inset:0;overflow:hidden;z-index:-1}.apx img{position:absolute;left:50%;top:50%;min-width:100%;min-height:100%;object-fit:cover;max-width:none}
#apbg{position:fixed}#apbot{position:fixed;left:0;right:0;bottom:0;z-index:40;display:flex;justify-content:space-around;align-items:center;min-height:56px;background:#150f1d}
.apg{display:flex;gap:6px}.apic{display:inline-grid;place-items:center;width:1.8em;height:1.8em;position:relative;isolation:isolate;text-decoration:none;color:inherit}.aplogo{position:absolute;left:50%;top:50%;z-index:2}
.apfoot{display:block;margin:24px auto;padding:10px 18px;border-radius:10px;border:1px solid #8b3dff;background:#150f1d;color:#fff}
#ap{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;background:#0b0710;color:#f4f1f8;font:14px system-ui;padding:env(safe-area-inset-top) 10px env(safe-area-inset-bottom)}
#ap header,#ap footer{display:flex;justify-content:space-between;align-items:center;gap:4px;padding:6px 0}.aps{display:flex;gap:6px;overflow-x:auto;flex:none;padding:3px 0}
#ap button,#ap select,#ap input:not([type=range]){min-height:36px;border-radius:9px;border:1px solid #2a2133;background:#150f1d;color:inherit;padding:0 10px;white-space:nowrap;max-width:65%}#ap button.on{border-color:#8b3dff;background:#8b3dff}
#apm{display:flex;justify-content:space-between;align-items:stretch;gap:6px;flex:none;padding:8px 0}#apm nav{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:6px}
#ap #apm button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;max-width:none;min-height:54px;padding:4px;white-space:normal;font-size:11px;line-height:1.15}#apm i{font-style:normal;font-size:20px}
#ap #apr button{border-radius:999px;background:none;border-style:dashed}#ap #apr button.on{background:#f4f1f8;color:#0b0710;border-style:solid}
.apfonts{display:grid;grid-template-columns:1fr 1fr;gap:6px}#ap .apfonts button{max-width:none}
#apv{align-self:center;flex:none;overflow:hidden;border:1px solid #8b3dff;border-radius:12px;touch-action:none}#apc{flex:1;overflow:auto;min-height:0}#ap label{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:7px 0}#ap input[type=range]{flex:1;max-width:62%}`;
const layer=(host,c,id)=>{let l=host.querySelector(':scope>.apx');if(!c.src){l?.remove();return}if(!l){l=el('div',{className:'apx'},el('img',{alt:''}));if(id)l.id=id;host.prepend(l)}const i=l.firstChild;if(i.dataset.k!==c.src){i.src=imgs[c.src]||'';i.dataset.k=c.src}i.style.cssText=`opacity:${c.o};transform:translate(calc(-50% + ${c.x}px),calc(-50% + ${c.y}px)) scale(${c.s}) rotate(${c.r}deg)`};
const icon=d=>{const a=el('a',{className:'apic',textContent:d.t});if(safe(d.u))a.href=d.u;return a};
const topEl=()=>$$('header.bar,header.top,.top')[0];
function bars(){for(const k of['top','bot']){const c=S[k];let h=k==='top'?topEl():$('#barra')||$('#apbot');
const used=c.icons.length||c.logos.length||c.bg.src||c.c||(open&&sel===k);
if(!h){if(!used)continue;h=el(k==='top'?'header':'nav',{id:'ap'+k,className:k==='top'?'top':''});k==='top'?document.body.prepend(h):document.body.append(h)}
h.style.display=c.on?'':'none';h.style.isolation='isolate';if(!/fixed|sticky|absolute/.test(getComputedStyle(h).position))h.style.position='relative';
h.dataset.apz=c.size||'';h.style.opacity=c.bo;h.style.backgroundColor=c.c?rgba(c.c,c.o):'';layer(h,c.bg);if(k==='bot'){}
h.querySelectorAll(':scope>.apg,:scope>.aplogo').forEach(e=>e.remove());
if(k==='top'){for(const side of['L','R']){const g=el('span',{className:'apg'},...c.icons.filter(i=>i.side===side).map(icon));if(g.children.length)side==='L'?h.prepend(g):h.append(g)}}else if(c.icons.length)h.append(...c.icons.map(d=>el('span',{className:'apg'},icon(d))));
c.logos.forEach((g,n)=>{const i=el('img',{src:imgs[g.src],alt:'Logotipo'}),a=el('a',{className:'aplogo'},i);i.style.height=g.h+'px';i.style.display='block';a.style.cssText=`opacity:${g.o};transform:translate(calc(-50% + ${g.x}px),calc(-50% + ${g.y}px)) rotate(${g.r}deg)`;if(safe(g.u)){a.href=g.u;a.target='_blank';a.rel='noopener'}a.dataset.n=n;a.dataset.bar=k;h.append(a)})}}
function apply(){bars();
let b=$('#apbg');if(S.bg.bg.src){if(!b){b=el('div',{id:'apbg'});b.style.cssText='position:fixed;inset:0;z-index:-1;pointer-events:none';document.body.prepend(b)}layer(b,S.bg.bg)}else b?.remove();
document.body.style.isolation='isolate';document.body.style.backgroundColor=S.bg.c;
for(const[k,[,q]]of Object.entries(WIN)){const c=S[k];for(const e of $$(q)){const s=e.style;s.display=c.hide?'none':'';if(c.frame){s.border=c.frame==='none'?'0':`${c.w}px ${c.frame} ${rgba(c.fc,c.fo)}`;s.borderRadius=c.rad+'px'}else s.border=s.borderRadius='';s.backgroundColor=c.paint?rgba(c.c,c.o):''}}
const P=S.pes;for(const b of $$('#barra>button')){const k=b.dataset.ir,d=P.items[k]||{},n=P.order.indexOf(k),sp=b.querySelector('span:not(.apemo)');b.style.order=n<0?'':n;b.style.borderRadius=P.shape;b.style.color=b.style.borderColor=P.c;if(sp){sp.dataset.o??=sp.textContent;sp.textContent=d.n||sp.dataset.o}const svg=b.querySelector('svg');b.querySelector('.apemo')?.remove();if(svg){svg.style.display=d.i?'none':'';if(d.i)b.prepend(el('span',{className:'apemo',textContent:d.i}))}}
const I=S.ico,col=rgba(I.c,I.o),ic='.apic,#barra>button>svg,.apemo';
let css=`${ic}{opacity:${I.io}}`;
if(I.mode==='forma')css+=`${ic}{filter:drop-shadow(0 0 ${I.s}px ${col})}`;
else if(I.mode)css+=`${ic}{position:relative;isolation:isolate}:is(${ic})::before{content:"";position:absolute;left:50%;top:50%;width:calc(1.6em + ${I.s}px);height:calc(1.6em + ${I.s}px);transform:translate(-50%,-50%);z-index:-1;background:${col};${I.mode==='circulo'?'border-radius:50%':I.mode==='triangulo'?'clip-path:polygon(50% 0,100% 100%,0 100%)':''}}`;
for(const[k,[,q]]of Object.entries(ZONES)){const t=S.txt[k];if(!t)continue;const d=(t.f?`font-family:'${t.f}',sans-serif!important;`:'')+(t.c?`color:${t.c}!important;`:'');if(d)css+=`${q?`:is(${q}):not(#ap *),:is(${q}) *:not(#ap *)`:':where(body,body :not(#ap,#ap *))'}{${d}}`}
for(const[z,t,b]of[['p',46,60],['g',110,112]]){const T=`[data-apz="${z}"]:not(#barra):not(#apbot)`,B=`:is(#barra,#apbot)[data-apz="${z}"]`;
css+=`${T},${B}{box-sizing:border-box!important;min-height:0!important;padding-top:0!important;align-items:center!important;align-content:center!important}${T}{height:${t}px!important;padding-bottom:0!important}${T}>.wrap{height:100%!important}${B}{height:calc(${b}px + env(safe-area-inset-bottom))!important}`}
dyn.textContent=css}
const dyn=el('style');
const commit=()=>{const n=JSON.stringify(S);if(n!==prev){hist.push(prev);if(hist.length>60)hist.shift();fut=[];prev=n}};
const jump=(a,b)=>{if(!a.length)return;b.push(prev);prev=a.pop();S=JSON.parse(prev);item=null;redraw()};
const load=(f)=>new Promise((ok,no)=>{const i=new Image,u=URL.createObjectURL(f);i.onload=()=>{const k=Math.min(1,1600/Math.max(i.width,i.height)),c=el('canvas',{width:i.width*k,height:i.height*k});c.getContext('2d').drawImage(i,0,0,c.width,c.height);const id='i'+Date.now();imgs[id]=c.toDataURL('image/webp',.85);URL.revokeObjectURL(u);ok(id)};i.onerror=no;i.src=u});
const row=(t,c)=>el('label',{},t,c);
const btn=(t,f)=>el('button',{type:'button',textContent:t,onclick:f});
const PAGES={'index.html':'Inicio','esencia.html':'La Esencia','perfil.html':'Perfil','andy.html':'Andy','reydelrondo.html':'Rey del Rondo','tapaiko.html':'Tapaiko','akazero.html':'Akazero','ceinos.html':'Ceinos','mdmai.html':'Mdmai','sinte.html':'Sinte','obe.html':'Obe','noas.html':'Noas','abk.html':'ABK','abk-noas.html':'ABK y Noas','uppy.html':'Uppy','votaciones.html':'Votaciones','punto-norte-920/index.html':'Punto Norte 920','studio/index.html':'Studio'};
const PV=new URLSearchParams(location.search).has('apprev');
let fr,sub=0,wk='w_card',tk='';
const TABS={top:['Barra superior',['Tamaño','Imagen','Logos','Iconos']],bot:['Barra inferior',['Tamaño','Imagen','Iconos']],bg:['Fondo',['Imagen','Color']],win:['Ventanas',['Ventana','Marco','Fondo']],txt:['Textos',['Fuente','Color']],pes:['Pestañas',['Nombre e icono','Orden','Forma','Color','Sombra']]};
const push=()=>{try{fr.contentWindow.AP.set(structuredClone(S),imgs,sel==='top'||sel==='bot'?sel:'')}catch{}};
const redraw=()=>{push();panel()},done=()=>{commit();redraw()};
const rng=(t,o,p,a,b,st=1)=>{const i=el('input',{type:'range',min:a,max:b,step:st,value:o[p]});i.oninput=()=>{o[p]=+i.value;push()};i.onchange=commit;return row(t,i)};
const pick=(t,o,p,l)=>{const s=el('select',{},...l.map(([v,n])=>new Option(n,v)));s.value=o[p];s.onchange=()=>{o[p]=typeof o[p]==='boolean'?s.value==='true':s.value;done()};return row(t,s)};
const color=(t,o,p,also)=>{const i=el('input',{type:'color',value:o[p]||'#8b3dff'});i.oninput=()=>{o[p]=i.value;if(also)o[also]=true;push()};i.onchange=commit;return row(t,i)};
const file=(t,fn)=>{const i=el('input',{type:'file',accept:'image/*'});i.onchange=async()=>{try{fn(await load(i.files[0]));done()}catch{alert('No se pudo abrir la imagen')}};return row(t,i)};
const tools=c=>[rng('Zoom',c,'s',.2,4,.01),rng('Girar',c,'r',-180,180),rng('Horizontal',c,'x',-600,600),rng('Vertical',c,'y',-600,600),rng('Transparencia',c,'o',0,1,.05),btn('Reencuadrar',()=>{Object.assign(c,{x:0,y:0,s:1,r:0});done()})];
const move=(L,n)=>btn('↑',()=>{if(n){[L[n-1],L[n]]=[L[n],L[n-1]];done()}});
function body(){const name=TABS[sel][1][sub];
if(sel==='txt'){const t=S.txt[zn]||{},z=el('select',{},...Object.entries(ZONES).map(([k,v])=>new Option(v[0],k)));z.value=zn;z.onchange=()=>{zn=z.value;panel()};const put=(p,v)=>{S.txt={...S.txt,[zn]:{...t,[p]:v}};done()};
if(name==='Color'){const i=el('input',{type:'color',value:t.c||'#f4f1f8'});i.onchange=()=>put('c',i.value);return[row('Cuáles',z),row('Color del texto',i),btn('Color original',()=>put('c',''))]}
return[row('Cuáles',z),el('div',{className:'apfonts'},...['',...FONTS].map(f=>{const b=btn(f||'Original',()=>put('f',f));b.style.fontFamily=f?`'${f}'`:'';if((t.f||'')===f)b.className='on';return b}))]}
if(sel==='bg')return name==='Color'?[color('Color',S.bg,'c')]:[file('Subir imagen',id=>S.bg.bg={...img(),src:id}),...(S.bg.bg.src?[...tools(S.bg.bg),btn('Quitar',()=>{S.bg.bg=img();done()})]:[])];
if(sel==='win'){const c=S[wk],s=el('select',{},...Object.entries(WIN).map(([k,v])=>new Option(v[0],k)));s.value=wk;s.onchange=()=>{wk=s.value;panel()};
return[row('Cuáles',s),...(name==='Ventana'?[pick('Mostrar',c,'hide',[['false','Visible'],['true','Oculta']])]:name==='Marco'?[pick('Marco',c,'frame',[['','Original'],['solid','Línea'],['double','Doble'],['dashed','Discontinuo'],['none','Sin marco']]),color('Color',c,'fc'),rng('Grosor',c,'w',0,12),rng('Esquinas',c,'rad',0,40),rng('Transparencia',c,'fo',0,1,.05)]:[color('Color',c,'c','paint'),rng('Transparencia',c,'o',0,1,.05)])]}
if(sel==='pes'){if(name==='Sombra'){const c=S.ico;return[pick('Modo',c,'mode',[['','Sin sombra'],['forma','Forma'],['circulo','Círculo'],['cuadrado','Cuadrado'],['triangulo','Triángulo']]),color('Color',c,'c'),rng('Transparencia',c,'o',0,1,.05),rng('Tamaño',c,'s',0,30),rng('Iconos',c,'io',0,1,.05)]}
const P=S.pes;if(name==='Forma')return[pick('Forma',P,'shape',[['','Original'],['0px','Recta'],['16px','Redondeada'],['999px','Píldora']])];
if(name==='Color')return[color('Color',P,'c')];
const keys=[...(fr?.contentDocument?.querySelectorAll('#barra>button')||[])].sort((a,b)=>a.style.order-b.style.order).map(b=>b.dataset.ir);
if(!keys.length)return[el('p',{textContent:'Esta página no tiene pestañas. Entra desde un perfil.'})];
if(name==='Orden')return keys.map((k,n)=>row(P.items[k]?.n||k,btn('↑',()=>{if(!n)return;[keys[n-1],keys[n]]=[k,keys[n-1]];P.order=keys;done()})));
if(!keys.includes(tk))tk=keys[0];const s=el('select',{},...keys.map(k=>new Option(P.items[k]?.n||k,k)));s.value=tk;s.onchange=()=>{tk=s.value;panel()};const it=P.items[tk]||{};
const txt=(t,p)=>{const i=el('input',{value:it[p]||'',placeholder:'Original'});i.onchange=()=>{P.items[tk]={...it,[p]:i.value};done()};return row(t,i)};
return[row('Pestaña',s),txt('Nombre','n'),txt('Icono (emoji)','i')]}
const c=S[sel],L=c.icons,g=c.logos[item];
if(name==='Tamaño')return[pick('Mostrar',c,'on',[['true','Activada'],['false','Desactivada']]),pick('Tamaño',c,'size',[['','Original'],['p','Pequeño'],['m','Mediano'],['g','Grande']]),rng('Transparencia',c,'bo',.1,1,.05)];
if(name==='Imagen')return[file('Subir imagen',id=>{c.bg={...img(),src:id}}),color('Color',c,'c'),rng('Transparencia color',c,'o',0,1,.05),...(c.bg.src?[...tools(c.bg),btn('Quitar',()=>{c.bg=img();done()})]:[])];
if(name==='Logos')return[file('Añadir logo',id=>{c.logos.push({src:id,x:0,y:0,h:32,r:0,o:1,u:''});item=c.logos.length-1}),...c.logos.map((_,n)=>btn('Logo '+(n+1),()=>{item=n;panel()})),...(g?[rng('Tamaño',g,'h',12,200),rng('Girar',g,'r',-180,180),rng('Horizontal',g,'x',-400,400),rng('Vertical',g,'y',-100,100),rng('Transparencia',g,'o',0,1,.05),btn('Enlace',()=>{g.u=prompt('URL',g.u)??g.u;done()}),btn('Borrar',()=>{c.logos.splice(item,1);item=null;done()})]:[])];
const add=side=>{if(side?L.filter(i=>i.side===side).length>=3:L.length>=7)return alert('Máximo alcanzado');const t=prompt('Icono (emoji)','★');if(!t)return;L.push({t,u:prompt('Enlace (opcional)','')||'',side});done()};
return[...(sel==='top'?[btn('+ Izquierda',()=>add('L')),btn('+ Derecha',()=>add('R'))]:[btn('+ Icono',()=>add(''))]),...L.map((d,n)=>row(d.t+' '+(d.side==='L'?'izq.':d.side?'der.':''),el('span',{},move(L,n),btn('✕',()=>{L.splice(n,1);done()}))))]}
const ICO={top:'⬆️',bot:'⬇️',bg:'🖼️',win:'🪟',pes:'🗂️',txt:'🔤','Fuente':'🅰️','Tamaño':'📏','Imagen':'📷','Logos':'⭐','Iconos':'🔣','Color':'🎨','Ventana':'👁️','Marco':'🔲','Fondo':'🪣','Nombre e icono':'✏️','Orden':'↕️','Forma':'⬛','Sombra':'🌓'};
function panel(){if(!$('#ap'))return;const col=(id,list,on,fn)=>$(id).replaceChildren(...list.map(([k,t,i])=>{const b=el('button',{type:'button',onclick:()=>fn(k)},el('i',{textContent:i}),el('span',{textContent:t}));if(k===on)b.className='on';return b}));
col('#apl',Object.entries(TABS).map(([k,v])=>[k,v[0],ICO[k]]),sel,k=>{sel=k;sub=0;item=null;redraw()});col('#apr',TABS[sel][1].map((t,n)=>[n,t,ICO[t]]),sub,n=>{sub=n;item=null;redraw()});
$('#apc').replaceChildren(...body())}
function close(){$('#ap').remove();fr=null;open=false;hist=[];fut=[]}
const target=()=>sel==='bg'?(S.bg.bg.src?S.bg.bg:null):sel==='top'||sel==='bot'?(sub===2&&sel==='top'?S.top.logos[item]:S[sel].bg.src?S[sel].bg:null):null;
function pages(){const here=new URL(location.href);here.searchParams.set('apprev',1);
const sl=el('select',{},new Option('Esta página',here.href),...Object.entries(PAGES).map(([f,n])=>new Option(n,new URL(f+'?apprev=1',BASE).href)));sl.onchange=()=>{fr.src=sl.value};return el('label',{},'Página',sl)}
function show(){open=true;S=JSON.parse(saved);prev=saved;sel='top';sub=0;item=null;
const w=innerWidth,h=innerHeight,k=Math.min(.46,(w-188)/w);
fr=el('iframe',{src:(u=>(u.searchParams.set('apprev',1),u.href))(new URL(location.href)),title:'Vista previa'});fr.style.cssText=`width:${w}px;height:${h}px;border:0;transform:scale(${k});transform-origin:0 0;pointer-events:none`;
fr.onload=()=>setTimeout(()=>{const a=$('#barra'),b=fr?.contentDocument.querySelector('#barra');if(a&&b&&fr.contentWindow.location.pathname===location.pathname)b.innerHTML=a.innerHTML;redraw()},300);
const box=el('div',{id:'apv'},fr);box.style.cssText=`width:${w*k}px;height:${h*k}px`;
const pts=new Map;let last;
const measure=()=>{const[a,b]=[...pts.values()];return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y),a:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI}:{x:a.x,y:a.y}};
box.onpointerdown=e=>{if(!target())return;box.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});last=measure()};
box.onpointermove=e=>{const t=target();if(!t||!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const m=measure();t.x+=(m.x-last.x)/k;t.y+=(m.y-last.y)/k;if(m.d&&last.d){const f=m.d/last.d;'h'in t?t.h=Math.max(12,Math.min(200,t.h*f)):t.s=Math.max(.2,Math.min(4,t.s*f));t.r+=((m.a-last.a+540)%360)-180}last=m;push()};
box.onpointerup=box.onpointercancel=e=>{if(!pts.delete(e.pointerId))return;if(pts.size)last=measure();else done()};
const save=async()=>{try{const u=JSON.stringify(S);await idb('readwrite',{S,imgs:Object.fromEntries(Object.entries(imgs).filter(([n])=>u.includes(n)))});saved=u;close();location.reload()}catch{alert('No se pudo guardar')}};
document.body.append(el('div',{id:'ap'},el('header',{},el('b',{textContent:'Apariencia'}),btn('✕',close)),pages(),el('div',{id:'apm'},el('nav',{id:'apl'}),box,el('nav',{id:'apr'})),el('div',{id:'apc'}),el('footer',{},btn('↶',()=>jump(hist,fut)),btn('↷',()=>jump(fut,hist)),btn('Restablecer',()=>{S=fresh();item=null;done()}),btn('Cancelar',close),btn('Guardar',save))));panel()}
(async()=>{document.head.append(sheet,dyn);try{const d=await idb('readonly');if(d){imgs=d.imgs;const f=fresh();for(const k in f)f[k]={...f[k],...d.S[k]};S=f}}catch{}saved=prev=JSON.stringify(S);
const used=saved!==JSON.stringify(fresh()),entry=()=>btn('🎨 Apariencia',show);
let t;const mo=new MutationObserver(()=>{clearTimeout(t);t=setTimeout(run,60)}),watch=()=>['#vista','#barra'].forEach(q=>$(q)&&mo.observe($(q),{childList:true,subtree:true}));
function run(){mo.disconnect();const m=$('.apartados');if(!PV&&m&&!m.querySelector('.apent')){const b=entry();b.className='apent';m.append(b)}if(!PV){const f=$('.apfoot'),need=['index.html',''].some(x=>location.pathname===new URL(x,BASE).pathname);if(need&&!f){const b=entry();b.className='apfoot';const m=$('nav#l');if(m){b.style.cssText='display:block;width:100%;text-align:left;margin:0;background:none;border:0;color:inherit;font:inherit;padding:12px 16px';m.append(b)}else document.body.append(b)}else if(!need)f?.remove();if($('.apfoot')&&$('#barra'))$('.apfoot').style.marginBottom='110px'}if(PV||used)apply();watch()}
if(PV)window.AP={set(s,i,k){S=s;imgs=i;sel=k;open=true;run()}};;
run()})();
})();
