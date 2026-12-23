const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const errors = [];
let checks = 0;
const ok = (label, condition, detail = '') => {
  checks++;
  if (!condition) errors.push(`${label}${detail ? `: ${detail}` : ''}`);
};
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const required = [
  'cuenta.html', 'recuperar.html', 'restablecer.html',
  'mis-perfiles.html', 'perfil-formulario.html', 'perfil-ajustes.html',
  'perfil-publico.html', 'perfiles/tipos/organizacion.js',
  'supabase/migrations/001_identidad_perfiles.sql',
  'supabase/migrations/004_perfiles_completos_invitaciones.sql',
  'supabase/migrations/005_punto_norte_perfil_y_admin_por_cuenta.sql',
  'supabase/functions/le-enviar-invitacion/index.ts',
  'supabase/pruebas/browser-punto-norte.cjs',
  'punto-norte-920/index.html'
];
for (const rel of required) ok(`Existe ${rel}`, fs.existsSync(path.join(ROOT, rel)));

const account = read('js/le-cuenta.js');
ok('API de recuperación de contraseña', account.includes('solicitarRecuperacion') && account.includes('cambiarPassword'));
ok('Personalización común de perfiles', read('perfiles/tipos/comun.js').includes('apariencia_color') && read('perfiles/tipos/comun.js').includes('apariencia_tema'));
ok('Vistas públicas por tipo', read('perfil-publico.html').includes("p.tipo==='musica'") && read('perfil-publico.html').includes("p.tipo==='graffiti'") && read('perfil-publico.html').includes("p.tipo==='comics'") && read('perfil-publico.html').includes("p.tipo==='organizacion'"));
ok('Invitados separados de cuentas', account.includes('sessionStorage') && account.includes('le_crear_sesion_invitado'));

const invite = read('perfil-ajustes.html');
ok('Invitaciones llaman a la Edge Function', invite.includes("functions.invoke('le-enviar-invitacion'"));
ok('Invitaciones se pueden reenviar', invite.includes('data-enviar'));

const pn = read('punto-norte-920/index.html');
ok('Votaciones siguen desactivadas', /const PN_VOTACIONES_ACTIVAS\s*=\s*false/.test(pn));
ok('Admin de Punto Norte usa cuenta personal', pn.includes('pn920_best_battle_admin_account') && !pn.includes("rpc('pn920_best_battle_admin'"));
ok('La clave antigua no aparece en Punto Norte', !pn.includes(['1234', '5678'].join('')));

const m5 = read('supabase/migrations/005_punto_norte_perfil_y_admin_por_cuenta.sql');
ok('Punto Norte se crea como borrador', m5.includes("'Punto Norte 920'") && m5.includes('false'));
const m5Setup = m5.split('create or replace function public.pn920_best_battle_admin_account')[0];
ok('La migración no cambia el estado de votación durante la instalación', !/update\s+public\.pn920_best_battle_poll\s+set\s+status/i.test(m5Setup));
ok('La RPC antigua se revoca', m5.includes('revoke execute on function public.pn920_best_battle_admin'));
ok('Nueva RPC restringida a authenticated', m5.includes('pn920_best_battle_admin_account(text)'));

const allText = [];
function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) walk(full);
    else if (/\.(html|js|sql|md|txt|toml|cjs|ts)$/.test(item.name)) {
      try { allText.push(fs.readFileSync(full, 'utf8')); } catch {}
    }
  }
}
walk(ROOT);
ok('No se conserva la clave compartida antigua', !allText.join('\\n').includes(['1234', '5678'].join('')));

const jsFiles = [
  'js/le-cuenta.js',
  'perfiles/tipos/organizacion.js',
  'perfiles/tipos/comun.js',
  'perfiles/tipos/musica.js',
  'perfiles/tipos/graffiti.js',
  'perfiles/tipos/comics.js',
  'perfiles/perfil.js',
  'perfiles/roles.js',
  'supabase/pruebas/ui-test.cjs'
];
for (const rel of jsFiles) {
  try { new vm.Script(read(rel), { filename: rel }); ok(`Sintaxis JS ${rel}`, true); }
  catch (e) { ok(`Sintaxis JS ${rel}`, false, e.message); }
}

const htmlFiles = [
  'cuenta.html', 'recuperar.html', 'restablecer.html', 'mis-perfiles.html',
  'perfil-formulario.html', 'perfil-ajustes.html', 'perfil-publico.html',
  'punto-norte-920/index.html'
];
for (const rel of htmlFiles) {
  const html = read(rel);
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  for (let i = 0; i < scripts.length; i++) {
    try { new vm.Script(scripts[i][1], { filename: `${rel} inline#${i + 1}` }); ok(`Sintaxis inline ${rel} #${i + 1}`, true); }
    catch (e) { ok(`Sintaxis inline ${rel} #${i + 1}`, false, e.message); }
  }
}

console.log(`CHECKS ${checks} · FAIL ${errors.length}`);
for (const e of errors) console.log('FAIL - ' + e);
if (!errors.length) console.log('PASS - comprobaciones estáticas completadas');
process.exit(errors.length ? 1 : 0);
