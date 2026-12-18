# Revisão 0.10.3 — animações e pets

Revisão do auxiliar 5 em 2026-12-17. Escopo: leitura das duas fontes abaixo, comparação com o snapshot local `github/`, conferência dos recibos existentes e inspeção de duas capturas de pets. Nenhuma fonte foi alterada; não houve instalação, abertura do aplicativo pessoal, novo benchmark ou execução de QA nesta revisão.

## Parecer

Não identifiquei bloqueador novo de animação ou crescimento descontrolado no delta examinado. A correção do cartão reutiliza o snapshot de uso e filtra mutações próprias; o desenho adicional dos pets usa caminhos fixos e o relógio existente. A suspensão é parcial: existem callbacks periódicos e RAFs preexistentes mesmo quando o desenho está suspenso.

## Evidências estáticas

- **Cartão e observer:** `cathorizon-studio.js:539,1093,1216-1234,3046-3081,3198-3210`. O `WeakMap` associa cada cartão ao objeto de uso; a resposta normalizada substitui esse objeto. O filtro ignora árvores do Studio, aceita mudanças nos alvos relevantes e usa o RAF já coalescido por `scanQueued`. Não acrescenta relógio nem altera o intervalo do HUD.
- **Pontos de chamada, iguais no snapshot e na fonte:** Studio tem 2 `setInterval`, 3 `setTimeout`, 10 `requestAnimationFrame`, 3 `cancelAnimationFrame`, 1 `MutationObserver` e 1 `ResizeObserver`; glitch tem, respectivamente, 1, 1, 4, 2, 0 e 1. Nenhum dos dois tem `IntersectionObserver`. São contagens lexicais conferidas com o diff completo, não contagens de instâncias ou callbacks em runtime.
- **Pets:** `cathorizon-studio.js:561-567,612-625,694-708,795-798,942-968,3159-3190`. No máximo dois slots; intervalo existente de 120 ms. `hidden`, blur, OFF e descarte retornam antes de posicionar/desenhar. Movimento reduzido usa `data-motion` ou `matchMedia`, congela o passo, remove salto/piscar/deslocamento e evita repintura com a mesma chave de atividade/Auto JB/DPR. Ainda há callbacks do intervalo e consultas de geometria a cada 120 ms quando visível, focado e em movimento reduzido. Gato/cachorro limitam escala a 0,7–1,5 e DPR a 1–3; os novos chifres/dentes usam literais reutilizados no cache `Path2D`.
- **ASCII principal e descarte:** `cathorizon-studio.js:415-495,3084-3104,3233-3253`. O RAF principal é cancelado ao ocultar/perder foco; pausa/movimento reduzido não reencadeiam depois do quadro estático. O descarte desconecta observers, remove listeners e cancela intervalos, RAFs e polling conhecidos. O timeout de 760 ms do carinho continua sendo pontual.
- **Glitch e Matrix:** `gambiarra-glitch-fx-BstKj5Fg.js:25-34,630-664,825-885,931-971,1051-1057`. O delta do marcador Auto JB só grava atributos quando o valor muda. Os dois RAFs existentes pulam o desenho em `hidden`, blur e `data-motion=reduce`; continuam reencadeando antes do guard. Desenho normal é limitado por 33 ms, e o fundo usa 80 ms com diálogo. Matrix reutiliza o RAF do fundo; prévias usam tempo fixo, e cada coluna tem no máximo seis segmentos de rastro. O arquivo lê `data-motion`, sem consulta direta a `prefers-reduced-motion`.

## Limites preexistentes

- **Baixa prioridade — prévia ASCII:** `cathorizon-studio.js:1783-1805`. Hidden/blur suspendem desenho, mas o RAF continua. Pausa/movimento reduzido apenas congelam `previewElapsed`; continuam chamadas de desenho estático. Se esse valor ainda for zero, `previewElapsed === 0` mantém a condição de desenho verdadeira em cada callback. Esse trecho é igual ao snapshot comparado e não foi medido novamente.
- O título glitch usa intervalo finito de 26 ms (`gambiarra-glitch-fx-BstKj5Fg.js:674-700`), com guard inicial de `data-motion`; não há interrupção própria em hidden/blur. Os intervalos de pets/HUD e os RAFs guardados também não equivalem a zero callbacks. Não declarar suspensão total de CPU nem zero loops.

## QA e capturas já existentes

Os recibos `qa-0103-runtime/baseline-full-20261217-233003-260455/report.json` e `qa-0103-runtime/source-fixed-20261217-233157-887284/report.json`, caso `idle-hud`, registram respectivamente 85 reconstruções/87 layouts em 1510,4 ms e 0 reconstruções/0 layouts em 1501,3 ms. O recibo corrigido registra também 182 callbacks de animação nessa janela; o resultado não prova eliminação de todas as animações. São resultados do harness existente com assets V5 reais, Chromium 140.0.7339.16, fixture loopback e estado/bridge sintéticos, sem inferência; não são medição nova desta revisão.

Inspecionei somente [gato ON](qa-0103-runtime/source-fixed-20261217-233157-887284/appearance/pet-on-cat.png) e [cachorro ON](qa-0103-runtime/source-fixed-20261217-233157-887284/appearance/pet-on-dog.png). Ambos mostram corpo vermelho, chifres e expressão Auto JB; as silhuetas continuam distinguíveis. Os hashes conferem com o recibo. Esses recortes de 72 × 66 não validam movimento, interação, todas as escalas ou suspensão da janela.

## Identidade conferida

As fontes lidas coincidem por tamanho/SHA-256 com os inputs do recibo corrigido:

- `source/packages/v5-web/assets/_assets/cathorizon-studio.js`: 152232 bytes; `252032e35a8848801ea2bac8b0a44472f14fd64ed5ddaf562c1044846714781e`.
- `source/packages/v5-web/assets/_assets/gambiarra-glitch-fx-BstKj5Fg.js`: 34685 bytes; `9ac46b3a3c6abcc5908560e23d0bf4f138404498de2388c5b53a7a2c1de64c05`.
- Recibo corrigido: `d487ff3d9f8bac9d178bb67e169cf54d739fd90c6640ef01f29072f33ca77a26`.
- Snapshot comparado, na mesma ordem das fontes: `39bec16b85ca1b68ee531bd265daa05936372de97e2bfa39700021fec71e8c5d` e `bdb306d90e3cbe10b774a976d24026e0df9d10ee04646e0ead2b2ab844d3cf33`. Esse snapshot local não foi tratado como um binário publicado.

Comandos de leitura usados: `rg -n` nos dois módulos; slices numerados; `difflib.unified_diff`; contagem dos pontos de chamada; comparação SHA-256 dos inputs/capturas com o JSON; visualização dos dois PNGs. Não foram exercitados nesta revisão mudança dinâmica de preferência do sistema, hidden/blur reais, FPS, consumo de CPU/RAM prolongado ou WebView2 nativo.
