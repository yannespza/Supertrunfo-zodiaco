-- Eclipse: segundo baralho (Harry Potter) no online. Aplicar depois de 003_aposta_crescente.sql e, em seguida, cartas.sql.
alter table public.ec_cards add column if not exists baralho text not null default 'zodiaco';
alter table public.ec_rooms add column if not exists baralho text not null default 'zodiaco' check (baralho in ('zodiaco','hp'));

create or replace function public.ec_comparar(x int, y int, k int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.ec_cards; b public.ec_cards; bx int := 0; by_ int := 0; vx int; vy int; w int; t text;
  venc constant jsonb := '{"agua":"fogo","fogo":"ar","ar":"terra","terra":"agua","grif":"sons","sons":"lufa","lufa":"corv","corv":"grif"}';
begin
  select * into a from public.ec_cards where n = x;
  select * into b from public.ec_cards where n = y;
  if venc->>a.elemento = b.elemento then bx := 10; end if;
  if venc->>b.elemento = a.elemento then by_ := 10; end if;
  if k = 4 then vx := a.v[5] - bx; vy := b.v[5] - by_;
  else vx := a.v[k+1] + bx; vy := b.v[k+1] + by_; end if;
  if a.tipo = 'trunfo' then w := case when b.tipo in ('signo','algoz') then 1 else 0 end; t := case w when 0 then 'vence' else 'cai' end;
  elsif b.tipo = 'trunfo' then w := case when a.tipo in ('signo','algoz') then 0 else 1 end; t := case w when 1 then 'vence' else 'cai' end;
  elsif vx = vy then w := -1;
  elsif k = 4 then w := case when vx < vy then 0 else 1 end;
  else w := case when vx > vy then 0 else 1 end; end if;
  return jsonb_build_object('vencedor', w, 'vx', vx, 'vy', vy, 'bx', bx, 'by', by_, 'trunfo', t);
end $$;

create or replace function public.ec_distribuir(r public.ec_rooms) returns public.ec_rooms
language plpgsql volatile security definer set search_path = '' as $$
declare m int[];
begin
  select array_agg(n order by random()) into m from public.ec_cards where baralho = r.baralho;
  r.pilha0 := m[1:30]; r.pilha1 := m[31:60]; r.monte := '{}';
  r.vez := case when random() < 0.5 then 0 else 1 end;
  r.rodada := 1; r.ultima := null; r.fim := null; r.revanche := '{false,false}'; r.status := 'jogo';
  r.prazo := now() + interval '60 seconds';
  r.termina := null;
  r.versao := r.versao + 1; r.atualizado := now();
  return r;
end $$;

create or replace function public.ec_visao(r public.ec_rooms, s int) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', r.code, 'status', r.status, 'modo', r.modo, 'baralho', r.baralho, 'lugar', s, 'versao', r.versao, 'rodada', r.rodada,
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

drop function if exists public.ec_criar(text, text, uuid);
create or replace function public.ec_criar(p_nome text, p_modo text, p_jogador uuid default null, p_baralho text default 'zodiaco') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare c text; t uuid := gen_random_uuid(); r public.ec_rooms; i int;
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; nome text := left(btrim(coalesce(p_nome, '')), 16);
begin
  if nome = '' then return '{"erro":"nome"}'; end if;
  delete from public.ec_rooms where atualizado < now() - interval '3 days';
  if (select count(*) from public.ec_rooms) > 5000 then return '{"erro":"lotado"}'; end if;
  for i in 1..12 loop
    select string_agg(substr(letras, 1 + floor(random() * 32)::int, 1), '') into c from generate_series(1, 5);
    insert into public.ec_rooms (code, modo, baralho, nomes, tokens, visto, jogadores)
      values (c, case when p_modo = 'rapida' then 'rapida' else 'completa' end, case when p_baralho = 'hp' then 'hp' else 'zodiaco' end, array[nome, null], array[t, null], array[now(), null], array[p_jogador, null])
      on conflict do nothing returning * into r;
    if r.code is not null then return jsonb_build_object('token', t, 'visao', public.ec_visao(r, 0)); end if;
  end loop;
  return '{"erro":"lotado"}';
end $$;
revoke execute on function public.ec_criar(text,text,uuid,text) from public;
grant execute on function public.ec_criar(text,text,uuid,text) to anon, authenticated;
