// gera supabase/cartas.sql a partir de js/cards.js (rodar sempre que os valores das cartas mudarem)
import fs from 'node:fs';
import { CARTAS, ELEMENTOS } from '../js/cards.js';
const q = s => `'${s}'`;
fs.writeFileSync('supabase/cartas.sql', 'insert into public.ec_cards (n, tipo, elemento, v, baralho, vence) values\n' +
  CARTAS.map(c => `(${c.n},${q(c.tipo)},${q(c.elemento)},'{${c.v.join(',')}}',${q(c.baralho)},${ELEMENTOS[c.elemento].vence ? q(ELEMENTOS[c.elemento].vence) : 'null'})`).join(',\n') +
  '\non conflict (n) do update set tipo = excluded.tipo, elemento = excluded.elemento, v = excluded.v, baralho = excluded.baralho, vence = excluded.vence;\n');
