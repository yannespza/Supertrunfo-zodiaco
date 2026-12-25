// Sons e música sintetizados no próprio aparelho (sem arquivos de áudio)
let ctx = null, sfx = null, mus = null, timer = null;
const ler = (k, p) => { try { const v = localStorage.getItem(k); return v === null ? p : v === '1'; } catch { return p; } };
const gravar = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* sem armazenamento */ } };
export const pref = { sons: ler('ec_sons', true), musica: ler('ec_musica', true), vibra: ler('ec_vibra', true) };

export function acordar() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  if (!ctx) {
    ctx = new AC();
    sfx = ctx.createGain(); sfx.gain.value = 0.6; sfx.connect(ctx.destination);
    mus = ctx.createGain(); mus.gain.value = 0.2; mus.connect(ctx.destination);
  }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume?.();
  if (pref.musica) tocarMusica();
}
export function mudar(k, v) {
  pref[k] = v; gravar('ec_' + k, v);
  if (k === 'musica') { if (v) { acordar(); tocarMusica(); } else pararMusica(); }
}
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { pararMusica(); ctx.suspend?.(); } else { ctx.resume?.(); if (pref.musica) tocarMusica(); } });

function nota(f, t, d, { tipo = 'sine', vol = 0.3, para = 0, out = sfx, ataque = 0.008 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t); if (para) o.frequency.exponentialRampToValueAtTime(para, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
}
function sopro(t, d, { vol = 0.3, de = 2000, ate = de, q = 1 } = {}) {
  const n = Math.max(1, ctx.sampleRate * d | 0), b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b;
  f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(de, t); f.frequency.exponentialRampToValueAtTime(ate, t + d); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(sfx); s.start(t);
}
const S = {
  toque: t => nota(620, t, .06, { tipo: 'triangle', vol: .15 }),
  carta: t => sopro(t, .16, { vol: .5, de: 1400, ate: 4200 }),
  vira: t => { sopro(t, .22, { vol: .55, de: 700, ate: 3600 }); nota(150, t + .2, .14, { vol: .35, para: 70 }); },
  desafio: t => { nota(196, t, .5, { tipo: 'triangle', vol: .3 }); nota(294, t + .02, .5, { tipo: 'triangle', vol: .2 }); sopro(t, .3, { vol: .2, de: 300, ate: 900 }); },
  ganha: t => [523, 659, 784, 1047].forEach((f, i) => nota(f, t + i * .07, .45, { tipo: 'triangle', vol: .24 })),
  perde: t => [330, 277, 220].forEach((f, i) => nota(f, t + i * .11, .35, { tipo: 'triangle', vol: .22 })),
  empata: t => { nota(440, t, .3, { tipo: 'triangle', vol: .2 }); nota(466, t, .3, { tipo: 'triangle', vol: .2 }); },
  trunfo: t => { [262, 330, 415, 523, 659, 831, 1047].forEach((f, i) => nota(f, t + i * .06, .8, { tipo: 'sawtooth', vol: .07 })); nota(65, t, 1.1, { vol: .5, para: 45 }); },
  vitoria: t => [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => nota(f, t + i * .13, .6, { tipo: 'triangle', vol: .24 })),
  derrota: t => [392, 349, 311, 262, 196].forEach((f, i) => nota(f, t + i * .2, .5, { tipo: 'triangle', vol: .2 })),
};
export function som(n) { if (pref.sons && ctx && ctx.state === 'running') try { S[n](ctx.currentTime + .01); } catch { /* segue sem som */ } }
export function vibrar(p) { if (pref.vibra) try { navigator.vibrate?.(p); } catch { /* sem vibração */ } }

// música: arpejo lento em ré dórico, como uma caixinha de estrelas
const AC = [[146.8, 220, 293.7, 349.2, 440], [130.8, 196, 261.6, 329.6, 392], [98, 196, 246.9, 293.7, 392], [110, 220, 261.6, 329.6, 440]];
function tocarMusica() {
  if (!ctx || timer) return;
  let c = 0, prox = ctx.currentTime + .2;
  const agenda = () => {
    while (prox < ctx.currentTime + 2.5) {
      const a = AC[c % 4], p = .42;
      nota(a[0], prox, p * 8.4, { vol: .5, out: mus, ataque: .6 }); nota(a[1], prox, p * 8.4, { vol: .28, out: mus, ataque: .9 });
      [0, 2, 3, 4, 3, 2, 4, 3].forEach((k, i) => { if ((i + c) % 5 !== 4) nota(a[k] * 2, prox + i * p, 1.5, { tipo: 'triangle', vol: .2, out: mus }); });
      if (c % 4 === 3) nota(1174.7, prox + p * 4, 2.6, { vol: .12, out: mus });
      prox += p * 8; c++;
    }
  };
  agenda(); timer = setInterval(agenda, 700);
}
function pararMusica() { clearInterval(timer); timer = null; }
