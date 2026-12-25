// Conversa com o servidor (Supabase). O baralho fica lá; aqui só chega a carta do topo do jogador.
const URL_BASE = 'https://obqxbokptruohrgjohuy.supabase.co/rest/v1/rpc/';
const CHAVE = 'sb_publishable_igUpiIoVUvw2R4SF7BtsFg_hD-sSTlu';

export async function chamar(fn, corpo) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try {
    const r = await fetch(URL_BASE + fn, { method: 'POST', cache: 'no-store', signal: c.signal, headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    if (r.status === 404) throw new Error('inativo');
    if (!r.ok) throw new Error('servidor ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

// identificador secreto deste aparelho no ranking (nunca aparece para outros jogadores)
export function jogador() {
  try {
    let id = localStorage.getItem('ec_jogador');
    if (!id) { id = crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)); localStorage.setItem('ec_jogador', id); }
    return id;
  } catch { return null; }
}

const K = 'ec_sala';
export const sessao = {
  ler() { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } },
  gravar(s) { try { localStorage.setItem(K, JSON.stringify(s)); } catch { /* sem armazenamento */ } },
  apagar() { try { localStorage.removeItem(K); } catch { /* ok */ } },
};

// mantém a sala atualizada; aoMudar recebe cada visão nova, aoCair avisa quando a conexão falha ou volta
export function acompanhar(sala, aoMudar, aoCair, aoSumir) {
  let vivo = true, t = null, falhas = 0;
  const args = { p_code: sala.code, p_token: sala.token };
  const receber = r => { if (!vivo) return; if (r.erro) { parar(); aoSumir(); return; } if (falhas) { falhas = 0; aoCair(false); } aoMudar(r.visao); };
  const parar = () => { vivo = false; clearTimeout(t); document.removeEventListener('visibilitychange', visivel); };
  async function ciclo() {
    clearTimeout(t); if (!vivo || document.hidden) return;
    try { receber(await chamar('ec_estado', args)); } catch { if (vivo && ++falhas === 2) aoCair(true); }
    if (vivo) t = setTimeout(ciclo, falhas ? 2500 : 1300);
  }
  const visivel = () => { if (!document.hidden) ciclo(); };
  document.addEventListener('visibilitychange', visivel); ciclo();
  return {
    parar,
    async jogar(rodada, k) {
      for (let i = 0; i < 4 && vivo; i++) {
        try { receber(await chamar('ec_jogar', { ...args, p_rodada: rodada, p_k: k })); return true; }
        catch { aoCair(true); falhas = Math.max(falhas, 2); await new Promise(r => setTimeout(r, 1200)); }
      }
      return false;
    },
    async revanche() { receber(await chamar('ec_revanche', args)); },
    async reagir(n) { try { receber(await chamar('ec_reagir', { ...args, p_r: n })); } catch { /* reação perdida não atrapalha o jogo */ } },
    async sair() { parar(); try { await chamar('ec_sair', args); } catch { /* o tempo por jogada resolve */ } },
  };
}
