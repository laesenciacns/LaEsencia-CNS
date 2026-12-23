-- =====================================================================
-- LaEsencia CNS · 001 · Identidad central, invitados y perfiles HTML
--
-- Ejecutar UNA vez en Supabase > SQL Editor (proyecto qrevkzsqhrhoraodelty).
-- Prefijo le_: no modifica ni depende de le_voting_* ni pn920_best_battle_*.
--
-- ANTES de ejecutar, comprueba que no existen ya tablas con estos nombres:
--   select table_name from information_schema.tables
--   where table_schema = 'public' and table_name like 'le\_%';
-- Si aparece alguna, no ejecutes este archivo: avísame con el resultado.
--
-- Principio: todas las escrituras pasan por funciones (RPC) que comprueban
-- el permiso en el servidor. Las tablas no admiten INSERT/UPDATE/DELETE
-- desde el navegador, ni siquiera para usuarios registrados.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. Administradores de plataforma
--    Se gestionan solo desde SQL. Ver supabase/LEEME.md.
-- ---------------------------------------------------------------------
create table if not exists public.le_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creado timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. Identidad central: una fila por cuenta registrada
-- ---------------------------------------------------------------------
create table if not exists public.le_usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 60),
  email text not null,
  creado timestamptz not null default now()
);

create or replace function public.le_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.le_usuarios (id, nombre, email)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data->>'nombre'), ''),
      split_part(coalesce(new.email, 'usuario'), '@', 1),
      'Usuario'), 60),
    lower(coalesce(new.email, ''))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists le_nuevo_usuario on auth.users;
create trigger le_nuevo_usuario
  after insert on auth.users
  for each row execute function public.le_nuevo_usuario();

-- ---------------------------------------------------------------------
-- 3. Sesiones de invitado
--    Separadas de auth.users: un invitado NO es una cuenta de Supabase.
--    Solo se guarda el hash del token. Caducan a las 24 h.
-- ---------------------------------------------------------------------
create table if not exists public.le_sesiones_invitado (
  token_hash text primary key,
  nombre text not null check (char_length(nombre) between 1 and 40),
  creada timestamptz not null default now(),
  caduca timestamptz not null default (now() + interval '24 hours')
);

-- ---------------------------------------------------------------------
-- 4. Tipos de perfil HTML: los habilita y gestiona la plataforma
-- ---------------------------------------------------------------------
create table if not exists public.le_tipos_perfil (
  clave text primary key check (clave ~ '^[a-z][a-z0-9_-]{1,39}$'),
  nombre text not null check (char_length(nombre) between 1 and 80),
  habilitado boolean not null default false
);

insert into public.le_tipos_perfil (clave, nombre, habilitado) values
  ('musica',   'Perfil musical', false),
  ('graffiti', 'Perfil graffiti', false),
  ('comics',   'Perfil de cómics', false)
on conflict (clave) do nothing;

-- Qué cuentas pueden crear cada tipo (además de los administradores de plataforma)
create table if not exists public.le_tipo_creadores (
  tipo text not null references public.le_tipos_perfil(clave) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (tipo, user_id)
);

-- ---------------------------------------------------------------------
-- 5. Perfiles HTML
--    Identidad común en columnas; contenido específico del tipo en datos.
-- ---------------------------------------------------------------------
create table if not exists public.le_perfiles (
  id uuid primary key default gen_random_uuid(),
  tipo text not null references public.le_tipos_perfil(clave),
  owner_id uuid not null references auth.users(id) on delete restrict,
  nombre text not null check (char_length(nombre) between 1 and 80),
  nombre_artistico text not null default '' check (char_length(nombre_artistico) <= 80),
  foto_url text not null default '' check (foto_url = '' or foto_url ~ '^https://'),
  portada_url text not null default '' check (portada_url = '' or portada_url ~ '^https://'),
  biografia text not null default '' check (char_length(biografia) <= 3000),
  datos jsonb not null default '{}'::jsonb
    check (jsonb_typeof(datos) = 'object' and pg_column_size(datos) <= 200000),
  publicado boolean not null default false,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

create index if not exists le_perfiles_owner_idx on public.le_perfiles (owner_id);

-- Colaboradores y administradores de ESTE perfil. Independiente de otros perfiles.
create table if not exists public.le_perfil_miembros (
  perfil_id uuid not null references public.le_perfiles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rol text not null check (rol in ('administrador', 'colaborador')),
  anadido_por uuid references auth.users(id) on delete set null,
  creado timestamptz not null default now(),
  primary key (perfil_id, user_id)
);

-- Invitaciones por correo. Quedan pendientes hasta que esa persona
-- confirme su cuenta con ese mismo email y llame a le_aceptar_invitaciones().
create table if not exists public.le_perfil_invitaciones (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references public.le_perfiles(id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) between 3 and 254),
  rol text not null check (rol in ('administrador', 'colaborador')),
  invitado_por uuid references auth.users(id) on delete set null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'revocada')),
  creada timestamptz not null default now(),
  unique (perfil_id, email)
);

-- ---------------------------------------------------------------------
-- 6. Funciones auxiliares (security definer: leen tablas sin depender de RLS)
-- ---------------------------------------------------------------------
create or replace function public.le_es_admin_plataforma()
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  select exists (select 1 from public.le_admins a where a.user_id = auth.uid());
$$;

-- Devuelve 'propietario', 'administrador', 'colaborador' o NULL.
create or replace function public.le_rol_en_perfil(p_perfil uuid)
returns text
language sql stable security definer set search_path = public, auth
as $$
  select case
    when exists (select 1 from public.le_perfiles p
                 where p.id = p_perfil and p.owner_id = auth.uid()) then 'propietario'
    else (select m.rol from public.le_perfil_miembros m
          where m.perfil_id = p_perfil and m.user_id = auth.uid())
  end;
$$;

create or replace function public.le_puede_crear(p_tipo text)
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  select auth.uid() is not null
     and exists (select 1 from public.le_tipos_perfil t
                 where t.clave = p_tipo and t.habilitado)
     and (public.le_es_admin_plataforma()
          or exists (select 1 from public.le_tipo_creadores c
                     where c.tipo = p_tipo and c.user_id = auth.uid()));
$$;

-- ---------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------
alter table public.le_admins              enable row level security;
alter table public.le_usuarios            enable row level security;
alter table public.le_sesiones_invitado   enable row level security;
alter table public.le_tipos_perfil        enable row level security;
alter table public.le_tipo_creadores      enable row level security;
alter table public.le_perfiles            enable row level security;
alter table public.le_perfil_miembros     enable row level security;
alter table public.le_perfil_invitaciones enable row level security;

-- Sin políticas en le_admins y le_sesiones_invitado: nadie las lee directamente.

drop policy if exists le_usuarios_ver_propio on public.le_usuarios;
create policy le_usuarios_ver_propio on public.le_usuarios
  for select to authenticated using (id = auth.uid());

drop policy if exists le_tipos_ver on public.le_tipos_perfil;
create policy le_tipos_ver on public.le_tipos_perfil
  for select to anon, authenticated using (true);

drop policy if exists le_tipo_creadores_ver_propio on public.le_tipo_creadores;
create policy le_tipo_creadores_ver_propio on public.le_tipo_creadores
  for select to authenticated using (user_id = auth.uid());

-- Un perfil publicado es visible para cualquiera (incluidos invitados).
-- Uno no publicado solo para su propietario y sus miembros.
drop policy if exists le_perfiles_ver on public.le_perfiles;
create policy le_perfiles_ver on public.le_perfiles
  for select to anon, authenticated
  using (publicado or public.le_rol_en_perfil(id) is not null);

drop policy if exists le_miembros_ver on public.le_perfil_miembros;
create policy le_miembros_ver on public.le_perfil_miembros
  for select to authenticated
  using (user_id = auth.uid() or public.le_rol_en_perfil(perfil_id) is not null);

drop policy if exists le_invitaciones_ver on public.le_perfil_invitaciones;
create policy le_invitaciones_ver on public.le_perfil_invitaciones
  for select to authenticated
  using (
    email = lower(coalesce(auth.jwt() ->> 'email', ''))
    or public.le_rol_en_perfil(perfil_id) in ('propietario', 'administrador')
  );

-- Cierre explícito de escrituras directas (Supabase concede por defecto más de lo necesario).
revoke all on public.le_admins, public.le_usuarios, public.le_sesiones_invitado,
  public.le_tipos_perfil, public.le_tipo_creadores, public.le_perfiles,
  public.le_perfil_miembros, public.le_perfil_invitaciones
  from anon, authenticated;

grant select on public.le_usuarios, public.le_tipo_creadores, public.le_perfil_miembros,
  public.le_perfil_invitaciones to authenticated;
grant select on public.le_tipos_perfil, public.le_perfiles to anon, authenticated;

-- ---------------------------------------------------------------------
-- 8. Funciones de escritura (RPC). Cada una comprueba el permiso.
-- ---------------------------------------------------------------------

-- 8.1 Crear perfil. Solo tipos habilitados y creadores autorizados.
create or replace function public.le_crear_perfil(p_tipo text, p_base jsonb, p_datos jsonb)
returns uuid
language plpgsql security definer set search_path = public, auth
as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'no_autenticado'; end if;
  if not public.le_puede_crear(p_tipo) then raise exception 'tipo_no_permitido'; end if;
  if p_base is null or jsonb_typeof(p_base) <> 'object' then raise exception 'datos_invalidos'; end if;

  insert into public.le_perfiles (tipo, owner_id, nombre, nombre_artistico, foto_url,
                                  portada_url, biografia, datos)
  values (
    p_tipo, auth.uid(),
    left(trim(coalesce(p_base->>'nombre', '')), 80),
    left(coalesce(p_base->>'nombre_artistico', ''), 80),
    left(coalesce(p_base->>'foto_url', ''), 500),
    left(coalesce(p_base->>'portada_url', ''), 500),
    left(coalesce(p_base->>'biografia', ''), 3000),
    coalesce(p_datos, '{}'::jsonb)
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- 8.2 Actualizar perfil.
--     propietario/administrador: todo. colaborador: solo contenido (no nombre ni publicación).
create or replace function public.le_actualizar_perfil(
  p_id uuid, p_base jsonb, p_datos jsonb, p_publicado boolean default null)
returns void
language plpgsql security definer set search_path = public, auth
as $$
declare v_rol text;
begin
  v_rol := public.le_rol_en_perfil(p_id);
  if v_rol is null then raise exception 'sin_permiso'; end if;
  if p_base is null or jsonb_typeof(p_base) <> 'object' then raise exception 'datos_invalidos'; end if;

  if v_rol = 'colaborador' and (p_publicado is not null or p_base ? 'nombre') then
    raise exception 'sin_permiso';
  end if;

  update public.le_perfiles set
    nombre = case when v_rol <> 'colaborador' and p_base ? 'nombre'
                  then left(trim(p_base->>'nombre'), 80) else nombre end,
    nombre_artistico = case when p_base ? 'nombre_artistico'
                  then left(p_base->>'nombre_artistico', 80) else nombre_artistico end,
    foto_url = case when p_base ? 'foto_url'
                  then left(p_base->>'foto_url', 500) else foto_url end,
    portada_url = case when p_base ? 'portada_url'
                  then left(p_base->>'portada_url', 500) else portada_url end,
    biografia = case when p_base ? 'biografia'
                  then left(p_base->>'biografia', 3000) else biografia end,
    datos = coalesce(p_datos, datos),
    publicado = case when v_rol <> 'colaborador' and p_publicado is not null
                  then p_publicado else publicado end,
    actualizado = now()
  where id = p_id;
end;
$$;

-- 8.3 Eliminar perfil. Solo el propietario.
create or replace function public.le_eliminar_perfil(p_id uuid)
returns void
language plpgsql security definer set search_path = public, auth
as $$
begin
  if not exists (select 1 from public.le_perfiles where id = p_id and owner_id = auth.uid()) then
    raise exception 'solo_propietario';
  end if;
  delete from public.le_perfiles where id = p_id;
end;
$$;

-- 8.4 Invitar por correo.
--     Propietario: puede invitar administradores y colaboradores.
--     Administrador: solo colaboradores. Colaborador: nada.
create or replace function public.le_invitar_miembro(p_perfil uuid, p_email text, p_rol text)
returns uuid
language plpgsql security definer set search_path = public, auth
as $$
declare
  v_rol text;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_owner_email text;
  v_user uuid;
  v_prev text;
  v_id uuid;
begin
  v_rol := public.le_rol_en_perfil(p_perfil);
  if v_rol is null or v_rol = 'colaborador' then raise exception 'sin_permiso'; end if;
  if p_rol not in ('administrador', 'colaborador') then raise exception 'rol_invalido'; end if;
  if p_rol = 'administrador' and v_rol <> 'propietario' then raise exception 'solo_propietario'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'email_invalido'; end if;

  select lower(u.email) into v_owner_email
  from public.le_perfiles p join public.le_usuarios u on u.id = p.owner_id
  where p.id = p_perfil;
  if v_email = v_owner_email then raise exception 'ya_es_propietario'; end if;

  select id into v_user from auth.users where lower(email) = v_email limit 1;
  if v_user is not null and exists (select 1 from public.le_perfil_miembros
                                    where perfil_id = p_perfil and user_id = v_user) then
    raise exception 'ya_es_miembro';
  end if;

  -- Un administrador no puede tocar una invitación de administrador.
  select rol into v_prev from public.le_perfil_invitaciones
  where perfil_id = p_perfil and email = v_email;
  if v_prev = 'administrador' and v_rol <> 'propietario' then raise exception 'sin_permiso'; end if;

  insert into public.le_perfil_invitaciones (perfil_id, email, rol, invitado_por, estado)
  values (p_perfil, v_email, p_rol, auth.uid(), 'pendiente')
  on conflict (perfil_id, email) do update
    set rol = excluded.rol, estado = 'pendiente',
        invitado_por = excluded.invitado_por, creada = now()
  returning id into v_id;
  return v_id;
end;
$$;

-- 8.5 Revocar una invitación pendiente.
create or replace function public.le_revocar_invitacion(p_invitacion uuid)
returns void
language plpgsql security definer set search_path = public, auth
as $$
declare v_perfil uuid; v_rol_perfil text; v_rol_inv text; v_estado text;
begin
  select perfil_id, rol, estado into v_perfil, v_rol_inv, v_estado
  from public.le_perfil_invitaciones where id = p_invitacion;
  if v_perfil is null then raise exception 'no_encontrada'; end if;

  v_rol_perfil := public.le_rol_en_perfil(v_perfil);
  if v_rol_perfil not in ('propietario', 'administrador') then raise exception 'sin_permiso'; end if;
  if v_rol_inv = 'administrador' and v_rol_perfil <> 'propietario' then raise exception 'solo_propietario'; end if;
  -- Revocar solo cancela invitaciones pendientes. Para quitar acceso ya concedido: le_retirar_miembro.
  if v_estado <> 'pendiente' then raise exception 'no_pendiente'; end if;

  update public.le_perfil_invitaciones set estado = 'revocada' where id = p_invitacion;
end;
$$;

-- 8.6 Retirar colaborador o administrador.
--     Propietario: a cualquiera. Administrador: solo colaboradores.
create or replace function public.le_retirar_miembro(p_perfil uuid, p_user uuid)
returns void
language plpgsql security definer set search_path = public, auth
as $$
declare v_rol_perfil text; v_rol_target text;
begin
  v_rol_perfil := public.le_rol_en_perfil(p_perfil);
  if v_rol_perfil not in ('propietario', 'administrador') then raise exception 'sin_permiso'; end if;

  select rol into v_rol_target from public.le_perfil_miembros
  where perfil_id = p_perfil and user_id = p_user;
  if v_rol_target is null then raise exception 'no_es_miembro'; end if;
  if v_rol_target = 'administrador' and v_rol_perfil <> 'propietario' then raise exception 'solo_propietario'; end if;

  delete from public.le_perfil_miembros where perfil_id = p_perfil and user_id = p_user;
end;
$$;

-- 8.7 Aceptar invitaciones pendientes del email de la sesión actual.
create or replace function public.le_aceptar_invitaciones()
returns integer
language plpgsql security definer set search_path = public, auth
as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  n integer := 0;
  r record;
begin
  if auth.uid() is null or v_email = '' then return 0; end if;
  -- Solo una cuenta con el email confirmado puede reclamar invitaciones a ese email.
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    return 0;
  end if;

  for r in select * from public.le_perfil_invitaciones
           where email = v_email and estado = 'pendiente' loop
    if exists (select 1 from public.le_perfiles where id = r.perfil_id and owner_id = auth.uid()) then
      update public.le_perfil_invitaciones set estado = 'aceptada' where id = r.id;
    else
      insert into public.le_perfil_miembros (perfil_id, user_id, rol, anadido_por)
      values (r.perfil_id, auth.uid(), r.rol, r.invitado_por)
      on conflict (perfil_id, user_id) do nothing;
      update public.le_perfil_invitaciones set estado = 'aceptada' where id = r.id;
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------
-- 9. Funciones de lectura para el panel (RPC)
-- ---------------------------------------------------------------------

-- 9.1 Perfiles en los que tengo algún rol.
create or replace function public.le_mis_perfiles()
returns table (id uuid, tipo text, nombre text, nombre_artistico text,
               publicado boolean, rol text, actualizado timestamptz)
language sql stable security definer set search_path = public, auth
as $$
  select p.id, p.tipo, p.nombre, p.nombre_artistico, p.publicado,
         public.le_rol_en_perfil(p.id), p.actualizado
  from public.le_perfiles p
  where auth.uid() is not null
    and (p.owner_id = auth.uid()
         or exists (select 1 from public.le_perfil_miembros m
                    where m.perfil_id = p.id and m.user_id = auth.uid()))
  order by p.actualizado desc;
$$;

-- 9.2 Tipos que puedo crear ahora mismo.
create or replace function public.le_tipos_creables()
returns table (clave text, nombre text)
language sql stable security definer set search_path = public, auth
as $$
  select t.clave, t.nombre from public.le_tipos_perfil t
  where public.le_puede_crear(t.clave)
  order by t.nombre;
$$;

-- 9.3 Miembros de un perfil (propietario incluido). Solo para quien tiene rol en él.
create or replace function public.le_miembros_perfil(p_perfil uuid)
returns table (user_id uuid, nombre text, email text, rol text)
language plpgsql security definer set search_path = public, auth
as $$
begin
  if public.le_rol_en_perfil(p_perfil) is null then raise exception 'sin_permiso'; end if;
  return query
    select p.owner_id, u.nombre, u.email, 'propietario'::text
    from public.le_perfiles p join public.le_usuarios u on u.id = p.owner_id
    where p.id = p_perfil
    union all
    select m.user_id, u.nombre, u.email, m.rol
    from public.le_perfil_miembros m join public.le_usuarios u on u.id = m.user_id
    where m.perfil_id = p_perfil
    order by 4, 2;
end;
$$;

-- 9.4 Invitaciones de un perfil (pendientes, aceptadas y revocadas).
create or replace function public.le_invitaciones_perfil(p_perfil uuid)
returns table (id uuid, email text, rol text, estado text, creada timestamptz)
language plpgsql security definer set search_path = public, auth
as $$
begin
  if public.le_rol_en_perfil(p_perfil) not in ('propietario', 'administrador') then
    raise exception 'sin_permiso';
  end if;
  return query
    select i.id, i.email, i.rol, i.estado, i.creada
    from public.le_perfil_invitaciones i
    where i.perfil_id = p_perfil
    order by i.creada desc;
end;
$$;

-- ---------------------------------------------------------------------
-- 10. Invitados: sesión temporal con nombre provisional
--     No conceden acceso a nada privado: un invitado usa el rol 'anon'.
-- ---------------------------------------------------------------------
create or replace function public.le_crear_sesion_invitado(p_nombre text)
returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_nombre text := trim(coalesce(p_nombre, ''));
  v_token text;
begin
  if char_length(v_nombre) < 1 or char_length(v_nombre) > 40 then
    raise exception 'nombre_invalido';
  end if;
  delete from public.le_sesiones_invitado where caduca < now();

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.le_sesiones_invitado (token_hash, nombre)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_nombre);
  return v_token;
end;
$$;

create or replace function public.le_validar_invitado(p_token text)
returns text
language sql stable security definer set search_path = public, extensions
as $$
  select s.nombre from public.le_sesiones_invitado s
  where s.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and s.caduca > now();
$$;

-- ---------------------------------------------------------------------
-- 11. Permisos de ejecución
-- ---------------------------------------------------------------------
-- Solo las funciones de este archivo. No tocamos las le_voting_* ni pn920_*.
revoke execute on function
  public.le_es_admin_plataforma(), public.le_rol_en_perfil(uuid), public.le_puede_crear(text),
  public.le_crear_perfil(text, jsonb, jsonb), public.le_actualizar_perfil(uuid, jsonb, jsonb, boolean),
  public.le_eliminar_perfil(uuid), public.le_invitar_miembro(uuid, text, text),
  public.le_revocar_invitacion(uuid), public.le_retirar_miembro(uuid, uuid),
  public.le_aceptar_invitaciones(), public.le_mis_perfiles(), public.le_tipos_creables(),
  public.le_miembros_perfil(uuid), public.le_invitaciones_perfil(uuid),
  public.le_crear_sesion_invitado(text), public.le_validar_invitado(text),
  public.le_nuevo_usuario()
  from public, anon, authenticated;

-- Helpers usados por las políticas RLS (anon también las evalúa al leer perfiles públicos)
grant execute on function public.le_rol_en_perfil(uuid) to anon, authenticated;
grant execute on function public.le_es_admin_plataforma() to authenticated;
grant execute on function public.le_puede_crear(text) to authenticated;

-- Invitados (sin cuenta)
grant execute on function public.le_crear_sesion_invitado(text) to anon, authenticated;
grant execute on function public.le_validar_invitado(text) to anon, authenticated;

-- Cuentas registradas
grant execute on function
  public.le_crear_perfil(text, jsonb, jsonb),
  public.le_actualizar_perfil(uuid, jsonb, jsonb, boolean),
  public.le_eliminar_perfil(uuid),
  public.le_invitar_miembro(uuid, text, text),
  public.le_revocar_invitacion(uuid),
  public.le_retirar_miembro(uuid, uuid),
  public.le_aceptar_invitaciones(),
  public.le_mis_perfiles(),
  public.le_tipos_creables(),
  public.le_miembros_perfil(uuid),
  public.le_invitaciones_perfil(uuid)
to authenticated;

-- El trigger de auth.users no necesita permisos de cliente.
-- ---------------------------------------------------------------------
-- 12. Administración de tipos de perfil desde la propia web
--     Solo administradores de plataforma (tabla le_admins).
-- ---------------------------------------------------------------------
create or replace function public.le_admin_listar_tipos()
returns table (clave text, nombre text, habilitado boolean, creadores integer)
language plpgsql security definer set search_path = public, auth
as $$
begin
  if not public.le_es_admin_plataforma() then raise exception 'sin_permiso'; end if;
  return query
    select t.clave, t.nombre, t.habilitado,
           (select count(*)::integer from public.le_tipo_creadores c where c.tipo = t.clave)
    from public.le_tipos_perfil t
    order by t.nombre;
end;
$$;

create or replace function public.le_admin_fijar_habilitado(p_tipo text, p_habilitado boolean)
returns void
language plpgsql security definer set search_path = public, auth
as $$
begin
  if not public.le_es_admin_plataforma() then raise exception 'sin_permiso'; end if;
  update public.le_tipos_perfil set habilitado = p_habilitado where clave = p_tipo;
  if not found then raise exception 'tipo_no_existe'; end if;
end;
$$;

create or replace function public.le_admin_listar_creadores(p_tipo text)
returns table (user_id uuid, nombre text, email text)
language plpgsql security definer set search_path = public, auth
as $$
begin
  if not public.le_es_admin_plataforma() then raise exception 'sin_permiso'; end if;
  return query
    select c.user_id, u.nombre, u.email
    from public.le_tipo_creadores c join public.le_usuarios u on u.id = c.user_id
    where c.tipo = p_tipo
    order by u.nombre;
end;
$$;

-- Solo cuentas ya registradas pueden ser creadoras: se buscan por email.
create or replace function public.le_admin_anadir_creador(p_tipo text, p_email text)
returns void
language plpgsql security definer set search_path = public, auth
as $$
declare v_user uuid;
begin
  if not public.le_es_admin_plataforma() then raise exception 'sin_permiso'; end if;
  if not exists (select 1 from public.le_tipos_perfil where clave = p_tipo) then raise exception 'tipo_no_existe'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(coalesce(p_email, ''))) limit 1;
  if v_user is null then raise exception 'usuario_no_registrado'; end if;
  insert into public.le_tipo_creadores (tipo, user_id) values (p_tipo, v_user)
  on conflict do nothing;
end;
$$;

create or replace function public.le_admin_quitar_creador(p_tipo text, p_user uuid)
returns void
language plpgsql security definer set search_path = public, auth
as $$
begin
  if not public.le_es_admin_plataforma() then raise exception 'sin_permiso'; end if;
  delete from public.le_tipo_creadores where tipo = p_tipo and user_id = p_user;
end;
$$;

revoke execute on function
  public.le_admin_listar_tipos(), public.le_admin_fijar_habilitado(text, boolean),
  public.le_admin_listar_creadores(text), public.le_admin_anadir_creador(text, text),
  public.le_admin_quitar_creador(text, uuid)
  from public, anon, authenticated;
grant execute on function
  public.le_admin_listar_tipos(), public.le_admin_fijar_habilitado(text, boolean),
  public.le_admin_listar_creadores(text), public.le_admin_anadir_creador(text, text),
  public.le_admin_quitar_creador(text, uuid)
  to authenticated;

-- =====================================================================
-- Activación inicial (hazla a mano, con tu cuenta; ver supabase/LEEME.md):
--   insert into public.le_admins (user_id)
--   select id from auth.users where email = 'TU_EMAIL';
--   -- Lo demás (habilitar tipos, añadir creadores) se hace desde admin-tipos.html.
-- =====================================================================
