-- Eclipse: ranking de jogadores e reações rápidas no modo online. Aplicar depois de 001_salas.sql.
create table if not exists public.ec_ranking (
  id uuid primary key,
  nome text not null,
  pontos int not null default 0,
  vitorias int not null default 0,
  derrotas int not null default 0,
  v_online int not null default 0,
  v_bot int not null default 0,
  seq int not null default 0,
  melhor_seq int not null default 0,
  bot_dia date,
  bot_hoje int not null default 0,
  criado timestamptz not null default now(),
  atualizado timestamptz not null default now()
);
alter table public.ec_ranking enable row level security;
revoke all on public.ec_ranking from anon, authenticated;

alter table public.ec_rooms
  add column if not exists jogadores uuid[] not null default '{NULL,NULL}',
  add column if not exists reac int[] not null default '{0,0}',
  add column if not exists reac_n int[] not null default '{0,0}';

create or replace function public.ec_pontuar(p_id uuid, p_nome text, p_pontos int, p_venceu boolean, p_online boolean) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.ec_ranking as k (id, nome, pontos, vitorias, derrotas, v_online, v_bot, seq, melhor_seq)
  values (p_id, p_nome, p_pontos, p_venceu::int, (not p_venceu)::int, (p_venceu and p_online)::int, (p_venceu and not p_online)::int, p_venceu::int, p_venceu::int)
  on conflict (id) do update set nome = excluded.nome, pontos = k.pontos + excluded.pontos,
    vitorias = k.vitorias + excluded.vitorias, derrotas = k.derrotas + excluded.derrotas,
    v_online = k.v_online + excluded.v_online, v_bot = k.v_bot + excluded.v_bot,
    seq = case when p_venceu then k.seq + 1 else 0 end,
    melhor_seq = greatest(k.melhor_seq, case when p_venceu then k.seq + 1 else 0 end), atualizado = now()
$$;

-- fim de partida online: vale 5 pontos se teve pelo menos 5 rodadas e são dois aparelhos diferentes
create or replace function public.ec_fechar(r public.ec_rooms) returns public.ec_rooms
language plpgsql volatile security definer set search_path = '' as $$
declare w int := (r.fim->>'vencedor')::int;
begin
  r.status := 'fim';
  if w >= 0 then
    r.vitorias[w+1] := r.vitorias[w+1] + 1;
    if r.rodada >= 6 and r.jogadores[1] is not null and r.jogadores[2] is not null and r.jogadores[1] <> r.jogadores[2] then
      perform public.ec_pontuar(r.jogadores[w+1], r.nomes[w+1], 5, true, true);
      perform public.ec_pontuar(r.jogadores[2-w], r.nomes[2-w], 0, false, true);
    end if;
  end if;
  return r;
end $$;

create or replace function public.ec_visao(r public.ec_rooms, s int) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', r.code, 'status', r.status, 'modo', r.modo, 'lugar', s, 'versao', r.versao, 'rodada', r.rodada,
    'eu', r.nomes[s+1], 'rival', r.nomes[2-s],
    'n', case s when 0 then cardinality(r.pilha0) else cardinality(r.pilha1) end,
    'nRival', case s when 0 then cardinality(r.pilha1) else cardinality(r.pilha0) end,
    'carta', case s when 0 then r.pilha0[1] else r.pilha1[1] end,
    'monte', cardinality(r.monte), 'minhaVez', r.vez = s, 'ultima', r.ultima, 'fim', r.fim,
    'vitorias', jsonb_build_array(r.vitorias[s+1], r.vitorias[2-s]),
    'revanche', jsonb_build_array(r.revanche[s+1], r.revanche[2-s]),
    'reacao', jsonb_build_array(r.reac[2-s], r.reac_n[2-s]),
    'rivalOnline', coalesce(r.visto[2-s] > now() - interval '20 seconds', false),
    'resta', greatest(0, extract(epoch from r.prazo - now())),
    'restaPartida', case when r.termina is not null then greatest(0, extract(epoch from r.termina - now())) end)
$$;

create or replace function public.ec_gravar(r public.ec_rooms) returns void
language sql volatile security definer set search_path = '' as $$
  update public.ec_rooms set status = r.status, nomes = r.nomes, tokens = r.tokens, visto = r.visto, vitorias = r.vitorias,
    revanche = r.revanche, pilha0 = r.pilha0, pilha1 = r.pilha1, monte = r.monte, vez = r.vez, rodada = r.rodada,
    ultima = r.ultima, fim = r.fim, prazo = r.prazo, termina = r.termina, versao = r.versao, atualizado = r.atualizado,
    jogadores = r.jogadores, reac = r.reac, reac_n = r.reac_n
  where code = r.code
$$;

drop function if exists public.ec_criar(text, text);
create or replace function public.ec_criar(p_nome text, p_modo text, p_jogador uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare c text; t uuid := gen_random_uuid(); r public.ec_rooms; i int;
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; nome text := left(btrim(coalesce(p_nome, '')), 16);
begin
  if nome = '' then return '{"erro":"nome"}'; end if;
  delete from public.ec_rooms where atualizado < now() - interval '3 days';
  if (select count(*) from public.ec_rooms) > 5000 then return '{"erro":"lotado"}'; end if;
  for i in 1..12 loop
    select string_agg(substr(letras, 1 + floor(random() * 32)::int, 1), '') into c from generate_series(1, 5);
    insert into public.ec_rooms (code, modo, nomes, tokens, visto, jogadores)
      values (c, case when p_modo = 'rapida' then 'rapida' else 'completa' end, array[nome, null], array[t, null], array[now(), null], array[p_jogador, null])
      on conflict do nothing returning * into r;
    if r.code is not null then return jsonb_build_object('token', t, 'visao', public.ec_visao(r, 0)); end if;
  end loop;
  return '{"erro":"lotado"}';
end $$;

drop function if exists public.ec_entrar(text, text);
create or replace function public.ec_entrar(p_code text, p_nome text, p_jogador uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.ec_rooms; t uuid := gen_random_uuid(); nome text := left(btrim(coalesce(p_nome, '')), 16);
begin
  if nome = '' then return '{"erro":"nome"}'; end if;
  select * into r from public.ec_rooms where code = upper(p_code) for update;
  if r.code is null then return '{"erro":"nao_achou"}'; end if;
  if r.tokens[2] is not null then return '{"erro":"cheia"}'; end if;
  r.nomes[2] := nome; r.tokens[2] := t; r.visto[2] := now(); r.jogadores[2] := p_jogador;
  r := public.ec_distribuir(r);
  perform public.ec_gravar(r);
  return jsonb_build_object('token', t, 'visao', public.ec_visao(r, 1));
end $$;

create or replace function public.ec_reagir(p_code text, p_token uuid, p_r int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.ec_rooms; s int;
begin
  if p_r is null or p_r not between 1 and 6 then return '{"erro":"dados"}'; end if;
  select * into r from public.ec_rooms where code = p_code for update;
  if r.code is null then return '{"erro":"nao_achou"}'; end if;
  s := array_position(r.tokens, p_token) - 1;
  if s is null then return '{"erro":"nao_achou"}'; end if;
  r.visto[s+1] := now(); r.reac[s+1] := p_r; r.reac_n[s+1] := r.reac_n[s+1] + 1;
  perform public.ec_gravar(r);
  return jsonb_build_object('visao', public.ec_visao(r, s));
end $$;

-- resultado contra o bot, enviado pelo aparelho: 1, 2 ou 3 pontos por vitória, até 80 partidas por dia
create or replace function public.ec_bot(p_jogador uuid, p_nome text, p_nivel text, p_venceu boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_nome text := left(btrim(coalesce(p_nome, '')), 16); j public.ec_ranking; pts int;
begin
  pts := case p_nivel when 'facil' then 1 when 'medio' then 2 when 'dificil' then 3 end;
  if p_jogador is null or v_nome = '' or p_venceu is null or pts is null then return '{"erro":"dados"}'; end if;
  select * into j from public.ec_ranking where id = p_jogador for update;
  if j.id is not null and j.bot_dia = current_date and j.bot_hoje >= 80 then return '{"ok":true,"limite":true}'; end if;
  if j.id is null and (select count(*) from public.ec_ranking) > 20000 then return '{"erro":"lotado"}'; end if;
  perform public.ec_pontuar(p_jogador, v_nome, case when p_venceu then pts else 0 end, p_venceu, false);
  update public.ec_ranking set bot_hoje = case when bot_dia = current_date then bot_hoje + 1 else 1 end, bot_dia = current_date where id = p_jogador;
  return '{"ok":true}';
end $$;

create or replace function public.ec_ranking_top(p_jogador uuid default null, p_nome text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_nome text := left(btrim(coalesce(p_nome, '')), 16); res jsonb;
begin
  if p_jogador is not null and v_nome <> '' then update public.ec_ranking set nome = v_nome where id = p_jogador and nome <> v_nome; end if;
  with t as (select k.*, row_number() over (order by k.pontos desc, k.vitorias desc, k.atualizado) as pos from public.ec_ranking k)
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object('pos', t.pos, 'nome', t.nome, 'pontos', t.pontos, 'vitorias', t.vitorias, 'derrotas', t.derrotas, 'eu', coalesce(t.id = p_jogador, false)) order by t.pos) from t where t.pos <= 50), '[]'::jsonb),
    'eu', (select jsonb_build_object('pos', t.pos, 'nome', t.nome, 'pontos', t.pontos, 'vitorias', t.vitorias, 'derrotas', t.derrotas, 'online', t.v_online, 'bot', t.v_bot, 'seq', t.melhor_seq) from t where t.id = p_jogador)) into res;
  return res;
end $$;

revoke execute on function public.ec_pontuar(uuid,text,int,boolean,boolean), public.ec_fechar(public.ec_rooms), public.ec_visao(public.ec_rooms,int), public.ec_gravar(public.ec_rooms) from public, anon, authenticated;
revoke execute on function public.ec_criar(text,text,uuid), public.ec_entrar(text,text,uuid), public.ec_reagir(text,uuid,int), public.ec_bot(uuid,text,text,boolean), public.ec_ranking_top(uuid,text) from public;
grant execute on function public.ec_criar(text,text,uuid), public.ec_entrar(text,text,uuid), public.ec_reagir(text,uuid,int), public.ec_bot(uuid,text,text,boolean), public.ec_ranking_top(uuid,text) to anon, authenticated;
