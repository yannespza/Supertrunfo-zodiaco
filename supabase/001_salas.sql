-- Eclipse: salas online. As pilhas ficam só no servidor; cada jogador recebe apenas a própria carta do topo.
create table if not exists public.ec_cards (
  n int primary key, tipo text not null, elemento text not null, v int[] not null
);
create table if not exists public.ec_rooms (
  code text primary key check (code ~ '^[A-Z2-9]{5}$'),
  status text not null default 'espera' check (status in ('espera','jogo','fim')),
  modo text not null default 'completa' check (modo in ('completa','rapida')),
  nomes text[] not null,
  tokens uuid[] not null,
  visto timestamptz[] not null,
  vitorias int[] not null default '{0,0}',
  revanche boolean[] not null default '{false,false}',
  pilha0 int[] not null default '{}',
  pilha1 int[] not null default '{}',
  monte int[] not null default '{}',
  vez int not null default 0,
  rodada int not null default 0,
  ultima jsonb,
  fim jsonb,
  prazo timestamptz,
  termina timestamptz,
  versao int not null default 0,
  criado timestamptz not null default now(),
  atualizado timestamptz not null default now()
);
alter table public.ec_cards enable row level security;
alter table public.ec_rooms enable row level security;
revoke all on public.ec_cards, public.ec_rooms from anon, authenticated;

create or replace function public.ec_comparar(x int, y int, k int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.ec_cards; b public.ec_cards; bx int := 0; by_ int := 0; vx int; vy int; w int; t text;
  venc constant jsonb := '{"agua":"fogo","fogo":"ar","ar":"terra","terra":"agua"}';
begin
  select * into a from public.ec_cards where n = x;
  select * into b from public.ec_cards where n = y;
  if venc->>a.elemento = b.elemento then bx := 10; end if;
  if venc->>b.elemento = a.elemento then by_ := 10; end if;
  if k = 4 then vx := a.v[5] - bx; vy := b.v[5] - by_;
  else vx := a.v[k+1] + bx; vy := b.v[k+1] + by_; end if;
  if a.tipo = 'trunfo' then w := case when b.tipo = 'signo' then 1 else 0 end; t := case w when 0 then 'vence' else 'cai' end;
  elsif b.tipo = 'trunfo' then w := case when a.tipo = 'signo' then 0 else 1 end; t := case w when 1 then 'vence' else 'cai' end;
  elsif vx = vy then w := -1;
  elsif k = 4 then w := case when vx < vy then 0 else 1 end;
  else w := case when vx > vy then 0 else 1 end; end if;
  return jsonb_build_object('vencedor', w, 'vx', vx, 'vy', vy, 'bx', bx, 'by', by_, 'trunfo', t);
end $$;

create or replace function public.ec_distribuir(r public.ec_rooms) returns public.ec_rooms
language plpgsql volatile security definer set search_path = '' as $$
declare m int[];
begin
  select array_agg(n order by random()) into m from public.ec_cards;
  r.pilha0 := m[1:30]; r.pilha1 := m[31:60]; r.monte := '{}';
  r.vez := case when random() < 0.5 then 0 else 1 end;
  r.rodada := 1; r.ultima := null; r.fim := null; r.revanche := '{false,false}'; r.status := 'jogo';
  r.prazo := now() + interval '60 seconds';
  r.termina := case when r.modo = 'rapida' then now() + interval '10 minutes' end;
  r.versao := r.versao + 1; r.atualizado := now();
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
    'rivalOnline', coalesce(r.visto[2-s] > now() - interval '20 seconds', false),
    'resta', greatest(0, extract(epoch from r.prazo - now())),
    'restaPartida', case when r.termina is not null then greatest(0, extract(epoch from r.termina - now())) end)
$$;

-- aplica uma jogada na sala já travada
create or replace function public.ec_rodada(r public.ec_rooms, k int, automatica boolean) returns public.ec_rooms
language plpgsql volatile security definer set search_path = '' as $$
declare x int := r.pilha0[1]; y int := r.pilha1[1]; c jsonb; w int; ganho int := 0; antes int := cardinality(r.monte);
begin
  c := public.ec_comparar(x, y, k); w := (c->>'vencedor')::int;
  r.pilha0 := r.pilha0[2:]; r.pilha1 := r.pilha1[2:];
  if w = -1 then r.monte := r.monte || array[x, y];
  else
    ganho := 2 + antes;
    if w = 0 then r.pilha0 := r.pilha0 || array[x, y] || r.monte;
    else r.pilha1 := r.pilha1 || array[y, x] || r.monte; end if;
    r.monte := '{}';
  end if;
  r.ultima := c || jsonb_build_object('rodada', r.rodada, 'k', k, 'quem', r.vez, 'cartas', jsonb_build_array(x, y), 'monteAntes', antes, 'ganho', ganho, 'auto', automatica);
  if w >= 0 then r.vez := w; end if;
  r.rodada := r.rodada + 1;
  if cardinality(r.pilha0) = 0 and cardinality(r.pilha1) = 0 then r.fim := '{"vencedor":-1,"motivo":"empate"}';
  elsif cardinality(r.pilha0) = 0 then r.fim := '{"vencedor":1,"motivo":"cartas"}';
  elsif cardinality(r.pilha1) = 0 then r.fim := '{"vencedor":0,"motivo":"cartas"}'; end if;
  if r.fim is not null then r := public.ec_fechar(r); end if;
  r.prazo := now() + case when r.visto[r.vez+1] < now() - interval '45 seconds' then interval '9 seconds' else interval '50 seconds' end;
  r.versao := r.versao + 1; r.atualizado := now();
  return r;
end $$;

create or replace function public.ec_fechar(r public.ec_rooms) returns public.ec_rooms
language plpgsql volatile security definer set search_path = '' as $$
declare w int := (r.fim->>'vencedor')::int;
begin
  r.status := 'fim';
  if w >= 0 then r.vitorias[w+1] := r.vitorias[w+1] + 1; end if;
  return r;
end $$;

create or replace function public.ec_gravar(r public.ec_rooms) returns void
language sql volatile security definer set search_path = '' as $$
  update public.ec_rooms set status = r.status, nomes = r.nomes, tokens = r.tokens, visto = r.visto, vitorias = r.vitorias,
    revanche = r.revanche, pilha0 = r.pilha0, pilha1 = r.pilha1, monte = r.monte, vez = r.vez, rodada = r.rodada,
    ultima = r.ultima, fim = r.fim, prazo = r.prazo, termina = r.termina, versao = r.versao, atualizado = r.atualizado
  where code = r.code
$$;

create or replace function public.ec_criar(p_nome text, p_modo text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare c text; t uuid := gen_random_uuid(); r public.ec_rooms; i int;
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; nome text := left(btrim(coalesce(p_nome, '')), 16);
begin
  if nome = '' then return '{"erro":"nome"}'; end if;
  delete from public.ec_rooms where atualizado < now() - interval '3 days';
  if (select count(*) from public.ec_rooms) > 5000 then return '{"erro":"lotado"}'; end if;
  for i in 1..12 loop
    select string_agg(substr(letras, 1 + floor(random() * 32)::int, 1), '') into c from generate_series(1, 5);
    insert into public.ec_rooms (code, modo, nomes, tokens, visto)
      values (c, case when p_modo = 'rapida' then 'rapida' else 'completa' end, array[nome, null], array[t, null], array[now(), null])
      on conflict do nothing returning * into r;
    if r.code is not null then return jsonb_build_object('token', t, 'visao', public.ec_visao(r, 0)); end if;
  end loop;
  return '{"erro":"lotado"}';
end $$;

create or replace function public.ec_entrar(p_code text, p_nome text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.ec_rooms; t uuid := gen_random_uuid(); nome text := left(btrim(coalesce(p_nome, '')), 16);
begin
  if nome = '' then return '{"erro":"nome"}'; end if;
  select * into r from public.ec_rooms where code = upper(p_code) for update;
  if r.code is null then return '{"erro":"nao_achou"}'; end if;
  if r.tokens[2] is not null then return '{"erro":"cheia"}'; end if;
  r.nomes[2] := nome; r.tokens[2] := t; r.visto[2] := now();
  r := public.ec_distribuir(r);
  perform public.ec_gravar(r);
  return jsonb_build_object('token', t, 'visao', public.ec_visao(r, 1));
end $$;

create or replace function public.ec_estado(p_code text, p_token uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.ec_rooms; s int;
begin
  select * into r from public.ec_rooms where code = p_code for update;
  if r.code is null then return '{"erro":"nao_achou"}'; end if;
  s := array_position(r.tokens, p_token) - 1;
  if s is null then return '{"erro":"nao_achou"}'; end if;
  r.visto[s+1] := now();
  if r.status = 'jogo' and r.termina is not null and r.termina < now() - interval '1 second' then
    r.fim := jsonb_build_object('motivo', 'tempo', 'vencedor', case when cardinality(r.pilha0) > cardinality(r.pilha1) then 0 when cardinality(r.pilha0) < cardinality(r.pilha1) then 1 else -1 end);
    r := public.ec_fechar(r); r.versao := r.versao + 1; r.atualizado := now();
  elsif r.status = 'jogo' and r.prazo < now() - interval '2 seconds' then
    r := public.ec_rodada(r, floor(random() * 5)::int, true);
  end if;
  perform public.ec_gravar(r);
  return jsonb_build_object('visao', public.ec_visao(r, s));
end $$;

create or replace function public.ec_jogar(p_code text, p_token uuid, p_rodada int, p_k int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.ec_rooms; s int;
begin
  if p_k is null or p_k not between 0 and 4 then return '{"erro":"atributo"}'; end if;
  select * into r from public.ec_rooms where code = p_code for update;
  if r.code is null then return '{"erro":"nao_achou"}'; end if;
  s := array_position(r.tokens, p_token) - 1;
  if s is null then return '{"erro":"nao_achou"}'; end if;
  r.visto[s+1] := now();
  -- jogada repetida ou fora da vez: devolve o estado atual sem mudar nada
  if r.status = 'jogo' and r.vez = s and r.rodada = p_rodada then
    r := public.ec_rodada(r, p_k, false);
  end if;
  perform public.ec_gravar(r);
  return jsonb_build_object('visao', public.ec_visao(r, s));
end $$;

create or replace function public.ec_revanche(p_code text, p_token uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.ec_rooms; s int;
begin
  select * into r from public.ec_rooms where code = p_code for update;
  if r.code is null then return '{"erro":"nao_achou"}'; end if;
  s := array_position(r.tokens, p_token) - 1;
  if s is null then return '{"erro":"nao_achou"}'; end if;
  r.visto[s+1] := now();
  if r.status = 'fim' and r.fim->>'motivo' <> 'saiu' then
    r.revanche[s+1] := true;
    if r.revanche[1] and r.revanche[2] then r := public.ec_distribuir(r); else r.versao := r.versao + 1; end if;
  end if;
  perform public.ec_gravar(r);
  return jsonb_build_object('visao', public.ec_visao(r, s));
end $$;

create or replace function public.ec_sair(p_code text, p_token uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.ec_rooms; s int;
begin
  select * into r from public.ec_rooms where code = p_code for update;
  if r.code is null then return '{"ok":true}'; end if;
  s := array_position(r.tokens, p_token) - 1;
  if s is null then return '{"ok":true}'; end if;
  if r.status = 'espera' then delete from public.ec_rooms where code = r.code; return '{"ok":true}'; end if;
  if r.status = 'jogo' then r.fim := jsonb_build_object('vencedor', 1 - s, 'motivo', 'saiu'); r := public.ec_fechar(r);
  else r.fim := r.fim || '{"motivo":"saiu"}'; end if;
  r.versao := r.versao + 1; r.atualizado := now();
  perform public.ec_gravar(r);
  return '{"ok":true}';
end $$;

-- só as funções de jogo podem ser chamadas pelo app
revoke execute on function public.ec_comparar(int,int,int), public.ec_distribuir(public.ec_rooms), public.ec_visao(public.ec_rooms,int),
  public.ec_rodada(public.ec_rooms,int,boolean), public.ec_fechar(public.ec_rooms), public.ec_gravar(public.ec_rooms) from public, anon, authenticated;
revoke execute on function public.ec_criar(text,text), public.ec_entrar(text,text), public.ec_estado(text,uuid),
  public.ec_jogar(text,uuid,int,int), public.ec_revanche(text,uuid), public.ec_sair(text,uuid) from public;
grant execute on function public.ec_criar(text,text), public.ec_entrar(text,text), public.ec_estado(text,uuid),
  public.ec_jogar(text,uuid,int,int), public.ec_revanche(text,uuid), public.ec_sair(text,uuid) to anon, authenticated;
