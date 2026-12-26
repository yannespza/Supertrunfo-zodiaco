-- Eclipse: aposta crescente no online. Aplicar depois de 002_ranking_reacoes.sql.
-- Normal ('completa'): o vencedor pega 1 carta do rival; depois de 20, 40 e 60 rodadas, pega 2, 3 e 4. Rápida: 10, 20 e 30.
create or replace function public.ec_rodada(r public.ec_rooms, k int, automatica boolean) returns public.ec_rooms
language plpgsql volatile security definer set search_path = '' as $$
declare x int := r.pilha0[1]; y int := r.pilha1[1]; c jsonb; w int; ganho int := 0; antes int := cardinality(r.monte);
  q int := least(4, 1 + (r.rodada - 1) / case r.modo when 'rapida' then 10 else 20 end); t int;
begin
  c := public.ec_comparar(x, y, k); w := (c->>'vencedor')::int;
  if w = -1 then
    r.monte := r.monte || r.pilha0[1:q] || r.pilha1[1:q];
    r.pilha0 := r.pilha0[q+1:]; r.pilha1 := r.pilha1[q+1:];
  elsif w = 0 then
    t := least(q, cardinality(r.pilha1)); ganho := t + antes;
    r.pilha0 := r.pilha0[2:] || array[x] || r.pilha1[1:q] || r.monte; r.pilha1 := r.pilha1[q+1:]; r.monte := '{}';
  else
    t := least(q, cardinality(r.pilha0)); ganho := t + antes;
    r.pilha1 := r.pilha1[2:] || array[y] || r.pilha0[1:q] || r.monte; r.pilha0 := r.pilha0[q+1:]; r.monte := '{}';
  end if;
  r.ultima := c || jsonb_build_object('rodada', r.rodada, 'k', k, 'quem', r.vez, 'cartas', jsonb_build_array(x, y), 'monteAntes', antes, 'monteDepois', cardinality(r.monte), 'ganho', ganho, 'valor', q, 'auto', automatica);
  if w >= 0 then r.vez := w; end if;
  r.rodada := r.rodada + 1;
  if cardinality(r.pilha0) = 0 and cardinality(r.pilha1) = 0 then r.fim := '{"vencedor":-1,"motivo":"empate"}';
  elsif cardinality(r.pilha0) = 0 then r.fim := '{"vencedor":1,"motivo":"cartas"}'; r.pilha1 := r.pilha1 || r.monte; r.monte := '{}';
  elsif cardinality(r.pilha1) = 0 then r.fim := '{"vencedor":0,"motivo":"cartas"}'; r.pilha0 := r.pilha0 || r.monte; r.monte := '{}'; end if;
  if r.fim is not null then r := public.ec_fechar(r); end if;
  r.prazo := now() + case when r.visto[r.vez+1] < now() - interval '45 seconds' then interval '9 seconds' else interval '50 seconds' end;
  r.versao := r.versao + 1; r.atualizado := now();
  return r;
end $$;

-- a partida rápida deixa de ter relógio de 10 minutos
create or replace function public.ec_distribuir(r public.ec_rooms) returns public.ec_rooms
language plpgsql volatile security definer set search_path = '' as $$
declare m int[];
begin
  select array_agg(n order by random()) into m from public.ec_cards;
  r.pilha0 := m[1:30]; r.pilha1 := m[31:60]; r.monte := '{}';
  r.vez := case when random() < 0.5 then 0 else 1 end;
  r.rodada := 1; r.ultima := null; r.fim := null; r.revanche := '{false,false}'; r.status := 'jogo';
  r.prazo := now() + interval '60 seconds';
  r.termina := null;
  r.versao := r.versao + 1; r.atualizado := now();
  return r;
end $$;
