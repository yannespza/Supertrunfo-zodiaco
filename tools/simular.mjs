import { CARTAS as TODAS, BARALHOS } from '../js/cards.js';
import { novaPartida, jogar, escolhaBot, chances } from '../js/engine.js';
const bar = process.argv[4] || 'zodiaco', ATRIBUTOS = BARALHOS[bar].atributos, CARTAS = TODAS.filter(c => c.baralho === bar);
const ids = new Set(CARTAS.map(c => c.id)); console.log('cartas', CARTAS.length, 'ids', ids.size);
const t = {}; CARTAS.forEach(c => { t[c.tipo + '/' + c.elemento] = (t[c.tipo + '/' + c.elemento] || 0) + 1; }); console.log(t);
const N = +process.argv[2] || 2000, modo = process.argv[3] || 'completa'; console.log('modo', modo);
for (const [a, b] of [['dificil', 'dificil'], ['medio', 'medio'], ['dificil', 'facil'], ['dificil','medio']]) {
  const L = []; let w = 0, emp = 0, tot = 0, longa = 0;
  for (let i = 0; i < N; i++) { const S = novaPartida(modo, bar); let n = 0;
    while (!S.fim && n < 5000) { const q = S.vez; const r = jogar(S, escolhaBot(S.pilhas[q][0], q ? b : a)); if (r.vencedor < 0) emp++; tot++; n++; }
    if (!S.fim) longa++; L.push(n); if (S.fim?.vencedor === 0) w++; }
  L.sort((x, y) => x - y);
  console.log(a, 'x', b, 'vit', (w / N * 100).toFixed(0) + '%', 'rodadas mediana', L[N >> 1], 'p10', L[N / 10 | 0], 'p90', L[N * .9 | 0], 'max', L[N - 1], 'empates', (emp / tot * 100).toFixed(1) + '%', 'sem fim', longa);
}
const uso = [0, 0, 0, 0, 0];
const lin = CARTAS.map(c => { const ch = chances(c.n, CARTAS.map(q => q.n).filter(n => n !== c.n)); const m = Math.max(...ch); uso[ch.indexOf(m)]++; return [c.nome, c.tipo, m, ch.reduce((a, b) => a + b) / 5, ATRIBUTOS[ch.indexOf(m)].nome]; });
console.log('melhor atributo', uso);
lin.sort((a, b) => b[2] - a[2]).forEach(l => console.log(l[0].padEnd(18), l[1].padEnd(9), 'atacando', (l[2] * 100).toFixed(0), 'média', (l[3] * 100).toFixed(0), l[4]));
