-- LaEsencia CNS · migración 004
-- Completa el catálogo de perfiles y habilita el envío seguro de invitaciones.
-- Idempotente. No toca tablas ni funciones de votaciones.
-- Ejecutar después de 001_identidad_perfiles.sql.

insert into public.le_tipos_perfil (clave, nombre, habilitado)
values ('organizacion', 'Perfil de organización', true)
on conflict (clave) do update set nombre = excluded.nombre, habilitado = true;

-- La cuenta principal de LaEsencia CNS administra los tipos de perfil.
-- Si la cuenta todavía no existe, la migración no falla; se podrá añadir
-- posteriormente con el INSERT documentado en supabase/LEEME.md.
insert into public.le_admins (user_id)
select id from auth.users
where lower(email) = lower('laesencia.cns@gmail.com')
on conflict (user_id) do nothing;

-- Datos mínimos que la Edge Function necesita para redactar el email.
-- Solo propietario/administrador del perfil puede leerlos.
create or replace function public.le_invitacion_detalle_envio(p_invitacion uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_inv public.le_perfil_invitaciones%rowtype;
  v_nombre text;
  v_rol text;
begin
  if auth.uid() is null then raise exception 'no_autenticado'; end if;

  select * into v_inv
  from public.le_perfil_invitaciones
  where id = p_invitacion;

  if not found then raise exception 'invitacion_no_encontrada'; end if;
  v_rol := public.le_rol_en_perfil(v_inv.perfil_id);
  if v_rol is null or v_rol not in ('propietario', 'administrador') then
    raise exception 'sin_permiso';
  end if;
  if v_inv.estado <> 'pendiente' then raise exception 'invitacion_no_pendiente'; end if;

  select nombre into v_nombre
  from public.le_perfiles where id = v_inv.perfil_id;

  return jsonb_build_object(
    'invitation_id', v_inv.id,
    'email', v_inv.email,
    'role', v_inv.rol,
    'profile_id', v_inv.perfil_id,
    'profile_name', v_nombre
  );
end;
$$;

revoke execute on function public.le_invitacion_detalle_envio(uuid)
  from public, anon, authenticated;
grant execute on function public.le_invitacion_detalle_envio(uuid)
  to authenticated;


-- Endurecimiento: funciones SECURITY DEFINER deben rechazar explícitamente
-- usuarios sin rol. En PL/pgSQL, NULL NOT IN (...) no es TRUE.
create or replace function public.le_invitaciones_perfil(p_perfil uuid)
returns table (id uuid, email text, rol text, estado text, creada timestamptz)
language plpgsql
security definer
set search_path = public, auth
as $$
declare v_rol text;
begin
  v_rol := public.le_rol_en_perfil(p_perfil);
  if v_rol is null or v_rol not in ('propietario', 'administrador') then
    raise exception 'sin_permiso';
  end if;
  return query
    select i.id, i.email, i.rol, i.estado, i.creada
    from public.le_perfil_invitaciones i
    where i.perfil_id = p_perfil
    order by i.creada desc;
end;
$$;

create or replace function public.le_revocar_invitacion(p_invitacion uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare v_perfil uuid; v_rol_perfil text; v_rol_inv text; v_estado text;
begin
  select perfil_id, rol, estado into v_perfil, v_rol_inv, v_estado
  from public.le_perfil_invitaciones where id = p_invitacion;
  if v_perfil is null then raise exception 'no_encontrada'; end if;

  v_rol_perfil := public.le_rol_en_perfil(v_perfil);
  if v_rol_perfil is null or v_rol_perfil not in ('propietario', 'administrador') then
    raise exception 'sin_permiso';
  end if;
  if v_rol_inv = 'administrador' and v_rol_perfil <> 'propietario' then
    raise exception 'solo_propietario';
  end if;
  if v_estado <> 'pendiente' then raise exception 'no_pendiente'; end if;

  update public.le_perfil_invitaciones set estado = 'revocada' where id = p_invitacion;
end;
$$;

create or replace function public.le_retirar_miembro(p_perfil uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare v_rol_perfil text; v_rol_target text;
begin
  v_rol_perfil := public.le_rol_en_perfil(p_perfil);
  if v_rol_perfil is null or v_rol_perfil not in ('propietario', 'administrador') then
    raise exception 'sin_permiso';
  end if;

  select rol into v_rol_target from public.le_perfil_miembros
  where perfil_id = p_perfil and user_id = p_user;
  if v_rol_target is null then raise exception 'no_es_miembro'; end if;
  if v_rol_target = 'administrador' and v_rol_perfil <> 'propietario' then
    raise exception 'solo_propietario';
  end if;

  delete from public.le_perfil_miembros where perfil_id = p_perfil and user_id = p_user;
end;
$$;

revoke execute on function public.le_invitaciones_perfil(uuid),
  public.le_revocar_invitacion(uuid), public.le_retirar_miembro(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.le_invitaciones_perfil(uuid),
  public.le_revocar_invitacion(uuid), public.le_retirar_miembro(uuid, uuid)
  to authenticated;
