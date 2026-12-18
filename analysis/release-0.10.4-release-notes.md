# CatHorizon 0.10.4

## Troca de abas e fluidez da interface

- **Gravação assíncrona do workspace nativo**: o host Windows (`desktop.rs`) passou a executar o flush em disco (`sync_all`) em uma thread dedicada (`WorkspaceWriter`) com coalescing latest-wins, validação de limite de 8 MiB antes de enfileirar e leitura coerente de snapshot em voo, evitando bloqueios da thread de UI na troca de abas.
- **Fim da tempestade de requisições ao trocar de abas**: o painel de Uso (`cathorizon-usage.js`) interrompeu o polling em segundo plano quando o modal está fechado, aplica cache de modelos (5 min) e analytics (60 s) e atualiza o contexto de forma calma após estabilizar na aba, zerando chamadas redundantes durante alternâncias rápidas.
- **Menos trabalho ocioso no DOM e em rascunhos**: cache LRU de blobs base64 e controle versionado `draftsDirty` no workspace; parada do timer legado de 680 ms do pet SVG oculto quando o renderizador do Studio está ativo; pausa de animações RAF fora de foco e durante navegação; virtualização de diffs e cache de estatísticas com stamp O(1).

## Pets no Auto JB e menus da barra inferior

- **Visual dos pets com Auto JB ligado**: redesenho exclusivo do modo `autoJB === true` para gato e cachorro em `cathorizon-studio.js` com chifres carmesim-obsidiana atrás da silhueta, olhos âmbar inclinados com brilho, sobrancelhas separadas, focinho coral no cachorro, sorriso com presas proporcionais, emblema do peito limpo e cauda dentro dos limites do canvas. O modo Auto JB desligado mantém os pixels originais.
- **Seta para baixo não oculta mais os pets**: os dropdowns do compositor e das mensagens passaram a usar `modal: false` no Kobalte (sem marcar `#root` com `aria-hidden="true"`), e a dock dos pets ficou em `z-index: 35` (abaixo de sugestões, modais e menus).

## Prompt Enhancer

- Atualização dos provedores e cabeçalhos (`kilo-auto`, `pollinations`, `ovhcloud`), aceitação de `finish_reason: null`, `windowsHide: true` no `git rev-parse`, remoção do `git status --short` bloqueante, `stateFilePath()` dinâmico e recorte seguro de `maxWireChars`.
- Correções do validador e da UX: suporte a listas numeradas, detecção de português brasileiro sem acento e tecnologias com ponto (`Next.js`/`Node.js`), desempacotamento de fences `plaintext`, sincronização bidirecional Studio/Enhancer (incluindo reset), fim do loop em **Restaurar original**, preservação de `@mentions` reordenadas e contraste nos temas claro e Auto JB.

## Acesso e Permissões nativo

- Redesenho completo de `cathorizon-access.css` e `cathorizon-access.js` alinhado aos tokens do CatHorizon (escuro, claro, personalizado do Studio e carmesim no Auto JB sem traços azuis), fundo opaco/fosco seguro sobre wallpaper e cenas ASCII, selo de origem efetiva (`Perfil`/`Sessão`/`Herdado`), cartão de escopo estruturado e fechamento por backdrop protegido contra arrasto de seleção.

## Auto-Compact adaptativo (UI e contexto)

- **Auto-Compact Adaptativo da Interface**: recolhimento visual não destrutivo de turnos antigos agrupados por `data-message-id` sob carga de turnos, abas ou `longtask`, com controles no Studio e no modal de Uso. Nunca compacta o turno em streaming nem turnos visíveis durante leitura acima, e qualquer clique ou **Expandir tudo** reabre sem perda de conteúdo.
- **Compactação de contexto no backend**: remoção do truncamento de 8.000 caracteres do resumo de checkpoint, alinhamento da retenção recente para 24.000 caracteres e preservação estrita do isolamento de provedores privados (`CathorizonInfinite.isPredefinedProvider`).

## Verificações e limites

Consulte a [validação 0.10.4](version-0.10.4-validation.md) e o [recibo de instalação](release-0.10.4-installation.json). Os testes automatizados usam perfis descartáveis e APIs loopback sintéticas, sem inferência remota nem leitura do perfil pessoal. As releases anteriores (`0.10.3`, `0.10.2`, `0.10.1`) permanecem imutáveis.
