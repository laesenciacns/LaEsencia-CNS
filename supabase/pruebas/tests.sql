\set ON_ERROR_STOP 0
\set QUIET 1
\set VERBOSITY terse
\i stub.sql
\i ../migrations/001_identidad_perfiles.sql
\set QUIET 0

-- ---------------- Utilidades de prueba (no forman parte del producto) ----------------
create schema if not exists tst;
create table if not exists tst.ids (p_k text primary key, p_v uuid);

create or replace function tst.set_id(p_k text, p_v uuid) returns uuid
language sql security definer as $$
  insert into tst.ids (p_k, p_v) values ($1, $2)
  on conflict (p_k) do update set p_v = excluded.p_v returning p_v $$;

create or replace function tst.id(p_k text) returns uuid
language sql security definer as $$ select p_v from tst.ids where p_k = $1 $$;

grant usage on schema tst to anon, authenticated;
-- Cambia de sesión: uid y email de la cuenta, rol de base de datos
create or replace function tst.as(p_uid uuid, p_mail text, p_role text default 'authenticated')
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'email', p_mail, 'role', p_role)::text, false);
  execute format('set role %I', p_role);
end $$;

-- Espera éxito (p_error null) o un error que contenga p_error
create or replace function tst.expect(p_name text, p_sql text, p_error text default null)
returns void language plpgsql as $$
declare v_res text := 'OK';
begin
  begin
    execute p_sql;
  exception when others then
    v_res := 'ERROR: ' || sqlerrm;
  end;
  if p_error is null then
    if v_res = 'OK' then raise notice 'PASS  %', p_name;
    else raise notice 'FAIL  % -> %', p_name, v_res; end if;
  else
    if v_res like 'ERROR: %' and position(p_error in v_res) > 0 then
      raise notice 'PASS  % [%]', p_name, p_error;
    else
      raise notice 'FAIL  % -> esperaba [%], obtuve %', p_name, p_error, v_res;
    end if;
  end if;
end $$;

-- Comprueba una expresión booleana
create or replace function tst.check(p_name text, p_expr text, p_esperado boolean)
returns void language plpgsql as $$
declare v_b boolean;
begin
  execute 'select (' || p_expr || ')' into v_b;
  if v_b is not distinct from p_esperado then raise notice 'PASS  %', p_name;
  else raise notice 'FAIL  % -> obtuve %', p_name, v_b; end if;
exception when others then
  raise notice 'FAIL  % -> ERROR %', p_name, sqlerrm;
end $$;

-- Comprueba un número de filas de una consulta
create or replace function tst.count(p_name text, p_sql text, p_n integer)
returns void language plpgsql as $$
declare n integer;
begin
  execute 'select count(*) from (' || p_sql || ') s' into n;
  if n = p_n then raise notice 'PASS  % (%)', p_name, n;
  else raise notice 'FAIL  % -> % filas, esperaba %', p_name, n, p_n; end if;
exception when others then
  raise notice 'FAIL  % -> ERROR %', p_name, sqlerrm;
end $$;

-- ---------------- Preparación como propietario de la base ----------------
reset role;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'ana@test.es'),         -- propietaria de p2 (graffiti)
  ('00000000-0000-0000-0000-000000000002', 'creador@test.es'),    -- creador musica, propietario de p1
  ('00000000-0000-0000-0000-000000000003', 'plataforma@test.es'), -- administrador de plataforma
  ('00000000-0000-0000-0000-000000000004', 'admin@test.es'),      -- administrador de p1
  ('00000000-0000-0000-0000-000000000005', 'colab@test.es'),      -- colaborador de p1
  ('00000000-0000-0000-0000-000000000006', 'externo@test.es');    -- sin relación
-- 'nuevo@test.es' (…0007) NO se registra todavía: tendrá una invitación pendiente.
update auth.users set email_confirmed_at = now();

insert into public.le_admins values ('00000000-0000-0000-0000-000000000003');
update public.le_tipos_perfil set habilitado = true where clave = 'musica';
insert into public.le_tipo_creadores values ('musica', '00000000-0000-0000-0000-000000000002');

select 'Usuarios creados por el trigger: ' || count(*) from public.le_usuarios;
select 'Nombre derivado del email: ' || nombre from public.le_usuarios where email = 'admin@test.es';

grant execute on all functions in schema tst to anon, authenticated;
\echo '=== A. Permisos directos de anon sobre tablas y funciones ==='
select tst.as(null, null, 'anon');
select tst.expect('A1 anon no puede insertar en le_perfiles',
  $q$insert into public.le_perfiles (tipo, owner_id, nombre) values ('musica', gen_random_uuid(), 'x')$q$, 'permission denied');
select tst.expect('A2 anon no puede llamar a le_crear_perfil',
  $q$select public.le_crear_perfil('musica', '{"nombre":"x"}', '{}')$q$, 'permission denied');
select tst.expect('A3 anon no puede leer le_sesiones_invitado',
  $q$select * from public.le_sesiones_invitado$q$, 'permission denied');
select tst.expect('A4 anon no puede leer le_admins',
  $q$select * from public.le_admins$q$, 'permission denied');
select tst.expect('A5 anon no puede leer le_perfil_miembros',
  $q$select * from public.le_perfil_miembros$q$, 'permission denied');
select tst.expect('A6 authenticated no puede escribir directamente en le_perfil_miembros',
  $q$insert into public.le_perfil_miembros values (gen_random_uuid(), gen_random_uuid(), 'administrador')$q$, 'permission denied');
reset role;

\echo '=== B. Invitados: sesión temporal con nombre, sin acceso privado ==='
select tst.as(null, null, 'anon');
select tst.expect('B1 invitado sin nombre rechazado',
  $q$select public.le_crear_sesion_invitado('   ')$q$, 'nombre_invalido');
-- Crear y validar son dos peticiones separadas en la app: se prueban en dos sentencias.
select public.le_crear_sesion_invitado('Pepe') as tok \gset
select case when public.le_validar_invitado(:'tok') = 'Pepe'
            then 'PASS  B2 invitado recibe su nombre provisional'
            else 'FAIL  B2 invitado recibe su nombre provisional' end as resultado_b2;
select tst.check('B3 token inventado no valida',
  $q$public.le_validar_invitado('token-falso') is null$q$, true);
reset role;
insert into public.le_sesiones_invitado (token_hash, nombre, caduca) values
  (encode(extensions.digest('tok-caducado', 'sha256'), 'hex'), 'Caduco', now() - interval '1 minute');
select tst.as(null, null, 'anon');
select tst.check('B4 token caducado no valida',
  $q$public.le_validar_invitado('tok-caducado') is null$q$, true);
reset role;

\echo '=== C. Creación de perfiles por tipo habilitado y creadores autorizados ==='
select tst.as('00000000-0000-0000-0000-000000000001', 'ana@test.es');
select tst.expect('C1 ana no puede crear musica: no es creadora',
  $q$select public.le_crear_perfil('musica', '{"nombre":"Ana"}', '{}')$q$, 'tipo_no_permitido');
select tst.check('C2 tipos creables de ana vacío',
  $q$(select count(*) from public.le_tipos_creables()) = 0$q$, true);
reset role;
select tst.as('00000000-0000-0000-0000-000000000002', 'creador@test.es');
select tst.set_id('p1', public.le_crear_perfil('musica',
  '{"nombre":"Banda Uno","nombre_artistico":"BU","biografia":"Presentación"}',
  '{"generos":["rap"],"lanzamientos":[{"titulo":"EP 1","anio":2026}]}'));
select tst.check('C3 el creador es propietario de p1',
  $q$(select owner_id from public.le_perfiles where id = tst.id('p1')) = auth.uid()$q$, true);
select tst.expect('C4 datos no-objeto rechazados',
  $q$select public.le_crear_perfil('musica', '{"nombre":"X"}', '[]')$q$, 'check constraint');
select tst.expect('C5 foto no https rechazada',
  $q$select public.le_crear_perfil('musica', '{"nombre":"X","foto_url":"http://x.es/a.jpg"}', '{}')$q$, 'check constraint');
select tst.expect('C6 base no-objeto rechazada',
  $q$select public.le_crear_perfil('musica', '[]', '{}')$q$, 'datos_invalidos');
select tst.expect('C7 comics deshabilitado: tipo_no_permitido aunque sea creador',
  $q$select public.le_crear_perfil('comics', '{"nombre":"X"}', '{}')$q$, 'tipo_no_permitido');
reset role;

-- Activamos graffiti. Ana sigue sin poder crear hasta que se la autorice.
update public.le_tipos_perfil set habilitado = true where clave = 'graffiti';
select tst.as('00000000-0000-0000-0000-000000000001', 'ana@test.es');
select tst.expect('C8 tipo habilitado pero sin creador: sigue bloqueado',
  $q$select public.le_crear_perfil('graffiti', '{"nombre":"Ana"}', '{}')$q$, 'tipo_no_permitido');
reset role;
insert into public.le_tipo_creadores values ('graffiti', '00000000-0000-0000-0000-000000000001');
select tst.as('00000000-0000-0000-0000-000000000001', 'ana@test.es');
select tst.set_id('p2', public.le_crear_perfil('graffiti', '{"nombre":"Ana Crew"}', '{"estilo":"wildstyle"}'));
select tst.check('C9 ana crea p2 cuando la autorizan',
  $q$tst.id('p2') is not null$q$, true);
reset role;

-- Administrador de plataforma: crea solo tipos habilitados, sin tener rol en perfiles ajenos
select tst.as('00000000-0000-0000-0000-000000000003', 'plataforma@test.es');
select tst.set_id('p3', public.le_crear_perfil('musica', '{"nombre":"Sello Test"}', '{}'));
select tst.check('C10 admin de plataforma crea tipo habilitado',
  $q$tst.id('p3') is not null$q$, true);
select tst.expect('C11 admin de plataforma no crea tipo deshabilitado',
  $q$select public.le_crear_perfil('comics', '{"nombre":"X"}', '{}')$q$, 'tipo_no_permitido');
reset role;

\echo '=== D. Invitaciones por correo, roles y límites del administrador ==='
select tst.as('00000000-0000-0000-0000-000000000006', 'externo@test.es');
select tst.expect('D1 externo no puede actualizar p1',
  $q$select public.le_actualizar_perfil(tst.id('p1'), '{"biografia":"x"}', null, null)$q$, 'sin_permiso');
select tst.expect('D2 externo no puede invitar',
  $q$select public.le_invitar_miembro(tst.id('p1'), 'z@test.es', 'colaborador')$q$, 'sin_permiso');
reset role;

select tst.as('00000000-0000-0000-0000-000000000002', 'creador@test.es');
select tst.set_id('inv_admin', public.le_invitar_miembro(tst.id('p1'), 'admin@test.es', 'administrador'));
select tst.set_id('inv_colab', public.le_invitar_miembro(tst.id('p1'), 'colab@test.es', 'colaborador'));
select tst.set_id('inv_nuevo', public.le_invitar_miembro(tst.id('p1'), 'nuevo@test.es', 'colaborador'));
select tst.expect('D3 propietario no puede invitarse a sí mismo',
  $q$select public.le_invitar_miembro(tst.id('p1'), 'creador@test.es', 'colaborador')$q$, 'ya_es_propietario');
select tst.expect('D4 email inválido rechazado',
  $q$select public.le_invitar_miembro(tst.id('p1'), 'no-es-email', 'colaborador')$q$, 'email_invalido');
select tst.expect('D5 rol inventado rechazado',
  $q$select public.le_invitar_miembro(tst.id('p1'), 'x@test.es', 'superadmin')$q$, 'rol_invalido');
select tst.check('D6 la invitación a admin queda pendiente',
  $q$exists (select 1 from public.le_perfil_invitaciones where email = 'admin@test.es' and estado = 'pendiente')$q$, true);
reset role;

-- Antes de aceptar, admin todavía no tiene rol en p1
select tst.as('00000000-0000-0000-0000-000000000004', 'admin@test.es');
select tst.expect('D7 invitación pendiente no da permisos',
  $q$select public.le_invitar_miembro(tst.id('p1'), 'x@test.es', 'colaborador')$q$, 'sin_permiso');
select tst.check('D8 aceptar invitación de admin activa 1 membresía',
  $q$public.le_aceptar_invitaciones() = 1$q$, true);
reset role;

select tst.as('00000000-0000-0000-0000-000000000005', 'colab@test.es');
select tst.check('D9 aceptar invitación de colaborador activa 1 membresía',
  $q$public.le_aceptar_invitaciones() = 1$q$, true);
reset role;

select tst.as('00000000-0000-0000-0000-000000000002', 'creador@test.es');
select tst.expect('D11 propietario no reinvita a un miembro existente',
  $q$select public.le_invitar_miembro(tst.id('p1'), 'colab@test.es', 'colaborador')$q$, 'ya_es_miembro');
reset role;

select tst.as('00000000-0000-0000-0000-000000000004', 'admin@test.es');
select tst.expect('D12 administrador no puede invitar administradores',
  $q$select public.le_invitar_miembro(tst.id('p1'), 'otro@test.es', 'administrador')$q$, 'solo_propietario');
select tst.set_id('inv_otro_colab', public.le_invitar_miembro(tst.id('p1'), 'otro@test.es', 'colaborador'));
select tst.expect('D14 administrador no puede retirarse siendo administrador',
  $q$select public.le_retirar_miembro(tst.id('p1'), '00000000-0000-0000-0000-000000000004')$q$, 'solo_propietario');
select tst.expect('D15 administrador no puede retirar al propietario',
  $q$select public.le_retirar_miembro(tst.id('p1'), '00000000-0000-0000-0000-000000000002')$q$, 'no_es_miembro');
select tst.expect('D16 administrador no puede revocar la invitación de administrador',
  $q$select public.le_revocar_invitacion(tst.id('inv_admin'))$q$, 'solo_propietario');
select tst.expect('D17 administrador no puede eliminar el perfil',
  $q$select public.le_eliminar_perfil(tst.id('p1'))$q$, 'solo_propietario');
reset role;

\echo '=== E. Colaborador: solo contenido permitido ==='
select tst.as('00000000-0000-0000-0000-000000000005', 'colab@test.es');
select tst.expect('E1 colaborador edita contenido',
  $q$select public.le_actualizar_perfil(tst.id('p1'), '{"biografia":"Nueva bio"}', '{"generos":["rap","drill"]}', null)$q$);
select tst.expect('E2 colaborador no puede publicar',
  $q$select public.le_actualizar_perfil(tst.id('p1'), '{}', null, true)$q$, 'sin_permiso');
select tst.expect('E3 colaborador no puede cambiar el nombre',
  $q$select public.le_actualizar_perfil(tst.id('p1'), '{"nombre":"Otro"}', null, null)$q$, 'sin_permiso');
select tst.expect('E4 colaborador no puede invitar',
  $q$select public.le_invitar_miembro(tst.id('p1'), 'y@test.es', 'colaborador')$q$, 'sin_permiso');
select tst.expect('E5 colaborador no puede eliminar',
  $q$select public.le_eliminar_perfil(tst.id('p1'))$q$, 'solo_propietario');
select tst.expect('E6 colaborador no puede retirar miembros',
  $q$select public.le_retirar_miembro(tst.id('p1'), '00000000-0000-0000-0000-000000000004')$q$, 'sin_permiso');
select tst.expect('E7 colaborador no puede ver invitaciones del perfil',
  $q$select * from public.le_invitaciones_perfil(tst.id('p1'))$q$, 'sin_permiso');
select tst.count('E8 colaborador ve sus perfiles',
  $q$select * from public.le_mis_perfiles()$q$, 1);
select tst.check('E9 colaborador ve el perfil con rol colaborador',
  $q$(select rol from public.le_mis_perfiles() where id = tst.id('p1')) = 'colaborador'$q$, true);
reset role;

\echo '=== F. Administrador: publicación, nombre y colaboradores ==='
select tst.as('00000000-0000-0000-0000-000000000004', 'admin@test.es');
select tst.expect('F1 administrador publica',
  $q$select public.le_actualizar_perfil(tst.id('p1'), '{"nombre":"Banda Uno"}', null, true)$q$);
select tst.expect('F2 administrador retira a un colaborador',
  $q$select public.le_retirar_miembro(tst.id('p1'), '00000000-0000-0000-0000-000000000005')$q$);
select tst.set_id('inv_colab2', public.le_invitar_miembro(tst.id('p1'), 'colab@test.es', 'colaborador'));
reset role;
select tst.as('00000000-0000-0000-0000-000000000005', 'colab@test.es');
select tst.check('F3 colaborador retirado vuelve a aceptar tras reinvitación',
  $q$public.le_aceptar_invitaciones() = 1$q$, true);
reset role;

\echo '=== G. Visibilidad pública y privada ==='
select tst.as(null, null, 'anon');
select tst.count('G1 anon ve el perfil publicado', $q$select id from public.le_perfiles where id = tst.id('p1')$q$, 1);
select tst.count('G2 anon no ve el perfil no publicado', $q$select id from public.le_perfiles where id = tst.id('p2')$q$, 0);
select tst.expect('G3 anon no puede leer invitaciones',
  $q$select * from public.le_perfil_invitaciones$q$, 'permission denied');
reset role;
select tst.as('00000000-0000-0000-0000-000000000006', 'externo@test.es');
select tst.count('G4 externo no ve el perfil no publicado', $q$select id from public.le_perfiles where id = tst.id('p2')$q$, 0);
reset role;
select tst.as('00000000-0000-0000-0000-000000000001', 'ana@test.es');
select tst.count('G5 propietaria ve su perfil no publicado', $q$select id from public.le_perfiles where id = tst.id('p2')$q$, 1);
reset role;

\echo '=== H. Independencia de permisos entre perfiles ==='
select tst.as('00000000-0000-0000-0000-000000000002', 'creador@test.es');
select tst.expect('H1 creador de p1 no tiene permisos en p2',
  $q$select public.le_actualizar_perfil(tst.id('p2'), '{"biografia":"x"}', null, null)$q$, 'sin_permiso');
reset role;
select tst.as('00000000-0000-0000-0000-000000000005', 'colab@test.es');
select tst.expect('H2 colaborador de p1 no lista miembros de p2',
  $q$select * from public.le_miembros_perfil(tst.id('p2'))$q$, 'sin_permiso');
select tst.count('H3 colaborador de p1 lista 3 miembros de p1 (propietario, admin, colab)',
  $q$select * from public.le_miembros_perfil(tst.id('p1'))$q$, 3);
reset role;
select tst.as('00000000-0000-0000-0000-000000000004', 'admin@test.es');
select tst.expect('H4 administrador de p1 no invita en p2',
  $q$select public.le_invitar_miembro(tst.id('p2'), 'w@test.es', 'colaborador')$q$, 'sin_permiso');
select tst.expect('H5 administrador de p1 no publica p3 (de plataforma)',
  $q$select public.le_actualizar_perfil(tst.id('p3'), '{}', null, true)$q$, 'sin_permiso');
reset role;
select tst.as('00000000-0000-0000-0000-000000000003', 'plataforma@test.es');
select tst.expect('H6 admin de plataforma no edita p1 sin rol en él',
  $q$select public.le_actualizar_perfil(tst.id('p1'), '{"biografia":"x"}', null, null)$q$, 'sin_permiso');
reset role;

\echo '=== I. Invitados y registro posterior con el mismo email ==='
select tst.as('00000000-0000-0000-0000-000000000002', 'creador@test.es');
select tst.check('I1 la invitación a nuevo sigue pendiente antes de registrarse',
  $q$exists (select 1 from public.le_perfil_invitaciones where email = 'nuevo@test.es' and estado = 'pendiente')$q$, true);
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000007', 'nuevo@test.es');
-- Una cuenta sin email confirmado no puede reclamar invitaciones
select tst.as('00000000-0000-0000-0000-000000000007', 'nuevo@test.es');
select tst.check('I0 cuenta sin email confirmado no acepta invitaciones',
  $q$public.le_aceptar_invitaciones() = 0$q$, true);
reset role;
update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-000000000007';
select tst.as('00000000-0000-0000-0000-000000000007', 'nuevo@test.es');
select tst.check('I2 nueva cuenta acepta la invitación pendiente',
  $q$public.le_aceptar_invitaciones() = 1$q$, true);
select tst.count('I3 la cuenta nueva ve el perfil al que la invitaron',
  $q$select * from public.le_mis_perfiles()$q$, 1);
select tst.expect('I4 aceptar de nuevo no duplica ni concede nada',
  $q$select public.le_aceptar_invitaciones()$q$);
reset role;
select tst.as('00000000-0000-0000-0000-000000000002', 'creador@test.es');
select tst.expect('I5 no se revoca una invitación ya aceptada',
  $q$select public.le_revocar_invitacion(tst.id('inv_nuevo'))$q$, 'no_pendiente');
select tst.expect('I6 propietario no invita a alguien que ya es miembro',
  $q$select public.le_invitar_miembro(tst.id('p1'), 'nuevo@test.es', 'colaborador')$q$, 'ya_es_miembro');
reset role;

\echo '=== J. Propietario: retirar, eliminar y listados ==='
select tst.as('00000000-0000-0000-0000-000000000002', 'creador@test.es');
select tst.expect('J1 propietario retira a un administrador',
  $q$select public.le_retirar_miembro(tst.id('p1'), '00000000-0000-0000-0000-000000000004')$q$);
select tst.count('J2 propietario lista 4 invitaciones de p1 (admin, colab, nuevo, otro)',
  $q$select * from public.le_invitaciones_perfil(tst.id('p1'))$q$, 4);
select tst.count('J3 tipos creables para el creador: musica',
  $q$select * from public.le_tipos_creables()$q$, 1);
reset role;
select tst.as('00000000-0000-0000-0000-000000000001', 'ana@test.es');
select tst.expect('J4 propietaria elimina su perfil',
  $q$select public.le_eliminar_perfil(tst.id('p2'))$q$);
select tst.count('J5 el perfil eliminado ya no existe', $q$select id from public.le_perfiles where id = tst.id('p2')$q$, 0);
reset role;


\echo '=== L. Auditoría: lectura propia frente a ajena, invitaciones y tipos ==='
select tst.as('00000000-0000-0000-0000-000000000006', 'externo@test.es');
select tst.count('L1 externo ve solo su propia fila en le_usuarios',
  $q$select * from public.le_usuarios$q$, 1);
select tst.count('L2 externo no ve invitaciones ajenas',
  $q$select * from public.le_perfil_invitaciones$q$, 0);
select tst.count('L3 externo no ve creadores de tipos',
  $q$select * from public.le_tipo_creadores$q$, 0);
select tst.expect('L4 externo no lista administradores de plataforma (sin acceso a la tabla)',
  $q$select * from public.le_admin_listar_tipos()$q$, 'sin_permiso');
select tst.expect('L5 externo no fija tipos habilitados',
  $q$select public.le_admin_fijar_habilitado('comics', true)$q$, 'sin_permiso');
reset role;
select tst.as('00000000-0000-0000-0000-000000000003', 'plataforma@test.es');
select tst.count('L6 admin de plataforma lista los tipos',
  $q$select * from public.le_admin_listar_tipos()$q$, 3);
select tst.expect('L7 admin de plataforma no lee la tabla de administradores',
  $q$select * from public.le_admins$q$, 'permission denied');
reset role;
select tst.as(null, null, 'anon');
select tst.expect('L8 anon no lista creadores de tipos',
  $q$select * from public.le_admin_listar_creadores('musica')$q$, 'permission denied');
reset role;


\echo '=== M. Administración de tipos y creadores desde la web ==='
select tst.as('00000000-0000-0000-0000-000000000002', 'creador@test.es');
select tst.expect('M1 creador (no admin) no lista tipos para administrar',
  $q$select * from public.le_admin_listar_tipos()$q$, 'sin_permiso');
select tst.expect('M2 creador (no admin) no habilita tipos',
  $q$select public.le_admin_fijar_habilitado('comics', true)$q$, 'sin_permiso');
select tst.expect('M3 creador (no admin) no añade creadores',
  $q$select public.le_admin_anadir_creador('comics', 'externo@test.es')$q$, 'sin_permiso');
reset role;
select tst.as('00000000-0000-0000-0000-000000000003', 'plataforma@test.es');
select tst.expect('M4 admin habilita comics',
  $q$select public.le_admin_fijar_habilitado('comics', true)$q$);
select tst.check('M5 comics aparece habilitado en el listado',
  $q$(select habilitado from public.le_admin_listar_tipos() where clave = 'comics')$q$, true);
select tst.expect('M6 admin no habilita un tipo inexistente',
  $q$select public.le_admin_fijar_habilitado('inventado', true)$q$, 'tipo_no_existe');
select tst.expect('M7 admin asigna creador de comics por email',
  $q$select public.le_admin_anadir_creador('comics', 'EXTERNO@test.es')$q$);
select tst.count('M8 comics tiene 1 creador en el listado de creadores',
  $q$select * from public.le_admin_listar_creadores('comics')$q$, 1);
select tst.expect('M9 no se puede asignar creador por email no registrado',
  $q$select public.le_admin_anadir_creador('comics', 'nadie@test.es')$q$, 'usuario_no_registrado');
select tst.expect('M10 repetir la asignación no duplica ni falla',
  $q$select public.le_admin_anadir_creador('comics', 'externo@test.es')$q$);
select tst.count('M11 sigue habiendo 1 creador tras repetir',
  $q$select * from public.le_admin_listar_creadores('comics')$q$, 1);
reset role;
select tst.as('00000000-0000-0000-0000-000000000006', 'externo@test.es');
select tst.expect('M13 el creador asignado puede crear comics',
  $q$select public.le_crear_perfil('comics', '{"nombre":"Comic Ext"}', '{}')$q$);
reset role;
select tst.as('00000000-0000-0000-0000-000000000003', 'plataforma@test.es');
select tst.expect('M14 admin quita el creador de comics',
  $q$select public.le_admin_quitar_creador('comics', '00000000-0000-0000-0000-000000000006')$q$);
select tst.count('M15 tras quitarlo, comics sin creadores',
  $q$select * from public.le_admin_listar_creadores('comics')$q$, 0);
select tst.expect('M16 admin deshabilita comics otra vez',
  $q$select public.le_admin_fijar_habilitado('comics', false)$q$);
reset role;
select tst.as('00000000-0000-0000-0000-000000000002', 'creador@test.es');
select tst.expect('M17 deshabilitar un tipo corta la creación aunque tenga creador',
  $q$select public.le_crear_perfil('comics', '{"nombre":"X"}', '{}')$q$, 'tipo_no_permitido');
reset role;

\echo '=== K. Escrituras directas y consistencia de datos ==='
select tst.as('00000000-0000-0000-0000-000000000002', 'creador@test.es');
select tst.expect('K1 el propietario no puede cambiar owner_id por UPDATE directo',
  $q$update public.le_perfiles set owner_id = gen_random_uuid() where id = tst.id('p1')$q$, 'permission denied');
select tst.expect('K2 nadie puede borrar miembros por DELETE directo',
  $q$delete from public.le_perfil_miembros$q$, 'permission denied');
reset role;
select 'Miembros finales de p1: ' || count(*) from public.le_perfil_miembros where perfil_id = (select p_v from tst.ids where p_k = 'p1');
select 'Perfiles finales: ' || count(*) from public.le_perfiles;
