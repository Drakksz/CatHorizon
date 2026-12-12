# Fontes dos guias CatHorizon

Mapa de fontes da árvore `0.7.0` publicada stable/latest, com 31 assets e
baseline histórico `0.6.0`. Os contratos abaixo estão implementados em fonte e
suas provas mantêm o escopo exato, separado da validação do motor integrado.
O motor `0.6.0`/`20261211-072633-2a65ba` conserva seus resultados compilados/instalados.
O recibo `analysis/release-0.6.0-publication-verification.json` confirma tag
`v0.6.0`, commit `965f798da2c1fe623b1619802c751fd3ba097dc2` e 27 assets.
A leitura deste mapa não executa o produto ou faz consultas de rede.
O main confirmou o push documental `0.6.0` em
`d6f95efe1100a343b2ded50e94559ce311da4595`, preservando a tag e os 27 assets.

## Contratos da atualização 0.7.0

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
