# BookLie: PRD

> O que o app faz e quais são as regras. Arquitetura em `ARCHITECTURE.md`, banco em `DATA_MODEL.md`, telas em `SCREENS.md`, visual em `DESIGN.md`, textos da Amelie em `MESSAGES.md`.

## 1. Visão

App pessoal para a namorada do Arthur ("Poquela") organizar os livros dela: o que quer ler, o que está lendo e o que já leu. O app motiva a leitura com meta diária, porcentagem subindo e streak 🔥, no estilo Duolingo. O nome vem da cachorrinha dela, **Amelie**, que é o ícone e a voz do app.

- **Usuária:** uma pessoa, no iPhone, em português. Qualquer conta Google pode entrar, e cada conta tem a sua estante isolada. O único recurso entre contas é a **lojinha** (§4.8), que liga a conta dela à do Arthur.
- **Plataforma:** PWA instalado na Tela de Início do iPhone, só na vertical.
- **Sucesso:** ela registra a leitura quase todo dia e termina os livros no prazo que escolheu.

## 2. Conceitos

| Termo | Significado |
|---|---|
| **Livro** | Os dados do livro: título, autor, páginas, capa, sinopse. Existe uma vez só. |
| **Leitura** | Uma passagem dela pelo livro: status, datas, prazo, avaliação. Reler cria uma nova Leitura. |
| **Registro** | Uma anotação de progresso ("li 20 páginas", "estou na 142"). Fica salvo como `pages` (o quanto avançou). |
| **Status** | `want` (Quero ler), `reading` (Lendo), `finished` (Lido), `abandoned` (Abandonado). |
| **Dia** | O dia local no fuso do perfil (padrão `America/Sao_Paulo`). O dia vira à meia-noite. |

## 3. Escopo por versão

### v1: usável no dia a dia
1. Login com Google (Supabase Auth) e onboarding com instalação na Tela de Início.
2. **Adicionar livro:** busca por título, autor ou ISBN na Open Library e na Google Books, ou cadastro manual. Total de páginas editável e obrigatório; sinopse editável.
3. **Estante:** abas por status com lista e grade de capas, mais a visão alternativa de prateleira com lombadas geradas pela cor da capa.
4. **Tela Hoje:** mensagem da Amelie, streak, "faltam X páginas hoje" e cards dos livros "Lendo".
5. **Registrar leitura** de dois jeitos ("estou na página X" ou "li X páginas"), com a % animada. Histórico editável.
6. **Meta:** prazo opcional, páginas por dia calculadas e recalculadas todo dia.
7. **Streak 🔥** com 1 congelamento automático por semana.
8. **Detalhe do livro** com capa de fundo, abas Detalhes · Histórico · Parecidos (Parecidos vazio na v1).
9. **Terminar:** avaliação de 1 a 5 estrelas com meia estrela e 1 comentário editável.
10. **Releitura** com selo "2x" (ou "3x"...).
11. **Funciona offline** depois do primeiro login.
12. Abandonar e retomar.

### v1.1
1. Scanner de código de barras (ISBN da contracapa).
2. Fotos de capa e lombada pela câmera.
3. Lembrete push diário no horário escolhido.
4. Estatísticas: tiles do ano e calendário de dias lidos estilo GitHub.
5. Aba **Parecidos**: mesmo autor e mesmos assuntos, com botão "Quero ler".

### Futuro
- **Coleções** criadas por ela (ex.: terror, romance), cada uma com um mosaico de capas e a contagem de livros. Referência: `docs/design/references/09-colecoes-futuro.jpg`.
- Amelie como mascote com 4 expressões (feliz, esperando, comemorando, dormindo) e animações. Até lá, usar a ilustração do ícone parada (`docs/design/app-icon.png`).

### Fora de escopo
Widget (impossível em PWA no iOS), número no ícone, exportar dados, excluir conta, OCR de capa, tablet/paisagem, recursos sociais, outros idiomas.

## 4. Regras de negócio

### 4.1 Progresso
- `página_atual = soma(pages dos registros)`, limitada entre `0` e `page_count`.
- `% = floor(página_atual / page_count × 100)`. Mostrar 100% só quando `página_atual = page_count`.
- **"Estou na página N"** grava `pages = N − página_atual`. **"Li N páginas"** grava `pages = N`.
- Valores aceitos: a página final precisa ficar entre `0` e `page_count`, e `pages ≠ 0`. Um `pages` negativo é permitido (correção), mas pede confirmação ("Voltar para a página N?").
- Mudar `page_count` não mexe nos registros; só a % é recalculada.
- Quando a página final chega a `page_count`, o app pergunta "Terminou? 🎉". Se sim, a Leitura vira `finished`, `finished_on = hoje` e abre a avaliação.

### 4.2 Meta diária (só para Leituras `reading` com `target_end_on`)
- `restante_início_do_dia = page_count − soma(pages dos registros antes de hoje)`
- `dias_restantes = max(target_end_on − hoje + 1, 1)` (inclui hoje)
- `meta_hoje = ceil(restante_início_do_dia / dias_restantes)`
- `lido_hoje = soma(pages dos registros de hoje)`
- `falta_hoje = max(meta_hoje − lido_hoje, 0)`
- A meta é calculada com o progresso do **início do dia**, então não muda enquanto ela lê. Ler a mais adianta, e no dia seguinte a meta cai sozinha. Ler a menos atrasa, e a meta sobe sozinha.
- **Prazo vencido** (`hoje > target_end_on`): `meta_hoje` vira tudo o que falta, e o card mostra "Prazo vencido. Escolher nova data?".
- **Total do dia** (tela Hoje e push): soma de `falta_hoje` de todas as Leituras com prazo.
- Ao escolher o prazo, mostrar na hora: "≈ X páginas/dia" (a mesma fórmula, com hoje como primeiro dia).
- Essa regra existe em dois lugares: em TS (`src/lib/reading.ts`) e em SQL (`pages_remaining_today`). Os dois precisam passar pelos mesmos casos de teste (seção 6).

### 4.3 Streak 🔥
- Um dia **conta** se a soma de `pages` positivos do dia for ≥ 1. Qualquer livro serve, com ou sem prazo.
- `streak_atual` = dias seguidos que contaram, voltando a partir de hoje. Se hoje ainda não contou, a contagem começa em ontem (hoje ainda não "quebrou").
- **Congelamento:** em cada semana (segunda a domingo), **o primeiro** dia sem leitura é perdoado. O dia perdoado não soma, mas também não quebra. O segundo dia sem leitura na mesma semana quebra a streak.
  - "Primeiro" é em ordem cronológica: pulou seg e qua → seg é perdoada, qua quebra.
  - Hoje nunca gasta o congelamento: enquanto o dia não acaba, hoje sem leitura não conta como falta.
- Mostrar o congelamento como um floco ❄️ no calendário e no chip da streak ("1 congelamento usado esta semana").
- **Recuperar um dia** (`recovery` em `reading.ts`): ela leu e esqueceu de registrar. Pode registrar um dos últimos 7 dias sem leitura, **uma vez por semana** (seg–dom, contando a semana em que recupera). Recuperado = registro positivo com `logged_on` antes do dia em que foi criado. "Já somei depois" grava +1 e −1 no dia: o foguinho volta e o livro não muda.
- `maior_streak` = maior sequência no histórico, com as mesmas regras.
- O cálculo é feito no cliente a partir dos registros. Nada é salvo.

### 4.4 Status e transições
- Adicionar: ela escolhe `want` ou `reading` (o `finished` direto é permitido para registrar livros antigos: pede a data e a avaliação, sem registros).
- `want → reading`: "Começar a ler", que pede `started_on` (hoje) e o prazo opcional.
- `reading → finished`: automático ao chegar na última página, ou pelo menu.
- `reading → abandoned`: pelo menu. Mantém o progresso.
- `abandoned → reading`: "Retomar". Continua da mesma página.
- `finished → reler`: cria uma nova Leitura `reading` com `reading_number = anterior + 1`.
- O status do Livro na estante é o status da Leitura de maior `reading_number`.
- Selo: `reading_number ≥ 2` mostra "2x", "3x"...

### 4.5 Avaliação
- Nota de `1.0` a `5.0` em passos de `0.5`. Um comentário de texto livre (até 2.000 caracteres). Os dois podem ser editados e são opcionais ("Depois").
- Cada Leitura tem a sua avaliação. O detalhe mostra a da Leitura mais recente.

### 4.6 Busca de livros
- As duas fontes rodam juntas, e os resultados aparecem em seções: Open Library primeiro, depois Google Books. Itens com o mesmo ISBN-13 são removidos da segunda seção.
- Sem resultado ou sem internet: "Não achou? Cadastrar manualmente".
- Ao escolher um resultado da Open Library sem sinopse, buscar a sinopse na Google Books pelo ISBN (preferindo `pt`).
- Busca dispara 400 ms depois que ela para de digitar, com mínimo de 3 caracteres.

### 4.7 Lembrete push (v1.1)
- 1 por dia, no horário escolhido (de 15 em 15 minutos), só se `falta_hoje > 0`.
- Não envia mais de uma vez no mesmo dia local.
- Comemorações (meta batida, livro terminado) só dentro do app.

### 4.8 Lojinha da Amelie
Ela ganha **biscoitinhos de cachorro** lendo e gasta em mimos que o Arthur entrega (livros, marca-textos, doces, presentes).
- **Ativação:** a conta do Arthur é reconhecida pelo e-mail guardado no servidor (`shop_managers`). Ele abre a loja digitando o e-mail do Google dela. A contagem começa no dia da ativação (fuso dela); nada de antes conta.
- **Ganhar:** 1 biscoitinho por página registrada desde a ativação (`sum(pages)` dos registros, então uma correção para trás também tira). O Arthur pode dar **bônus** com motivo, que só somam.
- **Cartão com limite:** `saldo = páginas + bônus − resgates pendentes e entregues`. O saldo pode ficar negativo até `−limite` (padrão **800**, o Arthur altera). Saldo negativo é dívida; as próximas páginas pagam a dívida primeiro. Sem juros.
- **Resgatar:** escolhe o item e a quantidade; o servidor confere o limite na hora e trava a loja durante o resgate. Precisa de internet. Reenviar o mesmo resgate (mesmo id) não cobra duas vezes.
- **Pedido:** pendente → entregue (o Arthur marca), cancelado (ela, enquanto pendente) ou recusado (o Arthur). Cancelado e recusado devolvem os biscoitinhos.
- **Marcos:** 100, 500, 1000 e 2000 biscoitinhos de saldo (já sem a dívida) avisam o Arthur uma vez cada; cair e voltar não avisa de novo.
- **Avisos (sino do Hoje):** para o Arthur, marco, resgate e cancelamento; para ela, entregue, recusado e bônus. Push fica para depois (vai ler da mesma tabela).
- **Privacidade:** o Arthur vê só o saldo, o limite, o extrato de biscoitinhos e os pedidos. Os livros e o histórico de leitura dela continuam só dela.

### 4.9 Selos e desafios
- **Selos** (`src/lib/achievements.ts`, BADGES): livros terminados (1, 5, 10, 25), streak mais longa (7, 30, 100), páginas registradas (1.000, 5.000), livro de 500+ páginas, terminar no prazo, releitura terminada, citações (1, 10) e primeira coleção. Selo ganho não se perde.
- **Desafios automáticos:** semana (seg–dom) = ler em 5 dias; mês = terminar 2 livros; ano = a meta de livros que ela escolhe (`profiles.year_goal`). Sem meta escolhida, o desafio do ano só convida a escolher.
- **Recompensa:** selo +50, semana +100, mês +300, ano +1000 biscoitinhos, pagos uma vez por chave (`badge:id`, `week:{segunda}`, `month:AAAA-MM`, `year:AAAA`) pelo servidor (`shop_claim_reward`, valor definido lá). Sem lojinha ativa não paga; quando a loja abrir, o que já estava conquistado paga uma vez.
- **Comemoração:** confete ao conquistar. Na primeira vez no aparelho, o que já existia não comemora um por um.
- O Arthur recebe um aviso no sino a cada recompensa.

## 5. Tom e textos
- Interface toda em PT-BR. Apelido principal: **"Poquela"**. De vez em quando, "Calanguda", "Mocinho", "Pelacunda" e "Beicuda".
- A Amelie é carinhosa e brincalhona, com uma pitada de drama, sem dar bronca. Os textos ficam em `MESSAGES.md`.

## 6. Casos de teste das regras (fonte única para TS e SQL)

| # | Situação | Esperado |
|---|---|---|
| M1 | 300 págs, 0 lidas, prazo em 10 dias contando hoje | `meta_hoje = 30` |
| M2 | M1 e ela leu 12 hoje | `falta_hoje = 18`, meta continua 30 |
| M3 | Ontem leu 50 (restam 250), prazo em 9 dias contando hoje | `meta_hoje = 28` (ceil 27,8) |
| M4 | Prazo era ontem, restam 40 | `meta_hoje = 40`, aviso de prazo vencido |
| M5 | Leitura sem prazo | não entra na meta nem no total |
| M6 | Leu mais que a meta | `falta_hoje = 0` (nunca negativo) |
| S1 | Leu seg, ter, qua; hoje é qui e ainda não leu | streak 3 |
| S2 | Leu seg, pulou ter, leu qua e qui | streak 3 (ter foi perdoada) |
| S3 | Pulou ter e qua na mesma semana | a streak quebra na qua |
| S4 | Pulou dom e seg (semanas diferentes) | os dois são perdoados |
| S5 | Só registros com `pages` negativo no dia | o dia não conta |
| P1 | "Estou na página 142", atual 120 | grava `pages = 22` |
| P2 | Registro apagado | a página atual e a % recalculam |
| L1 | Registro de antes da ativação | não conta biscoitinho |
| L2 | 120 páginas + bônus de 50 | saldo 170; o marco de 100 avisa o Arthur uma vez |
| L3 | Saldo 170, limite 800, resgata 3 × 300 | saldo −730 (dentro do limite); mais 300 é recusado (`over_limit`) |
| L4 | O mesmo resgate (mesmo id) enviado de novo | não cobra duas vezes |
| L5 | Devendo 730, lê 200 páginas | devendo 530 (páginas pagam a dívida primeiro) |
| L6 | Cancela o pedido de 900 | saldo volta para 370; o marco de 100 não avisa de novo |
| L7 | Pedido recusado / entregue | recusado devolve; entregue continua descontado |
