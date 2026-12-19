-- LA MEJOR BATALLA · Punto Norte 920
-- Ejecuta este archivo UNA SOLA VEZ en Supabase > SQL Editor.
-- Acceso de administración configurado: usuario visible "admin" y clave "12345678".

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.pn920_best_battle_poll (
  id integer primary key check (id = 1),
  status text not null default 'closed' check (status in ('closed','open')),
  created_at timestamptz not null default now()
);
insert into public.pn920_best_battle_poll(id,status) values (1,'closed') on conflict (id) do nothing;

create table if not exists public.pn920_best_battle_votes (
  id bigint generated always as identity primary key,
  voter_hash text not null unique,
  option_index integer not null check (option_index between 1 and 6),
  created_at timestamptz not null default now()
);

create table if not exists public.pn920_best_battle_admin_config (
  id integer primary key check (id = 1),
  key_hash text not null
);
insert into public.pn920_best_battle_admin_config(id,key_hash)
values (1, encode(extensions.digest('12345678', 'sha256'),'hex'))
on conflict (id) do update set key_hash=excluded.key_hash;

alter table public.pn920_best_battle_poll enable row level security;
alter table public.pn920_best_battle_votes enable row level security;
alter table public.pn920_best_battle_admin_config enable row level security;
revoke all on public.pn920_best_battle_poll, public.pn920_best_battle_votes, public.pn920_best_battle_admin_config from anon, authenticated;

create or replace function public.pn920_best_battle_state(p_voter_id text)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare v_status text; v_hash text;
begin
  select status into v_status from public.pn920_best_battle_poll where id=1;
  v_hash := encode(extensions.digest(coalesce(p_voter_id,''), 'sha256'),'hex');
  return jsonb_build_object('status',coalesce(v_status,'closed'),'already_voted',exists(select 1 from public.pn920_best_battle_votes where voter_hash=v_hash));
end; $$;

create or replace function public.pn920_best_battle_vote(p_voter_id text,p_option integer)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare v_status text; v_hash text;
begin
  if p_voter_id is null or length(p_voter_id)<20 or length(p_voter_id)>100 then
    raise exception 'invalid_voter';
  end if;
  if p_option is null or p_option<1 or p_option>6 then raise exception 'invalid_option'; end if;
  select status into v_status from public.pn920_best_battle_poll where id=1;
  if v_status is distinct from 'open' then raise exception 'voting_closed'; end if;
  v_hash := encode(extensions.digest(p_voter_id, 'sha256'),'hex');
  begin
    insert into public.pn920_best_battle_votes(voter_hash,option_index) values(v_hash,p_option);
  exception when unique_violation then
    return jsonb_build_object('ok',false,'error','already_voted');
  end;
  return jsonb_build_object('ok',true);
end; $$;

create or replace function public.pn920_best_battle_admin(p_admin_key text,p_action text)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare v_hash text; v_status text; v_total integer; v_results jsonb;
begin
  select key_hash into v_hash from public.pn920_best_battle_admin_config where id=1;
  if v_hash is null or encode(extensions.digest(coalesce(p_admin_key,''), 'sha256'),'hex') <> v_hash then
    raise exception 'invalid_admin_key';
  end if;
  if p_action='open' then update public.pn920_best_battle_poll set status='open' where id=1;
  elsif p_action='close' then update public.pn920_best_battle_poll set status='closed' where id=1;
  elsif p_action not in ('state','results') then raise exception 'invalid_action'; end if;
  select status into v_status from public.pn920_best_battle_poll where id=1;
  select count(*) into v_total from public.pn920_best_battle_votes;
  select jsonb_agg(jsonb_build_object('option_index',n,'label',case n
    when 1 then 'MR. AARON vs IBAN' when 2 then 'SEGRELLES vs NACHO SRK'
    when 3 then 'JUL ELC vs KMBRA' when 4 then 'USU vs HYTRA'
    when 5 then 'KEVIN MP vs NQP' else 'DEMOR Y MACKRO vs AKAR Y ANDER2K' end,
    'votes',coalesce(c.cnt,0)) order by n) into v_results
  from generate_series(1,6) n left join (select option_index,count(*) cnt from public.pn920_best_battle_votes group by option_index) c on c.option_index=n;
  return jsonb_build_object('status',v_status,'total_votes',v_total,'results',coalesce(v_results,'[]'::jsonb));
end; $$;

grant execute on function public.pn920_best_battle_state(text) to anon, authenticated;
grant execute on function public.pn920_best_battle_vote(text,integer) to anon, authenticated;
grant execute on function public.pn920_best_battle_admin(text,text) to anon, authenticated;

-- La votación empieza cerrada. Para reiniciar manualmente el recuento desde SQL:
-- delete from public.pn920_best_battle_votes;
-- update public.pn920_best_battle_poll set status='closed' where id=1;
