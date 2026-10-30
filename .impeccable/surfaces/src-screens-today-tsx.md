---
version: 1
slug: "src-screens-today-tsx"
primary_target: "src/screens/Today.tsx"
related_targets: ["src/screens/Shelf.tsx","src/screens/BookDetail.tsx","src/screens/LogReading.tsx","src/screens/Stats.tsx","src/screens/Profile.tsx","src/styles/tokens.css"]
---

Scope: o app inteiro (Operate), redesign na branch `redesign`. Telas refeitas: Hoje, Estante, Livro, Registrar, Estatísticas, Perfil; o resto herda pelos tokens.
Audiência: a Poquela, no iPhone, logo depois de ler (muitas vezes à noite). Tarefa: registrar páginas e ver a % e o foguinho.
Restrições: PT-BR, offline-first, vidro só na camada de controles, claro e escuro pelo ajuste do iPhone.

## Direction contract

THESIS: o app é encadernado no pano vinho da Amelie. Recusa o rosa pastel com cards idênticos e sombra suave (o kit de app fofo gerado).
OWN-WORLD: vinho #9E1F52 saturado como campo (topo do Hoje, botão principal, + da barra), rosa-laço #FFA6C6 só como destaque sobre o vinho, âmbar no foguinho. Chão neutro puxado pro vinho (claro #F4F0F1, escuro #110A0D). Bricolage Grotesque nos títulos e números (opsz automático), sistema no resto. Pílula branca como ação sobre o vinho.
STORY: ela abre, vê o livro e a % grande no vinho, toca na pílula branca e registra; embaixo, a meta do dia, a semana e a fila.
FIRST VIEWPORT: Hoje = campo vinho com a capa do livro em duotone vinho atrás, título, % gigante em branco, pílula branca "Registrar leitura"; gaveta clara/escura sobe com Amelie + foguinho, meta do dia com a semana, atalhos em fileira.
FORM: pinned pelas referências do usuário (refs 1–4) e respostas (vinho, claro+escuro). seed: none (unavailable)
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
