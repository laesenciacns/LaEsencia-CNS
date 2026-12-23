-- LaEsencia CNS · migración 005
-- Integra Punto Norte 920 en le_perfiles y sustituye la clave compartida
-- de administración de votaciones por permisos de cuenta del perfil.
--
-- IMPORTANTE:
-- - Idempotente para el alta del perfil.
-- - Crea Punto Norte como perfil NO PUBLICADO.
-- - Conserva intacto punto-norte-920/index.html y todos sus recursos.
-- - NO abre ni cierra la votación, NO borra votos y NO modifica sus resultados.
-- - Deshabilita la antigua RPC basada en clave compartida para clientes.
-- Ejecutar solo después de 001 y 004 y de que existan las tablas pn920_*.

-- Preflight antes de escribir nada: evita crear un perfil a medias si falta
-- la instalación histórica de votaciones o la cuenta propietaria.
do $$
begin
  if to_regclass('public.pn920_best_battle_poll') is null
     or to_regclass('public.pn920_best_battle_votes') is null then
    raise exception 'Faltan las tablas pn920_*; no se ha migrado Punto Norte.';
  end if;
  if not exists (
    select 1 from auth.users where lower(email) = lower('laesencia.cns@gmail.com')
  ) then
    raise exception 'No existe la cuenta propietaria laesencia.cns@gmail.com; no se ha migrado Punto Norte.';
  end if;
  if not exists (select 1 from public.le_tipos_perfil where clave = 'organizacion') then
    raise exception 'Falta el tipo organizacion; ejecuta primero la migración 004.';
  end if;
end;
$$;

do $$
declare
  v_owner uuid;
begin
  select id into v_owner
  from auth.users
  where lower(email) = lower('laesencia.cns@gmail.com')
  order by created_at
  limit 1;

  if v_owner is null then
    raise exception 'No existe la cuenta propietaria laesencia.cns@gmail.com en auth.users. No se ha creado ni modificado ningún perfil.';
  end if;

  if not exists (
    select 1 from public.le_tipos_perfil where clave = 'organizacion'
  ) then
    insert into public.le_tipos_perfil (clave, nombre, habilitado)
    values ('organizacion', 'Perfil de organización', false);
  end if;

  if not exists (
    select 1 from public.le_perfiles
    where datos->>'legacy_key' = 'punto-norte-920'
  ) then
    insert into public.le_perfiles (
      tipo, owner_id, nombre, nombre_artistico, foto_url, portada_url,
      biografia, datos, publicado
    ) values (
      'organizacion',
      v_owner,
      'Punto Norte 920',
      'Punto Norte 920',
      '',
      '',
      'Organización cultural y proyecto de freestyle de Portugalete, Bizkaia.',
      jsonb_build_object(
        'legacy_key', 'punto-norte-920',
        'legacy_path', 'punto-norte-920/index.html',
        'legacy_content_preserved', true,
        'migration_state', 'perfil_creado_con_archivo_legacy_conservado',
        'sede', 'Portugalete, Bizkaia',
        'ambito', 'Local',
        'actividades', jsonb_build_array()
      ),
      false
    );
  end if;
end;
$$;

-- El identificador legacy debe ser único para que futuras ejecuciones no dupliquen
-- el perfil de Punto Norte.
create unique index if not exists le_perfiles_legacy_key_uidx
  on public.le_perfiles ((datos->>'legacy_key'))
  where datos ? 'legacy_key';

-- Estado mínimo para que el HTML histórico pueda aplicar la publicación del perfil
-- sin exponer filas privadas ni depender de una consulta bloqueada por RLS.
create or replace function public.le_estado_perfil_legacy(p_legacy_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare v_id uuid; v_publicado boolean;
begin
  if p_legacy_key <> 'punto-norte-920' then
    return jsonb_build_object('exists', false, 'published', false, 'can_view', false);
  end if;

  select id, publicado into v_id, v_publicado
  from public.le_perfiles
  where datos->>'legacy_key' = p_legacy_key
  limit 1;

  if v_id is null then
    return jsonb_build_object('exists', false, 'published', false, 'can_view', false);
  end if;

  return jsonb_build_object(
    'exists', true,
    'published', v_publicado,
    'can_view', v_publicado or public.le_rol_en_perfil(v_id) is not null
  );
end;
$$;

revoke execute on function public.le_estado_perfil_legacy(text)
  from public, anon, authenticated;
grant execute on function public.le_estado_perfil_legacy(text)
  to anon, authenticated;

-- La antigua función de contraseña deja de estar disponible para anon/authenticated.
-- La función se conserva para compatibilidad interna, pero ningún cliente puede ejecutarla.
do $$
begin
  if to_regprocedure('public.pn920_best_battle_admin(text,text)') is not null then
    execute 'revoke execute on function public.pn920_best_battle_admin(text,text) from public, anon, authenticated';
  end if;
end;
$$;

-- Nuevo control: solo propietario o administrador del perfil Punto Norte.
-- No altera el estado actual al instalarse.
create or replace function public.pn920_best_battle_admin_account(p_action text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_profile uuid;
  v_role text;
  v_status text;
  v_total integer;
  v_results jsonb;
begin
  if auth.uid() is null then raise exception 'no_autenticado'; end if;

  select id into v_profile
  from public.le_perfiles
  where datos->>'legacy_key' = 'punto-norte-920'
  limit 1;

  if v_profile is null then raise exception 'perfil_punto_norte_no_migrado'; end if;

  v_role := public.le_rol_en_perfil(v_profile);
  if v_role is null or v_role not in ('propietario', 'administrador') then
    raise exception 'sin_permiso';
  end if;

  if p_action = 'open' then
    update public.pn920_best_battle_poll set status = 'open' where id = 1;
  elsif p_action = 'close' then
    update public.pn920_best_battle_poll set status = 'closed' where id = 1;
  elsif p_action is null or p_action not in ('state', 'results') then
    raise exception 'invalid_action';
  end if;

  select status into v_status
  from public.pn920_best_battle_poll where id = 1;

  select count(*) into v_total
  from public.pn920_best_battle_votes;

  select jsonb_agg(
    jsonb_build_object(
      'option_index', n,
      'label', case n
        when 1 then 'MR. AARON vs IBAN'
        when 2 then 'SEGRELLES vs NACHO SRK'
        when 3 then 'JUL ELC vs KMBRA'
        when 4 then 'USU vs HYTRA'
        when 5 then 'KEVIN MP vs NQP'
        else 'DEMOR Y MACKRO vs AKAR Y ANDER2K'
      end,
      'votes', coalesce(c.cnt, 0)
    ) order by n
  ) into v_results
  from generate_series(1, 6) n
  left join (
    select option_index, count(*) cnt
    from public.pn920_best_battle_votes
    group by option_index
  ) c on c.option_index = n;

  return jsonb_build_object(
    'status', coalesce(v_status, 'closed'),
    'total_votes', coalesce(v_total, 0),
    'results', coalesce(v_results, '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.pn920_best_battle_admin_account(text)
  from public, anon, authenticated;
grant execute on function public.pn920_best_battle_admin_account(text)
  to authenticated;

-- Comprobación manual de solo lectura:
-- select id, tipo, owner_id, nombre, publicado, datos->>'legacy_path' as legacy_path
-- from public.le_perfiles where datos->>'legacy_key' = 'punto-norte-920';
-- select status from public.pn920_best_battle_poll where id=1;
