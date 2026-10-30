# BookLie: Design

Referências em `docs/design/references/` (leia o README de lá). **Layout: referência 01 (app de mangá).** Estilo: padrão Apple (iOS 26), limpo, informação no lugar certo, sem cara de IA. Ícone: `docs/design/app-icon.png`.

> **Redesign de 30/10/2026 (branch `redesign`):** o rosa pastel com Quicksand saiu. O app agora é "encadernado no pano vinho da Amelie": vinho `#9E1F52` saturado como campo (topo do Hoje, botão principal, + da barra), pílula branca como ação sobre o vinho, números grandes em Bricolage Grotesque, e tema claro + escuro seguindo o iPhone. Referências do redesign: dashboard escuro com vidro e brilho de cor, app de meditação com campo de cor e pílula branca, banco escuro com mascote, fintech com topo colorido e folha clara subindo.

## 1. Princípios
1. **Parece nativo do iPhone:** fonte do sistema no texto, títulos grandes, tab bar de vidro, sheets em cor lisa, safe areas, toque mínimo de 44×44 pt.
2. **Pano vinho:** o vinho do ícone é campo inteiro (topo do Hoje, card da retrospectiva, cabeçalho da lojinha), não um detalhe espalhado. O resto da tela fica num chão neutro puxado pro vinho, e a capa do livro é a outra cor forte.
3. **O número grande:** % lida, páginas que faltam e totais em Bricolage Grotesque extra-negrito, grandes. É a assinatura do app (o "Duolingo" dela).
4. **Um destaque por tela:** um botão vinho principal por tela (no topo vinho do Hoje, a pílula branca).
5. **Movimento com propósito:** sheets subindo, confete, anel da % preenchendo ao abrir. Nada de animação decorativa.
6. **Sem cara de template:** nada de rótulos em CAIXA ALTA, sem metadados colados com "·", sem cards idênticos para tudo (separadores finos também valem).

## 2. Tokens (`src/styles/tokens.css`)

Todas as cores são variáveis CSS. O Tailwind v4 lê pelo `@theme`, então trocar a cor ou o tema é mudar um valor só. **Claro e escuro** (redesign de 30/10/2026): no Perfil, Aparência escolhe Claro (o padrão), Escuro ou Automático (segue o iPhone), só neste aparelho (`src/lib/theme.ts`, chave `tema`). O tema vira `data-theme` no `<html>` (um script no `index.html` aplica antes do primeiro quadro, sem piscar) e o escuro redefine as mesmas variáveis em `:root[data-theme='dark']`; nenhum componente usa `dark:`. A fonte da verdade dos valores é `src/styles/tokens.css`; o bloco abaixo é o resumo.

Os nomes `rose`, `rose-ink` e `rose-ink-strong` ficaram do tema antigo para não mexer em todas as telas: hoje são os papéis da cor da marca (vinho suave, vinho como tinta, texto sobre o vinho suave).

| Papel | Claro | Escuro |
|---|---|---|
| `--bg` chão | `#F4F0F1` | `#110A0D` |
| `--surface` cards, sheets | `#FFFFFF` | `#1D1418` |
| `--surface-2` trilhos, campos | `#EBE4E7` | `#2B2026` |
| `--text` / `--text-2` / `--text-body` | `#1C1317` / `#6E6167` / `#43363C` | `#F7EEF2` / `#A8979E` / `#D9CAD0` |
| `--rose` vinho suave (chip, fundo de ícone) | `#F6DCE6` | `#3D1A2A` |
| `--rose-ink` = `accent` (texto, ícone, barra) | `#9E1F52` | `#FF8FB8` |
| `--rose-ink-strong` (texto sobre `--rose`) | `#7A1440` | `#FFC4D9` |
| `--wine` campo e botão principal, texto `--on-wine` branco | `#9E1F52` | `#A8225A` |
| `--wine-deep` fim do degradê do campo | `#5E0D2E` | `#3E0820` |
| `--bow` rosa do laço, destaque só sobre o vinho | `#FFA6C6` | igual |
| `--ink-dark` tinta escura fixa (título em capa clara, adesivo "Escuro", tela do timer) | `#1C1317` | igual |
| `--amber` / `--amber-soft` / `--amber-ink` foguinho | `#F5A524` / `#FDEBCC` / `#8A5600` | igual / `#3A2810` / `#FFC56B` |

Bloco original (histórico, tema rosa até 29/10/2026):

```css
:root {                       /* claro: biblioteca aconchegante */
  --bg:          #FDF1F4;     /* rosinha (substituiu o creme #FAF4EE em 28/10/2026) */
  --surface:     #FFFDFA;     /* folha: cards */
  --surface-2:   #F1E7E1;     /* trilhos, segmentado, campos */
  --text:        #2B2024;     /* tinta */
  --text-2:      #75656B;     /* secundário (≥4.5:1 sobre --bg) */
  --text-body:   #4E3F44;     /* sinopse e textos longos */
  --separator:   #EADFD8;
  --rose:        #F7C6D3;     /* rosa pastel: fundo de botões, chips, anel */
  --rose-ink:    #B94A6C;     /* rosa antigo: texto/ícone/barra */
  --rose-ink-strong: #9A3A58; /* texto dentro de botão pastel (4.5:1) */
  --amber:       #E8A33D;     /* foguinho e estrelas */
  --amber-soft:  #FCEBD3;
  --amber-ink:   #8A5A00;     /* aviso em texto (Registrar, Avaliar) */
  --green-ink:   #2E7048;     /* "bate a meta" no Registrar */
  --on-dark:     #FFFFFF;     /* texto sobre a capa escurecida (topo do Hoje) */
  --wood:        #E9D9CF;     /* prateleira, em degradê até --wood-2 */
  --wood-2:      #DCC8BC;
  --glass-bg:    rgb(255 253 250 / 0.5);
  --glass-border:rgb(255 255 255 / 0.75);
  --glass-shine: #FFFFFF;
  --glass-edge:  rgb(90 50 60 / 0.1);    /* + --glass-clear-*, --glass-tint-bg: ver §3 */
  --shadow-tint: rgb(90 50 60 / 0.12);   /* sombras puxadas pro vinho, nunca cinza */
  color-scheme: light;        /* + <meta name="color-scheme" content="light"> no index.html */
}
@theme {
  --color-*: initial;                 /* só as cores do BookLie; some a paleta padrão */
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-surface-2: var(--surface-2);
  --color-ink: var(--text);
  --color-ink-2: var(--text-2);
  --color-ink-body: var(--text-body);
  --color-separator: var(--separator);
  --color-rose: var(--rose);
  --color-rose-ink: var(--rose-ink);
  --color-rose-ink-strong: var(--rose-ink-strong);
  --color-amber: var(--amber);
  --color-amber-soft: var(--amber-soft);
  --color-amber-ink: var(--amber-ink);
  --color-green-ink: var(--green-ink);
  --color-on-dark: var(--on-dark);
  --color-wood: var(--wood);
  --color-wood-2: var(--wood-2);
  --color-accent: var(--rose-ink);      /* apelidos usados no §5 */
  --color-accent-soft: var(--rose);
  --color-warning: var(--amber);
  --radius-sm: 8px; --radius-md: 16px; --radius-lg: 26px; --radius-xl: 32px;
  --font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
  --font-display: "Quicksand", -apple-system, sans-serif;
}
```

- Os apelidos `accent` (= `--rose-ink`), `accent-soft` (= `--rose`) e `warning` (= `--amber`) são os nomes usados nos componentes do §5 (decidido em 28/10/2026).
- `--font-display` e os raios ficam só no `@theme`: repetir o mesmo nome em `:root` com `var()` para ele mesmo cria um ciclo e o CSS descarta a variável.
- `.glass` é um `@utility` do Tailwind (funciona com variantes, ex.: `md:glass`).

- **Bricolage Grotesque** (`@fontsource-variable/bricolage-grotesque/opsz.css`, peso 200–800 e tamanho óptico automático): títulos de tela, nome do livro, % grande, números de estatística. Números grandes em 800 (`font-extrabold`) com tracking negativo; títulos em 700. Todo o resto usa a fonte do sistema. Substituiu a Quicksand em 30/10/2026 (que tinha substituído a Fraunces em 28/10). O adesivo e a retrospectiva desenham com ela no canvas (`sticker.ts`).
- **Poucas divisórias:** listas (estante, fila, busca, timeline) separam itens só com espaçamento, sem linhas finas. Cards sem a linha de 1 px embaixo, só sombra suave. Linhas separadoras ficam apenas dentro de grupos de formulário (Confirmar, Perfil).
- O ícone (fundo vinho) **não** dita a paleta: o fundo dele pode mudar ou sair.
- Escala do calendário (5 tons): `--surface-2`, depois `--rose-ink` com 25%, 50%, 75% e 100% de opacidade.

## 3. Liquid Glass (imitação em CSS)

O vidro real do iOS só existe em app nativo. A receita do PWA está em `tokens.css` (`@utility glass`), revista em 29/10/2026 seguindo a regra da Apple: **vidro é a camada de controles que flutua sobre o conteúdo**, nunca o conteúdo.

- **`.glass`:** fundo `--glass-bg` (50%) com um degradê de luz em cima e reflexo fraco embaixo, `blur(16px) saturate(190%)`, borda de 0,5 px, brilhos internos (borda de cima, borda de baixo, espessura) e um contorno fino `--glass-edge` por fora para separar do fundo rosinha.
- **Modificadores** (sempre junto do `.glass`): `glass-clear` (vidro claro sobre o vinho, a capa ou a foto, com ícone branco; substituiu o `.glass-dark`) e `glass-tint` (vinho com ícone branco: botão de topo ligado, como a busca e a visão da estante). O + da tab bar deixou de ser vidro: é vinho cheio.
- **`press`:** controle de vidro que se toca cresce 8% e volta numa mola (`--ease-spring`), como o vidro interativo do iOS. Botões comuns afundam para 97%.

**Usar em:** tab bar e o botão de adicionar, botões de ícone (voltar, menu, buscar, avisos), campos de busca no topo, seletor de ano, banner da comemoração, aviso "Leitura salva", rodapé flutuante do Adicionar, botões do topo da lojinha.
- **Em movimento, sem desfoque:** a camada da tela que está subindo, descendo ou sendo arrastada para voltar recebe `data-moving`, e o vidro de dentro vira a cor sólida dele (`--glass-solid`) até parar. Blur numa camada andando é refeito a cada quadro e derrubava o iPhone.
**Não usar em:** cards, tiles de estatística, listas, chips de conteúdo, balões da Amelie, atrás de texto corrido, nem vidro sobre vidro. Esses usam `--surface` com sombra suave. Sheets ficam em cor lisa (decidido antes, mantido).
**Fallback:** sem `backdrop-filter` (nem com prefixo) → `--glass-solid` (`--surface`; no claro, vinho translúcido).

## 4. Tipografia (fonte do sistema)

| Estilo | Tamanho/peso | Uso |
|---|---|---|
| Large Title | 34/700, tracking −0.4 | título de tela (Estante, Estatísticas) |
| Title 1 | 28/700 | título do livro no detalhe |
| Title 2 | 22/700 | títulos de seção ("Lendo agora") |
| Headline | 17/600 | títulos de cards, títulos de livros em listas |
| Body | 17/400 | texto, sinopse |
| Callout | 16/400 | mensagens da Amelie |
| Subhead | 15/400 | autor, metadados |
| Footnote | 13/400 | "último registro há 2 dias" |
| Caption | 12/500 | rótulos de tab bar, legendas |
| Número grande | 48/700 `tabular-nums` | % no registrar, números das estatísticas |

## 5. Componentes

| Componente | Especificação |
|---|---|
| **Botão primário** | Fundo `--wine`, texto branco 17/600 (7,5:1), altura 54, pílula, sombra puxada pro vinho. Sobre o campo vinho (topo do Hoje): a variante `onWine`, pílula branca com texto vinho |
| **Botão secundário** | `.glass` ou `--surface-2`, texto `--text` |
| **Botão de ícone** | 44×44, `.glass press`, redondo; `clear` sobre a capa do Hoje |
| **Tab bar** | Formato do iOS 26: cápsula `.glass` de 62 px com as 4 abas (ícone 22 + rótulo 10 visível) e, separado à direita, o círculo vinho cheio de 62 px com o (+) branco. 16 px das bordas, acima da safe area. Ativo: ícone e rótulo em `--accent` (10/700) sobre uma pílula `--rose` que desliza entre as abas; inativo `--text-2` (10/500) |
| **Sheet** | `bg-surface` (cor lisa, sem vidro), `--radius-xl` no topo, alça 36×5, fecha arrastando para baixo ou tocando fora. Fundo da tela escurece para `rgb(0 0 0 / .4)` |
| **Card** | `--surface`, `--radius-lg`, padding 16 |
| **Capa** | `--radius-sm`, sombra `0 6px 20px rgb(0 0 0/.35)`, proporção 2:3, `object-fit: cover`. Sem imagem: fundo com a cor de hash + título |
| **Barra de progresso** | 6 px, trilho `--surface-2`, preenchimento `--accent`, pontas arredondadas |
| **Chip** | 28 px de altura, `--accent-soft` com texto `--accent`. Filtro ligado (abas da Estante): vinho cheio com texto branco; desligado `--surface-2` |
| **Segmentado** | `.glass` com uma pílula `--surface-2` deslizando para a opção ativa (transição 250 ms) |
| **Estrelas** | ★ cheia/meia/vazia em `--warning` (dourado), 32 px no Avaliar, 14 px em listas |
| **Lombada** | ver SCREENS §5. Título em `writing-mode: vertical-rl`, 12/600, cor automática (branca ou preta, pela luminância da `spine_color`) |

Espaçamento: grade de 4 px. Margem lateral das telas: 20 px.

## 6. Movimento

- **% subindo:** `CountUp` usa o NumberFlow (`@number-flow/react`): os dígitos rolam como odômetro, do zero ao abrir e do antigo ao novo depois de registrar; barra com `transition: width 600ms`.
- **Sheet:** sobe em 350 ms com `cubic-bezier(0.32, 0.72, 0, 1)` (curva parecida com a do iOS).
- **Comemoração:** confete leve em CSS (≈ 24 pedaços rosa/dourado, 1,2 s) + banner de vidro com a mensagem.
- **Transição de telas:** detalhe entra deslizando da direita (View Transitions API quando houver; senão, nada).
- `@media (prefers-reduced-motion: reduce)`: sem confete, sem deslizes, números trocam direto.

## 7. Ícone do app

- Arte: `docs/design/app-icon.png` (1024×1024, Amelie com lacinho rosa sobre o vinho `#9E1F52`).
- Exportar: `apple-touch-icon.png` 180×180 (sem transparência, sem cantos arredondados: o iOS arredonda), `icon-192.png`, `icon-512.png` e `icon-512-maskable.png` (a arte dentro dos 80% centrais).
- A mesma arte, recortada em círculo, é o avatar da Amelie no app até o mascote com expressões existir.

## 8. Acessibilidade

- Contraste: texto `--text`/`--text-2` sobre `--bg` passa AA nos dois temas (`--text-2` ≈ 5:1 no claro, 7:1 no escuro). Vinho sobre `--bg` ≈ 6,6:1; branco sobre `--wine` ≈ 7,5:1; `--accent` do escuro sobre `--bg` ≈ 9:1.
- Respeitar o tamanho de texto do iOS: usar `rem` com `html { font: -apple-system-body }` como base (opcional; testar).
- Todo ícone sem texto tem `aria-label` em PT-BR.
- Estrelas: `role="slider"` com `aria-valuenow`.

## 9. Para o Claude Design

**Canvas:** https://claude.ai/artifact/DDUPwr1GvjkZpuSw4AYQvq. As telas de lá estão no tema rosa antigo (v2, 28/10/2026). Desde o redesign de 30/10/2026 a fonte da verdade das cores é `src/styles/tokens.css`; o canvas vale só para layout. As capas são placeholders desenhados (blocos de cor + título); no app vêm as capas reais.

**Tela Hoje (redesign):** topo em campo vinho vivo (`WineField`: gradiente de malha em WebGL do Paper Shaders, com grão, puxando um pouco a cor do livro à vista; para quando a tela está coberta ou com menos movimento), o livro à vista em 3D (`Book3D`: capa virada com o corte das páginas, grossura pelo número de páginas), carrossel com a capa, título e a % gigante, e uma pílula branca "Registrar leitura" para o livro à vista. A gaveta sobe por cima: balão da Amelie, card com as páginas que faltam (número grande), foguinho, barra da meta e a semana; atalhos em pílulas (conversa, hora da leitura, lojinha) e a fila em capas lado a lado.


Ordem em que as telas foram desenhadas (todas já existem no canvas, no tema claro):
1. Detalhe do livro (com hero desfocado)
2. Hoje
3. Estante (lista, aba Lendo) + Estante (prateleira)
4. Registrar leitura (sheet)
5. Adicionar livro (busca com resultados) + Confirmar
6. Avaliar (sheet) + comemoração
7. Onboarding (instalar, entrar, nome)
8. Estatísticas e Perfil

Conteúdo de exemplo: livros brasileiros reais com capa (ex.: *Torto Arado*, *O Avesso da Pele*, *Dom Casmurro*), nome "Poquela", streak 🔥 12.
