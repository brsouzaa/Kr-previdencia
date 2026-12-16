-- Protocolo 93kg · banco da família
-- Rodar uma vez no SQL Editor do projeto Supabase (conta pessoal).
-- Acesso só pelas funções abaixo, com o código da família. A tabela não fica exposta.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.familias (
  id          uuid primary key default gen_random_uuid(),
  code_hash   text unique not null,
  data        jsonb not null default '{}'::jsonb,
  version     bigint not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.familias enable row level security;
revoke all on table public.familias from anon, authenticated;

create or replace function public.fam_hash(p_code text) returns text
language sql immutable
set search_path = public, extensions
as $$ select encode(extensions.digest(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex') $$;

create or replace function public.fam_create(p_code text) returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if length(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) < 10 then
    raise exception 'codigo curto';
  end if;
  insert into public.familias (code_hash) values (public.fam_hash(p_code));
  return jsonb_build_object('version', 0, 'data', '{}'::jsonb);
exception when unique_violation then
  raise exception 'codigo em uso';
end $$;

create or replace function public.fam_get(p_code text) returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare r public.familias;
begin
  select * into r from public.familias where code_hash = public.fam_hash(p_code);
  if not found then raise exception 'codigo invalido'; end if;
  return jsonb_build_object('version', r.version, 'data', r.data, 'updated_at', r.updated_at);
end $$;

create or replace function public.fam_version(p_code text) returns bigint
language plpgsql security definer
set search_path = public, extensions
as $$
declare v bigint;
begin
  select version into v from public.familias where code_hash = public.fam_hash(p_code);
  if not found then raise exception 'codigo invalido'; end if;
  return v;
end $$;

-- Salva só se ninguém salvou antes (versão bate). Se outro aparelho salvou, devolve o estado atual para o app mesclar.
create or replace function public.fam_save(p_code text, p_data jsonb, p_version bigint) returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare v bigint; r public.familias;
begin
  if octet_length(p_data::text) > 4000000 then raise exception 'dados grandes demais'; end if;
  update public.familias
     set data = p_data, version = version + 1, updated_at = now()
   where code_hash = public.fam_hash(p_code) and version = p_version
  returning version into v;
  if found then return jsonb_build_object('ok', true, 'version', v); end if;
  select * into r from public.familias where code_hash = public.fam_hash(p_code);
  if not found then raise exception 'codigo invalido'; end if;
  return jsonb_build_object('ok', false, 'version', r.version, 'data', r.data);
end $$;

revoke all on function public.fam_create(text), public.fam_get(text), public.fam_version(text), public.fam_save(text, jsonb, bigint) from public;
grant execute on function public.fam_create(text), public.fam_get(text), public.fam_version(text), public.fam_save(text, jsonb, bigint) to anon, authenticated;
