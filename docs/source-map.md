# Fontes dos guias CatHorizon

<a id="contratos-da-0101"></a>

## Contratos da 0.10.2

Os destinos abaixo identificam seções de `source/packages/v5-web/assets/docs/index.html`. Os caminhos `_assets/` são relativos a `source/packages/v5-web/assets/`. O mapa descreve o código-fonte atual da `0.10.2`, incluindo o delta abaixo. A âncora `contratos-da-0101` permanece como compatibilidade para links anteriores.

O delta `0.10.2` abrange `native/desktop/src/desktop.rs`, `bridge.js` e `taskbar.rs`: confirmação e salvamento ao fechar por X/Alt+F4, com `AskExit` preservado diante de restauração tardia. `_assets/logo-_3Tz97HL.js` e `_assets/cathorizon-enhancer-machine.js` identificam **Revisão local sem IA** e oferecem **Tentar IA novamente** sobre o prompt original, com OFF, edição concorrente, cancelamento e envio manual preservados. O core remoto permaneceu sem alterações. Confira os [resultados e limites](../analysis/version-0.10.2-validation.md), o [recibo público de QA](../analysis/release-0.10.2-qa.json), a [instalação](../analysis/release-0.10.2-installation.json) e a [publicação stable/latest conferida](../analysis/release-0.10.2-publication-verification.json). Os assets de ajuda não foram editados nesta revisão; os textos posteriores atualizam somente a branch, preservando tag, Source ZIP e anexos publicados.

A tag histórica [v0.10.1](https://github.com/Drakksz/CatHorizon/releases/tag/v0.10.1) permanece no commit `6f906af3f7795030a2e3f9f6eb8f4d1a1a40f08f`, com o [freeze dos oito textos](../analysis/release-0.10.1-docs-final.json) e os pacotes originais. O [recibo posterior daquela versão](../analysis/release-0.10.1-docs-published-final.json) identifica os textos de então, não os documentos atuais `0.10.2`. A [limpeza identificada](../analysis/release-0.10.1-cleanup-preservation.json) permanece histórica; não deve ser repetida.

| Seção | Onde conferir o comportamento |
| --- | --- |
| PowerShell (`#instalacao-powershell`) | `native/installer/ui/index.html` oferece **Comando no Terminal**. `tools/package_release.py` gera `bin/cathorizon.cmd` e `CatHorizon-CLI.cmd`. O comando `cathorizon` sem argumentos inicia a interface de terminal em `source/packages/cli/src/commands/handlers/default.ts`. Na instalação padrão, `Start-Process "$env:LOCALAPPDATA\Programs\CatHorizon\CatHorizon.exe"` inicia o host gráfico. |
| Janela (`#instalacao-janela`) | `native/desktop/src/desktop.rs` encaminha **X** e **Alt+F4** para confirmação e salvamento antes da saída. `taskbar.rs` oferece **Exit** na barra de tarefas e na área de notificação. `instance.rs` encaminha `--request-exit` ao perfil ativo. A confirmação e o salvamento usam `bridge.js`, assim como **Ctrl+Shift+Q**. O atalho em `native/installer/src/windows/launch.ps1` usa `--activate-existing`. |
| Falhas do provedor | `source/packages/core/src/model-retry.ts` limita falhas do gateway; `session/runner/step.ts` preserva a resposta parcial e `session/runner/retry.ts` aplica a espera. `tools/check_0101_runtime.py` simula a API Responses. |
| Recuperação (`#sessoes-recuperacao`) | `_assets/cathorizon-ui-bootstrap.js` chama `startWorkspace` de `_assets/cathorizon-workspace.js` antes de abrir o editor. `workspaceGet` e `workspaceSet` em `native/desktop/src/bridge.js` e `desktop.rs` leem e gravam `state/desktop-workspace.json` no perfil. Na abertura, o módulo associa as abas locais ao motor atual, recupera a aba ativa e repõe os rascunhos em `opencode-drafts`. O limite de 8 MiB vale para a cópia completa em JSON. |
| Guia interativo (`#studio-perfil`) | `_assets/cathorizon-studio.js` abre o guia em **Studio > Uso & Handoff > Reabrir guia**. `_assets/cathorizon-onboarding.js` registra a abertura manual sem iniciar o guia na primeira visita. |
| Esforço (`#inicio-esforco`) | `_assets/cathorizon-effort.js` filtra níveis desativados, preserva identificadores próprios e exibe todos os níveis disponíveis. `_assets/logo-_3Tz97HL.js` e `_assets/logo-C5YwOsu_.js` ligam a escolha ao editor. Selecionar um nível manual desativa o máximo automático. |

Para **Ultra Max**, `resolveVariant` em `_assets/cathorizon-effort.js` segue a prioridade de `source/packages/core/src/variant.ts`: `max`, `xhigh`, `high`, `thinking`, `medium`, `balanced`, `low`, `minimal`, `none`. A seleção é recalculada para o catálogo de cada modelo. Um nome fora dessa ordem continua disponível manualmente, sem posição presumida. Sem níveis anunciados, vale o padrão do modelo.

Em `source/packages/core/src/model-resolver.ts`, o Xingchi com OpenAI Responses usa o esforço atual no campo principal por padrão. A opção explícita `supportsEffortUpdates` continua tendo precedência. `session/model-request.ts` respeita o teto anunciado em execução e conserva a escolha explícita nas tentativas após esgotamento de saída sem texto. Em **Padrão**, a recuperação pode reduzir o esforço. `tools/check_0100_effort_runtime.py` compara a variante pedida, a do assistente e o corpo HTTP recebido por um servidor de teste local.

## Histórico da 0.9.0 à 0.8.1

Para a `0.9.0`, consulte os [hashes dos oito textos publicados](../analysis/release-0.9.0-docs-final.json) e os [hashes da revisão posterior na branch](../analysis/release-0.9.0-docs-published.json). O guia incorporado consta do [manifesto do motor](../analysis/release-0.9.0-engine-inputs.json).

Na `0.9.0`, os guias de perguntas e revisão em `source/packages/v5-web/assets/docs/index.html` descrevem a interface incorporada em `_assets/route-DBga2CR2.js`, `_assets/logo-_3Tz97HL.js`, `_assets/br-CjnH2Nes.js`, `_assets/br-Cg4MZhzu.js` e `_assets/cathorizon-studio.css`. A máquina de revisão está em `_assets/cathorizon-enhancer-machine.js`. A rota `/_larpcode/prompt-enhancer/enhance` usa `server/src/handlers/gambiarra-prompt-enhancer.ts`, `core/src/session/prompt.ts` e `core/src/{cathorizon,gambiarra}-prompt-enhancer.ts`.

O catálogo e a chuva Infinity Matrix estão em `_assets/gambiarra-glitch-fx-BstKj5Fg.js`, a seleção em `_assets/shell-LvijhyD3.js` e os pets em `_assets/cathorizon-studio.js`. Confira `tools/check_090_{questions,enhancer,visuals}.py`, `tools/test_090_review.cjs` e a [validação](../analysis/version-0.9.0-validation.md).

A `0.8.2` foi publicada stable/latest, tag `v0.8.2`, commit `55b131339a6ba867a1d7bf7798a4ae0312181989`, com 21 assets conferidos no [recibo remoto](../analysis/release-0.8.2-publication-verification.json).

Na `0.8.2`, as adaptações de layout/chat abrangem `_assets/cathorizon-studio.{css,js}`, `_assets/route-DBga2CR2.js`, `_assets/logo-_3Tz97HL.js`, `_assets/current-BIhNefvl.js`, `_assets/route-BjKTRUi0.js`, `_assets/dialog-BUYQZsMU.css` (`NOASSERTION`) e `_assets/cathorizon-onboarding.js` (`MIT` com recibo `analysis/release-0.8.2-independent-authorship.json`), além de `docs/index.html` (`0.8.2`) e `docs/docs.js`. Validação em `tools/check_082_chat_ui.py` e [validação 0.8.2](../analysis/version-0.8.2-validation.md).

A `0.8.1` foi publicada stable/latest, tag `v0.8.1`, commit `8176a4a12ffc2480d81df29c5d83625c2fef37d0`, com 23 assets conferidos no [recibo remoto](../analysis/release-0.8.1-publication-verification.json). A instalação local também foi validada. Estes textos atualizam a branch; tag, Source ZIP e assets preservam o freeze pré-publicação.

O patch `0.8.1` altera `_assets/shell-LvijhyD3.js` e
`_assets/dialog-BUYQZsMU.css`: marca a área rolável e limita o modal ao viewport.
Mantém as origens/licenças registradas e o HTML dos guias. A validação visual
usa fixtures locais em três tamanhos de janela, nos modos adicionar e editar.
Consulte [validação 0.8.1](../analysis/version-0.8.1-validation.md).

## Baseline de fontes 0.8.0

Mapa de fontes da versão `0.8.0` publicada stable/latest, com instalação
e importação real concluídas. Contratos de fonte, fixtures e provas
compiladas mantêm identidades e alcances separados; `0.7.0` e `0.6.0` são históricos.
O motor `0.6.0`/`20261211-072633-2a65ba` conserva seus resultados compilados/instalados.
O recibo `analysis/release-0.6.0-publication-verification.json` confirma tag
`v0.6.0`, commit `965f798da2c1fe623b1619802c751fd3ba097dc2` e 27 assets.
A leitura deste mapa não executa o produto ou faz consultas de rede.
O main confirmou o push documental `0.6.0` em
`d6f95efe1100a343b2ded50e94559ce311da4595`, preservando a tag e os 27 assets.

## Contratos da atualização 0.8.0

| Área | Fonte, evidência e limite |
| --- | --- |
| Chave pontual | `core/src/cathorizon-provider-credentials.ts`, `server/src/handlers/cathorizon-provider-proxy.ts` e `analysis/release-0.8.0-provider-key.json`: GET/POST `/_cathorizon/provider-proxy/provider/key`, consulta sem segredos, substituição `{id,apiKey}` e restauração `{id,restore:true}`. Preserva JSONC/opções/contas; pool retorna 409. 23/210, quatro roots/grafo 1109 sem diagnósticos; sem upstream. |
| Editor legado | `server/src/handlers/gambiarra-marketplace.ts` e `analysis/release-0.8.0-provider-key-legacy-redaction.json`: GET/POST `/_larpcode/custom-providers` sem chave/pool, valores de headers ou caminho local. Omissão preserva valores internos e seleção; detalhe/protocolo do modelo continuam. Recibo posterior 8/275 e grafo 1121/0, sem reatribuir os 23 anteriores. |
| Interface | `_assets/cathorizon-provider-key.js`, `cathorizon-session-import.js`, shells/diálogos/entradas e composer. `analysis/release-0.8.0-ui-source.json`: 28/28 de fixture, sintaxe de 12 assets e prévia JSON sintética grande; sem upload da amostra ou prova compilada dessa suíte. Os 24 checks anteriores ficam históricos. Alterar chave abre pelo composer, conexões e provedores; importação pelo projeto ou aba Exportar / Importar. |
| Migração | `core/src/cathorizon-session-migration.ts`, handler correspondente e `analysis/release-0.8.0-session-migration.json`: POST `/_cathorizon/session-migration/import`, composição do serviço nativo transacional. Ordem/IDs/keepID/pais/reimportação e permissões removidas; anexos ausentes têm limites explícitos. 21/94, quatro roots/grafo 1106/0; sem produto instalado, modelo ou histórico pessoal. |
| Procedência | `analysis/release-0.8.0-provenance-history-fix.json`: 16 casos, incluindo 14 anteriores e duas regressões. `analysis/release-0.8.0-baseline.json`, pin `a83786b1…`, fixa as linhas históricas do commit publicado `5207e8c…`. Não aplica selo real ou licencia cópia recuperada; o recibo anterior fica intacto. |
| Host | `analysis/release-0.8.0-native-build.json`: host `11a6f2ce…`, 2111488 bytes e build do main aprovado, sem iniciar motor, validar editor ou importar sessões. |
| Guias incorporados | `assets/docs/index.html`: badge neutro 0.8.0 e destinos `provedores-chave`, `sessoes-importar`, `api-chave-historico`. Transferido ao auxiliar 5 na fase pré-build; `NOASSERTION` mantido, CSS/JS/ícones intactos. Freeze histórico `analysis/release-0.8.0-docs-prebuild.json` preservado; HTML compilado 50269 bytes/`06321a96…` permanece imutável. `analysis/release-0.8.0-docs-final.json` identifica os oito textos pós-build. |
| Selo e motor | `analysis/release-0.8.0-source-seal.json`, `engine-build.json` e `engine-inputs.json`: selo `080-stable-candidate-1`, dry-run/apply/check-only com check sem writes, 236 históricos preservados. Motor `47ca1cdb…`, 310000128 bytes; manifesto `623341db…`, 1830 fontes/2983 assets. Não equivale a aceite integral. |
| Chave e gateway compilados | `analysis/release-0.8.0-compiled-provider-key.json`: 50/50 e nove gerações SSE locais, wrapper carregou o catálogo global; a tentativa anterior 404 permanece falha. `analysis/release-0.8.0-compiled-gateway.json`: 56+54 no mesmo motor, sem inferência remota. |
| Produto e painéis compilados | `analysis/release-0.8.0-compiled-product-final.json`: 105/105, navegador 12/12 e seis GETs de assets vinculados ao manifesto, sem inferência remota. `analysis/release-0.8.0-compiled-panels.json`: 33 checks distintos, incluindo 12 de chave e nove de importação; 208 GETs/207 assets e quatro capturas. As contagens conservam os próprios escopos, sem somar checks sobrepostos. |
| Setup e instalação | `analysis/release-0.8.0-setup-ui.json`: 13/13 sem instalar. `analysis/release-0.8.0-installation.json`: instalação/reinstalação 100%, 39 arquivos por fase, com 20 configurações, dois DB/WAL e um JSONC original preservados por fase. Setup `f3a0e217…`, payload `293c9ac2…`; não é publicação. |
| UI instalada e visual | `analysis/release-0.8.0-installed-ui.json`: 11/11, quatro fingerprints do perfil iguais e 187 assets conferidos, sem modelo; sem prova adicional de armazenamento do browser. Cleanup forçado do Job próprio, root parado/árvore encerrada, espera 0 e exit 1. `installed-visual-review.json`: quatro capturas privadas revistas pelo main sem blocker ou achado maior nos recortes. |
| Relay no motor | `analysis/release-0.8.0-codex-relay-engine.json`: resposta ao pedido sintético `claude-opus-5-5`, HTTP 200/SSE em 16,164 s, `stop`/`[DONE]`, via forwarder loopback restrito a um pedido, sem retry/fallback. Não atesta o modelo físico ou a UI instalada. |
| Relay instalado | `analysis/release-0.8.0-codex-relay-installed.json`, `-installed-verified.json`, `-installed-sse.json` e `-installed-identity.json`: quatro HTTP 502 no freeze, sem texto, em 13,884 s, 18,13 s, 22,616 s e 31,553 s. Um POST do produto por ensaio; contagem upstream/retries desconhecida. `Accept: text/event-stream` e `Accept-Encoding: identity` foram testados somente no perfil da conexão, sem resolver; ambos revertidos, configuração original restaurada ao hash `71d1a3be4c86a618cee4b8400f8300f8c4503d6626e80fe2c10f0b580e9cc4a9`. Configuração/opções/chaves/JSONC/sessões preservados. O HTTP 200 do motor não reclassifica essas falhas. |
| Autoria do teste | `analysis/release-0.8.0-provider-key-test-metadata-review.json`: linha CURRENT de teste não compilado sem autoria. Nem caminho nem bytes ocorrem na referência `5.6.0`; ausente no inventário/compilado `070`. `analysis/release-0.8.0-provider-key-test-authorship.json`: main aplicou somente quatro campos dessa linha via Plan/preimage, com 4813 inputs e 236 históricos preservados. A recusa `sync_040` não prova colisão recuperada; sem alteração de fonte/motor/manifesto ou guard global. |
| Migração compilada | `analysis/release-0.8.0-migration-runtime-candidate-2.json`: 22/22, três SSE locais, histórico completo na continuação, IDs/keepID/pais e idempotência. A chamada nova `skill(report)` foi negada antes de carregar conteúdo; histórico não executou. Perfil sintético; limites HTTP de 64 MiB, conflito de origem modificada e corrida não cobertos nessa rodada. Tentativas anteriores preservadas como falhas. |
| Importação real | `analysis/release-0.8.0-history-import.json`: 8/8 conversas e 5452 mensagens copiadas/verificadas, backup e idempotência aprovados; originais/configurações/credenciais/permissões/sessões anteriores preservados. Não solicitou modelo ou replay histórico. Títulos, IDs, corpos, DBs e credenciais não compõem a prova pública. |
| Aceite local | `analysis/release-0.8.0-acceptance.json`: 18/18 gates do main, vinculando motor/host, manifesto, setup/payload e provas locais. Status `scoped_local_release_accepted`; mantém os limites legados e as falhas do relay instalado, sem declarar publicação remota. |
| Sincronização de entrega | `delivery-local` conserva a conferência anterior; `analysis/release-0.8.0-delivery-final.json` incorporou o freeze final antes da publicação. Dry-run/apply/check-only PASS, 1830 fontes/2983 assets/236 históricos, sem alterar inputs compilados. `public-selection.json` identifica o scan direcionado de 13161 arquivos, zero findings; não é detector universal. |
| Equipe | Os mesmos cinco auxiliares conservam os resultados e escopos registrados pelo main em `analysis/release-0.8.0-team.json`. O recibo canônico da equipe pertence ao coordenador. |

Nos caminhos abreviados acima, `core/` e `server/` são pacotes em
`source/packages/`; `_assets/` é relativo a `source/packages/v5-web/assets/`
e `assets/docs/` é relativo a `source/packages/v5-web/`.
O teto de 64 MiB vale para arquivo e requisição
completa; fixtures do leitor HTTP usam limite reduzido e não medem desempenho
da importação em 64 MiB. O JSON grande da UI foi apenas pré-visualizado.

Dados privados não são fontes documentais ou inputs públicos. Os guias
descrevem ações e limites com campos genéricos; não contêm títulos, IDs,
chaves ou corpos reais. Motor, instalação, produto e importação real têm recibos
próprios. O agregado anterior 101/103 permanece falha histórica. Studio sem
Authorization retorna 401; WARP com Basic Latin-1 recebeu 401 no QA de senha
acentuada e 200 no produto final. O wrapper observa esses GETs legados sem
reparar headers; não os aprova nem declara console limpo. A tentativa
`analysis/release-0.8.0-migration-runtime.json` falhou na fixture antes da
importação; candidata 1 também permanece falha e candidata 2 tem prova própria
22/22, sem converter os 21/94 Bun em runtime. A falha pessoal inicial de JSON
foi seguida pela importação real com resultado próprio.
A `0.8.0` foi publicada stable/latest em 2026-12-12, tag `v0.8.0`,
commit `324c1786c8958d7f4034fdd6d03538a8a36df634`, com 39 assets e Desktop
39/39 conferidos no [recibo de publicação](../analysis/release-0.8.0-publication-verification.json).
Tag, Source ZIP e assets conservam o freeze pré-publicação `752fb03f…`.
Estes oito textos atualizam a branch com identidade própria no [recibo documental pós-publicação](../analysis/release-0.8.0-docs-published.json).

O freeze publicado conserva as quatro falhas de então. Uma amostra instalada
posterior retornou HTTP 502 em 16,798 s, sem texto, com um POST
do produto; contagem upstream/retries desconhecida. Foram testados juntos
`Accept: text/event-stream`, `Accept-Encoding: identity` e `Connection: close`,
sem resolver. O helper confirmou a reversão exata ao SHA-256 original
`71d1a3be…`, com configuração, credenciais, permissões, JSONC, sessões e as
oito cópias/5452 mensagens preservadas. As amostras instaladas citadas falharam.
Provas: [amostra posterior](../analysis/release-0.8.0-codex-relay-installed-close.json) e [restauração da configuração](../analysis/release-0.8.0-codex-relay-installed-close-configuration.json).

A limpeza extra concluída removeu 51 arquivos e 3.059.031.002 bytes lógicos
de cópias identificadas; seus recibos registram preservação na data daquela execução.
A limpeza geral de builds, pacotes, targets Cargo e dependências Bun permanece
adiada por decisão do usuário, que optou por continuar usando o aplicativo.
A conferência `verify-only` recusou `active_consumer_preserved`, `executed:false`;
nenhuma exclusão geral foi executada. O plano guardado retrata um inventário anterior.
A conferência documental posterior verificou 4813 inputs e 40 arquivos instalados
por hash/tamanho, sem acessar perfil, DB ou JSONC privado. As provas de importação
e relay conservam suas datas; não atestam o estado atual do perfil em uso.
SOURCE permanece editável. Os totais não medem espaço físico liberado.
Provas: [release-0.8.0-cleanup-extra-binaries.json](../analysis/release-0.8.0-cleanup-extra-binaries.json), [release-0.8.0-cleanup-deferred.json](../analysis/release-0.8.0-cleanup-deferred.json), [release-0.8.0-public-files-preservation.json](../analysis/release-0.8.0-public-files-preservation.json).

## Histórico da atualização 0.7.0

| Área | Evidência e limite |
| --- | --- |
| Referência e procedência | `analysis/release-0.7.0-reference-plan.json`: 35 famílias, 14 chamadas de registro AST, identidades 5.0.1/5.6.0 e hashes atuais de 15 inputs selecionados. 664 JS novos sem sourcemaps originais; 944 módulos/mapas derivados não são TS/TSX autorais. |
| Contas Web Models | `source/packages/core/src/web-models/{manager,types,adapters,accounts,browser}.ts`, plugin `provider/larpcode-web-models.ts` e handler `gambiarra-web-models.ts`. `analysis/release-0.7.0-webmodels-accounts.json` revisão 2: 26/138, substitui 25/131; tipos de oito arquivos/grafo 1.101 sem diagnósticos. Slots/conta ativa, migração, quota/cooldown, navegador e ausência de replay após delta parcial. Corpo 8192 bytes limitado durante stream; excesso 413 antes do dispatch. Mocks de CDP, sem login/inferência reais. |
| Painéis Web Models e clientes | `analysis/release-0.7.0-ui-delta.json`: 26 checks novos e 15 regressões com navegador, HTTP e bridge de fixture; capturas locais examinadas. Shells principal/alternativo importam o módulo compartilhado `cathorizon-client-integrations.js`. Nenhuma prova do motor instalado é inferida dessas telas. |
| Integrações de clientes | `source/packages/core/src/cathorizon-client-integrations.ts`, handler correspondente e contrato `analysis/release-0.7.0-client-integrations.md`. Prefixos `/_cathorizon/client-integrations` e `/_larpcode/unlimited`; planos com `planId`/`planHash`/`confirm:true`. Journal privado por transação preserva preimage imediata e backup original, recusando terceira versão editada; HTTP limitado durante leitura a 8192 bytes. `integration-delta.json`: 43/260, quatro roots de tipos sem diagnósticos. Cursor/Antigravity continuam `limited_manual_export`; sem clientes reais. |
| Estado UI e wallpaper | `source/packages/core/src/cathorizon-ui-state.ts` e handler correspondente; `CatHorizonUiStateLayer` consta de `routes.ts`. Strings/null, JSON limitado e publicação atômica; wallpaper GET/POST/DELETE, magic bytes e 20 MiB. `feature-coverage.json`, `implemented_ui_compatibility`: 32/145 e tipos focados de três arquivos sem erros próprios. Studio mantém armazenamento tipado, 25 MiB e OFF. |
| Hidratação antes da montagem | `cathorizon-ui-bootstrap.js`, `assets/index.html` e `startUiPreferencesSync`/`.ready` no módulo compartilhado. `ui-delta.json`, `validation.bootstrap_followup`: seis cenários focados aprovados, sem repetir os 26+15 anteriores. Hidratação antes de avaliar consumidores nas duas entradas; uma instância e GET por documento, credencial/cookie da origem atual e OFF local preservado. Janela 1400 ms; erro/timeout libera montagem e descarta resposta tardia sem POST de defaults. O tempo de download/avaliação/renderização é adicional, sem promessa de abrir em 1400 ms. |
| Updater retry/adiamento | `cathorizon-studio.js`: `loadUpdates`, `failUpdate`, `deferVersion`, `releaseLink` e `verifiedInstaller`. Retry por clique, adiamento por versão exata, link fixo `Drakksz/CatHorizon`; bridge só por ação explícita. Cobertura na suíte UI 26; nenhum setup real baixado, verificado ou executado por essa fixture. |
| PC e UIA | `source/packages/core/src/pc/{windows,windows-script}.ts`, `tool/plugin/pc.ts`, `pc-update.test.ts`, `tools/check_070_pc.{py,ts}`. `coordinator-source-checks-final.json`: fonte 8/86, WPF próprio 10, tipos de dois roots/grafo 1.094 sem diagnósticos. Permissão canônica e PID/janela, metadados UIA sem valores/senhas, focus/window_state/scroll; limites de árvore relatam truncamento. Focus/maximize não executados pela WPF; scroll comprova despacho. |
| Pausa da animação | `logo-_3Tz97HL.js`, `td`, e `tools/test_070_composer_motion.cjs`: 16 checks por facades, sem screenshot do motor. Blur/oculto/offscreen/área zero pausam; movimento reduzido atualiza razão estática sem loop. As três correções da revisão estão no recibo final do main; recibo anterior preservado. |
| Harnesses QA | `analysis/release-0.7.0-qa-harness-review-fix.json`: 44 selftests, sendo 26 dedicados e 18 helpers reutilizados; não somar tentativas. Wrappers verificam Job/PID/imagem e preservação por checkpoints; POST visual idêntico pode ser atendido pela fixture sem chegar ao backend. Isso não é execução instalada ou prova do POST real. |
| Gateway preservado | `source/packages/server/src/gambiarra-local-gateway.ts`: chave/catálogo próprios, exclusões privadas, 404 antes de SSE e protocolos separados. `compiled-gateway.json`: 56+54 aprovados no motor `c37c655f…`, com fixtures locais. `count_tokens` não está comprovado pelo endpoint Messages existente. |
| Host e procedência | `analysis/release-0.7.0-native-build.json`: host `82579a87…`, 10 bridge/8 unitários Rust/20 integração/self-test sem motor/perfil. `release-0.7.0-provenance-inheritance-fix.json`: 20 testes, incluindo os 18 anteriores. Corrige herança de teste independente/MIT histórico fora do build somente com metadados/hash/tamanho exatos, mantendo guards de cópia/derivação. Dry-run real anterior recusado; o recibo não prova repetição completa ou selo real. |
| Tipos integrados e originais | `analysis/release-0.7.0-integrated-types.json`: `server/src/routes.ts`, grafo 1.207, zero diagnósticos e noEmit; sem typecheck global/runtime. `release-0.7.0-originals.json`: 19 conferidos, 17 iguais/2 diferentes, exit 1; hashes atuais iguais aos dois desvios externos da estabilidade `0.6.0`, sem modificar referência ou manifesto. |
| Diferenças de transporte | `source/packages/util/src/larpcode-impersonate-fetch.ts` e `analysis/release-0.7.0-transport-adaptations.json`: arrays de mirrors, cancelamento de perdedores/stream e rescue com até 16 definições necessárias/prioritárias, preservando rota/effort. Suíte nova 19/114 e tipos focados de três arquivos/grafo 12 sem diagnósticos; suíte legada 11 passes/2 falhas, iguais no baseline offline e mantidas como falhas. Não houve resposta real de BeaverAI/OVH ou troca real de egress. |
| Docs incorporado | `coordinator-source-checks-final.json`, `docs.file`: HTML 45309 bytes, SHA-256 `d75bc4dccaadb2537c6506cbe50131537418cbd0fe40d22ac3315944a5f0fc15`. Main escreveu badge neutro `0.7.0` e guias novos; 12 artigos, ícones oficiais e links locais conferidos. Auxiliar 5 não edita os assets nesta fase. |

A conferência documental anterior encontrou os dois tools com hashes posteriores
ao recibo de 18 casos. O recibo de herança identificou os bytes dos 20 testes;
a rodada posterior `analysis/release-0.7.0-provenance-web-inheritance-fix.json`
identifica os tools finais com 22/22 e dry-run completo real. Preserva a linha
MIT web legada somente quando inventário anterior, captura compilada e bytes
atuais coincidem; mantém os guards de cópia/derivação. Os recibos anteriores e
os freezes documentais pré-build não são reescritos.

## Provas do artefato 0.7.0

Todos os relatórios abaixo ficam em `analysis/`; as provas compiladas usam o
motor `c37c655f33f010b69e11da232ffa6db396aa4011ccb26c7f3d84dd2d3ed65537`,
build `20261211-193904-153b53`, e o manifesto
`8f4983d5f685c9b73cff4b4b4fef5ff371ac02819bc508b45ed48f82b046dc09`
de 1828 fontes e 2979 assets.

| Evidência | Resultado e limite |
| --- | --- |
| `release-0.7.0-source-seal.json` e `engine-build.json` | Selo `070-stable-candidate-1`, `check-only []`, 184 inputs históricos preservados; motor de 309900800 bytes. Build não substitui runtime. |
| `release-0.7.0-compiled-product-final.json` e `compiled-visual-review.json` | Produto 103/103, navegador 10/10 e 16 GETs de assets; três PNGs revistos sem P2. Perfis/contas sintéticos, sem clientes ou login remoto. Canvas indisponível na rota passiva: seus 16 checks continuam prova de fonte. |
| `release-0.7.0-compiled-sessions.json` e `compiled-gateway.json` | Sessões 15/15 e gateway 56+54, todos no compilado exato com fixtures locais; não é inferência remota. |
| `release-0.7.0-configured-inference.json` | Xingchi 18/18, um prompt/HTTP 200 Responses SSE, 8,488 s, sem fallback/retry; JSONC preservado e perfil/DB temporários removidos. Amostra do endpoint configurado, fora da instalação pessoal. |
| `release-0.7.0-setup-ui.json` e `installation.json` | Setup GUI 13/13 sem instalar; instalação e reinstalação reais separadas, 100%/39 arquivos cada. 18 configurações, dois DB/WAL e um JSONC original preservados por fase, HKCU/PATH/atalhos/scripts conferidos. |
| `release-0.7.0-installed-ui-accepted.json` | 11/11 na WebView2 instalada, quatro fingerprints do perfil iguais e quatro checkpoints do browser iguais; quatro defaults seguros selados antes da interação. Um espelhamento inicial suprimido somente no QA (`migration_suppressed:1`), sem backend write ou contagem como no-op. POST real tem prova nos 103 contratos temporários. Cleanup forçado do Job próprio após `WM_CLOSE`, root parado/árvore vazia, espera 0 e exit 1; não foi saída natural. |
| `release-0.7.0-installed-ui-theme-guard.json` | 30 selftests e 78 caches gerados, sem somá-los. Causa pública reproduzida: whitelist sem `larpcode-ink`, embora o CSS Ink passasse; `color-mix` é caso independente. Somente o harness foi alterado. |
| `release-0.7.0-acceptance.json` | 18/18 gates locais do main, com versão e bytes do setup/payload vinculados à instalação, motor e manifesto exatos. Não é recibo remoto. |
| `release-0.7.0-publication-verification.json` e `publication-recovery.json` | Stable/latest `v0.7.0`, commit `d352f0c4ef403b308da75855d0fd2e1b91a828a3`, 31 assets e Desktop 31/31; recibo `2a1e1ff4…`, manifestos baixados iguais. Falha inicial com zero uploads preservada; retomada no mesmo plano, commit e draft `478991412`. |
| `release-0.7.0-cleanup-final-total.json` e `cleanup-preservation.json` | Nove escopos disjuntos, 118546 arquivos, 18812233766 bytes lógicos e 5869 junctions; seis checks finais de preservação aprovados. 12516 inputs incluem seis textos; dois em `analysis/` têm freeze próprio. Não mede espaço físico nem limpeza de todo o PC. |

O freeze pré-publicação dos oito textos é
`analysis/release-0.7.0-docs-final.json`, `9cb2b7…`, intacto na tag/ZIP/assets.
O snapshot de publicação tinha 13082 arquivos conferidos; o ZIP candidato
pré-docs mantém identidade histórica. Os oito textos posteriores da branch
têm novo recibo `analysis/release-0.7.0-docs-published.json`. Tag, ZIP e assets
`0.7.0` e as provas históricas `0.6.0` não são reescritos por essa atualização.
A primeira `analysis/release-0.7.0-installed-ui.json` permanece falha agregada
por guard/cleanup: 11/11 funcionais e quatro checkpoints de perfil iguais não
equivalem a aceite. O ajuste e a repetição dizem respeito somente ao harness.
A segunda `analysis/release-0.7.0-installed-ui-final.json` conserva falha com
zero checks/capturas no guard da inicialização de chaves ausentes. Perfil em
disco: três checkpoints iguais; cleanup: root parado/Job vazio, espera 0 e
exit 1 por Job forçado. A terceira,
`analysis/release-0.7.0-installed-ui-verified.json`, também permanece falha,
com zero checks e quatro adições de chaves antes nulas; frame/origem/geração
ficaram iguais. Os três relatórios não foram reclassificados pelo aceite
posterior. Capturas instaladas são privadas e não provam OFF global ou handoff
executado; valores existentes são conferidos pelo guard e fingerprints.

A limpeza autorizada dos nove escopos foi concluída pelo main após conferir
os hashes remotos e arquivar documentos/manifestos/evidências, incluindo os
outputs finais locais e os pacotes Desktop/staged. O último escopo removeu
69/69 folhas e as dependências tiveram 32 roots/109427 arquivos removidos.
`CatHorizon/source`, `native/`, `tools/`, `assets/`, `source/bun.lock`, patches,
snapshot e instalação/perfil foram preservados. O digest estendido `5172622b…`
coincide com a UI aceita `84e8690c…` anterior às limpezas; 27 configurações,
um DB lógico e JSONC original foram conferidos. Não confundir esse conjunto
com as contagens históricas da instalação. Os caminhos locais dos baselines
abaixo indicam a época dos testes, não binários ainda disponíveis.

Reconstrução: reinstale dependências pelo lock/patches com Bun `1.4.4`, sem
scripts; `build_source.ps1` exige `node_modules`. Use `-EngineDependencies`
da instalação ou payload publicado `v0.7.0` e saída livre. Update futuro
exige nova versão/SemVer, selo/build/recibos e não sobrescreve o manifesto
`0.7.0`; SOURCE editável não garante reproduzir o hash compilado.

## Contratos existentes dos guias

| Guia | Evidência fonte consultada, relativa à raiz |
| --- | --- |
| Primeiros passos / instalação | `native/installer/src/windows/mod.rs` (`default_destination`, perfil, backup/rollback e manifesto); `AGENTS.md` para requisitos e baseline |
| Rede / WARP | `source/packages/util/src/larpcode-settings.ts` (rota e defaults), `larpcode-egress.ts`, `larpcode-warp.ts`; `native/installer/src/windows/network.ps1` |
| Proxy / provedores | `source/packages/core/src/cathorizon-provider-proxy.ts` (porta padrão `4198`, protocolos, validação, separação de `4199` e lifecycle); `source/packages/server/src/handlers/cathorizon-provider-proxy.ts` (presets, probe, providers, configuração, importação e salvamento); `source/packages/util/src/cathorizon-config.ts:4` (importação somente leitura). O proxy externo `8787` continua explícito e separado; não há promessa de transformação equivalente |
| Marketplace / APIs grátis | `source/packages/server/src/handlers/gambiarra-marketplace.ts`, `publicCatalogRequest` e handlers categories/apis/models (caminho público sem chave e caminho autenticado quando configurado); `source/packages/core/src/gambiarra-jb-catalog.ts`, `publicApis`, `publicApiDetail` e `search`; `cathorizon-jb-repository-cache.ts` para estado/cache. O relatório histórico `analysis/release-0.6.0-catalog-fixture-tests-final.json` registra 42 testes/373 `expect`; a estabilização posterior está na linha seguinte de frequência/estabilidade |
| Origem GitHub e preservação JB | `source/packages/core/src/cathorizon-jb-repository.ts`, `repository`, `list`, `catalog` e `install`; `cathorizon-jb-repository-catalog.ts` (metadados fixados, sem corpos); origem `togg53192-cmd/jailbreaks`. Refresh de commit/árvore, cache e instalação explícita sem sobrescrever edições; Marketplace em `gambiarra-jb-catalog.ts`, origem `https://gambiarraapi.cloud/jailbreaks`; licença `NOASSERTION` preservada |
| Frequência das consultas e estabilidade | `analysis/release-0.6.0-stability-catalogs.json`, `refresh_contract`: Marketplace visível, aba ativa, timer 60 s; GitHub na consulta após TTL 15 min, sem timer em segundo plano; corpos instalados não são atualizados automaticamente. Fonte: 8 correções, 54 testes/427 `expect`, typecheck focado de 6 arquivos sem erros. `analysis/release-0.6.0-stability-compiled.json` comprova a leitura final de 70 perfis GitHub, 63 JBs e 48 APIs pelo motor novo |
| Auto JB / perfis | `source/packages/core/src/tool/plugin/autojb.ts:15` (ações), `:34` (contratos de criação/ativação), `:58` (permissões), `:83` (ativação), `:119` (default de create) |
| Gateway | `source/packages/server/src/gambiarra-local-gateway.ts:400` (exclusões), `:820` (health), `:832` (autenticação), `:837` (modelos), `:871` (protocolos), `:897` (404 antes de SSE); `larpcode-settings.ts:118` (defaults) |
| Sessões / agentes | `source/packages/protocol/src/groups/session.ts:128` (lista), `:167` (criação/parentID), `:293` (agente/modelo), `:357` (prompt), `:459` (compact), `:522` (contexto); `groups/agent.ts` |
| Acesso / permissões | `source/packages/core/src/permission/access.ts:15` (precedência), `:38` (constrain), `source/packages/protocol/src/groups/permission.ts` e handler correspondente |
| Studio / pets / tokens | `source/packages/v5-web/assets/_assets/cathorizon-studio.js:1386` (abas), `:1783` (wallpaper), `cathorizon-usage.js`; `source/packages/server/src/handlers/cathorizon-extensions-api.ts:181` (analytics/handoff), `source/packages/core/src/cathorizon-usage-analytics.ts` |
| Troubleshooting | Contratos de resposta dos handlers acima, erros explícitos e limites históricos dos relatórios `0.5.0` preservados |
| Referência API | `source/packages/protocol/src/groups/{model,agent,session,message,permission}.ts`; `source/packages/server/src/routes.ts:212` (`/openapi.json`), `src/auth.ts` e `src/middleware/authorization.ts`; gateway e extensões acima |
| Passos dos controles novos | `source/packages/v5-web/assets/_assets/shell-LvijhyD3.js`: `Adicionar provedor ou proxy`, `Testar conexão e detectar modelos`, `Usar proxy próprio do CatHorizon`, campos por modelo, `catalogLabel` e `Atualizar catálogo`; documentação própria em `source/packages/v5-web/assets/docs/index.html` |
| Paleta e identidade | Preset `Padrão CatHorizon` em `source/packages/v5-web/assets/_assets/cathorizon-studio.js:64`; cópias sem conversão de `assets/icon-256.png` e `assets/icon-32.png` em `assets/docs/` |

## Baselines publicados

`analysis/build-output-history/dist/release-0.5.0/publication-verification.json` registra `success:true`,
stable/latest, commit `0072ef9d7798d17e3a2aa468039b3462b1d41f65`, 23 assets
conferidos e comparação byte a byte de `release.json`/`SHA256SUMS`.
Esse relatório foi arquivado após a limpeza dos binários antigos e é somente
lido; não é reescrito para a versão `0.7.0`. O snapshot `github/` conserva suas
próprias provas `0.5.0`.

## Integração de documentação e provas históricas 0.6.0

Conforme reporte do main e leitura de
`source/packages/cli/src/services/web-ui.ts:54`, o handler entrega `/docs` e
`/docs/`, aplica CSP `self`, revalida arquivos e retorna 404 para recurso ausente.
`analysis/release-0.6.0-web-ui-source-tests.json` registra quatro testes/115
`expect` com assets injetados, sem motor compilado. As provas posteriores
`analysis/release-0.6.0-stability-compiled.json` e
`analysis/release-0.6.0-stability-installed.json` identificam o motor final
`aa6882c7…`: produto 31/31 e WebView2 instalada 15/15, com cinco assets Docs
exatos, navegação e pesquisa. O baseline `75d0e177…` conserva escopo anterior.

`analysis/release-0.6.0-stability-package-review.json` conferiu os guias `docs/`
no ZIP candidato e registra a nota P3: HTML/CSS/JS Docs continuam `NOASSERTION`,
sem origem independente explícita no inventário. Preservar essa declaração;
os textos do ZIP publicado continuam como retrato imutável do freeze.
O aceite local está em `analysis/release-0.6.0-stability-acceptance.json`.
A prova separada `analysis/release-0.6.0-stability-configured-inference.json`
registra Xingchi 23/23, uma resposta Responses SSE no motor final; OVH 429
continua falha em `stability-compiled.json`. Não há atestado do modelo físico
atrás do proxy nem comprovação de disponibilidade de todos os provedores.
`analysis/release-0.6.0-stability-docs-final.json` identifica os oito documentos
antes da publicação e continua histórico. Os documentos atuais da branch
acrescentam os recibos posteriores, sem reeditar assets, Source ZIP, tag ou
arquivos da distribuição. O hash do Source ZIP fica nos manifestos externos
`release.json`/`SHA256SUMS`, sem autorreferência nos textos.

`analysis/release-0.6.0-stability-publication-recovery.json` preserva a falha
inicial de lookup após criação do draft e sua retomada no mesmo plano/draft.
`analysis/release-0.6.0-stability-cleanup.json` comprova a limpeza base de
9.956.850.947 bytes lógicos. `analysis/release-0.6.0-stability-install-backup-cleanup.json`
comprova a remoção de 440/440 binários com hash exato em 20 backups,
10.909.239.116 bytes lógicos, sem candidatos ignorados. As 20 pastas, 331
arquivos listados fora da seleção e todos os não listados permanecem preservados.
`analysis/release-0.6.0-stability-cleanup-total.json` agrega os escopos disjuntos:
20.866.090.063 bytes lógicos (20,866 GB; 19,433 GiB). Não mede espaço físico
liberado nem comprova limpeza de todo o PC. O relatório
`analysis/release-0.6.0-stability-docs-published.json` identifica o freeze dos
oito textos atuais da branch, mantendo o freeze pré-publicação e os artefatos
da release imutáveis.

As referências por símbolo prevalecem sobre números de linha quando os demais
responsáveis atualizam seus módulos. O site não carrega esses módulos nem lê
configuração privada; a consulta de source ocorre apenas durante sua manutenção.
