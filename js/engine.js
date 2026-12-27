// Regras do Eclipse. Usado no modo solo, na simulação e nos testes; o servidor repete as mesmas regras em SQL.
import { CARTAS, ATRIBUTOS, BARALHOS, ELEMENTOS, BONUS } from './cards.js';

const derruba = c => c.tipo === 'signo' || c.tipo === 'algoz'; // quem vence a carta Super Trunfo

// compara a carta x com a carta y no atributo k. vencedor: 0 = x, 1 = y, -1 = empate
export function comparar(x, y, k) {
  const a = CARTAS[x], b = CARTAS[y], menor = !!ATRIBUTOS[k].menor;
  const bx = ELEMENTOS[a.elemento].vence === b.elemento ? BONUS : 0;
  const by = ELEMENTOS[b.elemento].vence === a.elemento ? BONUS : 0;
  const vx = a.v[k] + (menor ? -bx : bx), vy = b.v[k] + (menor ? -by : by);
  let vencedor, trunfo = null;
  if (a.tipo === 'trunfo') { vencedor = derruba(b) ? 1 : 0; trunfo = vencedor === 0 ? 'vence' : 'cai'; }
  else if (b.tipo === 'trunfo') { vencedor = derruba(a) ? 0 : 1; trunfo = vencedor === 1 ? 'vence' : 'cai'; }
  else if (vx === vy) vencedor = -1;
  else vencedor = (menor ? vx < vy : vx > vy) ? 0 : 1;
  return { vencedor, vx, vy, bx, by, trunfo };
}

export function embaralhar(a, rnd = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// aposta crescente: quantas cartas o vencedor pega do rival nesta rodada
export const PASSO = { completa: 20, rapida: 10 };
export const aposta = (rodada, modo) => Math.min(4, 1 + Math.floor((rodada - 1) / (PASSO[modo] || 20)));

export function novaPartida(modo = 'completa', baralho = 'zodiaco', rnd = Math.random) {
  const m = embaralhar(BARALHOS[baralho].cartas, rnd);
  return { modo, baralho, pilhas: [m.slice(0, 30), m.slice(30)], monte: [], vez: rnd() < 0.5 ? 0 : 1, rodada: 1, fim: null, ultima: null };
}

// quem está na vez desafia no atributo k; altera S e devolve o resumo da rodada
export function jogar(S, k) {
  const [x, y] = [S.pilhas[0][0], S.pilhas[1][0]], q = aposta(S.rodada, S.modo);
  const r = comparar(x, y, k), monteAntes = S.monte.length;
  S.ultima = { rodada: S.rodada, k, quem: S.vez, cartas: [x, y], ...r, monteAntes, ganho: 0, valor: q };
  if (r.vencedor === -1) S.monte.push(...S.pilhas[0].splice(0, q), ...S.pilhas[1].splice(0, q));
  else {
    const w = r.vencedor, tomadas = S.pilhas[1 - w].splice(0, q);
    S.pilhas[w].push(S.pilhas[w].shift(), ...tomadas, ...S.monte);
    S.ultima.ganho = tomadas.length + S.monte.length;
    S.monte = []; S.vez = w;
  }
  S.ultima.monteDepois = S.monte.length;
  S.rodada++;
  const [a, b] = [S.pilhas[0].length, S.pilhas[1].length];
  if (!a && !b) S.fim = { vencedor: -1, motivo: 'empate' };
  else if (!a || !b) { const w = a ? 0 : 1; S.pilhas[w].push(...S.monte); S.monte = []; S.fim = { vencedor: w, motivo: 'cartas' }; }
  return S.ultima;
}

// chance de cada atributo da carta x contra um conjunto de cartas possíveis
export function chances(x, rivais) {
  return ATRIBUTOS.map((_, k) => {
    let s = 0; for (const y of rivais) { const v = comparar(x, y, k).vencedor; s += v === 0 ? 1 : v === -1 ? 0.5 : 0; }
    return s / Math.max(1, rivais.length);
  });
}

// o bot só usa o que um jogador saberia: a própria carta e o baralho em geral
export function escolhaBot(x, nivel = 'medio', rnd = Math.random) {
  const c = chances(x, BARALHOS[CARTAS[x].baralho].cartas.filter(n => n !== x));
  const ordem = c.map((p, k) => [p, k]).sort((a, b) => b[0] - a[0]).map(e => e[1]);
  if (nivel === 'dificil') return ordem[0];
  if (nivel === 'medio') return rnd() < 0.72 ? ordem[0] : ordem[1];
  const r = rnd(); return r < 0.35 ? ordem[0] : r < 0.65 ? ordem[1] : ordem[2 + Math.floor(rnd() * 3)];
}
