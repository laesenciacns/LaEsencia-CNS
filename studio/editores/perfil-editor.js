(()=>{'use strict';
// [clave, nombre, tipo]: batalla, lista, fecha, video, img, texto
const CAMPOS={
 freestyler:[['trayectoria','Trayectoria','fecha'],['resultados','Batallas y resultados','batalla'],['competiciones','Competiciones','fecha'],['actuaciones','Actuaciones','fecha'],['videos','Vídeos de batallas','video'],['publicaciones','Novedades','lista'],['destacados','Destacados','lista']],
 artista:[['biografia','Biografía','texto'],['videos','Música (YouTube)','video'],['discografia','Discografía','fecha'],['lanzamientos','Lanzamientos','fecha'],['videoclips','Videoclips','video'],['eventos','Conciertos','fecha'],['tablon','Tablón','lista'],['publicaciones','Publicaciones','lista']],
 graffitero:[['obras','Obras','img'],['murales','Murales','img'],['bocetos','Bocetos','img'],['tags','Tags','img'],['stikers','Stikers','img'],['procesos','Procesos creativos','lista'],['proyectos','Proyectos','fecha'],['videos','Vídeos del reproductor','video'],['publicaciones','Novedades','lista']]};
const q=new URLSearchParams(location.search),rol=CAMPOS[q.get('rol')]?q.get('rol'):'freestyler',R=LE_ROLES[rol],$=s=>document.querySelector(s);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
document.documentElement.style.setProperty('--c',R.color);$('#titulo').textContent='Editor '+R.nombre;
$('#quien').innerHTML=Object.entries(LE_PERSONAS).filter(([,p])=>p.roles[rol]).map(([i,p])=>`<option value="${i}">${p.nombre}</option>`).join('');
if(LE_PERSONAS[q.get('p')]?.roles[rol])$('#quien').value=q.get('p');
let id,p,d,sucio=false;
const aviso=t=>$('#estado').textContent=t;
function carga(){id=$('#quien').value;p=structuredClone(LE_PERSONAS[id]);d=p.roles[rol];sucio=false;aviso('');
 $('#ver').href=`../../perfil.html?p=${id}&rol=${rol}`;pinta()}
const video=s=>(s.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)||s.match(/^([\w-]{11})$/)||[])[1];
function pinta(abierto){
 let h=`<h2>Identidad (común a sus roles)</h2><input data-p="presentacion" placeholder="Presentación" value="${e(p.presentacion)}"><input data-p="localidad" placeholder="Localidad" value="${e(p.localidad)}"><input data-p="foto" placeholder="Foto principal (ruta o enlace)" value="${e(p.foto)}">`;
 for(const[k,n,t]of[['redes','Redes sociales','red'],['colaboraciones','Colaboraciones','lista'],['galeria','Galería','img'],...CAMPOS[rol]]){
  const persona=['redes','colaboraciones','galeria'].includes(k),o=persona?p:d;
  if(t=='texto'){h+=`<textarea data-d="${k}" rows="4" placeholder="${n}">${e(o[k])}</textarea>`;continue}
  const a=o[k]||(k=='videos'&&rol=='artista'?p.videos:[]);let extra='';
  if(k=='resultados'){const c=r=>a.filter(x=>x.resultado==r).length;extra=`<p>${c('Victoria')} victorias · ${c('Derrota')} derrotas</p>`}
  const nuevo=t=='img'?'<input type="file" accept="image/*" multiple data-subir><input placeholder="o pega un enlace" data-a>'
   :t=='video'?'<input placeholder="Enlace de YouTube" data-a>'
   :t=='red'?'<input placeholder="Red (Instagram…)" data-a><input placeholder="https://…" data-b>'
   :t=='batalla'?'<input placeholder="Rival" data-a><select data-b><option>Victoria</option><option>Derrota</option></select><input placeholder="Evento" data-x><input type="date" data-f>'
   :'<input placeholder="Título" data-a><input placeholder="Detalle" data-b>'+(t=='fecha'?'<input type="date" data-f>':'');
  h+=`<details data-k="${k}" data-t="${t}" ${k==abierto?'open':''}><summary>${n} (${a.length})</summary>${extra}${nuevo}<button data-add>Añadir</button><ol>${a.map((x,i)=>`<li>${t=='img'?`<img src="${/^(data|http)/.test(x)?e(x):'../../'+e(x)}" alt="">`:e(x.titulo||x.nombre||x)} <button data-del="${i}" aria-label="Quitar">✕</button></li>`).join('')}</ol></details>`}
 $('#form').innerHTML=h}
const destino=k=>['redes','colaboraciones','galeria'].includes(k)?p:d;
const listaDe=k=>destino(k)[k]||(destino(k)[k]=k=='videos'&&rol=='artista'?[...p.videos]:[]);
$('#form').addEventListener('input',ev=>{const t=ev.target,k=t.dataset.p||t.dataset.d;if(!k)return;(t.dataset.p?p:d)[k]=t.value;sucio=true});
$('#form').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const s=b.closest('details'),{k,t}=s.dataset,v=x=>s.querySelector(`[data-${x}]`)?.value.trim()||'';
 if(b.dataset.del!==undefined)listaDe(k).splice(+b.dataset.del,1);
 else{let x;if(t=='video'){x=video(v('a'));if(!x)return aviso('Ese enlace no es de YouTube.')}else if(!v('a'))return aviso('Falta el primer campo.');
  else if(t=='img')x=v('a');else if(t=='red'){if(!/^https:\/\//.test(v('b')))return aviso('El enlace debe empezar por https://');x={nombre:v('a'),url:v('b')}}
  else if(t=='batalla')x={titulo:v('b')+' contra '+v('a'),resultado:v('b'),texto:v('x'),fecha:v('f')};
  else x={titulo:v('a'),texto:v('b'),fecha:v('f')};listaDe(k).push(x)}
 sucio=true;pinta(k);aviso('Sin guardar.')});
// Las fotos se reducen para que quepan en el almacenamiento del móvil.
$('#form').addEventListener('change',async ev=>{const t=ev.target;if(!t.matches('[data-subir]'))return;const k=t.closest('details').dataset.k;
 for(const f of t.files){try{const i=await createImageBitmap(f),z=Math.min(1,900/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*z;c.height=i.height*z;c.getContext('2d').drawImage(i,0,0,c.width,c.height);listaDe(k).push(c.toDataURL('image/jpeg',.75))}catch{aviso('No se pudo leer '+f.name)}}
 sucio=true;pinta(k)});
function guardar(){try{const g=JSON.parse(localStorage.getItem('le-perfiles'))||{},c=g[id]||{roles:{}},{roles,...persona}=p;c.persona=persona;c.roles[rol]=d;g[id]=c;
 localStorage.setItem('le-perfiles',JSON.stringify(g));LE_PERSONAS[id]=structuredClone(p);sucio=false;aviso('Guardado en este dispositivo.');return true}catch{aviso('No cabe: quita alguna foto.');return false}}
$('#guardar').onclick=guardar;
$('#exportar').onclick=()=>{if(!guardar())return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['window.LE_PERSONAS='+JSON.stringify(LE_PERSONAS,null,1)+';\n'],{type:'text/javascript'}));a.download='datos.js';a.click();aviso('Sube datos.js a la carpeta perfiles/ para publicarlo.')};
$('#quien').onchange=()=>{if(sucio&&!confirm('Hay cambios sin guardar. ¿Descartarlos?')){$('#quien').value=id;return}carga()};
addEventListener('beforeunload',ev=>{if(sucio)ev.preventDefault()});
carga();
})();
