# Eclipse: Super Trunfo do Zodíaco

Jogo de cartas para celular no estilo Super Trunfo: 12 signos, 24 lendas, 23 demônios e Ofiúco, a carta Super Trunfo. Feito em HTML, CSS e JavaScript puro (sem build), instalável como app (PWA) no Android e no iPhone e jogável sem internet contra o bot.

- Jogo: https://supertrunfo-zodiaco.vercel.app
- Cada jogador recebe 30 cartas; quem vence a rodada escolhe a próxima força
- Maior valor vence; em Maldição, o menor vence
- Elementos dão 10 pontos de vantagem: água > fogo > ar > terra > água
- Três baralhos de 60 cartas: Zodíaco, Harry Potter e Jurassic (uso pessoal), escolhidos ao começar a partida
- Aposta crescente: o vencedor pega 1 carta do rival; depois de 20, 40 e 60 rodadas pega 2, 3 e 4 (na partida rápida, depois de 10, 20 e 30)
- Bot em três níveis e partida online por código de sala
- Ranking geral (5 pontos por vitória online; 1, 2 ou 3 contra o bot), 13 conquistas e reações rápidas no online

## Onde mexer

| O quê | Arquivo |
|---|---|
| Nomes, valores e textos das cartas | `js/cards.js` (depois rode `node tools/gerar-sql.mjs` e aplique `supabase/cartas.sql`) |
| Baralhos Harry Potter e Jurassic: nomes, valores e textos | `js/cards-hp.js` e `js/cards-jp.js` (mesmo processo) |
| Figuras desses baralhos | `img/hp/` (792 x 560) e `img/jp/` (804 x 540), de `01.webp` a `60.webp` |
| Ilustrações | `img/cartas/<id>.webp`, quadradas (720 x 720) |
| Regras | `js/engine.js` (solo) e `supabase/001_salas.sql` (online) |
| Ranking e reações (servidor) | `supabase/002_ranking_reacoes.sql` |
| Conquistas | lista `CONQ` em `js/main.js` |
| Telas | `index.html`, `css/style.css`, `js/main.js` |

Ao trocar uma ilustração mantendo o mesmo nome de arquivo, aumente `ec-imagens-1` em `sw.js` e em `js/main.js` para os celulares baixarem a nova.

## Online

As salas ficam na tabela `ec_rooms` do Supabase e o ranking na `ec_ranking`. O app não lê as tabelas: só chama as funções `ec_criar`, `ec_entrar`, `ec_estado`, `ec_jogar`, `ec_revanche`, `ec_sair`, `ec_reagir`, `ec_bot` e `ec_ranking_top`. Para montar o banco do zero, aplique `001_salas.sql`, `002_ranking_reacoes.sql`, `003_aposta_crescente.sql`, `004_baralho_hp.sql`, `005_baralho_jurassic.sql` e `cartas.sql`, nessa ordem. As pilhas ficam no servidor e cada jogador recebe apenas a própria carta do topo, então ninguém consegue ver a carta do outro antes da hora.

No ranking, a vitória online é registrada pelo servidor. O resultado contra o bot é enviado pelo aparelho (até 80 por dia), então vale como placar entre amigos, não como competição à prova de trapaça.

## Testes

`node tools/simular.mjs 2000` joga milhares de partidas entre bots e mostra duração e equilíbrio das cartas.

## Créditos

Figuras das cartas compostas com ícones de [game-icons.net](https://game-icons.net) (Lorc, Delapouite e outros autores), licença CC BY 3.0, modificados. Fontes Grenze Gotisch e Alegreya Sans (SIL Open Font License).
