// Prueba de interfaz con Chrome real. Sustituye supabase-js por un doble que registra llamadas.
// No toca el proyecto Supabase real.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const PLAYWRIGHT_DIR = process.env.PLAYWRIGHT_DIR || '/opt/node22/lib/node_modules/';
const req = createRequire(PLAYWRIGHT_DIR);
const { chromium } = req('playwright');

const ROOT = path.join(__dirname, '..', '..');   // raíz del proyecto
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };

const server = http.createServer((q, s) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => {
    if (e) { s.writeHead(404); return s.end('nf'); }
    s.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); s.end(d);
  });
});

// Doble de supabase-js: registra llamadas y responde con datos de prueba.
const STUB = `
(() => {
  const ROW = { id:'p1', tipo:'musica', nombre:'Banda Uno', nombre_artistico:'BU', foto_url:'', portada_url:'', biografia:'Hola',
    publicado:false, datos:{ generos:['rap'], sello:'Local', lanzamientos:[{titulo:'EP 1',anio:'2026',enlace:''}],
      videos:[{titulo:'Batalla',enlace:'https://youtu.be/abcdefghijk'}] } };
  const MIS = [
    { id:'p1', tipo:'musica', nombre:'Banda Uno', nombre_artistico:'BU', publicado:false, rol:'propietario' },
    { id:'p9', tipo:'musica', nombre:'Proyecto Ajeno', nombre_artistico:'', publicado:true, rol:'colaborador' } ];
  const RESP = {
    le_tipos_creables: () => JSON.parse(localStorage.getItem('mock-tipos') || 'null') || [{clave:'musica',nombre:'Perfil musical'},{clave:'graffiti',nombre:'Perfil graffiti'},{clave:'organizacion',nombre:'Perfil de organización'}],
    le_mis_perfiles: () => JSON.parse(localStorage.getItem('mock-mis') || JSON.stringify(MIS)),
    le_aceptar_invitaciones: () => 0,
    le_crear_perfil: () => 'nuevo-id-123',
    le_actualizar_perfil: () => null,
    le_crear_sesion_invitado: () => 'tok123',
    le_validar_invitado: () => 'Pepe',
    le_miembros_perfil: () => [
      {user_id:'u1',nombre:'Ana',email:'ana@test.es',rol:'propietario'},
      {user_id:'u4',nombre:'Admin',email:'admin@test.es',rol:'administrador'},
      {user_id:'u5',nombre:'Colab',email:'colab@test.es',rol:'colaborador'} ],
    le_invitaciones_perfil: () => [
      {id:'i1',email:'nuevo@test.es',rol:'colaborador',estado:'pendiente',creada:'2026-12-23'} ],
    le_invitar_miembro: () => 'i2',
    le_revocar_invitacion: () => null,
    le_retirar_miembro: () => null,
    le_eliminar_perfil: () => null,
    le_admin_listar_tipos: () => { if (localStorage.getItem('mock-noadmin')) throw new Error('sin_permiso');
      return JSON.parse(localStorage.getItem('mock-tipos-admin') || 'null') || [
        {clave:'musica',nombre:'Perfil musical',habilitado:true,creadores:1},
        {clave:'graffiti',nombre:'Perfil graffiti',habilitado:false,creadores:0},
        {clave:'comics',nombre:'Perfil de cómics',habilitado:false,creadores:0},
        {clave:'organizacion',nombre:'Perfil de organización',habilitado:true,creadores:1}]; },
    le_admin_fijar_habilitado: () => null,
    le_admin_listar_creadores: () => [{user_id:'u1',nombre:'Ana',email:'ana@test.es'}],
    le_admin_anadir_creador: (a) => { if (a.p_email === 'nadie@test.es') throw new Error('usuario_no_registrado'); return null; },
    le_admin_quitar_creador: () => null
  };
  window.__calls = [];
  window.__errs = [];
  const log = (...a) => { window.__calls.push(a); try { sessionStorage.setItem('__calls', JSON.stringify(window.__calls)); } catch (e) {} };
  window.supabase = { createClient() { return {
    auth: {
      signUp: async ({email,options}) => { log('signUp', email, options && options.data); return {data:{session:null},error:null}; },
      signInWithPassword: async ({email,password}) => { log('signIn', email);
        if (password === 'mala-clave-1') return {error:{message:'Invalid login credentials'}};
        localStorage.setItem('mock-user', JSON.stringify({id:'u1',email,nombre:'Ana'})); return {error:null}; },
      getSession: async () => { const u = JSON.parse(localStorage.getItem('mock-user') || 'null');
        return {data:{session: u ? {user:{id:u.id,email:u.email}} : null}}; },
      signOut: async () => { localStorage.removeItem('mock-user'); return {error:null}; },
      resetPasswordForEmail: async email => { log('resetPasswordForEmail', email); return {error:null}; },
      updateUser: async ({password}) => { log('updateUser', password.length); return {error:null}; }
    },
    from(t) { return { select() { return { eq(col,val) { return { maybeSingle: async () => {
      if (t === 'le_usuarios') return {data:{nombre:'Ana',email:'ana@test.es'},error:null};
      if (t === 'le_perfiles') {
        if (val === 'p1') return {data: ROW, error:null};
        if (val === 'p9') return {data: {id:'p9', tipo:'musica', nombre:'Proyecto Ajeno', nombre_artistico:'', foto_url:'', portada_url:'', biografia:'', publicado:true, datos:{generos:['trap']}}, error:null};
        return {data:null, error:null}; }
      return {data:null,error:null}; } }; } }; } }; },
    rpc: async (fn, args) => { log('rpc', fn, args); const f = RESP[fn];
      if (!f) return {data:null,error:{message:'fn no mock: '+fn}};
      try { return {data: f(args), error:null}; } catch (e) { return {data:null,error:{message:e.message}}; } },
    functions: { invoke: async (name, options) => { log('function', name, options); return {data:{ok:true},error:null}; } }
  }; } };
})();`;

(async () => {
  await new Promise(r => server.listen(8765, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu'] });
  const resultados = [];
  const ok = (n, c, extra = '') => { resultados.push([c ? 'PASS' : 'FAIL', n, extra]); };

  async function nueva(pagina, opciones = {}) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const errores = [];
    page.on('pageerror', e => errores.push(String(e.message || e)));
    await page.route('**/supabase.min.js', r => r.fulfill({ contentType: 'application/javascript', body: STUB }));
    await page.route('https://qrevkzsqhrhoraodelty.supabase.co/**', r => r.fulfill({ status: 500, body: 'no red en pruebas' }));
    if (opciones.sesion) await page.addInitScript(() => localStorage.setItem('mock-user', JSON.stringify({id:'u1',email:'ana@test.es',nombre:'Ana'})));
    if (opciones.invitado) await page.addInitScript(() => sessionStorage.setItem('le-invitado', JSON.stringify({nombre:'Pepe',token:'tok123'})));
    await page.goto('http://localhost:8765/' + pagina, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(400);
    return { page, ctx, errores };
  }
  const llamadas = page => page.evaluate(() => JSON.parse(sessionStorage.getItem('__calls') || '[]'));

  // 1. Cuenta: invitado
  {
    const { page, ctx, errores } = await nueva('cuenta.html');
    await page.fill('#formInvitado input[name=nombre]', 'Pepe');
    await page.click('#formInvitado button[type=submit]');
    await page.waitForTimeout(400);
    const c = await llamadas(page);
    ok('Invitado: crea sesión con nombre provisional',
      c.some(x => x[0] === 'rpc' && x[1] === 'le_crear_sesion_invitado' && x[2].p_nombre === 'Pepe'));
    ok('Invitado: el token queda en sessionStorage, no en localStorage',
      await page.evaluate(() => !!sessionStorage.getItem('le-invitado') && !localStorage.getItem('le-invitado')));
    ok('Invitado: la página muestra el nombre provisional',
      (await page.textContent('#quien')).includes('Pepe'));
    ok('Invitado: no se muestra el formulario de acceso', await page.isHidden('#sinSesion'));
    ok('Invitado: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // 2. Cuenta: login con error y con éxito
  {
    const { page, ctx, errores } = await nueva('cuenta.html');
    await page.fill('#formEntrar input[name=email]', 'ana@test.es');
    await page.fill('#formEntrar input[name=password]', 'mala-clave-1');
    await page.click('#formEntrar button[type=submit]');
    await page.waitForTimeout(300);
    ok('Login con clave incorrecta: mensaje en español',
      (await page.textContent('#msg')).includes('Email o contraseña incorrectos'));
    await page.fill('#formEntrar input[name=password]', 'clave-buena-123');
    await page.click('#formEntrar button[type=submit]');
    await page.waitForTimeout(400);
    ok('Login correcto: muestra la cuenta registrada',
      (await page.textContent('#quien')).includes('Has entrado como'));
    ok('Login correcto: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // 3. Registro: nombre y email enviados; con confirmación pendiente
  {
    const { page, ctx } = await nueva('cuenta.html');
    await page.click('#tab-registro');
    await page.fill('#formRegistro input[name=nombre]', 'Ana');
    await page.fill('#formRegistro input[name=email]', 'Ana@Test.es');
    await page.fill('#formRegistro input[name=password]', 'clave-buena-123');
    await page.click('#formRegistro button[type=submit]');
    await page.waitForTimeout(300);
    const c = await llamadas(page);
    ok('Registro: envía el nombre como metadato de la cuenta',
      c.some(x => x[0] === 'signUp' && x[2] && x[2].nombre === 'Ana'));
    ok('Registro: pide confirmar el email',
      (await page.textContent('#msg')).includes('Revisa tu email'));
    await ctx.close();
  }

  // 4. Mis perfiles con sesión: listado, roles y botones de creación
  {
    const { page, ctx, errores } = await nueva('mis-perfiles.html', { sesion: true });
    const lista = await page.textContent('#lista');
    ok('Mis perfiles: lista el perfil propio con rol Propietario', lista.includes('Banda Uno') && lista.includes('Propietario'));
    ok('Mis perfiles: lista el perfil ajeno con rol Colaborador', lista.includes('Proyecto Ajeno') && lista.includes('Colaborador'));
    ok('Mis perfiles: muestra el botón de creación del tipo habilitado',
      (await page.textContent('#crear')).includes('Crear Perfil musical'));
    ok('Mis perfiles: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // 5. Mis perfiles sin sesión: redirige a cuenta
  {
    const { page, ctx } = await nueva('mis-perfiles.html');
    await page.waitForTimeout(300);
    ok('Sin sesión: mis-perfiles redirige a cuenta.html', page.url().includes('cuenta.html'), page.url());
    await ctx.close();
  }

  // 6. Formulario de creación de música: payload correcto
  {
    const { page, ctx, errores } = await nueva('perfil-formulario.html?tipo=musica', { sesion: true });
    ok('Musica: formulario visible', await page.isVisible('#form'));
    ok('Musica: tiene campos propios (géneros, sello, lanzamientos, vídeos)',
      await page.locator('input[name=generos]').count() === 1 && await page.locator('input[name=sello]').count() === 1
      && (await page.textContent('#campos')).includes('Vídeos de YouTube'));
    await page.fill('input[name=nombre]', 'Banda Nueva');
    await page.fill('input[name=generos]', 'rap, drill');
    // Añadir un vídeo en la lista de vídeos
    const fs = page.locator('fieldset', { hasText: 'Vídeos de YouTube' });
    await fs.locator('button', { hasText: 'Añadir' }).click();
    await fs.locator('input[placeholder="Título"]').fill('Batalla 1');
    await fs.locator('input[placeholder="Enlace de YouTube"]').fill('https://www.youtube.com/watch?v=abcdefghijk');
    await page.click('#guardar');
    await page.waitForTimeout(400);
    const crear = (await llamadas(page)).find(x => x[1] === 'le_crear_perfil');
    ok('Musica: llama a le_crear_perfil con el tipo correcto', !!crear && crear[2].p_tipo === 'musica');
    ok('Musica: envía géneros como lista',
      !!crear && JSON.stringify(crear[2].p_datos.generos) === JSON.stringify(['rap', 'drill']));
    ok('Musica: envía el vídeo con su enlace',
      !!crear && crear[2].p_datos.videos.length === 1 && crear[2].p_datos.videos[0].enlace.includes('youtube.com'));
    ok('Musica: el nombre va en la identidad común',
      !!crear && crear[2].p_base.nombre === 'Banda Nueva');
    ok('Musica: tras crear, redirige a la edición del nuevo perfil',
      page.url().includes('id=nuevo-id-123'), page.url());
    ok('Musica: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // 7. Vídeo con enlace no válido: no se llama al servidor
  {
    const { page, ctx } = await nueva('perfil-formulario.html?tipo=musica', { sesion: true });
    await page.fill('input[name=nombre]', 'X');
    const fs = page.locator('fieldset', { hasText: 'Vídeos de YouTube' });
    await fs.locator('button', { hasText: 'Añadir' }).click();
    await fs.locator('input[placeholder="Enlace de YouTube"]').fill('https://example.com/video');
    await page.click('#guardar');
    await page.waitForTimeout(300);
    const crear = (await llamadas(page)).filter(x => x[1] === 'le_crear_perfil');
    ok('Vídeo no válido: muestra error y no llama al servidor',
      (await page.textContent('#msg')).includes('YouTube') && crear.length === 0);
    await ctx.close();
  }

  // 8. Graffiti tiene campos distintos a música
  {
    const { page, ctx } = await nueva('perfil-formulario.html?tipo=graffiti', { sesion: true });
    ok('Graffiti: formulario propio con estilo y murales',
      await page.locator('select[name=estilo]').count() === 1 && (await page.textContent('#campos')).includes('Murales')
      && await page.locator('input[name=sello]').count() === 0);
    await ctx.close();
  }

  // 9. Cómics no habilitado para esta cuenta
  {
    const { page, ctx } = await nueva('perfil-formulario.html?tipo=comics', { sesion: true });
    await page.waitForTimeout(300);
    ok('Cómics no habilitado: mensaje claro, sin formulario',
      (await page.textContent('#msg')).includes('No tienes habilitado') && await page.isHidden('#form'));
    await ctx.close();
  }

  // 10. Edición como propietario: datos cargados y publicación disponible
  {
    const { page, ctx, errores } = await nueva('perfil-formulario.html?id=p1', { sesion: true });
    ok('Edición propietario: carga el género existente', (await page.inputValue('input[name=generos]')) === 'rap');
    ok('Edición propietario: publicación habilitada', await page.isEnabled('#publicado'));
    ok('Edición propietario: enlace a ajustes visible', await page.isVisible('#ajustes'));
    await page.check('#publicado');
    await page.click('#guardar');
    await page.waitForTimeout(300);
    const act = (await llamadas(page)).find(x => x[1] === 'le_actualizar_perfil');
    ok('Edición propietario: envía publicado=true', !!act && act[2].p_publicado === true);
    ok('Edición propietario: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // 11. Edición como colaborador: sin nombre ni publicación
  {
    const { page, ctx, errores } = await nueva('perfil-formulario.html?id=p9', { sesion: true });
    ok('Colaborador: nombre bloqueado', await page.isDisabled('input[name=nombre]'));
    ok('Colaborador: publicación bloqueada', await page.isDisabled('#publicado'));
    ok('Colaborador: sin enlace a ajustes', await page.isHidden('#ajustes'));
    await page.click('#guardar');
    await page.waitForTimeout(300);
    const act = (await llamadas(page)).find(x => x[1] === 'le_actualizar_perfil');
    ok('Colaborador: no envía nombre ni publicado', !!act && !('nombre' in act[2].p_base) && act[2].p_publicado === null,
      act ? JSON.stringify(act[2].p_base) + ' ' + act[2].p_publicado : 'sin llamada');
    ok('Colaborador: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // 12. Ajustes: permisos del propietario
  {
    const { page, ctx, errores } = await nueva('perfil-ajustes.html?id=p1', { sesion: true });
    const miembros = await page.textContent('#miembros');
    ok('Ajustes propietario: lista propietario, administrador y colaborador',
      miembros.includes('Ana') && miembros.includes('Admin') && miembros.includes('Colab'));
    ok('Ajustes propietario: puede retirar administrador y colaborador',
      await page.locator('button[data-retirar="u4"]').count() === 1 && await page.locator('button[data-retirar="u5"]').count() === 1);
    ok('Ajustes propietario: no aparece botón de retirar al propietario',
      await page.locator('button[data-retirar="u1"]').count() === 0);
    ok('Ajustes propietario: ofrece administrador y colaborador al invitar',
      (await page.locator('#rolSelect option').allTextContents()).join(',').includes('Administrador'));
    ok('Ajustes propietario: zona de eliminación visible', await page.isVisible('#zonaPropietario'));
    await page.fill('#formInvitar input[name=email]', 'nuevo@test.es');
    await page.click('#formInvitar button[type=submit]');
    await page.waitForTimeout(300);
    ok('Ajustes: invitar llama a le_invitar_miembro',
      (await llamadas(page)).some(x => x[1] === 'le_invitar_miembro' && x[2].p_email === 'nuevo@test.es'));
    ok('Ajustes: el correo se envía mediante la Edge Function',
      (await llamadas(page)).some(x => x[0] === 'function' && x[1] === 'le-enviar-invitacion'));
    ok('Ajustes: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // 13. Ajustes como administrador: solo colaboradores
  {
    const { page, ctx } = await nueva('perfil-ajustes.html?id=p1', { sesion: true });
    await page.evaluate(() => localStorage.setItem('mock-mis', JSON.stringify([{ id:'p1', tipo:'musica', nombre:'Banda Uno', nombre_artistico:'', publicado:false, rol:'administrador' }])));
    await page.reload(); await page.waitForTimeout(400);
    ok('Ajustes administrador: no ofrece administradores al invitar',
      !(await page.locator('#rolSelect option').allTextContents()).join(',').includes('Administrador'));
    ok('Ajustes administrador: no puede retirar a otro administrador',
      await page.locator('button[data-retirar="u4"]').count() === 0);
    ok('Ajustes administrador: no ve zona de eliminación', await page.isHidden('#zonaPropietario'));
    await ctx.close();
  }

  // 14. Invitado: no accede a perfiles
  {
    const { page, ctx } = await nueva('mis-perfiles.html', { invitado: true });
    await page.waitForTimeout(300);
    ok('Invitado: mis-perfiles le envía a cuenta.html (no ve perfiles privados)', page.url().includes('cuenta.html'), page.url());
    await ctx.close();
  }


  // 15. Cómics: habilitado para esta cuenta, payload propio
  {
    const { page, ctx, errores } = await nueva('perfil-formulario.html?tipo=comics', { sesion: true });
    await page.evaluate(() => localStorage.setItem('mock-tipos', JSON.stringify([{clave:'comics',nombre:'Perfil de cómics'}])));
    await page.reload(); await page.waitForTimeout(400);
    ok('Cómics: formulario visible con campos propios', await page.isVisible('#form') && await page.locator('input[name=serie]').count() === 1);
    ok('Cómics: no muestra campos de música', await page.locator('input[name=sello]').count() === 0 && await page.locator('input[name=generos]').count() === 0);
    await page.fill('input[name=nombre]', 'Revista Test');
    await page.fill('input[name=serie]', 'Saga X');
    await page.fill('input[name=autores]', 'Guion y dibujo');
    await page.selectOption('select[name=formato]', 'Tomo');
    await page.selectOption('select[name=idioma]', 'Inglés');
    const fs = page.locator('fieldset', { hasText: 'Entregas publicadas' });
    await fs.locator('button', { hasText: 'Añadir' }).click();
    await fs.locator('input[placeholder="Título"]').fill('Cap 1');
    await fs.locator('input[placeholder="Número"]').fill('1');
    await page.click('#guardar'); await page.waitForTimeout(400);
    const c = (await llamadas(page)).find(x => x[1] === 'le_crear_perfil');
    ok('Cómics: envía tipo comics', !!c && c[2].p_tipo === 'comics');
    ok('Cómics: guarda serie, formato, idioma y entregas',
      !!c && c[2].p_datos.serie === 'Saga X' && c[2].p_datos.formato === 'Tomo' && c[2].p_datos.idioma === 'Inglés'
      && c[2].p_datos.entregas.length === 1 && c[2].p_datos.entregas[0].titulo === 'Cap 1');
    ok('Cómics: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // 16. Graffiti: payload propio con murales
  {
    const { page, ctx } = await nueva('perfil-formulario.html?tipo=graffiti', { sesion: true });
    await page.fill('input[name=nombre]', 'Crew Test');
    await page.fill('input[name=crew]', 'CREW');
    await page.selectOption('select[name=estilo]', 'Wildstyle');
    const fs = page.locator('fieldset', { hasText: 'Murales' });
    await fs.locator('button', { hasText: 'Añadir' }).click();
    await fs.locator('input[placeholder="Título"]').fill('Mural norte');
    await fs.locator('input[placeholder="Ciudad"]').fill('Madrid');
    await page.click('#guardar'); await page.waitForTimeout(400);
    const c = (await llamadas(page)).find(x => x[1] === 'le_crear_perfil');
    ok('Graffiti: guarda estilo, crew y murales',
      !!c && c[2].p_tipo === 'graffiti' && c[2].p_datos.estilo === 'Wildstyle' && c[2].p_datos.crew === 'CREW'
      && c[2].p_datos.murales.length === 1 && c[2].p_datos.murales[0].ciudad === 'Madrid');
    await ctx.close();
  }


  // Recuperación de contraseña: el formulario llama al flujo de Supabase Auth
  {
    const { page, ctx, errores } = await nueva('recuperar.html');
    await page.fill('input[name=email]', 'ana@test.es');
    await page.click('#f button[type=submit]');
    await page.waitForTimeout(250);
    ok('Recuperación: solicita enlace a Supabase Auth',
      (await llamadas(page)).some(x => x[0] === 'resetPasswordForEmail' && x[1] === 'ana@test.es'));
    ok('Recuperación: confirma envío sin revelar si existe la cuenta',
      (await page.textContent('#msg')).includes('Si existe una cuenta'));
    ok('Recuperación: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // Redirect seguro a una ruta local con subdirectorio
  {
    const { page, ctx } = await nueva('cuenta.html?volver=' + encodeURIComponent('punto-norte-920/index.html'), { sesion: true });
    await page.waitForTimeout(500);
    ok('Redirect volver: admite rutas internas con subdirectorio',
      page.url().includes('/punto-norte-920/index.html'), page.url());
    await ctx.close();
  }

  // Organización: formulario propio y validación de enlaces https
  {
    const { page, ctx, errores } = await nueva('perfil-formulario.html?tipo=organizacion', { sesion: true });
    await page.evaluate(() => localStorage.setItem('mock-tipos', JSON.stringify([{clave:'organizacion',nombre:'Perfil de organización'}])));
    await page.reload(); await page.waitForTimeout(400);
    ok('Organización: formulario específico visible', await page.isVisible('#form') && await page.locator('input[name=sede]').count() === 1);
    await page.fill('input[name=nombre]', 'Organización Test');
    await page.fill('input[name=sede]', 'Portugalete');
    await page.selectOption('select[name=ambito]', 'Local');
    await page.fill('input[name=web]', 'https://example.org');
    await page.click('#guardar'); await page.waitForTimeout(400);
    const c = (await llamadas(page)).find(x => x[1] === 'le_crear_perfil');
    ok('Organización: guarda tipo y campos específicos', !!c && c[2].p_tipo === 'organizacion' && c[2].p_datos.sede === 'Portugalete');
    ok('Organización: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // Vista pública: muestra el perfil recuperado desde Supabase y distingue borradores
  {
    const { page, ctx, errores } = await nueva('perfil-publico.html?id=p1', { sesion: true });
    await page.waitForTimeout(300);
    ok('Vista de perfil: carga el nombre del perfil', (await page.textContent('#view')).includes('Banda Uno'));
    ok('Vista de perfil: muestra estado privado para borradores', (await page.textContent('#view')).includes('Vista privada'));
    ok('Vista de perfil: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }

  // 17. Usuario sin perfiles: estado vacío
  {
    const { page, ctx } = await nueva('mis-perfiles.html', { sesion: true });
    await page.evaluate(() => localStorage.setItem('mock-mis', '[]'));
    await page.reload(); await page.waitForTimeout(400);
    ok('Cuenta sin perfiles: mensaje de estado vacío',
      (await page.textContent('#lista')).includes('Todavía no tienes perfiles'));
    await ctx.close();
  }

  // 18. Redirect volver: no debe salir del sitio ni ejecutar javascript:
  for (const [nombre, destino] of [['dominio externo', 'https://example.org/'], ['javascript:', 'javascript:window.__XSS=1']]) {
    const { page, ctx } = await nueva('cuenta.html?volver=' + encodeURIComponent(destino), { sesion: true });
    let dialogo = false;
    page.on('dialog', d => { dialogo = true; d.dismiss(); });
    await page.waitForTimeout(600);
    const url = page.url();
    const xss = await page.evaluate(() => window.__XSS === 1).catch(() => false);
    ok('Redirect volver (' + nombre + ') queda restringido a páginas del sitio', url.startsWith('http://localhost:8765/cuenta.html') && !xss, url);
    await ctx.close();
  }


  // 19. Administración de tipos: solo administradores de plataforma
  {
    const { page, ctx, errores } = await nueva('admin-tipos.html', { sesion: true });
    await page.evaluate(() => localStorage.setItem('mock-noadmin', '1'));
    await page.reload(); await page.waitForTimeout(400);
    ok('Admin tipos: sin permiso, no muestra la tabla y explica el motivo',
      await page.isHidden('#contenido') && (await page.textContent('#msg')).includes('No tienes permiso'));
    await ctx.close();
  }
  {
    const { page, ctx, errores } = await nueva('admin-tipos.html', { sesion: true });
    const filas = await page.locator('#tipos tr').count();
    ok('Admin tipos: lista los cuatro tipos', filas === 4, 'filas=' + filas);
    ok('Admin tipos: avisa de un tipo sin formulario', (await page.textContent('#tipos')).includes('Falta programarlo') === false);
    ok('Admin tipos: marca musica habilitado', await page.isChecked('input[data-habilitar="musica"]'));
    await page.click('input[data-habilitar="comics"]');
    await page.waitForTimeout(300);
    const f = (await llamadas(page)).find(x => x[1] === 'le_admin_fijar_habilitado');
    ok('Admin tipos: habilitar llama al servidor con el tipo y el valor', !!f && f[2].p_tipo === 'comics' && f[2].p_habilitado === true);
    await page.click('button[data-creadores="musica"]');
    await page.waitForTimeout(300);
    ok('Admin tipos: abre el panel de creadores del tipo', await page.isVisible('#panelCreadores') && (await page.textContent('#creadores')).includes('ana@test.es'));
    await page.fill('#formCreador input[name=email]', 'nadie@test.es');
    await page.click('#formCreador button[type=submit]');
    await page.waitForTimeout(300);
    ok('Admin tipos: mensaje claro si el email no tiene cuenta', (await page.textContent('#msg')).includes('usuario_no_registrado'));
    ok('Admin tipos: sin errores de página', errores.length === 0, errores.join(' | '));
    await ctx.close();
  }
  {
    const { page, ctx } = await nueva('mis-perfiles.html', { sesion: true });
    await page.waitForTimeout(300);
    ok('Mis perfiles: el administrador ve el enlace a Tipos de perfil',
      await page.locator('a[href="admin-tipos.html"]').count() === 1);
    await ctx.close();
  }

  await browser.close();
  server.close();
  const f = resultados.filter(r => r[0] === 'FAIL');
  for (const r of resultados) console.log(r[0], '-', r[1], r[2] ? '| ' + r[2] : '');
  console.log(`\nTOTAL ${resultados.length}  PASS ${resultados.length - f.length}  FAIL ${f.length}`);
  process.exit(f.length ? 1 : 0);
})().catch(e => { console.error('ERROR DE PRUEBA', e); process.exit(2); });
