import { CARTAS, BARALHOS, ELEMENTOS, BONUS } from './cards.js';
import { novaPartida, jogar, escolhaBot, aposta, PASSO } from './engine.js';
import { ic } from './icons.js';
import { som, vibrar, acordar, mudar, pref } from './sound.js';
import { chamar, sessao, acompanhar, jogador } from './online.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const dorme = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const guarda = {
  ler(k, p) { try { return JSON.parse(localStorage.getItem('ec_' + k)) ?? p; } catch { return p; } },
  por(k, v) { try { localStorage.setItem('ec_' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } },
  tirar(k) { try { localStorage.removeItem('ec_' + k); } catch { /* ok */ } },
};
const NIVEL = { facil: 'Aprendiz', medio: 'Astrólogo', dificil: 'Oráculo' };
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

// ---------- cartas ----------
const cod = {}; { const c = {}; CARTAS.forEach(q => { if (BARALHOS[q.baralho].foto) { cod[q.n] = ELEMENTOS[q.elemento].nome; return; } c[q.tipo] = (c[q.tipo] || 0) + 1; cod[q.n] = q.tipo === 'trunfo' ? '★' : q.tipo[0].toUpperCase() + c[q.tipo]; }); }
const atrs = n => BARALHOS[CARTAS[n].baralho].atributos;
function carta(n, { mini = false, vez = false, marca = -1 } = {}) {
  const c = CARTAS[n], el = ELEMENTOS[c.elemento];
  const linhas = mini ? '' : `<div class="lore">${c.lore}</div><div class="atr">${atrs(n).map((a, k) => {
    const t = vez ? 'button' : 'div';
    return `<${t} ${vez ? `data-k="${k}" aria-label="Desafiar em ${a.nome}, valor ${c.v[k]}"` : ''} class="${marca === k ? 'escolhido' : ''}" style="--v:${c.v[k]}">${ic(a.id)}<span>${a.nome}${a.menor ? '<small>menor vence</small>' : ''}</span><span class="val">${c.v[k]}</span></${t}>`;
  }).join('')}</div>`;
  const maior = Math.max(...c.nome.split(' ').map(p => p.length)), tam = maior >= 17 ? 'n-g' : maior >= 13 ? 'n-m' : '';
  return `<article class="carta ${tam} b-${c.baralho} ${BARALHOS[c.baralho].foto ? 'foto' : ''} t-${c.tipo} e-${c.elemento} ${mini ? 'mini' : ''}"><div class="in"><header><h4>${c.nome}<small>${c.titulo}</small></h4><div class="selo" title="${el.nome}">${ic(c.elemento)}<span>${cod[n]}</span></div></header><div class="arte"><img src="${c.img}" alt="${c.nome}" draggable="false" decoding="async"></div>${linhas}</div></article>`;
}
const preparar = n => n == null ? null : Object.assign(new Image(), { src: CARTAS[n].img }).decode?.().catch(() => {});

// ---------- telas, painel e recado ----------
let telaAtual = 'inicio';
function ir(id, volta = false) {
  if (id === telaAtual && !volta) return;
  if (!volta && telaAtual === 'inicio' && id !== 'inicio') history.pushState({ id }, '');
  telaAtual = id; $$('.tela').forEach(t => t.classList.toggle('ativa', t.id === id));
  if (id === 'inicio') atualizarInicio();
}
addEventListener('popstate', () => {
  if (!$('#folha').hidden) fechar();
  if (telaAtual === 'jogo' || telaAtual === 'sala') suspender();
  ir('inicio', true);
});
const paraInicio = () => { if (history.state?.id) history.back(); else ir('inicio', true); };

let aoFechar = null;
function painel(html, { nua = false, preso = false } = {}) {
  const p = $('#folha .painel'); p.className = 'painel' + (nua ? ' nua' : ''); p.innerHTML = html; $('#folha').hidden = false; p.scrollTop = 0;
  $('#folha .fundo').onclick = preso ? null : fechar;
  p.querySelectorAll('[data-fecha]').forEach(b => { b.onclick = fechar; });
  return p;
}
function fechar() { $('#folha').hidden = true; const f = aoFechar; aoFechar = null; f?.(); }
let tRecado;
function recado(t, ms = 2800) { const r = $('#recado'); r.textContent = t; r.classList.add('on'); clearTimeout(tRecado); tRecado = setTimeout(() => r.classList.remove('on'), ms); }

// ---------- partida (igual para bot e online) ----------
let P = null;          // { tipo, jogar(k), sair(), novamente() }
let V = null;          // visão que está na tela
let mostrada = 0;      // última rodada animada
let ocupada = false, espera = null, chave = 0;

function abrirMesa(partida) {
  P = partida; V = null; mostrada = 0; ocupada = false; espera = null; chave++; serie = 0; minimo = 60;
  $('#btReagir').hidden = partida.tipo !== 'online'; $('#balaoRival').hidden = $('#balaoEu').hidden = $('#aumento').hidden = true;
  $('#duelo').hidden = true; $('#duelo').innerHTML = ''; $('#minhaCarta').innerHTML = '';
  delete $('#jogo').dataset.baralho; ir('jogo'); telaAcesa();
}
async function receber(v) {
  if (ocupada) { espera = v; return; }
  ocupada = true; const minha = chave;
  try {
    if (!V) mostrada = v.ultima ? v.ultima.rodada : 0; // entrou no meio: não repete a rodada passada
    if (v.rodada <= 1 && !v.ultima) mostrada = 0;      // revanche
    if (v.ultima && v.ultima.rodada !== mostrada) { mostrada = v.ultima.rodada; await animar(v.ultima, v); if (minha !== chave) return; marcarRodada(v.ultima, v); }
    const antes = V; V = v;
    if (antes && !v.fim && v.rodada > antes.rodada && aposta(v.rodada, v.modo) > aposta(antes.rodada, antes.modo)) avisarAposta(v);
    desenhar(v, antes);
    if (v.fim) mostrarFim(v, !!antes && !antes.fim);
  } finally { if (minha === chave) { ocupada = false; if (espera) { const e = espera; espera = null; receber(e); } } }
}
function contar(sel, n, antes) { const e = $(sel); e.querySelector('b').textContent = n; if (antes !== undefined && n > antes) { e.classList.remove('sobe'); void e.offsetWidth; e.classList.add('sobe'); } }
function desenhar(v, antes) {
  $('#nomeRival').textContent = v.rival; $('#jogo').dataset.baralho = v.baralho;
  contar('#contaRival', v.nRival, antes?.nRival); contar('#contaMinha', v.n, antes?.n);
  $('#contaRival').setAttribute('aria-label', `${v.rival}: ${v.nRival} cartas`); $('#contaMinha').setAttribute('aria-label', `Você: ${v.n} cartas`);
  $('#barraMinha').style.width = v.n / 60 * 100 + '%';
  $('#contaMonte').hidden = !v.monte; contar('#contaMonte', v.monte);
  const vez = v.minhaVez && !v.fim;
  if (v.carta != null && (antes?.carta !== v.carta || antes?.minhaVez !== v.minhaVez || antes?.rodada !== v.rodada)) {
    $('#minhaCarta').innerHTML = carta(v.carta, { vez }); $('#minhaCarta').className = vez ? 'minhavez' : 'espera';
    if (vez) { $$('#minhaCarta [data-k]').forEach(b => { b.onclick = () => escolher(+b.dataset.k); }); }
    som('carta');
  }
  $('#aviso').textContent = v.fim ? '' : vez ? 'Sua vez. Toque em uma força.' : `${v.rival} está escolhendo…`;
  estadoRival(v);
  if (vez) P.minhaVez?.(); else if (!v.fim) P.vezRival?.();
}
function estadoRival(v) {
  const q = aposta(v.rodada, v.modo), a = $('#valendo');
  $('#estadoRival').textContent = P?.tipo === 'online' && !v.rivalOnline ? 'Sem conexão. Se demorar, o jogo escolhe por ele.' : `Rodada ${v.rodada}`;
  a.textContent = `Vale ${q}`; a.setAttribute('aria-label', `O vencedor pega ${plural(q, 'carta', 'cartas')}`); a.classList.toggle('alta', q > 1);
}
// aviso grande quando a aposta sobe
let tAposta = null;
function avisarAposta(v) {
  const q = aposta(v.rodada, v.modo), e = $('#aumento');
  e.innerHTML = `<b>Agora valem ${q} cartas!</b>Quem vencer a rodada pega ${q} cartas do outro.`; e.hidden = true; void e.offsetWidth; e.hidden = false;
  som('trunfo'); vibrar([30, 50, 30]); clearTimeout(tAposta); tAposta = setTimeout(() => { e.hidden = true; }, 2100);
}
function escolher(k) {
  if (!V?.minhaVez || ocupada || V.fim) return;
  acordar(); som('desafio'); vibrar(12);
  $$('#minhaCarta [data-k]').forEach(b => { b.disabled = true; b.classList.toggle('escolhido', +b.dataset.k === k); });
  $('#minhaCarta').className = ''; $('#aviso').textContent = `Você desafiou em ${atrs(V.carta)[k].nome}`;
  P.jogar(k);
}

async function animar(u, v) {
  const minha = chave, d = $('#duelo'), bar = BARALHOS[CARTAS[u.minha].baralho], a = bar.atributos[u.k], ok = () => minha === chave;
  let pular = null; const pausa = ms => new Promise(r => { pular = r; setTimeout(r, ms); });
  await Promise.race([Promise.all([preparar(u.minha), preparar(u.dela)]), dorme(700)]); if (!ok()) return;
  const quem = u.euDesafiei ? 'Você desafiou em' : `${esc(v.rival)} ${u.auto ? 'demorou. O jogo escolheu' : 'desafiou em'}`;
  const elx = CARTAS[u.minha].elemento, ely = CARTAS[u.dela].elemento;
  const bon = (b, e1, e2) => b ? `${a.menor ? '−' : '+'}${BONUS}: ${ELEMENTOS[e1].nome} vence ${ELEMENTOS[e2].nome}` : '';
  const lado = (id, n, nome, aberta) => `<div class="lado" id="${id}"><span>${nome}</span><div class="vira ${aberta ? 'aberta' : ''}"><div class="dentro"><i class="verso"></i>${carta(n, { mini: true })}</div></div><div class="num">${aberta ? CARTAS[n].v[u.k] : '?'}</div><div class="bonus"></div></div>`;
  d.innerHTML = `<div class="titulo">${quem}<strong>${ic(a.id)}${a.nome}</strong>${a.menor ? 'O menor valor vence' : 'O maior valor vence'}</div><div class="lados">${lado('ladoEu', u.minha, 'Você', true)}${lado('ladoRival', u.dela, esc(v.rival), false)}</div><div class="res" aria-live="polite"></div>`;
  $('#aumento').hidden = true; d.hidden = false; d.onclick = () => pular?.();
  if (!u.euDesafiei) som('desafio');
  await pausa(450); if (!ok()) return;
  $('#ladoRival .vira').classList.add('aberta'); som('vira');
  await dorme(400); if (!ok()) return;
  $('#ladoRival .num').textContent = CARTAS[u.dela].v[u.k];
  if (!u.trunfo && (u.bm || u.br)) {
    await pausa(400); if (!ok()) return;
    if (u.bm) { $('#ladoEu .num').textContent = u.vm; $('#ladoEu .bonus').textContent = bon(u.bm, elx, ely); }
    if (u.br) { $('#ladoRival .num').textContent = u.vr; $('#ladoRival .bonus').textContent = bon(u.br, ely, elx); }
    som('toque');
  }
  await pausa(250); if (!ok()) return;
  const res = d.querySelector('.res'), g = u.res;
  if (g > 0) { $('#ladoEu').classList.add('ganhou'); $('#ladoRival').classList.add('perdeu'); }
  if (g < 0) { $('#ladoRival').classList.add('ganhou'); $('#ladoEu').classList.add('perdeu'); }
  const por = u.trunfo === 'vence' ? bar.trunfoVence : u.trunfo === 'cai' ? bar.trunfoCai : '';
  const levou = plural(u.ganho, 'carta', 'cartas');
  res.innerHTML = g > 0 ? `<b>Você venceu</b>${por} Você pegou ${levou}.` : g < 0 ? `<b>${esc(v.rival)} venceu</b>${por} Pegou ${levou}${u.monteAntes ? '' : ' de você'}.` : `<b>Empate</b>O monte tem ${plural(u.monteDepois ?? u.monteAntes + 2, 'carta', 'cartas')}. O próximo vencedor leva tudo.`;
  if (u.trunfo) som('trunfo'); som(g > 0 ? 'ganha' : g < 0 ? 'perde' : 'empata'); vibrar(g > 0 ? [20, 40, 40] : 25);
  await pausa(u.trunfo ? 2600 : 1200); if (!ok()) return;
  const v0 = g > 0 ? 'voa-baixo' : g < 0 ? 'voa-cima' : 'voa-monte'; $$('#duelo .lado').forEach(l => l.classList.add(v0)); som('carta');
  await dorme(280); if (!ok()) return;
  d.hidden = true; d.innerHTML = '';
}

function mostrarFim(v, primeira) {
  const { res, motivo } = v.fim, online = P.tipo === 'online';
  if (primeira) { som(res >= 0 ? 'vitoria' : 'derrota'); P.terminou?.(res); marcarFim(v); }
  const txt = motivo === 'saiu' ? `${esc(v.rival)} saiu da partida.` : motivo === 'tempo' ? `O tempo acabou: ${v.n} cartas suas contra ${v.nRival} de ${esc(v.rival)}.` : res > 0 ? 'Você ficou com as 60 cartas.' : res < 0 ? `${esc(v.rival)} ficou com as 60 cartas.` : 'Ninguém ficou com cartas.';
  const placar = online ? `<p class="placar">Você ${v.vitorias[0]} x ${v.vitorias[1]} ${esc(v.rival)}</p>` : guarda.ler('nome', '') ? '' : '<p>Seus resultados ficam guardados. Escreva seu nome no Ranking para pontuar.</p>';
  const rev = motivo === 'saiu' && online ? '' : `<button class="bt principal" id="fimDeNovo">${online ? (v.revanche[1] && !v.revanche[0] ? `Aceitar revanche` : 'Pedir revanche') : 'Jogar de novo'}</button>`;
  const p = painel(`<h2 class="final">${res > 0 ? 'Vitória' : res < 0 ? 'Derrota' : 'Empate'}</h2><p>${txt}</p>${placar}${online && v.revanche[1] && !v.revanche[0] ? `<p>${esc(v.rival)} quer revanche.</p>` : ''}${rev}<button class="bt" id="fimSair">Voltar ao início</button>`, { preso: true });
  const b = p.querySelector('#fimDeNovo');
  if (b) { if (v.revanche?.[0]) { b.disabled = true; b.textContent = `Esperando ${v.rival}…`; } b.onclick = () => { b.disabled = true; acordar(); P.novamente(); }; }
  p.querySelector('#fimSair').onclick = () => { fechar(); const q = P; P = null; chave++; q?.sair(); paraInicio(); };
}
function suspender() { chave++; P?.pausar?.(); P = null; V = null; $('#duelo').hidden = true; trava?.release?.().catch(() => {}); trava = null; }

let trava = null;
async function telaAcesa() { try { trava = await navigator.wakeLock?.request('screen'); } catch { /* sem suporte */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && telaAtual === 'jogo') telaAcesa(); });

$('#btMenuJogo').onclick = () => {
  const p = painel(`<h2>Partida</h2>${ajustes()}<button class="bt" id="mRegras">Ver regras</button><button class="bt" id="mSair">${P?.tipo === 'online' ? 'Desistir e sair' : 'Guardar e sair'}</button><button class="bt principal" data-fecha>Voltar ao jogo</button>`);
  ligarAjustes(p);
  p.querySelector('#mRegras').onclick = () => { painel(`<h2>Regras</h2>${regrasCurtas(V?.baralho || 'zodiaco')}<button class="bt principal" data-fecha>Voltar ao jogo</button>`); };
  p.querySelector('#mSair').onclick = () => { fechar(); if (P?.tipo === 'online') { const q = P; suspender(); q.sair(); } paraInicio(); };
};

// ---------- contra o bot ----------
function iniciarSolo(dado) {
  const modo = guarda.ler('modo', 'completa'), D = dado || { S: novaPartida(modo, guarda.ler('baralho', 'zodiaco')), nivel: guarda.ler('nivel', 'medio'), modo };
  D.S.modo ||= D.modo; D.S.baralho ||= 'zodiaco'; // partidas guardadas antes da aposta crescente
  let tBot = null, vivo = true;
  const salvar = () => { if (vivo && !D.S.fim) guarda.por('solo', D); };
  const ver = () => {
    const S = D.S, u = S.ultima;
    return { eu: 'Você', rival: NIVEL[D.nivel], n: S.pilhas[0].length, nRival: S.pilhas[1].length, carta: S.pilhas[0][0], monte: S.monte.length, minhaVez: S.vez === 0, rodada: S.rodada,
      ultima: u && normal(u, 0), fim: S.fim && { res: S.fim.vencedor === -1 ? 0 : S.fim.vencedor === 0 ? 1 : -1, motivo: S.fim.motivo }, vitorias: [0, 0], revanche: [false, false], modo: D.modo, baralho: D.S.baralho };
  };
  const rodar = k => { jogar(D.S, k); salvar(); receber(ver()); };
  const parar = () => { vivo = false; clearTimeout(tBot); };
  abrirMesa({
    tipo: 'solo', nivel: D.nivel, jogar: rodar,
    vezRival() { clearTimeout(tBot); tBot = setTimeout(() => { if (vivo && !D.S.fim && D.S.vez === 1) rodar(escolhaBot(D.S.pilhas[1][0], D.nivel)); }, 600 + Math.random() * 500 + ($('#aumento').hidden ? 0 : 1500)); },
    terminou(r) { guarda.tirar('solo'); const p = guarda.ler('placar', {}); const q = p[D.nivel] ||= [0, 0]; if (r > 0) q[0]++; if (r < 0) q[1]++; guarda.por('placar', p); if (r !== 0) filaBot(D.nivel, r > 0); },
    novamente() { parar(); fechar(); iniciarSolo({ S: novaPartida(D.modo, D.S.baralho), nivel: D.nivel, modo: D.modo }); },
    pausar() { salvar(); parar(); }, sair: parar,
  });
  salvar(); receber(ver());
}
// resumo da rodada do ponto de vista de um jogador (s = 0 ou 1)
function normal(u, s) {
  const o = s === 0 ? ['vx', 'vy', 'bx', 'by'] : ['vy', 'vx', 'by', 'bx'];
  return { rodada: u.rodada, k: u.k, euDesafiei: u.quem === s, auto: !!u.auto, minha: u.cartas[s], dela: u.cartas[1 - s], vm: u[o[0]], vr: u[o[1]], bm: u[o[2]], br: u[o[3]], res: u.vencedor === -1 ? 0 : u.vencedor === s ? 1 : -1, trunfo: u.trunfo, ganho: u.ganho, monteAntes: u.monteAntes, monteDepois: u.monteDepois };
}

// ---------- online ----------
let con = null;
function entrarNaSala(sala) {
  con?.parar(); sessao.gravar(sala); let versao = -1, abriu = false, caiu = false, reacN = null;
  const c = con = acompanhar(sala, r => {
    if (c !== con && con) return;
    if (r.status === 'espera') { if (versao !== r.versao) { versao = r.versao; $('#salaCodigo').textContent = r.code; ir('sala'); } return; }
    if (!abriu) { abriu = true; if (r.status === 'jogo' && r.rodada === 1) { som('vitoria'); vibrar([30, 60, 30]); recado(r.lugar === 0 ? `${r.rival} entrou. Boa partida!` : `Você entrou na sala de ${r.rival}. Boa partida!`); } abrirMesa(mesa); }
    if (r.reacao) { if (reacN === null) reacN = r.reacao[1]; else if (r.reacao[1] !== reacN) { reacN = r.reacao[1]; balao('#balaoRival', REACOES[r.reacao[0] - 1]); som('toque'); vibrar(10); } }
    if (r.versao === versao) { if (V && !caiu && !ocupada) { V.rivalOnline = r.rivalOnline; estadoRival(V); } return; }
    if (r.versao < versao) return;
    versao = r.versao; if (r.status === 'jogo' && !$('#folha').hidden && V?.fim) fechar();
    receber({ ...r, rival: r.rival, ultima: r.ultima && normal(r.ultima, r.lugar), fim: r.fim && { res: r.fim.vencedor === -1 ? 0 : r.fim.vencedor === r.lugar ? 1 : -1, motivo: r.fim.motivo } });
  }, cai => { caiu = cai; if (telaAtual === 'jogo') $('#estadoRival').textContent = cai ? 'Sem internet. Tentando de novo…' : ''; else if (cai) recado('Sem internet. Tentando de novo…'); if (!cai && V) estadoRival(V); },
  () => { sessao.apagar(); con = null; suspender(); recado('Essa sala não existe mais.'); paraInicio(); });
  const mesa = {
    tipo: 'online',
    reagir(n) { balao('#balaoEu', REACOES[n - 1]); c.reagir(n); },
    async jogar(k) { const ok = await c.jogar(V.rodada, k); if (!ok && V && P === mesa) { recado('A jogada não foi enviada. Tente de novo.'); const v = V; V = { ...v, carta: null }; desenhar(v, V); V = v; } },
    async novamente() { try { await c.revanche(); } catch { recado('Sem internet. Tente de novo.'); const b = $('#fimDeNovo'); if (b) b.disabled = false; } },
    pausar() { c.parar(); if (con === c) con = null; },
    sair() { sessao.apagar(); c.sair(); if (con === c) con = null; },
  };
}
const ERROS = { nome: 'Escreva seu nome primeiro.', nao_achou: 'Sala não encontrada. Confira o código.', cheia: 'Essa sala já tem dois jogadores.', lotado: 'Muitas salas abertas agora. Tente daqui a pouco.' };
async function pedirSala(bt, fn, corpo) {
  const nome = $('#onNome').value.trim(); if (!nome) { recado(ERROS.nome); $('#onNome').focus(); return; }
  guarda.por('nome', nome); bt.disabled = true; document.activeElement?.blur();
  try { const r = await chamar(fn, { ...corpo, p_nome: nome, p_jogador: jogador() }); if (!r.erro && corpo.p_baralho && r.visao.baralho !== corpo.p_baralho) { chamar('ec_sair', { p_code: r.visao.code, p_token: r.token }).catch(() => {}); r.erro = 'baralho'; } if (r.erro === 'baralho') throw new Error('inativo'); if (r.erro) recado(ERROS[r.erro] || 'Não deu certo. Tente de novo.'); else entrarNaSala({ code: r.visao.code, token: r.token }); }
  catch (e) { recado(e.message === 'inativo' ? (corpo.p_baralho ? `O baralho ${BARALHOS[corpo.p_baralho].nome} ainda não foi ativado no online.` : 'O modo online ainda não foi ativado no servidor.') : 'Sem conexão com o servidor. Confira a internet.', 4000); } finally { bt.disabled = false; }
}
$('#btCriar').onclick = e => pedirSala(e.currentTarget, 'ec_criar', { p_modo: guarda.ler('modoOn', 'completa'), ...(guarda.ler('baralhoOn', 'zodiaco') !== 'zodiaco' ? { p_baralho: guarda.ler('baralhoOn') } : {}) });
$('#btEntrar').onclick = e => { const c = $('#onCodigo').value.trim().toUpperCase(); if (c.length !== 5) { recado('O código tem 5 letras ou números.'); return; } pedirSala(e.currentTarget, 'ec_entrar', { p_code: c }); };
$('#onCodigo').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ''); };
$('#onCodigo').onkeydown = e => { if (e.key === 'Enter') $('#btEntrar').click(); };
$('#onNome').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('#btSairSala').onclick = () => { const s = sessao.ler(); sessao.apagar(); const c = con; con = null; c?.parar(); if (s) chamar('ec_sair', { p_code: s.code, p_token: s.token }).catch(() => {}); paraInicio(); };
$('#btConvidar').onclick = async () => {
  const code = $('#salaCodigo').textContent, url = `${location.origin}${location.pathname}?sala=${code}`, text = `Entra na minha sala do Eclipse! Código: ${code}`;
  try { if (navigator.share) await navigator.share({ title: 'Eclipse', text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); recado('Convite copiado. Cole na conversa.'); } }
  catch (e) { if (e.name !== 'AbortError') recado(`Passe o código: ${code}`); }
};

// ---------- início, opções, álbum, regras ----------
function atualizarInicio() {
  $('#btContinuar').hidden = !guarda.ler('solo', null); $('#btVoltarSala').hidden = !sessao.ler();
  const algum = !$('#btContinuar').hidden || !$('#btVoltarSala').hidden; $('#btSolo').classList.toggle('principal', !algum);
  $('#btInstalar').hidden = instalado();
}
function opcoes(sel, chaveG, padrao) {
  const marca = v => $$(`${sel} button`).forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); });
  $$(`${sel} button`).forEach(b => { b.onclick = () => { guarda.por(chaveG, b.dataset.v); marca(b.dataset.v); }; }); marca(guarda.ler(chaveG, padrao));
}
['#opBaralho', '#opBaralhoOn'].forEach(q => { $(q).innerHTML = Object.entries(BARALHOS).map(([id, b]) => `<button data-v="${id}"><i style="background-image:url(${CARTAS[b.capa].img})" class="${b.foto ? 'recorte' : ''}"></i><b>${b.nome}</b></button>`).join(''); });
opcoes('#opBaralho', 'baralho', 'zodiaco'); opcoes('#opBaralhoOn', 'baralhoOn', 'zodiaco'); opcoes('#opNivel', 'nivel', 'medio'); opcoes('#opModo', 'modo', 'completa'); opcoes('#opModoOn', 'modoOn', 'completa');
$('#btSolo').onclick = () => { const p = guarda.ler('placar', {}); $('#placarSolo').textContent = Object.entries(p).map(([n, q]) => `${NIVEL[n]}: ${plural(q[0], 'vitória', 'vitórias')} e ${plural(q[1], 'derrota', 'derrotas')}`).join('. '); ir('solo'); };
$('#btComecar').onclick = () => iniciarSolo();
$('#btContinuar').onclick = () => { const d = guarda.ler('solo', null); if (d) iniciarSolo(d); };
$('#btVoltarSala').onclick = () => { const s = sessao.ler(); if (s) entrarNaSala(s); };
$('#btOnline').onclick = () => { $('#onNome').value = guarda.ler('nome', ''); ir('online'); };
$$('[data-ir]').forEach(b => { b.onclick = paraInicio; });

let lista = [], album = 'zodiaco';
const abas = (sel, atual, aoTrocar) => { $(sel).innerHTML = Object.entries(BARALHOS).map(([id, b]) => `<button data-b="${id}" class="${id === atual ? 'on' : ''}" aria-pressed="${id === atual}">${b.nome}</button>`).join(''); $(sel).onclick = e => { const b = e.target.closest('button'); if (b) aoTrocar(b.dataset.b); }; };
function abrirAlbum(b) {
  album = b; abas('#abasCartas', b, abrirAlbum); $('#grade').classList.toggle('fotos', !!BARALHOS[b].foto);
  $('#filtros').innerHTML = BARALHOS[b].filtros.map(f => `<button data-f="${f[0]}">${f[1]}</button>`).join(''); $('#filtros').scrollLeft = 0; filtrar('todas');
}
function filtrar(f) {
  $$('#filtros button').forEach(b => b.classList.toggle('on', b.dataset.f === f));
  lista = BARALHOS[album].cartas.map(n => CARTAS[n]).filter(c => f === 'todas' || c.tipo === f || c.elemento === f).sort((a, b) => BARALHOS[album].foto ? 0 : (b.tipo === 'trunfo') - (a.tipo === 'trunfo')).map(c => c.n);
  $('#grade').innerHTML = lista.map(n => `<button data-n="${n}" aria-label="${CARTAS[n].nome}">${carta(n, { mini: true })}</button>`).join('').replaceAll('<img ', '<img loading="lazy" '); $('#grade').scrollTop = 0;
  $$('#grade button').forEach(b => { b.onclick = () => verCarta(+b.dataset.n); });
}
$('#filtros').onclick = e => { const b = e.target.closest('button'); if (b) filtrar(b.dataset.f); };
$('#btCartas').onclick = () => { abrirAlbum(guarda.ler('baralho', 'zodiaco')); ir('cartas'); };
function verCarta(n) {
  som('carta'); const i = lista.indexOf(n), p = painel(`${carta(n)}<div class="par" style="width:min(86vw,400px)"><button class="bt" id="ant">Anterior</button><button class="bt" id="pro">Próxima</button></div><button class="lk" data-fecha>Fechar</button>`, { nua: true });
  p.querySelector('#ant').onclick = () => verCarta(lista[(i - 1 + lista.length) % lista.length]); p.querySelector('#pro').onclick = () => verCarta(lista[(i + 1) % lista.length]);
}

const roda = b => `<div class="roda">${BARALHOS[b].elementos.map(e => `<div class="e-${e}" style="background:var(--el);color:#fff">${ic(e)}${ELEMENTOS[e].nome}<br>vence ${ELEMENTOS[ELEMENTOS[e].vence].nome}</div>`).join('')}</div>`;
const TRUNFO = {
  zodiaco: '<p>Ofiúco vence todas as cartas, menos os 12 signos.</p>',
  hp: '<p>Voldemort vence todas as cartas, menos seis: Harry, Rony, Hermione, Dumbledore e Neville, que destruíram Horcruxes, e Lílian, cuja proteção o derrubou primeiro.</p>',
  jp: '<p>A Indominus Rex vence todas as cartas, menos as seis que ajudaram a derrotá-la: T-Rex, Velociraptor, Mosasaurus, Owen, Claire e Lowery, que abriu o portão 9.</p>',
};
const PASSOS = b => `<ol><li>Cada jogador recebe 30 cartas e só vê a primeira da própria pilha.</li><li>Quem está na vez escolhe uma força para desafiar o outro.</li><li>O maior valor vence. Em ${BARALHOS[b].atributos[4].nome}, o menor vence.</li><li>O vencedor pega a carta do rival e escolhe a próxima força.</li><li>A aposta sobe: depois de ${PASSO.completa} rodadas o vencedor pega 2 cartas do rival, depois de ${PASSO.completa * 2} pega 3 e depois de ${PASSO.completa * 3} pega 4. Na partida rápida, isso acontece depois de ${PASSO.rapida}, ${PASSO.rapida * 2} e ${PASSO.rapida * 3} rodadas.</li><li>No empate, as cartas apostadas pelos dois vão para o monte e a vez não muda. O próximo vencedor leva tudo.</li></ol>`;
const VANTAGEM = { zodiaco: '<p>O elemento que vence ganha 10 pontos de vantagem.</p>', hp: '<p>A casa que vence ganha 10 pontos de vantagem. Quem não tem casa não ganha nem perde pontos.</p>', jp: '<p>O grupo que vence ganha 10 pontos de vantagem. Carnívoros caçam herbívoros, a manada atropela humanos, e humanos têm cercas e tranquilizantes. Híbridos, voadores e marinhos não ganham nem perdem pontos.</p>' };
const regrasCurtas = b => PASSOS(b) + roda(b) + VANTAGEM[b] + TRUNFO[b];
const TIPOS_TXT = {
  zodiaco: '<h3>Os tipos de carta</h3><ul><li><b>Signos:</b> equilibrados, quase sem Maldição, e os únicos que derrubam Ofiúco.</li><li><b>Lendas:</b> heróis e feras dos mitos de cada signo, com uma força muito alta.</li><li><b>Demônios:</b> fortes em quase tudo, mas fracos em Maldição.</li></ul>',
  hp: '<h3>As forças</h3><ul><li><b>Magia:</b> poder e domínio de feitiços. Trouxas têm só 1.</li><li><b>Coragem:</b> o quanto a carta enfrenta o perigo.</li><li><b>Inteligência:</b> estudo, astúcia e estratégia.</li><li><b>Lealdade:</b> a quem quer que seja. Belatriz é leal, só que ao lado errado.</li><li><b>Trevas:</b> ligação com as artes das trevas. Quanto menor, melhor.</li></ul>',
  jp: '<h3>As forças</h3><ul><li><b>Força:</b> tamanho, mordida e estrago possível.</li><li><b>Velocidade:</b> o quanto corre, voa ou nada.</li><li><b>Inteligência:</b> estudo nos humanos, astúcia nos dinossauros.</li><li><b>Sobrevivência:</b> a chance de sair vivo da ilha.</li><li><b>Caos:</b> o tamanho do problema que a carta causa. Quanto menor, melhor.</li></ul>',
};
function verRegras(b) {
  abas('#abasRegras', b, verRegras);
  $('#textoRegras').innerHTML = `<h3>Como se joga</h3>${PASSOS(b)}<h3>${{ zodiaco: 'Elementos', hp: 'Casas', jp: 'Grupos' }[b]}</h3>${roda(b)}${VANTAGEM[b]}<h3>A carta Super Trunfo</h3>${TRUNFO[b]}
<h3>Como se vence</h3><p>Ganha quem deixar o rival sem cartas. Quem tiver menos cartas do que a aposta perde todas de uma vez se perder a rodada.</p>${TIPOS_TXT[b]}
<h3>Jogando online</h3><p>Se alguém passar de 50 segundos sem escolher, o jogo escolhe uma força por ele. Se a conexão cair, abra o jogo e toque em Voltar para a sala.</p>
<h3>Créditos</h3><p>Ícones e figuras do baralho Zodíaco feitos com <a href="https://game-icons.net" target="_blank" rel="noopener">game-icons.net</a> (Lorc, Delapouite e outros autores), licença CC BY 3.0, modificados.</p>`; $('#textoRegras').scrollTop = 0;
}
$('#btRegras').onclick = () => { verRegras(guarda.ler('baralho', 'zodiaco')); ir('regras'); };

// ---------- reações do modo online ----------
const REACOES = ['Boa jogada!', 'Que sorte!', 'Essa doeu.', 'Agora vai!', 'Tô com medo…', 'Haha!'];
const tBalao = {}; let tReacao = 0;
function balao(sel, txt) {
  if (!txt) return; const b = $(sel); b.hidden = true; void b.offsetWidth; b.textContent = txt; b.hidden = false;
  clearTimeout(tBalao[sel]); tBalao[sel] = setTimeout(() => { b.hidden = true; }, 3400);
}
$('#btReagir').innerHTML = ic('fala');
$('#btReagir').onclick = () => {
  const p = painel(`<h2>Mandar para ${esc(V?.rival || 'o rival')}</h2><div class="reacoes">${REACOES.map((t, i) => `<button class="bt" data-r="${i + 1}">${t}</button>`).join('')}</div><button class="lk" data-fecha>Fechar</button>`);
  p.querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { fechar(); if (Date.now() - tReacao < 1500) return; tReacao = Date.now(); P?.reagir?.(+b.dataset.r); }; });
};

// ---------- conquistas e números do jogador ----------
const CONQ = [
  ['primeira', 'Primeira luz', 'Vença sua primeira partida.'],
  ['elemento', 'Maré a favor', 'Vença uma rodada graças à vantagem de elemento, casa ou grupo.'],
  ['exorcista', 'Exorcista', 'Derrote um demônio em Maldição.'],
  ['monte', 'Monte gordo', 'Leve 6 cartas ou mais em uma só rodada.'],
  ['seq5', 'Céu aberto', 'Vença 5 rodadas seguidas na mesma partida.'],
  ['trunfo', 'O 13º signo', 'Vença uma rodada jogando com Ofiúco.'],
  ['serpente', 'Caça à serpente', 'Derrube Ofiúco com um signo.'],
  ['virada', 'Virada', 'Vença uma partida depois de ficar com 8 cartas ou menos.'],
  ['todas', 'Dono do céu', 'Fique com as 60 cartas.'],
  ['oraculo', 'Mais que o Oráculo', 'Vença o bot no nível Oráculo.'],
  ['online', 'Duelo de amigos', 'Vença uma partida online.'],
  ['dez', 'Veterano', 'Jogue 10 partidas.'],
  ['zodiaco', 'Roda completa', 'Vença rodadas com os 12 signos.'],
  ['lorde', 'Marca Negra', 'Vença uma rodada jogando com Voldemort.'],
  ['horcrux', 'Caçador de Horcruxes', 'Derrube Voldemort com uma das 6 cartas que podem vencê-lo.'],
  ['casas', 'Taça das Casas', 'Vença rodadas com cartas das quatro casas de Hogwarts.'],
  ['indominus', 'Ela escapou', 'Vença uma rodada jogando com a Indominus Rex.'],
  ['portao9', 'Portão 9', 'Derrube a Indominus Rex com uma das 6 cartas que podem vencê-la.'],
  ['cadeia', 'Cadeia alimentar', 'Vença rodadas com humano, carnívoro, herbívoro, voador, marinho e híbrido.'],
];
const N = { partidas: 0, vitorias: 0, derrotas: 0, rodadas: 0, monte: 0, signos: [], casas: [], grupos: [], feitas: {}, ...guarda.ler('numeros', {}) };
let serie = 0, minimo = 60, novas = [];
const conquistar = id => { if (!N.feitas[id]) { N.feitas[id] = Date.now(); novas.push(CONQ.find(c => c[0] === id)[1]); } };
function fecharConta() {
  guarda.por('numeros', N); if (!novas.length) return;
  const t = novas.length === 1 ? `Conquista: ${novas[0]}` : `Conquistas: ${novas.join(', ')}`; novas = [];
  setTimeout(() => { recado(t, 4000); som('ganha'); }, 600);
}
function marcarRodada(u, v) {
  minimo = Math.min(minimo, v.n);
  if (u.res < 0) serie = 0;
  if (u.res > 0) {
    const a = CARTAS[u.minha], b = CARTAS[u.dela], menor = !!atrs(u.minha)[u.k].menor, bar = a.baralho;
    N.rodadas++; N.monte = Math.max(N.monte, u.ganho); serie++;
    if (a.tipo === 'signo' && !N.signos.includes(a.id)) N.signos.push(a.id);
    if (bar === 'hp' && BARALHOS.hp.elementos.includes(a.elemento) && !N.casas.includes(a.elemento)) N.casas.push(a.elemento);
    if (a.tipo === 'trunfo') conquistar({ zodiaco: 'trunfo', hp: 'lorde', jp: 'indominus' }[bar]);
    if (b.tipo === 'trunfo') conquistar({ zodiaco: 'serpente', hp: 'horcrux', jp: 'portao9' }[bar]);
    if (bar === 'jp' && !N.grupos.includes(a.elemento)) N.grupos.push(a.elemento);
    if (N.grupos.length >= 6) conquistar('cadeia');
    if (N.casas.length >= 4) conquistar('casas');
    if (u.k === 4 && b.tipo === 'demonio') conquistar('exorcista');
    if (u.ganho >= 6) conquistar('monte');
    if (serie >= 5) conquistar('seq5');
    if (!u.trunfo && u.bm && !(menor ? a.v[u.k] < b.v[u.k] : a.v[u.k] > b.v[u.k])) conquistar('elemento');
    if (N.signos.length >= 12) conquistar('zodiaco');
  }
  fecharConta();
}
function marcarFim(v) {
  const { res, motivo } = v.fim; N.partidas++; if (res > 0) N.vitorias++; if (res < 0) N.derrotas++;
  if (res > 0) {
    conquistar('primeira'); if (motivo === 'cartas') conquistar('todas'); if (minimo <= 8 && motivo !== 'saiu') conquistar('virada');
    if (P?.tipo === 'online' && motivo !== 'saiu') conquistar('online'); if (P?.nivel === 'dificil') conquistar('oraculo');
  }
  if (N.partidas >= 10) conquistar('dez');
  fecharConta();
}
$('#btConquistas').onclick = () => {
  const f = N.feitas, n = CONQ.filter(c => f[c[0]]).length;
  $('#cqNumeros').innerHTML = [[N.partidas, 'partidas'], [N.vitorias, 'vitórias'], [N.rodadas, 'rodadas vencidas'], [N.monte, 'maior monte']].map(q => `<div><b>${q[0]}</b>${q[1]}</div>`).join('');
  $('#cqTotal').textContent = `${n} de ${CONQ.length} conquistas`;
  $('#cqLista').innerHTML = CONQ.map(c => `<li class="${f[c[0]] ? 'feita' : ''}">${ic(f[c[0]] ? 'trofeu' : 'cadeado')}<div><b>${c[1]}</b><span>${c[2]}${c[0] === 'zodiaco' && !f.zodiaco ? ` Você tem ${N.signos.length} de 12.` : ''}${c[0] === 'casas' && !f.casas ? ` Você tem ${N.casas.length} de 4.` : ''}${c[0] === 'cadeia' && !f.cadeia ? ` Você tem ${N.grupos.length} de 6.` : ''}</span></div></li>`).join('');
  ir('conquistas'); $('#conquistas .corpo').scrollTop = 0;
};

// ---------- ranking ----------
// resultados contra o bot ficam numa fila e sobem quando há internet e nome
function filaBot(nivel, venceu) { guarda.por('fila', [...guarda.ler('fila', []), { nivel, venceu }].slice(-40)); enviarFila(); }
let enviando = false;
async function enviarFila() {
  const nome = guarda.ler('nome', ''), id = jogador(); if (!nome || !id || enviando) return; enviando = true;
  try {
    for (;;) {
      const f = guarda.ler('fila', []); if (!f.length) break;
      const r = await chamar('ec_bot', { p_jogador: id, p_nome: nome, p_nivel: f[0].nivel, p_venceu: f[0].venceu });
      if (r.erro === 'lotado') break; guarda.por('fila', guarda.ler('fila', []).slice(1));
    }
  } catch { /* tenta de novo na próxima vez */ } finally { enviando = false; }
}
const linhaRk = (j, extra = '') => `<li class="${j.eu ? 'eu' : ''} ${j.pos <= 3 ? 'top' : ''} ${extra}"><span class="pos">${j.pos}</span><span class="nm">${esc(j.nome)}</span><span class="vd">${j.vitorias}V ${j.derrotas}D</span><b>${j.pontos}</b></li>`;
async function carregarRanking() {
  const L = $('#rkLista'), M = $('#rkMeu'), nome = guarda.ler('nome', ''); L.innerHTML = ''; M.textContent = 'Carregando…';
  try {
    await enviarFila();
    const r = await chamar('ec_ranking_top', { p_jogador: jogador(), p_nome: nome || null });
    L.innerHTML = r.top.map(j => linhaRk(j)).join('') + (r.eu && r.eu.pos > 50 ? linhaRk({ ...r.eu, eu: true }, 'fora') : '');
    M.textContent = !r.top.length ? 'Ninguém pontuou ainda. Vença uma partida para abrir o ranking.'
      : r.eu ? `Você está em ${r.eu.pos}º lugar, com ${plural(r.eu.pontos, 'ponto', 'pontos')}.`
      : nome ? 'Você ainda não está no ranking. Termine uma partida para entrar.' : 'Escreva seu nome abaixo para entrar no ranking.';
  } catch {
    M.innerHTML = 'Sem conexão. O ranking precisa de internet. <button class="lk" id="rkDeNovo">Tentar de novo</button>'; $('#rkDeNovo').onclick = carregarRanking;
  }
}
$('#btRanking').onclick = () => { $('#rkNome').value = guarda.ler('nome', ''); ir('ranking'); $('#ranking .corpo').scrollTop = 0; carregarRanking(); };
$('#rkSalvar').onclick = () => {
  const nome = $('#rkNome').value.trim(); if (!nome) { recado('Escreva um nome primeiro.'); $('#rkNome').focus(); return; }
  guarda.por('nome', nome); document.activeElement?.blur(); recado('Nome salvo.'); carregarRanking();
};
$('#rkNome').onkeydown = e => { if (e.key === 'Enter') $('#rkSalvar').click(); };

function ajustes() { return [['sons', 'Sons'], ['musica', 'Música'], ...('vibrate' in navigator ? [['vibra', 'Vibração']] : [])].map(([k, n]) => `<button class="troca" role="switch" data-p="${k}" aria-checked="${pref[k]}">${n}<i></i></button>`).join(''); }
function ligarAjustes(p) { p.querySelectorAll('.troca').forEach(b => { b.onclick = () => { const k = b.dataset.p; mudar(k, !pref[k]); b.setAttribute('aria-checked', pref[k]); som('toque'); }; }); }
$('#btAjustes').onclick = () => ligarAjustes(painel(`<h2>Sons e ajustes</h2>${ajustes()}<button class="bt principal" data-fecha>Pronto</button>`));

// ---------- instalação ----------
let convite = null;
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; atualizarInicio(); });
addEventListener('appinstalled', () => { convite = null; $('#btInstalar').hidden = true; recado('Eclipse instalado.'); });
$('#btInstalar').onclick = async () => {
  if (convite) { const c = convite; convite = null; c.prompt(); return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  painel(`<h2>Instalar no celular</h2>${ios ? '<ol><li>Abra este endereço no Safari.</li><li>Toque no botão Compartilhar.</li><li>Escolha “Adicionar à Tela de Início”.</li><li>Toque em Adicionar.</li></ol>' : '<ol><li>Abra este endereço no Chrome.</li><li>Toque no menu de três pontos.</li><li>Escolha “Instalar app” ou “Adicionar à tela inicial”.</li></ol>'}<button class="bt principal" data-fecha>Entendi</button>`);
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(async () => {
  // guarda as ilustrações dos baralhos no aparelho para jogar sem internet
  const c = await caches.open('ec-imagens-1'), tem = new Set((await c.keys()).map(q => q.url));
  for (const u of ['img/verso.webp', 'img/verso-hp.webp', 'img/verso-jp.webp', 'fonts/titulo.woff2', 'fonts/texto-500.woff2', 'fonts/texto-800.woff2', ...CARTAS.map(q => q.img)]) if (!tem.has(new URL(u, location.href).href)) await c.add(u).catch(() => {});
}).catch(() => {});

document.addEventListener('pointerdown', acordar);
document.addEventListener('click', e => { if (e.target.closest('.bt,.lk,.volta,.opcoes button,.filtros button,.abas button')) som('toque'); });

$('#leque').innerHTML = ['leao-nemeia', 'umbrael', 'leao'].map(id => carta(CARTAS.find(c => c.id === id).n, { mini: true })).join('');
atualizarInicio(); enviarFila();
const link = new URLSearchParams(location.search).get('sala');
if (link) { history.replaceState(null, '', location.pathname); $('#onNome').value = guarda.ler('nome', ''); $('#onCodigo').value = link.toUpperCase().slice(0, 5); ir('online'); }
if (new URLSearchParams(location.search).has('teste') || window.__EC_TESTE) window.__ec = { get V() { return V; }, get ocupada() { return ocupada; } };
