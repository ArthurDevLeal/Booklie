# BookLie: desempenho

Registro de tudo que foi tentado para deixar o app leve no iPhone, inclusive o que **não** funcionou, para ninguém repetir.
Regra: medir antes, mudar uma coisa, medir igual depois. Neutro ou pior volta atrás.

## Como medir a troca de telas

`scripts/perf/nav-bench.mjs`: Edge (ou Chrome) sem janela, tela de iPhone com toque, **CPU 4x mais lenta**, Supabase e capas
de fora bloqueados (nada sai para a internet), estante fictícia de 40 livros, ~240 registros, 12 citações e 3 coleções.
Abre um livro na Estante e volta, N vezes, e conta os quadros perdidos (intervalo > 25 ms) nos primeiros 550 ms depois
do toque (o tempo em que a tela está andando) e o pior quadro.

```bash
npm run build
```
```bash
npm run preview -- --port 4173 --strictPort
```
```powershell
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --remote-debugging-port=9333 --user-data-dir=$env:TEMP\edge-bench about:blank
```
```bash
npm i --no-save puppeteer-core@23.11.1
```
```bash
node scripts/perf/nav-bench.mjs depois 8
```

O painel de navegador do app (Claude) não serve para isso: em segundo plano ele adia timers e para de desenhar quadros,
e os números variam 3x de uma rodada para outra.

## Linha de base (30/10/2026)

| Medida | Valor |
|---|---|
| JavaScript inicial | 1.043 KB (313 KB gzip), um arquivo só |
| Maiores pesos | react-dom 202 KB, motion 132 KB, supabase ~200 KB (55 KB de realtime, que o app não usa), dexie 96 KB, swiper 77 KB; telas ~110 KB |
| Abrir livro (CPU 4x) | 3 quadros perdidos, pior quadro 27 ms |
| **Voltar (CPU 4x)** | **25 quadros perdidos, pior quadro 333 ms** |

O gargalo era a volta: ao voltar para as abas, as 4 (Hoje, Estante, Estatísticas, Perfil) eram montadas do zero no começo da descida.

## Tentativas

| Ideia | Antes → Depois (CPU 4x, mediana de 8) | Veredito | Por quê |
|---|---|---|---|
| Tela de trás fica até o fim da subida (saída "y 0→0" terminava na hora) | abrir 3 → 6; voltar 25 → 23 | revertida | Sem ganho medível; com as abas montadas (abaixo) o caso principal some. A tela vazia por trás continua só em tela empilhada sobre tela (livro → jornada). |
| **Abas sempre montadas por baixo** (endereço congelado + memo + inert) | voltar 25 → 7, pior 333 → 120 ms | **mantida** | Não remonta nada ao voltar. De quebra, cada aba guarda a rolagem. |
| Mesma coisa sem `inert` | voltar 7 → 8 | revertida | O inert não custa nada medível e protege o leitor de tela. |
| Endereço das abas só muda com outra `key` (com `<Routes location>`) | voltar 7 → 6 | revertida (na época) | Dentro do ruído: o `<Routes location>` escuta o endereço de verdade e entregava objeto novo do mesmo jeito. |
| **Endereço congelado pelo `UNSAFE_LocationContext`** + mudar só com outra `key` | JS por volta 157 → 54 ms; voltar 7 → 2–4, pior 120 → 53–67 ms | **mantida** | Estatísticas e Perfil deixam de re-renderizar (o calendário do ano era o maior custo do perfil de CPU: `addDays`, `streak`, `yearCalendar`). |
| Swiper em `ref` em vez de estado | contagem de renders igual | revertida | Não era o gatilho. Carrossel, Hoje e Estante ainda re-renderizam 1 vez por navegação (barato; causa não achada). |

Antes desta rodada (commit `f893ac9`): vidro sem desfoque só na tela em movimento (`data-moving`) e o gesto de voltar
puxando deixou de escutar `touchmove` bloqueante fora de um gesto que começa no topo. Medidos por raciocínio, não por número.

## Resultado

| | Antes | Depois |
|---|---|---|
| Voltar: quadros perdidos | 25 (23–27) | **4 (2–11)** |
| Voltar: pior quadro | 333 ms | **67 ms** |
| Abrir: quadros perdidos | 3 | 2 |

## Ainda em aberto

- **Bundle de 313 KB gzip** (meta: < 200 KB). Pesa na abertura do app, não na troca de telas. Caminhos: carregar sob demanda as
  telas raras e pesadas (Retrospectiva, Recortar, Hora da leitura, gestão da lojinha) com pré-carga ociosa, para não atrasar
  a subida. Não medido ainda.
- Carrossel, Hoje e Estante re-renderizam uma vez por navegação mesmo cobertos.
- GPU no iPhone de verdade (blur do topo do Hoje, máscara da capa no livro) não dá para medir aqui; só no aparelho
  (Safari > Desenvolvedor > Linha do tempo).

## Recortar (foto da citação, capa e lombada) no Android, 29/10/2026

Queixa: arrastar os cantos no Recortar travava no Android. Medidor: `scripts/perf/crop-bench.mjs` (mesmo preparo do nav-bench;
tela de Android com toque, CPU 4x, foto de 12 MP gerada na página). Mede abrir, arrastar um canto (sem e com Realçar) e o Pronto.
No PC o arraste não perde quadro nem antes: quem trava no celular é o desenho na GPU, que a CPU 4x não simula. Por isso o
número que compara o arraste é o tempo dos rasterizadores no trace (`RendererRasterWorker`), pequeno no PC e proporcional no aparelho.

| Medida (CPU 4x, mediana de 5) | Antes | Depois |
|---|---|---|
| Arrastar: rasterização | 45 ms | **30 ms** |
| Arrastar com Realçar: rasterização | 65 ms | **39 ms** |
| Abrir o Recortar: pior quadro | 187 ms | 173 ms |
| Pronto | ~1,0–1,2 s, pior quadro 350–490 ms | igual (dentro do ruído), agora com "Recortando…" na tela |

O que mudou (`ScanCrop.tsx`):
- **A tela e a lupa usam uma cópia de 1600 px**, não a foto original. A original (12 MP = ~48 MB decodificada; mais no Android em
  50 MP) e a lupa em outra escala estouram o cache de imagens do Chrome no celular, que volta a decodificar a cada quadro.
  A original é lida uma vez só ao abrir; a detecção dos cantos sai da cópia. A cópia é desenhada em canvas de GPU
  (sem `willReadFrequently`): com canvas de CPU, abrir ficava ~100 ms mais lento.
- **Foto em camada própria** (`will-change-transform`): mexer o canto redesenha só o contorno, não a foto nem o filtro do Realçar.
- **Pronto** mostra "Recortando…" antes da conta pesada. A conta continua no main thread: ler a original em 2400 px (~230 ms
  na CPU 4x), desentortar (~115 ms) e JPEG. Próximo passo, se ainda incomodar: ler só o retângulo do recorte, ou levar para um Worker.
