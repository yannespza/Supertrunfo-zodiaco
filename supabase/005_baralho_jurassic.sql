-- Eclipse: baralho Jurassic no online. Aplicar depois de 004_baralho_hp.sql e, em seguida, cartas.sql.
-- A partir daqui a vantagem fica na própria carta (coluna vence) e qualquer baralho com 60 cartas em ec_cards vale:
-- para acrescentar outro, basta inserir as cartas.
alter table public.ec_cards add column if not exists vence text;
update public.ec_cards set vence = ('{"agua":"fogo","fogo":"ar","ar":"terra","terra":"agua","grif":"sons","sons":"lufa","lufa":"corv","corv":"grif"}'::jsonb)->>elemento;
alter table public.ec_rooms drop constraint if exists ec_rooms_baralho_check;

create or replace function public.ec_comparar(x int, y int, k int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.ec_cards; b public.ec_cards; bx int := 0; by_ int := 0; vx int; vy int; w int; t text;
begin
  select * into a from public.ec_cards where n = x;
  select * into b from public.ec_cards where n = y;
  if a.vence = b.elemento then bx := 10; end if;
  if b.vence = a.elemento then by_ := 10; end if;
  if k = 4 then vx := a.v[5] - bx; vy := b.v[5] - by_;
  else vx := a.v[k+1] + bx; vy := b.v[k+1] + by_; end if;
  if a.tipo = 'trunfo' then w := case when b.tipo in ('signo','algoz') then 1 else 0 end; t := case w when 0 then 'vence' else 'cai' end;
  elsif b.tipo = 'trunfo' then w := case when a.tipo in ('signo','algoz') then 0 else 1 end; t := case w when 1 then 'vence' else 'cai' end;
  elsif vx = vy then w := -1;
  elsif k = 4 then w := case when vx < vy then 0 else 1 end;
  else w := case when vx > vy then 0 else 1 end; end if;
  return jsonb_build_object('vencedor', w, 'vx', vx, 'vy', vy, 'bx', bx, 'by', by_, 'trunfo', t);
end $$;

create or replace function public.ec_criar(p_nome text, p_modo text, p_jogador uuid default null, p_baralho text default 'zodiaco') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare c text; t uuid := gen_random_uuid(); r public.ec_rooms; i int;
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; nome text := left(btrim(coalesce(p_nome, '')), 16);
begin
  if nome = '' then return '{"erro":"nome"}'; end if;
  if (select count(*) from public.ec_cards where baralho = p_baralho) <> 60 then return '{"erro":"baralho"}'; end if;
  delete from public.ec_rooms where atualizado < now() - interval '3 days';
  if (select count(*) from public.ec_rooms) > 5000 then return '{"erro":"lotado"}'; end if;
  for i in 1..12 loop
    select string_agg(substr(letras, 1 + floor(random() * 32)::int, 1), '') into c from generate_series(1, 5);
    insert into public.ec_rooms (code, modo, baralho, nomes, tokens, visto, jogadores)
      values (c, case when p_modo = 'rapida' then 'rapida' else 'completa' end, p_baralho, array[nome, null], array[t, null], array[now(), null], array[p_jogador, null])
      on conflict do nothing returning * into r;
    if r.code is not null then return jsonb_build_object('token', t, 'visao', public.ec_visao(r, 0)); end if;
  end loop;
  return '{"erro":"lotado"}';
end $$;
