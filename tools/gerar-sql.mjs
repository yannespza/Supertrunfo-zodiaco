// gera supabase/cartas.sql a partir de js/cards.js (rodar sempre que os valores das cartas mudarem)
import fs from 'node:fs';
import { CARTAS } from '../js/cards.js';
const q = s => `'${s}'`;
fs.writeFileSync('supabase/cartas.sql', 'insert into public.ec_cards (n, tipo, elemento, v) values\n' +
  CARTAS.map(c => `(${c.n},${q(c.tipo)},${q(c.elemento)},'{${c.v.join(',')}}')`).join(',\n') +
  '\non conflict (n) do update set tipo = excluded.tipo, elemento = excluded.elemento, v = excluded.v;\n');
