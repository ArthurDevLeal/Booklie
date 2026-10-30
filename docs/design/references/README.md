# Referências de design — BookLie

**Regra:** `01` é a referência principal de layout. As outras (`02`–`06`) servem só para mostrar o padrão visual Apple que queremos seguir (respiro, tipografia, vidro). Não copiar o layout delas.

## Direção geral

> Superado em 28/10/2026: cores e tema agora vêm do canvas e de `docs/DESIGN.md` (rosa pastel `#F7C6D3` e rosa antigo `#B94A6C`, só tema claro). As linhas de cor e de tema abaixo ficam só como histórico.

- Estilo de app nativo iOS: limpo, informação no lugar certo, nada com "cara de IA", simples de entender mas completo.
- **Cor de destaque: rosa.** `#FF2D55` (claro) / `#FF375F` (escuro), definido como variável CSS e consumido pelo Tailwind para ser fácil de trocar.
- **Liquid Glass imitado em CSS** (`backdrop-filter` blur + saturate, fundo translúcido, borda com reflexo de luz). Usar na tab bar, nos painéis que sobem de baixo (bottom sheets), nos botões sobre imagens, no header ao rolar e nos chips. Nunca usar em cima de blocos de texto.
- **Tema escuro primeiro**, depois o claro; o app segue o tema do sistema.
- Fonte: a do sistema (SF Pro via `-apple-system`), títulos grandes e em negrito.

## Arquivos

| Arquivo | Usar para |
|---|---|
| `01-principal-manga-app.webp` | **Referência principal.** Tela de detalhe ("Boku no Hero"): capa ampliada e desfocada no topo, capa nítida + título/autor/status/nota, botão de ação, abas (Detalhes · Histórico · Parecidos). Estante ("My Library"): abas por status e lista com capa + % lida. Home: carrosséis de capas, tab bar inferior. |
| `02-apple-zenhabits.png` | Cards de vidro claros e cantos arredondados. Tela "Today View" como inspiração para a tela Hoje. |
| `03-apple-bike-shop.png` | Hierarquia em tela escura e abas no detalhe (Description/Specification). |
| `04-apple-nebula-music.webp` | Imagem ocupando a tela toda com degradê e controles de vidro por cima. |
| `05-apple-meditation.png` | Tipografia grande, respiro e cards com imagem. |
| `06-apple-channel-analytics.webp` | Painéis de vidro escuros sobre um fundo com cor. |
| `07-home-livros-drawer.jpg` | **Referência da tela Hoje (v3).** Em cima, um carrossel dos livros "Lendo" (capa, % + páginas restantes, botão de continuar). Embaixo, uma "gaveta" clara com cantos arredondados: Amelie, streak e Próximos da fila. |
| `08-historico-timeline.jpg` | **Histórico de leitura em timeline**: linha vertical com marcos, data à esquerda e o conteúdo do marco num card. |
| `09-colecoes-futuro.jpg` | **Coleções (feature futura)**: cards coloridos por coleção (ex.: terror, romance), com mosaico de 4 capas, gêneros e a contagem de livros. |

## Redesign de 30/10/2026 (branch `redesign`)

Referências que o Arthur mandou para tirar a "cara de IA". Valem pelo que têm em comum, não pelo layout de cada uma: campo de cor saturada (aqui, o vinho da Amelie), número grande, pílula branca como ação sobre a cor, tema escuro de verdade e mascote com presença.

| Arquivo | Usar para |
|---|---|
| `10-redesign-painel-escuro-vidro.webp` | Painéis de vidro escuro sobre um brilho de cor; números grandes com rótulo pequeno; pílula branca. |
| `11-redesign-meditacao-campo-de-cor.png` | Tela inundada de uma cor com a foto por trás, pílula branca "começar", chips em fileira, versão clara com cards de foto. |
| `12-redesign-banco-escuro-mascote.png` | Escuro com uma cor forte só, mascote grande no onboarding, + no centro da barra. |
| `13-redesign-fintech-topo-colorido.png` | Topo colorido com o número grande e uma folha clara que sobe por cima; + flutuante na barra. |
