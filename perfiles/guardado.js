// Aplica sobre datos.js lo guardado en STUDIO en este dispositivo.
(()=>{try{const g=JSON.parse(localStorage.getItem('le-perfiles'))||{};for(const[i,c]of Object.entries(g)){const p=LE_PERSONAS[i];if(!p)continue;Object.assign(p,c.persona);for(const[r,v]of Object.entries(c.roles||{}))if(p.roles[r])Object.assign(p.roles[r],v)}}catch{}})();
