import { HP } from './cards-hp.js';
import { JP } from './cards-jp.js';
// As 60 cartas do Eclipse. Ordem dos valores: Força, Defesa, Magia, Velocidade, Maldição (na Maldição o menor vence).
export const ATRIBUTOS = [
  { id: 'forca', nome: 'Força' },
  { id: 'defesa', nome: 'Defesa' },
  { id: 'magia', nome: 'Magia' },
  { id: 'velocidade', nome: 'Velocidade' },
  { id: 'maldicao', nome: 'Maldição', menor: true },
];
export const ELEMENTOS = {
  agua: { nome: 'Água', vence: 'fogo' },
  fogo: { nome: 'Fogo', vence: 'ar' },
  ar: { nome: 'Ar', vence: 'terra' },
  terra: { nome: 'Terra', vence: 'agua' },
  eter: { nome: 'Éter', vence: null },
  // casas do baralho Harry Potter
  grif: { nome: 'Grifinória', vence: 'sons' },
  sons: { nome: 'Sonserina', vence: 'lufa' },
  lufa: { nome: 'Lufa-Lufa', vence: 'corv' },
  corv: { nome: 'Corvinal', vence: 'grif' },
  semcasa: { nome: 'Sem casa', vence: null },
  // grupos do baralho Jurassic
  carn: { nome: 'Carnívoro', vence: 'herb' },
  herb: { nome: 'Herbívoro', vence: 'humano' },
  humano: { nome: 'Humano', vence: 'carn' },
  hibr: { nome: 'Híbrido', vence: null },
  voa: { nome: 'Voador', vence: null },
  mar: { nome: 'Marinho', vence: null },
};
export const BONUS = 10;

const B = [
  // ---------- 12 signos ----------
  ['aries', 'Áries', 'Guardião da Primeira Chama', 'signo', 'fogo', 90, 52, 48, 88, 18, 'Abre o ano a cabeçadas. Nunca aprendeu a recuar.'],
  ['touro', 'Touro', 'Muralha de Primavera', 'signo', 'terra', 84, 95, 44, 34, 14, 'Onde ele finca os cascos, nasce uma montanha.'],
  ['gemeos', 'Gêmeos', 'Duas Vozes, Um Vento', 'signo', 'ar', 50, 54, 82, 94, 20, 'Um fala a verdade. O outro também, mas depois.'],
  ['cancer', 'Câncer', 'Sentinela das Marés', 'signo', 'agua', 62, 92, 76, 42, 12, 'Carrega a casa nas costas e a lua no peito.'],
  ['leao', 'Leão', 'Rei do Sol Partido', 'signo', 'fogo', 94, 78, 46, 66, 22, 'Seu rugido foi ouvido antes do primeiro amanhecer.'],
  ['virgem', 'Virgem', 'Senhora da Última Colheita', 'signo', 'terra', 42, 74, 90, 62, 3, 'Nenhuma mácula sobrevive ao seu olhar.'],
  ['libra', 'Libra', 'A Balança Imóvel', 'signo', 'ar', 60, 76, 84, 64, 5, 'Pesa almas com a mesma calma com que pesa plumas.'],
  ['escorpiao', 'Escorpião', 'Ferrão do Crepúsculo', 'signo', 'agua', 86, 60, 80, 70, 34, 'Perdoa uma vez. Quase nunca chega à segunda.'],
  ['sagitario', 'Sagitário', 'Flecha do Horizonte', 'signo', 'fogo', 76, 50, 58, 96, 16, 'Atirou uma flecha há mil anos. Ela ainda não caiu.'],
  ['capricornio', 'Capricórnio', 'O Que Sobe Sempre', 'signo', 'terra', 78, 88, 60, 48, 11, 'Subiu tão alto que o frio aprendeu seu nome.'],
  ['aquario', 'Aquário', 'Portador do Céu Líquido', 'signo', 'ar', 52, 58, 93, 78, 9, 'Derrama estrelas onde os outros veem água.'],
  ['peixes', 'Peixes', 'Sonho das Duas Correntes', 'signo', 'agua', 40, 62, 95, 74, 7, 'Nada para os dois lados do tempo.'],

  // ---------- 24 lendas (duas por signo) ----------
  ['crisomalo', 'Crisómalo', 'O Carneiro do Velo de Ouro', 'lenda', 'fogo', 64, 72, 66, 86, 21, 'Voou sobre o mar com o amanhecer preso à lã.', 'aries'],
  ['jasao', 'Jasão', 'Capitão dos Argonautas', 'lenda', 'fogo', 80, 64, 40, 74, 44, 'Roubou o velo, a glória e o próprio destino.', 'aries'],
  ['touro-creta', 'Touro de Creta', 'Fúria da Ilha Branca', 'lenda', 'terra', 93, 76, 22, 62, 46, 'Uma ilha inteira tremia quando ele corria.', 'touro'],
  ['minotauro', 'Minotauro', 'Senhor do Labirinto', 'lenda', 'terra', 95, 82, 28, 44, 58, 'Conhece todos os caminhos. Nenhum é para sair.', 'touro'],
  ['castor', 'Castor', 'O Gêmeo Mortal', 'lenda', 'ar', 72, 58, 36, 91, 15, 'Doma cavalos feitos de tempestade.', 'gemeos'],
  ['polux', 'Pólux', 'O Gêmeo Imortal', 'lenda', 'ar', 88, 70, 52, 75, 17, 'Dividiu a eternidade ao meio por um irmão.', 'gemeos'],
  ['carcino', 'Carcino', 'O Caranguejo de Lerna', 'lenda', 'agua', 58, 94, 30, 38, 26, 'Pequeno demais para vencer, teimoso demais para fugir.', 'cancer'],
  ['hidra', 'Hidra de Lerna', 'Nove Bocas, Uma Fome', 'lenda', 'agua', 87, 84, 70, 46, 72, 'Corte uma cabeça e ela agradece duas vezes.', 'cancer'],
  ['leao-nemeia', 'Leão de Nemeia', 'Pele que Lâmina Não Corta', 'lenda', 'fogo', 89, 98, 24, 65, 38, 'Lanças se quebram nele como gravetos.', 'leao'],
  ['hercules', 'Hércules', 'O dos Doze Trabalhos', 'lenda', 'fogo', 99, 80, 26, 60, 48, 'Segurou o céu uma vez. Achou leve.', 'leao'],
  ['astreia', 'Astreia', 'A Última a Partir', 'lenda', 'terra', 38, 68, 86, 72, 2, 'Deixou a Terra por último e apagou a luz.', 'virgem'],
  ['persefone', 'Perséfone', 'Rainha das Duas Estações', 'lenda', 'terra', 48, 66, 91, 56, 42, 'Metade flor, metade inverno.', 'virgem'],
  ['temis', 'Têmis', 'Voz da Lei Antiga', 'lenda', 'ar', 54, 83, 81, 50, 4, 'Os deuses mentem baixo perto dela.', 'libra'],
  ['nemesis', 'Nêmesis', 'O Troco dos Deuses', 'lenda', 'ar', 77, 56, 79, 83, 45, 'Chega sempre na hora exata do orgulho.', 'libra'],
  ['escorpiao-gaia', 'Escorpião de Gaia', 'Veneno da Terra-Mãe', 'lenda', 'agua', 82, 77, 42, 68, 54, 'Foi mandado para matar um só homem.', 'escorpiao'],
  ['orion', 'Órion', 'O Caçador Gigante', 'lenda', 'agua', 91, 62, 34, 82, 36, 'Prometeu caçar todas as feras. A Terra ouviu.', 'escorpiao'],
  ['quiron', 'Quíron', 'Mestre dos Heróis', 'lenda', 'fogo', 66, 63, 85, 80, 8, 'Ensinou todos a vencer, menos a própria dor.', 'sagitario'],
  ['croto', 'Croto', 'O Sátiro Arqueiro', 'lenda', 'fogo', 57, 44, 55, 93, 19, 'Inventou o aplauso entre uma flecha e outra.', 'sagitario'],
  ['pa', 'Pã', 'O Grito da Floresta', 'lenda', 'terra', 56, 53, 83, 81, 50, 'O pânico leva o nome dele.', 'capricornio'],
  ['amalteia', 'Amalteia', 'A Cabra da Abundância', 'lenda', 'terra', 36, 89, 78, 52, 1, 'Do chifre quebrado dela nasceu a fartura.', 'capricornio'],
  ['aguia-zeus', 'Águia do Trovão', 'Garras do Rei dos Céus', 'lenda', 'ar', 74, 46, 50, 99, 28, 'O relâmpago é só o rastro dela.', 'aquario'],
  ['deucaliao', 'Deucalião', 'Sobrevivente do Dilúvio', 'lenda', 'ar', 60, 86, 64, 48, 10, 'Refez a humanidade jogando pedras para trás.', 'aquario'],
  ['afrodite', 'Afrodite', 'Nascida da Espuma', 'lenda', 'agua', 32, 57, 97, 77, 31, 'Vence guerras sem levantar a voz.', 'peixes'],
  ['tifao', 'Tifão', 'Pai dos Monstros', 'lenda', 'agua', 97, 85, 74, 58, 79, 'Quando ele se levantou, os deuses viraram bichos e fugiram.', 'peixes'],

  // ---------- 23 demônios ----------
  ['voragio', 'Vorágio', 'Devorador de Marés', 'demonio', 'agua', 79, 81, 90, 57, 88, 'Bebeu um oceano e continua com sede.'],
  ['salmora', 'Salmora', 'A Viúva do Sal', 'demonio', 'agua', 58, 73, 94, 71, 83, 'Canta o nome de quem vai se afogar amanhã.'],
  ['abissal', 'Nhor', 'Olho do Abismo', 'demonio', 'agua', 72, 91, 88, 30, 92, 'Lá embaixo, é ele quem olha de volta.'],
  ['lodario', 'Lodário', 'Rei do Pântano Podre', 'demonio', 'agua', 83, 93, 56, 26, 76, 'Tudo o que afunda passa a ser dele.'],
  ['cruor', 'Cruor', 'Maré Vermelha', 'demonio', 'agua', 92, 59, 77, 84, 97, 'Onde há ferida, há uma porta para ele.'],
  ['mirelha', 'Mirelha', 'Reflexo Faminto', 'demonio', 'agua', 45, 65, 89, 90, 74, 'Não olhe duas vezes para a mesma poça.'],
  ['brasmor', 'Brasmor', 'Senhor da Forja Morta', 'demonio', 'fogo', 98, 87, 62, 40, 90, 'Forja armas com os ossos de quem as pediu.'],
  ['cinzaria', 'Cinzária', 'Noiva das Cinzas', 'demonio', 'fogo', 55, 51, 96, 79, 81, 'Cada passo dela apaga uma casa do mapa.'],
  ['ignavio', 'Ignávio', 'Fogo que Rasteja', 'demonio', 'fogo', 81, 67, 71, 73, 69, 'Não tem pressa. O fogo sempre chega.'],
  ['zhar', 'Zhar', 'Piromante Sem Rosto', 'demonio', 'fogo', 63, 48, 98, 76, 86, 'Queimou o próprio rosto para ver melhor.'],
  ['escoria', 'Escoriã', 'Cavaleira do Magma', 'demonio', 'fogo', 90, 79, 53, 69, 78, 'Sua armadura nunca terminou de esfriar.'],
  ['fagulho', 'Fagulho', 'Mil Dentes de Brasa', 'demonio', 'fogo', 68, 41, 65, 97, 62, 'Ri antes, morde durante e ri depois.'],
  ['ossario', 'Ossário', 'Catedral de Ossos', 'demonio', 'terra', 85, 96, 67, 24, 94, 'Cada túmulo é um tijolo dele.'],
  ['raizama', 'Raizama', 'A Floresta que Odeia', 'demonio', 'terra', 80, 90, 75, 32, 73, 'Suas raízes lembram o nome de cada machado.'],
  ['tumulano', 'Tumulano', 'O Coveiro Eterno', 'demonio', 'terra', 88, 80, 58, 43, 84, 'Já cavou a sua. Só falta a data.'],
  ['ferrugem', 'Ferrúgia', 'A Que Corrói Coroas', 'demonio', 'terra', 65, 69, 87, 59, 80, 'Reinos inteiros caíram por um toque dela.'],
  ['gorgulho', 'Gorgulho', 'Enxame das Tumbas', 'demonio', 'terra', 70, 55, 61, 87, 71, 'É um só. São dez mil.'],
  ['lamuria', 'Lamúria', 'Coro dos Esquecidos', 'demonio', 'ar', 46, 61, 92, 85, 87, 'Quem escuta até o fim entra para o coro.'],
  ['sussurro', 'Sussurro', 'O Que Fala por Dentro', 'demonio', 'ar', 34, 60, 99, 80, 93, 'Aquela ideia ruim? Foi ele.'],
  ['corvania', 'Corvânia', 'Rainha das Penas Negras', 'demonio', 'ar', 69, 54, 84, 92, 77, 'Cada pena é a alma de um traidor.'],
  ['pestevento', 'Pestevento', 'Hálito da Praga', 'demonio', 'ar', 73, 71, 85, 63, 96, 'Uma cidade por suspiro.'],
  ['vendaval', 'Vendaval', 'Lâmina sem Corpo', 'demonio', 'ar', 87, 47, 57, 98, 82, 'Você sente o corte antes de ouvir o vento.'],
  ['umbrael', 'Umbrael', 'Asa do Eclipse', 'demonio', 'ar', 89, 75, 86, 88, 99, 'Quando as asas dele se abrem, o dia desiste.'],

  // ---------- a carta Super Trunfo ----------
  ['ofiuco', 'Ofiúco', 'O 13º Signo', 'trunfo', 'eter', 90, 90, 90, 90, 10, 'Apagado do céu. Só os doze que o expulsaram podem vencê-lo.'],
];

const ZOD = B.map((c, i) => ({
  n: i, baralho: 'zodiaco', img: `img/cartas/${c[0]}.webp`, id: c[0], nome: c[1], titulo: c[2], tipo: c[3], elemento: c[4],
  v: [c[5], c[6], c[7], c[8], c[9]], lore: c[10], signo: c[11] || (c[3] === 'signo' ? c[0] : null),
}));
// baralhos com figuras próprias: 60 cartas cada, numeradas a partir de "base"
const comFigura = (lista, baralho, base) => lista.map((c, i) => { const num = String(i + 1).padStart(2, '0'); return { n: base + i, baralho, id: `${baralho}-${num}`, num, img: `img/${baralho}/${num}.webp`, nome: c[0], titulo: c[1], tipo: c[2], elemento: c[3], v: c.slice(4, 9), lore: c[9], signo: null }; });
const HPC = comFigura(HP, 'hp', 60), JPC = comFigura(JP, 'jp', 120);
export const CARTAS = [...ZOD, ...HPC, ...JPC];

export const BARALHOS = {
  zodiaco: {
    nome: 'Zodíaco', capa: 4, atributos: ATRIBUTOS, cartas: ZOD.map(c => c.n), elementos: ['agua', 'fogo', 'ar', 'terra'],
    filtros: [['todas', 'Todas'], ['signo', 'Signos'], ['lenda', 'Lendas'], ['demonio', 'Demônios'], ['agua', 'Água'], ['fogo', 'Fogo'], ['ar', 'Ar'], ['terra', 'Terra']],
    trunfoVence: 'Ofiúco vence qualquer força.', trunfoCai: 'Os signos derrubam Ofiúco.',
  },
  hp: {
    nome: 'Harry Potter', foto: true, capa: 60, cartas: HPC.map(c => c.n), elementos: ['grif', 'sons', 'lufa', 'corv'],
    atributos: [{ id: 'magia', nome: 'Magia' }, { id: 'coragem', nome: 'Coragem' }, { id: 'inteligencia', nome: 'Inteligência' }, { id: 'lealdade', nome: 'Lealdade' }, { id: 'maldicao', nome: 'Trevas', menor: true }],
    filtros: [['todas', 'Todas'], ['grif', 'Grifinória'], ['sons', 'Sonserina'], ['corv', 'Corvinal'], ['lufa', 'Lufa-Lufa'], ['criatura', 'Criaturas'], ['trouxa', 'Trouxas'], ['algoz', 'Vencem Voldemort']],
    trunfoVence: 'Voldemort vence qualquer força.', trunfoCai: 'Voldemort encontrou quem pode vencê-lo.',
  },
  jp: {
    nome: 'Jurassic', foto: true, capa: 150, cartas: JPC.map(c => c.n), elementos: ['carn', 'herb', 'humano'],
    atributos: [{ id: 'forca', nome: 'Força' }, { id: 'velocidade', nome: 'Velocidade' }, { id: 'inteligencia', nome: 'Inteligência' }, { id: 'sobrevivencia', nome: 'Sobrevivência' }, { id: 'caos', nome: 'Caos', menor: true }],
    filtros: [['todas', 'Todas'], ['humano', 'Humanos'], ['carn', 'Carnívoros'], ['herb', 'Herbívoros'], ['voa', 'Voadores'], ['mar', 'Marinhos'], ['hibr', 'Híbridos'], ['algoz', 'Vencem a Indominus']],
    trunfoVence: 'A Indominus Rex vence qualquer força.', trunfoCai: 'A Indominus Rex encontrou quem a derrotou.',
  },
};
export const TIPOS = { signo: 'Signo', lenda: 'Lenda', demonio: 'Demônio', trunfo: 'Super Trunfo' };
