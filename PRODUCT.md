# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

PWA instalado na Tela de Início do iPhone (iOS 16.4+), só na vertical. Imita o iOS 26 (títulos grandes, tab bar de vidro, sheets, safe areas), mas é web: padrões nativos do iPhone são referência, não SwiftUI.

## Users

Uma pessoa: a Poquela, namorada do Arthur, no iPhone, em português. Abre o app para registrar o quanto leu, ver quanto falta hoje e organizar o que quer ler, está lendo e já leu. Qualquer conta Google entra, cada uma com a estante isolada; a lojinha liga a conta dela à do Arthur.

## Product Purpose

Organizar os livros dela e manter o hábito de ler com meta diária, porcentagem subindo e streak 🔥, no estilo Duolingo. Sucesso: ela registra a leitura quase todo dia e termina os livros no prazo que escolheu.

## Positioning

É um presente pessoal, não um produto de mercado. A voz e o ícone são a Amelie, a cachorrinha dela; o app conhece um leitor só e fala com ele.

## Operating Context

Uso rápido no celular, geralmente logo depois de ler: registrar "estou na página X" ou "li X páginas", ver a % animar, conferir o streak. Funciona offline depois do primeiro login. Push diário no horário escolhido.

## Capabilities and Constraints

- Escopo e regras de negócio (progresso, meta, streak, congelamento) em `docs/PRD.md`; telas em `docs/SCREENS.md`; arquitetura em `docs/ARCHITECTURE.md`.
- Termos: Livro, Leitura, Registro, Status (Quero ler, Lendo, Lido, Abandonado), Dia (fuso do perfil).
- Offline-first: UI lê só do Dexie; Supabase só via sync.
- Fora de escopo: widget, tablet/paisagem, recursos sociais, outros idiomas, exportar dados.

## Brand Commitments

- Nome BookLie, vindo da Amelie. Ícone em `docs/design/app-icon.png`.
- Interface toda em PT-BR. Mensagens da Amelie só de `docs/MESSAGES.md` / `messages.ts`.
- Mascote com expressões é feature futura; até lá, ilustração parada do ícone.

## Evidence on Hand

Referências visuais em `docs/design/references/` (com README). Sem depoimentos, métricas ou conteúdo de terceiros; não inventar.

## Product Principles

1. Registrar a leitura tem que ser mais rápido que pensar em não registrar.
2. Motivar sem culpar: a meta se recalcula sozinha e o congelamento perdoa um dia por semana.
3. Parece nativo do iPhone, nunca um site.
4. Pessoal e carinhoso: a Amelie fala, o app não é genérico.

## Accessibility & Inclusion

Sem necessidade específica. Base: contraste 4.5:1 no texto, toque mínimo 44×44 pt, respeitar reduzir movimento (`MotionConfig reducedMotion="user"`).
