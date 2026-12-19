-- XROTA · banco de dados (Supabase / PostgreSQL + PostGIS)
-- Rodar uma vez no SQL Editor do projeto Supabase.
-- Desenvolvimento · X DIGITAL · Inteligência Digital

create extension if not exists postgis;
create extension if not exists pgcrypto;

-- ============ usuários ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text,
  telefone text,
  role text not null default 'motorista' check (role in ('motorista','admin')),
  plano text not null default 'gratuito' check (plano in ('gratuito','premium','profissional')),
  ativo boolean not null default true,
  ultimo_acesso timestamptz,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and ativo);
$$;

create or replace function public.usuario_ativo() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select ativo from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, telefone)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)), new.raw_user_meta_data->>'telefone')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- o motorista só altera nome, telefone e último acesso; papel, plano e bloqueio só o admin
revoke update on public.profiles from authenticated;
grant update (nome, telefone, ultimo_acesso) on public.profiles to authenticated;

create or replace function public.admin_set_usuario(uid uuid, novo_role text, novo_plano text, novo_ativo boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'somente administrador'; end if;
  update public.profiles set role = coalesce(novo_role, role), plano = coalesce(novo_plano, plano), ativo = coalesce(novo_ativo, ativo) where id = uid;
end $$;

-- ============ veículos ============
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null,
  tipo text not null check (tipo in ('carro','suv','picape','moto','motoneta','caminhao','trucado','carreta','bitrem','rodotrem','prancha','onibus','agricola','construcao','especial')),
  marca text, modelo text, ano text, placa text,
  altura_m numeric(4,2) not null check (altura_m > 0),
  largura_m numeric(4,2) not null check (largura_m > 0),
  comprimento_m numeric(5,2) not null check (comprimento_m > 0),
  peso_t numeric(6,2) not null check (peso_t > 0),
  eixos smallint not null check (eixos between 2 and 20),
  peso_eixo_t numeric(5,2),
  consumo_kml numeric(5,2),
  combustivel text,
  vel_max smallint,
  carga_perigosa boolean not null default false,
  restricao text,
  extra jsonb,               -- prancha: máquina, piso, alturas, pesos
  created_at timestamptz not null default now()
);
create index if not exists vehicles_user_idx on public.vehicles(user_id);

-- ============ ocorrências da comunidade ============
create table if not exists public.report_types (
  id text primary key,
  nome text not null,
  validade_horas int not null check (validade_horas > 0),
  icone text, cor text,
  ativo boolean not null default true,
  ordem int not null default 0
);
insert into public.report_types (id, nome, validade_horas, icone, cor, ordem) values
  ('acidente','Acidente',6,'crash','#ff2a2a',1),
  ('buraco','Buracos',720,'hole','#f97316',2),
  ('interditada','Estrada interditada',24,'block','#ff2a2a',3),
  ('terra','Estrada de terra',8760,'road','#facc15',4),
  ('atolamento','Atolamento',24,'mud','#b45309',5),
  ('ponte','Ponte danificada',720,'bridge','#ff2a2a',6),
  ('obra','Obra na pista',360,'cone','#f97316',7),
  ('fiscalizacao','Fiscalização',4,'shield','#60a5fa',8),
  ('transito','Trânsito intenso',2,'jam','#e879f9',9),
  ('alagamento','Alagamento',24,'water','#38bdf8',10)
on conflict (id) do nothing;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  tipo text not null references public.report_types(id),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  geom geography(point, 4326) generated always as (st_setsrid(st_makepoint(lon, lat), 4326)::geography) stored,
  descricao text check (char_length(descricao) <= 280),
  status text not null default 'ativo' check (status in ('ativo','resolvido','removido')),
  confirmacoes int not null default 0,
  negacoes int not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()
);
create index if not exists reports_geom_idx on public.reports using gist(geom);
create index if not exists reports_ativos_idx on public.reports(status, expires_at);

-- validade definida pelo servidor, conforme o tipo (o aparelho não escolhe)
create or replace function public.reports_validade() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.expires_at := now() + make_interval(hours => (select validade_horas from public.report_types where id = new.tipo));
  new.status := 'ativo'; new.confirmacoes := 0; new.negacoes := 0; new.user_id := auth.uid();
  return new;
end $$;
drop trigger if exists trg_reports_validade on public.reports;
create trigger trg_reports_validade before insert on public.reports for each row execute function public.reports_validade();

create table if not exists public.report_votes (
  report_id uuid not null references public.reports(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  voto smallint not null check (voto in (1,-1)),
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);

-- confirmação renova a validade; 3 "não está mais" acima das confirmações encerram o relato
create or replace function public.report_votes_aplicar() returns trigger
language plpgsql security definer set search_path = public as $$
declare rid uuid := coalesce(new.report_id, old.report_id); h int;
begin
  update public.reports r set
    confirmacoes = (select count(*) from public.report_votes v where v.report_id = rid and v.voto = 1),
    negacoes     = (select count(*) from public.report_votes v where v.report_id = rid and v.voto = -1)
  where r.id = rid;
  if tg_op <> 'DELETE' and new.voto = 1 then
    select t.validade_horas into h from public.reports r join public.report_types t on t.id = r.tipo where r.id = rid;
    update public.reports set expires_at = greatest(expires_at, now() + make_interval(hours => greatest(1, h / 2))) where id = rid and status = 'ativo';
  end if;
  update public.reports set status = 'resolvido' where id = rid and status = 'ativo' and negacoes >= 3 and negacoes > confirmacoes;
  return null;
end $$;
drop trigger if exists trg_report_votes on public.report_votes;
create trigger trg_report_votes after insert or update or delete on public.report_votes for each row execute function public.report_votes_aplicar();

-- ocorrências ativas numa área (para quando houver muitos relatos no país)
create or replace function public.ocorrencias_na_area(sul double precision, oeste double precision, norte double precision, leste double precision)
returns setof public.reports language sql stable as $$
  select * from public.reports
  where status = 'ativo' and expires_at > now()
    and geom && st_makeenvelope(oeste, sul, leste, norte, 4326)::geography
  order by created_at desc limit 5000;
$$;

-- ============ viagens ============
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  origem_nome text, destino_nome text,
  origem_lat double precision, origem_lon double precision, destino_lat double precision, destino_lon double precision,
  destino_geom geography(point, 4326) generated always as (case when destino_lat is null then null else st_setsrid(st_makepoint(destino_lon, destino_lat), 4326)::geography end) stored,
  km_planejado numeric(8,1), km_percorrido numeric(8,1), duracao_s int,
  modo text, veiculo_tipo text, uf text, cidade text,
  concluida boolean not null default false,
  iniciada_em timestamptz not null default now()
);
create index if not exists trips_user_idx on public.trips(user_id, iniciada_em desc);

-- ============ configurações do app ============
create table if not exists public.app_settings (
  chave text primary key,
  valor jsonb,
  atualizado_em timestamptz not null default now()
);
insert into public.app_settings (chave, valor) values ('aviso_global', '{"texto": ""}') on conflict do nothing;

-- ============ segurança (RLS) ============
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.report_types enable row level security;
alter table public.reports enable row level security;
alter table public.report_votes enable row level security;
alter table public.trips enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists "perfil: ver o próprio ou admin" on public.profiles;
create policy "perfil: ver o próprio ou admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "perfil: editar o próprio" on public.profiles;
create policy "perfil: editar o próprio" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "veículos: dono" on public.vehicles;
create policy "veículos: dono" on public.vehicles for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "veículos: admin lê" on public.vehicles;
create policy "veículos: admin lê" on public.vehicles for select using (public.is_admin());

drop policy if exists "tipos: todos leem" on public.report_types;
create policy "tipos: todos leem" on public.report_types for select using (true);
drop policy if exists "tipos: admin altera" on public.report_types;
create policy "tipos: admin altera" on public.report_types for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ocorrências: todos leem" on public.reports;
create policy "ocorrências: todos leem" on public.reports for select using (true);
drop policy if exists "ocorrências: motorista ativo cria" on public.reports;
create policy "ocorrências: motorista ativo cria" on public.reports for insert to authenticated with check (public.usuario_ativo());
drop policy if exists "ocorrências: admin altera" on public.reports;
create policy "ocorrências: admin altera" on public.reports for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "ocorrências: admin ou autor apaga" on public.reports;
create policy "ocorrências: admin ou autor apaga" on public.reports for delete using (public.is_admin() or user_id = auth.uid());

drop policy if exists "votos: os próprios" on public.report_votes;
create policy "votos: os próprios" on public.report_votes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.usuario_ativo());

drop policy if exists "viagens: dono" on public.trips;
create policy "viagens: dono" on public.trips for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "viagens: admin lê" on public.trips;
create policy "viagens: admin lê" on public.trips for select using (public.is_admin());

drop policy if exists "config: todos leem" on public.app_settings;
create policy "config: todos leem" on public.app_settings for select using (true);
drop policy if exists "config: admin altera" on public.app_settings;
create policy "config: admin altera" on public.app_settings for all using (public.is_admin()) with check (public.is_admin());

-- ============ indicadores do painel ============
create or replace function public.admin_indicadores(dias int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'somente administrador'; end if;
  select jsonb_build_object(
    'usuarios', (select count(*) from profiles),
    'usuarios_ativos', (select count(*) from profiles where ultimo_acesso > now() - make_interval(days => dias)),
    'usuarios_novos', (select count(*) from profiles where created_at > now() - make_interval(days => dias)),
    'veiculos', (select count(*) from vehicles),
    'rotas', (select count(*) from trips),
    'rotas_periodo', (select count(*) from trips where iniciada_em > now() - make_interval(days => dias)),
    'km', (select coalesce(sum(km_percorrido), 0) from trips),
    'km_periodo', (select coalesce(sum(km_percorrido), 0) from trips where iniciada_em > now() - make_interval(days => dias)),
    'ocorrencias', (select count(*) from reports),
    'ocorrencias_ativas', (select count(*) from reports where status = 'ativo' and expires_at > now()),
    'regioes', coalesce((select jsonb_agg(x) from (select coalesce(nullif(uf, ''), 'Não identificado') as uf, count(*) as rotas, round(sum(coalesce(km_percorrido, 0))) as km from trips group by 1 order by 2 desc limit 12) x), '[]'),
    'cidades', coalesce((select jsonb_agg(x) from (select cidade, uf, count(*) as rotas from trips where cidade is not null and cidade <> '' group by 1, 2 order by 3 desc limit 12) x), '[]'),
    'veiculos_tipo', coalesce((select jsonb_agg(x) from (select tipo, count(*) as n from vehicles group by 1 order by 2 desc) x), '[]'),
    'ocorrencias_tipo', coalesce((select jsonb_agg(x) from (select tipo, count(*) as n from reports where created_at > now() - make_interval(days => dias) group by 1 order by 2 desc) x), '[]'),
    'planos', coalesce((select jsonb_agg(x) from (select plano, count(*) as n from profiles group by 1) x), '[]'),
    'por_dia', coalesce((select jsonb_agg(x order by dia) from (
        select d::date as dia,
          (select count(*) from trips t where t.iniciada_em::date = d::date) as rotas,
          (select coalesce(round(sum(km_percorrido)), 0) from trips t where t.iniciada_em::date = d::date) as km,
          (select count(*) from reports o where o.created_at::date = d::date) as ocorrencias,
          (select count(*) from profiles p where p.created_at::date = d::date) as cadastros
        from generate_series(now() - make_interval(days => dias - 1), now(), interval '1 day') d) x), '[]')
  ) into r;
  return r;
end $$;

-- ============ tempo real ============
do $$ begin
  alter publication supabase_realtime add table public.reports;
exception when others then null; end $$;

-- Para tornar alguém administrador (rodar depois que a pessoa criar a conta no app):
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'EMAIL_DO_ADMIN');
