# BookLie: Telas e fluxos

Referência visual principal: `docs/design/references/01-principal-manga-app.webp`. Tokens e componentes em `DESIGN.md`.

## Navegação

Tab bar de vidro, fixa embaixo: **Hoje · Estante · (+) · Estatísticas · Perfil**, só com os ícones (o nome fica para o VoiceOver). O (+) é um botão rosa redondo no centro.

| Rota | Tela | Tab bar |
|---|---|---|
| `/` | Hoje | sim |
| `/estante` | Estante | sim |
| `/adicionar` | Adicionar livro (busca) | não |
| `/adicionar/confirmar` | Confirmar livro | não |
| `/livro/:bookId` | Detalhe | não |
| `/jornada` | Minha jornada (timeline dos lidos) | não |
| `/leitura/:bookId?` | Hora da leitura (timer) | não |
| `/estatisticas` | Estatísticas (v1: placeholder "em breve" da Amelie) | sim |
| `/perfil` | Perfil | sim |
| `/bem-vinda` | Onboarding | não |

Bottom sheets (painéis que sobem de baixo, sem rota): **Registrar leitura**, **Avaliar**, **Começar a ler**, **Menu do livro**, **Compartilhar leitura** (§7.1).

Tela cheia: o manifest usa `display: fullscreen`, que no Android esconde a barra de status e a de navegação (no iPhone vale o `black-translucent`, com o app por baixo da barra). Mudar o manifest só chega no Android depois que o Chrome atualiza o app instalado, ou reinstalando.

Regra de entrada: sem sessão → `/bem-vinda`. Com sessão e `profiles.onboarded = false` → `/bem-vinda` no passo do nome.

---

**Voltar puxando:** toda tela que sobe de baixo (livro, jornada, coleções, citações, conquistas, retrospectiva, lojinha…) desce com o dedo quando a rolagem está no topo; soltar depois de 120 px (ou num puxão rápido) volta para a anterior, senão ela volta para o lugar. Gesto de lado fica com o carrossel. Abas e boas-vindas não têm.

## 1. Onboarding (`/bem-vinda`)

Passos em tela cheia, com a ilustração do ícone da Amelie e um indicador de passo.

1. **Instalar** (só no iPhone/iPad, quando **não** está em standalone):
   - "Instale o BookLie na sua Tela de Início"
   - 3 passos ilustrados: tocar em **Compartilhar** ⬆️ → **Adicionar à Tela de Início** → abrir pelo ícone da Amelie.
   - Sem botão de pular no iOS (login e push dependem disso). Em computador ou Android, pular este passo.
2. **Entrar:** "Entrar com Google" (botão claro com o logo do Google). Erro → "Não deu certo. Tentar de novo".
3. **Nome:** "Como a Amelie te chama?", campo já preenchido com **Poquela**.
4. **Lembrete (v1.1):** escolher o horário (de 15 em 15 min, padrão 21:00) e o botão **"Ativar lembretes da Amelie"**, que pede a permissão. "Agora não" segue em frente. Na v1 este passo não existe.
5. **Primeiro livro:** "Qual livro você está lendo agora?", com os botões **Buscar livro** (→ `/adicionar`) e "Depois". Grava `onboarded = true`.

## 2. Hoje (`/`)

Referência: `docs/design/references/07-home-livros-drawer.jpg`. Duas camadas:

**Topo, "Lendo agora"** (~380 px):
- Fundo = a capa do livro ativo, ampliada e desfocada, com um véu escuro leve. Ao deslizar para outro livro, a cor do fundo muda (transição de 0,5 s; sem transição com `prefers-reduced-motion`).
- Cabeçalho branco: data + título "Lendo agora" + sino de avisos (bolinha rosa com aviso não lido; abre o painel `avisos`, §10.3) + botão de busca, os dois de vidro.
- Carrossel com scroll-snap, um item por Leitura `reading`: capa 122×183 (abre o detalhe) e, à direita, título em Quicksand, autor, "**42%**, faltam 153 páginas", barra pastel e botão pastel **Registrar leitura**. O próximo livro aparece "espiando" na direita. Bolinhas indicam o livro ativo.
- Sem livros lendo: o topo mostra a Amelie + "Que tal começar um livro da fila?".

**Gaveta rosinha** (cantos de 32 px, sobe por cima do topo):
1. **Amelie + streak:** avatar, mensagem sorteada (`MESSAGES.md`, ordem: voltou depois de dias > streak em risco > meta batida > mensagem do dia) e o chip 🔥 N. Tocar no chip abre um mini-sheet: streak atual, maior streak e "❄️ congelamento disponível/usado esta semana".
2. **Hora da leitura:** card "Hora da leitura" (ícone de timer, "Timer com chuva, mar ou música") que abre `/leitura/{livro do carrossel}` (§11).
3. **Lojinha:** card "Lojinha da Amelie" com o saldo ("342 biscoitinhos" ou "Devendo 120 biscoitinhos") que abre `/loja`. Some para quem não tem loja; para o Arthur mostra o cartão dela.
4. **Semana em foguinhos + meta:** 7 dias (seg–dom), âmbar = leu, pastel = hoje, tracejado = ainda não chegou, ❄️ = congelado. Embaixo, a barra "20 de 30 páginas hoje" (some se não houver prazos).
5. **Próximos da fila:** lista de Leituras `want` (capa, título, autor, páginas), da mais antiga para a mais nova na fila. "Ver todos" leva à Estante, aba Quero ler.

**Vazio** (nenhum livro): sino no topo, Amelie + "Sua estante está vazia, {nome}! Vamos adicionar o primeiro?" + botão **Adicionar livro**, e o card da lojinha embaixo (a conta do Arthur costuma cair aqui).

## 3. Registrar leitura (sheet)

- Título: nome do livro + mini capa.
- Controle segmentado de vidro: **Estou na página** | **Li X páginas**.
- Campo numérico grande (`inputmode="numeric"`), com foco automático.
- Prévia ao vivo: "142 → 160 · +18 páginas · **47%**".
- **Salvar** (rosa, largura total). Desabilitado se o valor for inválido (PRD §4.1).
- Ao salvar:
  - Fecha o sheet, e a % do card/detalhe anima até o novo valor (contador de 600 ms).
  - Aviso de vidro embaixo, "Leitura salva" + **Compartilhar** (abre §7.1), que some em 6 s.
  - Se bateu a meta do dia agora: toast/banner de comemoração com uma mensagem "Meta batida".
  - Se chegou na última página: abre "Terminou? 🎉" com **Sim, terminei!** (→ Avaliar) | **Ainda não** (o registro fica, o status não muda).

## 4. Adicionar livro (`/adicionar`)

- Header com campo de busca de vidro (foco automático): "Título, autor ou ISBN". Ao lado, o ícone de **scanner** (v1.1).
- Resultados em seções: **Open Library** e **Google Books** (PRD §4.6). Cada item: capa 48×72 (placeholder com a cor do hash se não houver capa), título, autor, ano e "336 págs" se houver.
- Estados: digitando (<3 caracteres) → dicas; carregando → 3 linhas skeleton; sem resultado → Amelie + "Não achei esse, {nome}"; offline → "Sem conexão. Tente de novo ou cadastre manualmente".
- Rodapé fixo: **Cadastrar manualmente**.
- Tocar num resultado → Confirmar.

### Confirmar livro (`/adicionar/confirmar`)
- Capa grande centralizada (v1.1: "Tirar foto da capa" / "Foto da lombada").
- **Recortar** (toda foto de capa ou lombada, aqui e no Editar livro): painel com a foto e os 4 cantos já detectados no livro; ela arrasta para ajustar (lupa acima do dedo). **Realçar** liga um contraste leve. **Pronto** desentorta e recorta; **Usar como está** fica com a foto inteira. A lombada sai sempre em pé: foto deitada gira 90° para a esquerda. Na lombada, antes de usar, vem a **prévia** de como ela fica na estante, com **Girar** (90° por toque), **Usar esta foto** e **Recortar de novo**. Fechar o painel descarta a foto.
- Campos editáveis: título*, autor(es), **páginas*** (com o aviso "Use o número do seu exemplar"), editora, ano, sinopse (textarea).
- **Status:** segmentado `Quero ler | Lendo | Já li`.
  - **Lendo:** "Comecei em" (data, padrão hoje) + "Quero terminar até" (data opcional), com a prévia "≈ 18 páginas por dia".
  - **Já li:** "Terminei em" (data) + estrelas + comentário opcionais.
- **Salvar na estante** → vai para o detalhe do livro novo.
- Mesmo livro já na estante (mesmo ISBN, ou título+autor iguais): aviso "Esse já está na sua estante" com **Ver livro** | **Adicionar mesmo assim**.

## 5. Estante (`/estante`)

- Título grande "Estante". À direita: botão de grade (menu rápido estilo iOS, cartão `surface` que cresce do botão: Conquistas, Coleções, Citações; fecha tocando fora ou com Esc), busca (filtra por título/autor) e o alternador **lista ⇄ prateleira**.
- Abas com contador: **Lendo (2) · Quero ler (8) · Lidos (14) · Abandonados (1)**. A aba escolhida fica salva em `localStorage`.
- **Visão lista** (igual ao "My Library" da referência):
  - **Lendo:** linha com capa 64×96, título, autor, "pág. 142 · 42%" em rosa e "último registro há 2 dias".
  - **Quero ler:** grade de 3 colunas com capa e título. Ordem: os adicionados por último primeiro.
  - **Lidos:** grade de 3 colunas com capa, estrelas e selo "2x" quando houver. Ordem: `finished_on` mais recente primeiro.
  - **Abandonados:** lista com opacidade 0,5 e "parou em 37%".
- **Visão prateleira:** os livros da aba ativa em prateleiras de vidro horizontais. Cada livro é uma lombada: largura proporcional às páginas (entre 28 e 56 px), altura entre 150 e 180 px (variação fixa por hash do id), cor `spine_color` (ou a foto da lombada, v1.1: aí a lombada fica com 180 px e a largura da proporção da foto, de 18 a 56 px, para a foto caber inteira) e título vertical. Os abandonados ficam esmaecidos. Tocar abre o detalhe.
- **Vazio por aba:** Amelie + uma frase ("Nenhum livro aqui ainda").
- Na aba **Lidos**, o botão **Ver minha jornada** abre a timeline (seção 5.1).

### 5.1 Minha jornada (`/jornada`)
- Timeline de todos os livros terminados, do mais recente ao mais antigo, agrupada por ano (marco rosa antigo com o ano).
- Cada marco: data em que terminou (dia + mês) e um card com capa 52×78, título, selo "2x" se for releitura, autor, estrelas e o começo do comentário em itálico (2 linhas). Tocar abre o detalhe.
- Subtítulo: "N livros lidos desde {mês e ano do primeiro}".
- Vazio: Amelie + "Quando você terminar o primeiro livro, a sua jornada começa aqui."

### 5.1.1 Conquistas (`/conquistas`)
- Pelo botão de grade no topo da Estante (menu rápido: Conquistas, Coleções, Citações).
- Título, "N de 15 selos". **Desafios**: 3 cartões (semana, mês, ano) com ícone, título, "+100" com osso, barra, "3 de 5 dias" e "Até 1 de nov"; feito = cartão rosa com ✓ e "Feito!". Ano sem meta: "Escolher quantos livros ler este ano" (painel `meta-ano`: atalhos 6/12/24/52 e campo).
- **Selos**: grade 3 colunas, medalha de 76 px rosa com ícone quando ganho; bloqueado = cinza com cadeado e anel de progresso nos que contam ("5 de 10").

### 5.2 Coleções (`/colecoes` e `/colecao/:id`)
- Entrada: menu rápido do botão de grade no topo da Estante (Conquistas, Coleções, Citações) e o item **Coleções** do menu ⋯ do livro (painel `colecoes`: marcar em quais está ou criar uma nova já com ele).
- Lista: um card por coleção, fundo no tom da primeira capa (20% sobre `surface`), mosaico 2×2 das 4 primeiras capas, nome, "N autores" e a contagem grande "21 livros". Botão + abre o painel `nova-colecao`; ao criar, abre a coleção com o painel `livros`.
- Coleção: título, "N livros", chip "Adicionar livros" (painel `livros`: busca e lista da estante com marcador; cada toque grava na hora) e grade 3 colunas de capas. Lápis abre `editar-colecao` (renomear, apagar; os livros continuam na estante).
- Vazio: Amelie + "Junte seus livros do seu jeito…" com "Criar coleção".

### 5.3 Citações (aba do livro e `/citacoes`)
- Aba **Citações** no detalhe do livro (entre Histórico e Parecidos): chip "Nova citação" e cartões (foto da página e/ou trecho entre aspas, "Página N"). `/citacoes` mostra todas, com o título do livro.
- **Nova/Editar citação** (painéis `nova-citacao`, `editar-citacao&citacao=…`): "Tirar foto da página" abre a câmera e passa pelo Recortar (com realce para a letra), trecho digitado (opcional com foto), página. Precisa de foto ou texto. A foto entra na fila do sync, então funciona offline.
- **Compartilhar citação** (painel `citacao&citacao=…`): prévia do PNG; Mostrar Foto/Texto (quando tem os dois), Fundo Transparente (story) ou Cartão rosinha (WhatsApp, que pinta o transparente de preto), cor do texto (só no transparente) e marca BookLie. "Enviar ou salvar" abre o compartilhar do iPhone; "Copiar para o story" copia a imagem.

## 6. Detalhe do livro (`/livro/:bookId`)
- Voltar e ⋯ ficam presos no topo ao rolar (sticky), por cima do conteúdo.

Layout da tela "Boku no Hero" da referência 01:

1. **Hero (topo, 470 px):** a capa nítida na largura toda (alinhada pelo topo), e um degradê de `--bg` subindo por cima dela: capa inteira até 38%, 78% de fundo em 61%, só fundo a partir de 80% (canvas "Tela do livro"). Uma máscara some o hero em transparência nos últimos 15% (sem ela, alguns celulares mostravam 1 px da cor da capa como uma linha na altura dos botões). Botões de vidro em cima: **voltar** (esquerda) e **⋯ menu** (direita).
2. **Bloco de identidade** (sobre a parte esmaecida da capa, sem capa pequena ao lado): chip de status (e "2x" se houver), título (34 px, negrito, até 3 linhas), autor, editora e ano, e as estrelas, se avaliado.
3. **Ação principal**, conforme o status:
   - `reading`: botão rosa **Registrar leitura** (com o botão de vidro de compartilhar ao lado, §7.1) + barra "42% · pág. 142 de 336" + linha da meta.
   - `want`: **Começar a ler** (sheet com início e prazo + prévia de pág/dia).
   - `finished`: **Avaliar** (se ainda não avaliou) ou **Reler**.
   - `abandoned`: **Retomar leitura**.
4. **Abas** (segmentado de vidro): **Detalhes · Histórico · Parecidos**.
   - **Detalhes:** sinopse (recolhida em 6 linhas, com "ler mais"), páginas, editora, ano, ISBN, assuntos (chips), datas da leitura atual (início, prazo, fim).
   - **Histórico (timeline):** referência `08-historico-timeline.jpg`. Linha vertical pastel com um marco por dia de leitura (mais recente no topo): data à esquerda (dia em Quicksand + mês) e um card "+8 páginas, chegou na página 111" com botão de editar (lápis) → editar/apagar o registro. O último marco é "Começou a ler" (com o prazo escolhido), em âmbar. Leituras anteriores aparecem abaixo como marcos "1ª leitura, terminada em 3 de fev de 2025" com as estrelas e o comentário.
   - **Parecidos:** v1 → Amelie "Em breve vou farejar livros parecidos pra você 🐾". v1.1 → carrossel de capas; tocar abre uma prévia (sheet) com sinopse e **Quero ler**.
5. **Menu ⋯:** Editar livro, Mudar status (Abandonar / Retomar), Reler (se `finished`), Excluir livro (confirmação: "Apagar {livro} e todo o histórico?").

## 7. Avaliar (sheet)

- "Que nota {livro} merece?"
- 5 estrelas grandes: tocar na metade esquerda = meia estrela. Arrastar desliza a nota.
- Comentário: textarea "O que você achou?" (até 2.000 caracteres, com contador a partir de 1.800).
- **Salvar** | **Depois**. Ao salvar pela primeira vez: comemoração "Livro terminado"; vindo do "Terminei", o Salvar já abre o Compartilhar leitura (§7.1) com o adesivo de livro terminado.

## 7.1 Compartilhar leitura (sheet, painel `compartilhar&livro=…`)

Adesivo PNG **transparente**, no estilo do resumo de corrida do Strava, para colar por cima de uma foto no story. Gerado no aparelho (canvas, `src/lib/sticker.ts`); não grava nada nem dá biscoitinhos.

- **Entradas:** aviso "Leitura salva" depois de registrar (§3) e o botão de vidro ao lado da ação principal do detalhe (§6, itens 3: Registrar leitura, Avaliar ou Reler).
- **Prévia** em cima, sobre um fundo trocável que nunca entra no PNG: **Transparente** (xadrez) | **Foto clara** | **Foto escura**.
- **Modelo:** **Capa** (capa grande, título, % e números em linha), **Linha** (capa à esquerda, números empilhados), **Números** (sem capa, cada número com o nome em cima) ou, só com o livro terminado, **Ficha** (ficha de biblioteca: papel pautado com recorte branco, a capa presa com fita, "Terminei!", Comecei/Terminei/Páginas, "14 dias de leitura" grande, as estrelas, o comentário e o carimbo LIDO com a data).
- **Livro** (Capa, Linha e Ficha): **Capa reta** ou **Em pé (3D)**, o mesmo livro do Book3D da Hoje (virado 32°, corte das páginas, grossura pelo número de páginas), desenhado no canvas. Padrão: em pé.
- **Cores da Ficha:** **Papel** Creme, Rosinha ou Branco; **Cor do destaque** (número, carimbo, margem) Vinho, Tinta, Verde ou Azul. Os outros modelos usam a **Cor do texto**.
- **Cor do texto:** Branco (sombra escura, padrão), Escuro ou Vinho (halo claro).
- **Prévia rápida:** a prévia é o próprio canvas; o PNG só é gerado quando ela para de mexer (350 ms), e é ele que vai no Copiar e no Salvar ou compartilhar.
- **Mostrar** (interruptores): lendo, Progresso, Páginas de hoje e Sequência ligados; Meta do dia e Livros no ano desligados. Terminado: "Lido 100%", **Tempo de leitura** ("Li em 12 dias", de `started_on`, ou do primeiro registro, até `finished_on`) e **Nota** ligados; Hoje, Sequência e Livros no ano desligados. Só aparece o que existe (ex.: sem leitura hoje, não há "Páginas de hoje"). Marca BookLie no pé do adesivo, à escolha: **Nenhuma | Nome | Amelie | Os dois** (padrão: os dois, a Amelie em círculo ao lado do nome; se a imagem não carregar, cai para o nome).
- **Capa:** sempre tenta a capa de verdade. As de fora (Google Books não manda CORS) passam pelo `/api/capa` (função da Vercel que só aceita os sites de capa); se mesmo assim falhar, usa a capa gerada do app (cor do livro + título).
- **Copiar adesivo** (principal): copia o PNG; o Instagram cola como adesivo no story ("toque e segure na tela e escolha Colar"). **Salvar ou compartilhar:** abre o compartilhar do iOS com o arquivo (Salvar imagem, Instagram, WhatsApp); sem suporte, baixa o PNG.

## 8. Estatísticas (`/estatisticas`, v1.1)

- Seletor de ano (o atual por padrão).
- Tiles de vidro (2×2): **Livros lidos**, **Páginas lidas**, **Streak atual 🔥**, **Maior streak**.
- **Calendário estilo GitHub:** 53 colunas × 7 linhas (seg a dom), com rolagem horizontal começando no fim (hoje). 5 tons de rosa por páginas no dia: 0 / 1–9 / 10–24 / 25–49 / 50+. Dias congelados com ❄️. Tocar num dia mostra uma tooltip "12 de out · 34 páginas". Legenda "menos ▢▢▢▢▢ mais".
- **Lidos em {ano}:** grade de capas com as estrelas.

### 8.1 Retrospectiva (`/retrospectiva/:ano`)
- Entrada: cartão vinho "Seu {ano} em livros" nas Estatísticas (do ano escolhido, só se o ano tem livro terminado ou página lida). No ano atual é "até agora".
- Telas de story em tela cheia, com barrinhas no topo e X para fechar. Tocar no terço da esquerda volta, no resto avança. Cada tela tem a sua cor (rosa, vinho, papel, âmbar).
- Ordem (as sem dado somem): abertura com a Amelie; livros terminados (número + leque de capas); páginas, dias de leitura e maior sequência do ano; mês mais forte (barras dos 12 meses); favorito (maior nota; empate = o terminado por último; com o comentário); recordes (livrão, devorado mais rápido, autor do ano se 2+ livros); citação do ano (o trecho digitado mais longo); fim com a mensagem da Amelie e "Compartilhar meu ano".
- Compartilhar gera um PNG 1080×1920 (story): título, até 6 capas, livros/páginas/sequência, favorito e a marca BookLie.

## 9. Perfil (`/perfil`)

- Avatar da Amelie, apelido, "Conectada com Google" e um resumo: livros lidos, dias seguidos (🔥) e livros na estante.
- Grupos estilo Ajustes do iOS, com o nome em cima:
  - **Você:** "Como a Amelie te chama" (salva ao sair do campo) e **Meta do ano** (Sem meta ou 3 a 100 livros; a mesma do desafio anual).
  - **Leitura** (deste aparelho): Registrar por (página em que estou / páginas que li: o modo que o painel abre), duração e som padrão da Hora da leitura.
  - **Lembrete** (v1.1): toggle, horário e **Só se ainda não li** (não manda se o dia já tem leitura). Permissão negada: "Ative as notificações em Ajustes > Notificações > BookLie".
  - **Movimento e som** (deste aparelho): Menos animação (vale mesmo sem o ajuste do iPhone), confete nas comemorações, sininho no fim do timer.
  - **Atalhos:** Conquistas, Coleções, Citações, Minha jornada, Retrospectiva do ano e Lojinha (se tiver).
  - **Dados:** o que ainda não subiu ("Tudo salvo", "N mudanças na fila", "Sem internet") com **Sincronizar**; fora do app instalado, como instalar na Tela de Início.
  - **Conta:** Fuso horário e **Sair da conta** (com o aviso de mudanças não enviadas, ARCHITECTURE §4).
- Rodapé: "Feito com 💗 para a Poquela · v1.2".

## 10. Lojinha (`/loja`)

Referências: apps de banco (saldo enorme no topo escuro com ações de vidro; card de meta em degradê pastel com barra segmentada; tela de "enviar dinheiro" com o valor gigante no meio), com as cores do BookLie. Só com internet: sem rede, mostra o erro com **Tentar de novo**.

Estrutura das duas visões, como no Hoje:
- **Topo vinho** (`--rose-ink-strong`) com dois brilhos desfocados (rosa e âmbar). Em cima, voltar e um chip com a Amelie e o nome dela, os dois em `.glass-dark`. Embaixo, "Seu saldo" e o número enorme em Quicksand com "biscoitinhos" pequeno ao lado (devendo, o número fica positivo e o rótulo diz "devendo"), e a linha do cartão ("1.142 disponíveis no cartão, limite 800"). Por fim, a fileira de ações em pílulas de vidro com o nome embaixo.
- **Gaveta rosinha** subindo por cima, com o **card de meta** em degradê pastel (rosa → creme → âmbar): ícone, "Rumo aos 500", porcentagem grande, "342 de 500" e uma barra de 24 segmentos. Devendo, vira "Pagando a dívida", com a parte do limite usada em âmbar.

### 10.1 Vitrine (conta dela)
- Ações: **Extrato** (painel `extrato`), **Vitrine** e **Pedidos** (rolam até a seção; Pedidos mostra quantos estão pendentes).
- **Vitrine:** chips para filtrar (Tudo, Livros, Marca-textos, Doces, Presentes; só as seções com item; o ativo é a pílula escura) e grade de 2 cards brancos: foto (ou ícone da seção em degradê), nome e preço com ossinho. Esgotado fica esmaecido e não abre.
- Item → painel `item&item={id}`: foto pequena no cabeçalho, o total enorme no meio, "depois do resgate" (sobra, fica devendo ou passa do limite) e a quantidade com − / + (de 1 a 99). **Resgatar por N** → comemoração com mensagem da Amelie (`MESSAGES.md`, "Resgate feito").
- **Meus pedidos:** card branco com ícone, nome ×quantidade, dia, status (Pendente, Entregue, Cancelado, Recusado) e total. Pendente tem **Cancelar pedido** (com confirmação).
- **Extrato:** um lançamento por dia de leitura, por bônus e por resgate, com ícone; cancelados e recusados riscados.

### 10.2 Gestão (conta do Arthur)
- Sem loja ainda: "Abrir a lojinha" com o e-mail do Google dela.
- O mesmo topo com o saldo dela. Ações: **Bônus** (painel `bonus`: biscoitinhos + motivo), **Novo item** (painel `vitrine`), **Limite** (painel `limite`) e **Extrato**.
- **Para entregar:** **Entreguei** / **Recusar** (com confirmação).
- **Vitrine:** lista dos itens; tocar abre o painel `vitrine&item={id}`: foto (galeria ou câmera), nome, seção, preço, esgotado e **Tirar da vitrine**.
- **Pedidos fechados** embaixo.

### 10.3 Avisos (painel `avisos`, do sino do Hoje)
- Os 50 avisos mais recentes, com ícone, texto (`MESSAGES.md`, "Avisos da lojinha") e dia. Os não lidos em negrito; abrir o painel marca todos como lidos.
- **Abrir a lojinha** no fim, para quem tem loja.

## 11. Hora da leitura (`/leitura/:bookId?`)

Timer imersivo (referência: app de respiração com círculos). Tela cheia, sem tab bar. Só local: não grava nada na conta.

- **Fundo:** liso, na cor mais escura do app (`--text`). A barra de status (quando aparece) fica da mesma cor (`theme-color`).
- **Topo:** voltar e o chip do som (botões claros lisos, sem vidro) ("Chuva ⌄"), que abre o painel `som`.
- **Centro:** a Amelie num círculo com 72 barrinhas de som em volta (visualizador de música, `SoundRing`): com o timer correndo, cada barra segue uma faixa de frequência do som tocando (graves embaixo, agudos em cima, espelhado) e a Amelie pulsa com os graves; em Silêncio depois de abrir o Spotify por aqui, uma batida própria (~96 bpm: o celular não deixa um site ouvir outro app); parado ou em Silêncio, uma onda leve; com movimento reduzido, quieto. Embaixo, o tempo em Quicksand 56 e o título do livro / "Pausado" / "Tempo concluído".
- **Antes de começar:** durações 10, 20, 30, 40, 50 e 60 em botões redondos claros (a escolhida em rosa), − e + de 5 em 5 (5 min a 3 h) e o botão redondo rosa ▶. A duração e o som ficam lembrados no aparelho.
- **Correndo:** ⏸ no centro e ■ Encerrar à esquerda. O relógio conta pelo horário de fim: segue certo com a tela bloqueada.
- **Fim:** sininho, "Tempo concluído" e o painel do Registrar (§3) já sobe ali mesmo para ela anotar as páginas (se o livro está em `reading`). Fechado, ficam **Registrar páginas lidas** (abre de novo) e "Ler mais um pouco" (volta para o começo). Chegou na última página: o "Terminou?" e o Avaliar seguem no detalhe do livro.
- **Painel `som`:** Chuva, Mar, Lareira, Passarinhos, Ruído marrom, Música calma e Silêncio, todos gerados no aparelho (Web Audio, `src/lib/sounds.ts`: sem arquivo, funciona offline). Trocar no meio troca na hora.
- **Spotify:** o PWA no iPhone não consegue tocar o Spotify dentro dele (o SDK do Spotify não roda no Safari do celular). O painel guarda o link de uma playlist (só aceita `https://open.spotify.com/…`) e **Abrir a playlist** / **Abrir o Spotify** (sem link: busca "lofi para ler") abre o app do Spotify. Daí em diante o som do BookLie toca junto em vez de pausar o Spotify (sessão de áudio `ambient`, que respeita a chave de silencioso).

## Estados globais

- **Offline:** um chip de vidro discreto no topo "Offline · suas mudanças serão enviadas depois". Nada fica bloqueado, exceto a busca de livros, a assinatura do push, a lojinha e o login.
- **Erro de sync:** silencioso, tenta de novo. Se o outbox tiver itens há mais de 24 h, mostrar o chip "Não consegui sincronizar".
- **Carregando:** as telas leem do Dexie, então não há spinner de página inteira. Skeleton só na busca.
