(()=>{'use strict';
const P=LE_PERSONAS,R=LE_ROLES,A=LE_APARTADOS,$=s=>document.querySelector(s),q=new URLSearchParams(location.search);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const id=Object.hasOwn(P,q.get('p'))?q.get('p'):'obe',p=P[id];
const rol=Object.hasOwn(p.roles,q.get('rol'))?q.get('rol'):Object.keys(p.roles)[0],r=R[rol],d=p.roles[rol];
let actual=A[location.hash.slice(1)]?location.hash.slice(1):r.inicio;
const favs=()=>{try{return JSON.parse(localStorage.getItem('le-favoritos'))||[]}catch{return[]}};
const url=(i,x)=>`perfil.html?p=${i}&rol=${x}`;
document.documentElement.style.setProperty('--c',r.color);document.title=p.nombre+' · '+r.nombre;
const vacio='<p class="vacio">Todavía no hay nada publicado aquí.</p>';
const lista=a=>a&&a.length?a.map(x=>`<article><h3>${e(x.titulo||x)}</h3><p>${e(x.texto)} ${e(x.fecha)}</p></article>`).join(''):vacio;
const gal=a=>a&&a.length?'<div class="g">'+a.map(s=>`<a href="${e(s)}" target="_blank"><img loading="lazy" src="${e(s)}" alt=""></a>`).join('')+'</div>':vacio;
const vids=a=>a.length?a.map(v=>`<iframe loading="lazy" allowfullscreen title="Vídeo de ${e(p.nombre)}" src="https://www.youtube-nocookie.com/embed/${e(v)}"></iframe>`).join(''):vacio;
const h=(t,c)=>`<h2>${t}</h2>${c}`;
const si=(k,t,f=lista)=>d[k]?.length?h(t,f(d[k])):'';
const extra={freestyler:()=>si('trayectoria','Trayectoria')+si('competiciones','Competiciones')+si('actuaciones','Actuaciones')+si('videos','Vídeos',vids),
 artista:()=>si('lanzamientos','Lanzamientos')+si('videoclips','Videoclips',vids),
 graffitero:()=>si('murales','Murales',gal)+si('procesos','Procesos creativos')+si('proyectos','Proyectos')};
const vista={
 inicio:()=>`<img class="foto" src="${e(p.foto)}" alt="${e(p.nombre)}"><h1>${e(p.nombre)}</h1>
  <p>${Object.keys(p.roles).map(x=>`<a href="${url(id,x)}"><button class="${x==rol?'activo':''}">${R[x].nombre}</button></a>`).join(' ')} <button id="fav">${favs().includes(id)?'★ En favoritos':'☆ Favorito'}</button></p>
  <p>${e(p.presentacion)||'<span class="vacio">Sin presentación todavía.</span>'}</p><p>📍 ${e(p.localidad)||'Localidad sin indicar'}</p>
  ${extra[rol]()}
  ${h('Destacado',lista(d.destacados))}${h('Galería',gal(p.galeria))}${h('Publicaciones',lista(d.publicaciones))}${h('Colaboraciones',lista(p.colaboraciones))}
  ${h('Redes',p.redes.length?p.redes.map(x=>`<a href="${e(x.url)}">${e(x.nombre)}</a>`).join(' '):vacio)}
  <p><a href="studio/editores/perfil.html?rol=${rol}&p=${id}">Editar en STUDIO</a></p>`,
 caraacara:()=>`<h2>Cara a cara</h2><select id="rival"><option value="">Elige rival</option>${Object.keys(P).filter(i=>i!=id&&P[i].roles[rol]).map(i=>`<option value="${i}">${P[i].nombre}</option>`).join('')}</select><div id="duelo"></div>`,
 musica:()=>h('Mi música',vids(d.videos||p.videos)),reproductor:()=>h('Reproductor',vids(d.videos||p.videos)),
 biografia:()=>h('Biografía',d.biografia?`<p>${e(d.biografia)}</p>`:vacio),
 graffiti:()=>h('Graffiti',gal(d.obras||p.galeria)),bocetos:()=>h('Bocetos',gal(d.bocetos)),tags:()=>h('Tags',gal(d.tags)),stikers:()=>h('Stikers',gal(d.stikers)),
 destacados:()=>h('Destacados',lista(d.destacados))
};
const I={'inicio': '<path d="M3 11l9-8 9 8M5 10v11h5v-6h4v6h5V10"/>', 'novedades': '<path d="M4 4h16v16H4zM8 9h8M8 13h8M8 17h5"/>', 'resultados': '<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H4a4 4 0 004 5M16 6h4a4 4 0 01-4 5M12 13v7M8 20h8"/>', 'caraacara': '<circle cx="7" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><path d="M2 20a5 5 0 0110 0M12 20a5 5 0 0110 0"/>', 'destacados': '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.2 6.1L12 16.700l-5.500 3 1.2-6.100-4.500-4.200 6.100-.8z"/>', 'musica': '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>', '+': '<path d="M12 5v14M5 12h14"/>', 'eventos': '<path d="M4 5h16v16H4zM4 10h16M8 3v4M16 3v4"/>', 'graffiti': '<path d="M7 9h8v12H7zM9 9V6h4v3M11 6V3M17 4h.01M20 3h.01M19 7h.01"/>', 'stikers': '<path d="M4 4h16v10l-6 6H4zM14 20v-6h6"/>'};
const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
function pinta(){
 $('#vista').innerHTML=(vista[actual]||(()=>h(A[actual],lista(d[actual=='novedades'?'publicaciones':actual]))))();
 $('#barra').innerHTML=r.nav.map(k=>`<button data-ir="${k}" class="${k==actual||(k=='+'&&r.mas.includes(actual))?'activo':''}" >${ico(k)}<span>${k=='+'?'Más':A[k]}</span></button>`).join('');
 $('#mas').innerHTML=r.mas.map(k=>`<button data-ir="${k}">${A[k]}</button>`).join('');
}
const personas=l=>l.flatMap(i=>Object.keys(P[i]?.roles||{}).map(x=>`<a href="${url(i,x)}">${P[i].nombre} · ${R[x].nombre}</a>`)).join('')||'<p class="vacio">Sin resultados.</p>';
function panel(k){const el=$('#panel');if(!el.hidden&&el.dataset.k==k){el.hidden=true;return}el.dataset.k=k;el.hidden=false;
 if(k=='menu')el.innerHTML=`<div class="menu"><a class="principal" href="index.html"><img src="Img/logo-laesencia.png" alt=""><span>LA ESENCIA CNS</span></a>
 <a href="studio/index.html">${ico('graffiti')}<span>Studio</span></a><a href="votaciones.html">${ico('resultados')}<span>Votaciones</span></a>
 <a href="punto-norte-920/index.html">${ico('destacados')}<span>Punto Norte 920</span></a><a href="esencia.html#apps">${ico('+')}<span>Apps</span></a></div>
 <h2>Perfiles</h2><div class="caras">${Object.keys(P).map(i=>`<a href="perfil.html?p=${i}" class="${i==id?'activo':''}"><img loading="lazy" src="${e(P[i].foto)}" alt=""><span>${e(P[i].nombre)}</span></a>`).join('')}</div>`;
 else if(k=='favoritos')el.innerHTML=personas(favs());
 else if(k=='avisos'){const n=Object.values(p.roles).flatMap(x=>x.publicaciones||[]);el.innerHTML=lista(n)}
 else{el.innerHTML='<input id="bus" placeholder="Buscar nombre"><div id="res">'+personas(Object.keys(P))+'</div>';$('#bus').oninput=ev=>$('#res').innerHTML=personas(Object.keys(P).filter(i=>P[i].nombre.includes(ev.target.value.trim().toUpperCase())));$('#bus').focus()}}
document.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!ev.target.closest('#mas,[data-ir="+"]'))$('#mas').hidden=true;if(!b)return;
 if(b.dataset.panel)return panel(b.dataset.panel);
 if(b.dataset.ir=='+'){$('#mas').hidden=!$('#mas').hidden;return}
 if(b.dataset.ir){actual=b.dataset.ir;history.replaceState(null,'','#'+actual);$('#mas').hidden=true;$('#panel').hidden=true;pinta();scrollTo(0,0)}
 if(b.id=='fav'){const f=favs(),n=f.includes(id)?f.filter(x=>x!=id):[...f,id];try{localStorage.setItem('le-favoritos',JSON.stringify(n))}catch{}pinta()}});
document.addEventListener('change',ev=>{if(ev.target.id!='rival')return;const o=P[ev.target.value];$('#duelo').innerHTML=o?[p,o].map(x=>h(e(x.nombre),lista(x.roles[rol].resultados))).join(''):''});
pinta();
})();
