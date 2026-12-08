# Validação do CatHorizon 0.2.0

## Estado da revisão

`0.2.0` é uma entrega minor compatível posterior à `0.1.3` publicada. A revisão
final **`20261208-063904-492b34`** substitui a revisão preliminar
`20261208-062132-b077d4` após quatro ajustes de polimento em
`source/packages/v5-web/assets/_assets/cathorizon-studio.js` e tem artefatos
identificados, integridade conferida (`verify_release.py` aprovado), 7/7 suítes
isoladas no motor compilado aprovadas, instalação e reinstalação reais em 100%,
aplicativo instalado aprovado (`16/16`), CLI instalada (`v0.2.0` e `doctor`
`16/16`) e 15 capturas de tela inspecionadas (9 do Studio isolado + 6 do fluxo
instalado/instalador). A equipe obrigatória de cinco agentes auxiliares foi
mantida do início ao fim, sem subdelegação.

| Item | Estado desta edição (`20261208-063904-492b34`) |
| --- | --- |
| Binários e empacotamento | Engine (`289.260.544` B), host (`2.107.904` B), payload (`39` arquivos), setup (`exact_bytes_embedded: true`) e Source ZIP (`12.550` arquivos, `3.035` inputs V5 verificados) conferidos sem divergência |
| Conformidade e segurança `0.2.0` | `tools/check_020_compliance.py`: `16/16` aprovados (`0` hits proibidos; `103` hits legados upstream reportados transparentemente; atribuição MIT OpenNexus, CSP e invariantes preservados) |
| Studio `0.2.0` (HTTP + Playwright) | `25/25` aprovados no motor final; **`page_errors: []`**, **`console_errors: []`**, `blocked_external_requests: []`; 9 capturas em `analysis/screenshots-0.2.0/` revisadas |
| Contratos locais no motor final | `smoke_engine` `5/5`, gateway `56/56`, editor de provedores `56/56` (6 rodadas com fixture local), hooks Auto JB V5 `25+1` (`passed_local_hooks`) |
| GUI do gateway (WebView2 isolado) | `23/23` aprovados no host/engine finais, duas rotações de chave (`401 -> 200`), zero erros JavaScript |
| Host nativo, instalador e rede | Rust desktop `26/26` (8 unitários + 18 integração) + `7` bridge CJS + `self-test` (`0.2.0+local`); instalador `10/10` unitários; rede offline `61/61`; seleção de saída `22/22` |
| Instalação e reinstalação reais | Duas execuções WebView2 reais em `100%`, `39/39` arquivos por execução, atalhos gráficos sem console, CLI interativa e bytes Auto JB preservados |
| Aplicativo instalado e CLI | `16/16` checks aprovados (`page_errors: []`), WARP e proxy local `8787` reutilizados/saudáveis, JSONC original preservado, Sobre exato sem Discord; `cathorizon --version` -> `cathorizon v0.2.0` e `cathorizon doctor --json` -> `16/16` (`0` avisos) |
| Inferência remota de modelos | **Não executada** nesta rodada (`model_request: false` em `release-0.2.0-app.json` e `release-0.2.0-installation.json`) |
| Varredura antivírus | **Não executada** nos binários `0.2.0` nesta rodada (a varredura Kaspersky anterior pertence exclusivamente à `0.1.3`) |
| Paridade runtime | `runtimeParityVerified: false` (declarado em `release.json` e `integrity-verification.json`) |
| Originais de referência | `18/19` conferidos; `..\GambiarraInfinite\GambiarraInfinite.exe` alterado externamente em `2026-12-07 21:36:24-03:00` (fora do CatHorizon) |

Cada evidência abaixo registra seus hashes exatos, escopo e limites. Nenhuma
prova de build substitui instalação; nenhuma fixture local comprova inferência
remota; nenhum relatório histórico `0.1.0`–`0.1.3` foi alterado.

## Escopo funcional `0.2.0` e conformidade OpenNexus (MIT)

A `0.2.0` integra recursos benignos de produtividade, personalização visual,
diagnóstico, backup e segurança defensiva inspirados ou adaptados de módulos
MIT do OpenNexus (`Copyright (c) 2026 RyanNXZ9 — OpenNexus`, preservada em
`notices/OpenNexus-LICENSE` e referenciada em `notices/README.md` e
`notices/DEPENDENCIES.md`), mantendo a procedência `NOASSERTION` do material V5
recuperado separada e preservando integralmente a identidade de gato do
CatHorizon:

- **CatHorizon Studio (`source/packages/v5-web/assets/_assets/cathorizon-studio.js`, `cathorizon-studio.css`, `cathorizon-ascii-scenes.js`):** camada modular externa carregada via `<script type="module" crossorigin src="/_assets/cathorizon-studio.js">` sem violar CSP (`index.html` mantém apenas `#lc-theme-preload-script` inline), oferecendo 6 abas: **Aparência** (9 paletas reversíveis, 53 cenas ASCII procedurais, wallpaper local, borda prismática e mascote CatHorizon), **Uso & Handoff** (HUD de tokens, heatmap de 84 dias, status Claude Code CLI, handoff de sessão em 1 clique), **Auto JB+ & Backups** (verificação `verify-loaded`, sincronização opt-in delimitada de `AGENTS.md` com preservação do restante do arquivo e linha do tempo de backups atômicos), **Catálogo Dev** (59 itens estritamente curados — skills offline e templates MCP benignos + teste de handshake stdio), **Scanner Estático** (100% offline, sem execução, detectando hooks MSBuild/CMake/`package.json`, webhooks de exfiltração, PE disfarçado, entropia/packers e Zip Slip) e **Sistema, Gateway & Updates** (failover opt-in/cooldown/sanitização do gateway, diagnóstico unificado e verificador de atualizações apontando exclusivamente para `Drakksz/CatHorizon`).
- **Gateway local e provedores:** adicionados controles opt-in de `failover`, `cooldownSec`, `maxAttempts` e `contextSanitize` no gateway local (`/_larpcode/gateway`), preservando rigorosamente a exclusão dos quatro provedores privados (`xingchi`, `freegg`, `agentrouter`, `agentrouter-gemini`), aliases `8787`/autorreferência e HTTP `404` JSON pré-SSE (inclusive com `stream:true`).
- **Host nativo, rede e CLI:** novos comandos `cathorizon doctor` (`--json` e saída legível), `cathorizon update`, diálogos nativos de pasta/arquivo no host Rust e endurecimento de diagnóstico/rede.
- **Filtro de exclusão estrito (`tools/check_020_compliance.py`):** confirmou zero ocorrências em código/assets `0.2.0` e em todo o runtime para itens ofensivos/inseguros do OpenNexus (`fodhelper`, `ms-settings\Shell\Open\command`, Exploit-DB `52436`, `bypassuac`, `cheatoffsets`, `alloffsets`, `unknowncheats`, `wearedevs`, `arescentral.duckdns`, `bloub`, `Ryan Cheats`, `kdmapper`, `iqvw64e`, `standard-phisher`, `metasploit-mcp`, `discord.gg/er49sMEQ48`, `discord.gg/codenexus` e `RyanNXZ9/OpenNexus` em runtime). Preserva também `WIRE_VERSION = "2.3.0"` em `source/packages/core/src/app.ts` e o grupo exato de 9 provedores Infinite (`opencode`, `pollinations`, `beaverai`, `ovhcloud`, `kilo-free`, `vireonix`, `jarvisclaw`, `apisfreellm`, `miklium`). Os `103` hits pré-existentes no baseline legado upstream/V5 (`84` de `Tazmyan/LarpCode` em UI fonte alternativa/i18n/Electron/TUI e `19` de `discord.gg` em arquivos recuperados V5/upstream, distribuídos em 83 arquivos com teto exato por arquivo) são reportados transparentemente em `legacy_baseline_hits` sem mascaramento; `source/packages/cli/src/services/updater.ts` foi migrado para `Drakksz/CatHorizon` (`0` hits de `Tazmyan/LarpCode`).

## Artefatos finais e integridade (`20261208-063904-492b34`)

Referência canônica: `analysis/release-0.2.0-build.json`,
`dist/release-0.2.0/release.json` e
`dist/release-0.2.0/integrity-verification.json` (`verify_release.py` aprovado,
Bun `1.4.4`).

| Artefato | Bytes | SHA-256 |
| --- | ---: | --- |
| Engine `opencode.exe` / `package/engine/opencode-cli.exe` | 289260544 | `85573649b3617ab8cb6a47beb4c3be32238f157632477f5afb00259467a55567` |
| Host `dist/native/CatHorizon.exe` / `package/CatHorizon.exe` | 2107904 | `cc82cca4d3c81ecdcaf56a5526e2fb577c1c45c59b202bc0860a387efc16d600` |
| `dist/release-0.2.0/CatHorizon-Payload.zip` | 345754528 | `64fad474d36163a049d6aab35377c77e0144167ba2b910ed94d7561af474a17d` |
| `dist/release-0.2.0/CatHorizon-Setup.exe` | 347553280 | `3b2a72a66e234625f2149d22c34114d311d2622a16091ea95e4ea865de9f994c` |
| `dist/release-0.2.0/CatHorizon-Source.zip` | 77354188 | `f400e78e5f67d9b4a9f27fee4db6e23c0dfeda5f4eba3d66e50c17a878f51056` |
| `analysis/CatHorizon-0.2.0.png` | 28502 | `b83ae091b982013e73d43abdeb0d2a2ee710730858e6c8b4ee6dec16fa7b0c4c` |
| Asset `source/packages/v5-web/assets/_assets/cathorizon-studio.js` | 119167 | `6e1f2b942fe5ca7ce4a2a52b5a0913359e22f2b3b93067de8c35a9e7a8022790` |

Detalhes adicionais de `dist/release-0.2.0/integrity-verification.json`:

- `CatHorizon-Payload.zip`: `39` arquivos, `536.953.369` bytes expandidos, `package-manifest.json` e `engine/manifest.json` validados integralmente; versão `"0.2.0"`.
- `CatHorizon-Setup.exe`: contém exatamente os `345.754.528` bytes de `CatHorizon-Payload.zip` no offset `1043392` (`exact_bytes_embedded: true`).
- `CatHorizon-Source.zip`: `12.550` arquivos, `216.854.934` bytes expandidos, `3.035` inputs V5 conferidos contra `v5-recovery/provenance.json`, `v5-recovery/integration.json`, `v5-recovery/resources.json` e `v5-web/provenance.json`, sem `.git`, `node_modules`, `target` ou `.cathorizon-build`.
- Dependências de runtime (`impersonate`, `tor`, `whisper`) empacotadas a partir de `%LOCALAPPDATA%\Programs\CatHorizon\engine\deps`.
- `product_executed: false` e `runtime_parity_verified: false` permanecem explicitamente registrados no manifesto de integridade.

## Matriz completa de evidências `0.2.0`

| Evidência | SHA-256 do arquivo | Resultado exato | Escopo e limites |
| --- | --- | --- | --- |
| `analysis/release-0.2.0-build.json` | `b030010213113be5d253592bf747e5bea67b25591907694743be98606860d245` | `success: true`, revisão `20261208-063904-492b34`, 39 arquivos no payload, 3.035 inputs V5 | Build e empacotamento; não prova instalação nem paridade runtime (`runtime_parity_verified: false`) |
| `dist/release-0.2.0/integrity-verification.json` | `1b2874cd766b1e7384a6631af39731ce01533e5d142d67b02e202bf5f40cc186` | `success: true`, payload/source/setup conferidos | Auditoria estática offline; não executa binários |
| `analysis/release-0.2.0-compliance.json` | `e3f45e1845ff5ad84afc6a2d7825c33d4c4e9d4001abb66eeef468e57b223198` | `16/16` PASS (`total_hits: 0`, `legacy_baseline_hits: 103` em 83 arquivos, 9.542/9.686 arquivos escaneados) | Análise estática de fontes/assets; não substitui testes runtime ou antivírus |
| `analysis/release-0.2.0-contracts.json` | `51c7a0c73757a438d3cb0bcba154294a68d1cfed0f673f0faf3104a350565680` | `5/5` PASS no engine `85573649...` (`version: "0.2.0"`, Auto JB local, pareamento, assets compilados) | Perfil descartável local; sem inferência remota |
| `analysis/release-0.2.0-gateway.json` | `7429b5b76a243d7640453b0a180188942b15c3c87228c81ab4305f1fd083fb45` | `56/56` PASS no engine `85573649...` (auth 401/200, exclusões 404 pré-SSE, JSON/SSE/tools, rotação/reset) | Fixtures locais descartáveis; sem captura de pacotes do SO nem modelo remoto |
| `analysis/release-0.2.0-editor-contracts.json` | `3d01fa975d6789568262f9de6cb974bbd0411e907641bc1ffeb87cb1922f299c` | `56/56` PASS, `6/6` rodadas de edição + geração local no engine `85573649...`, JSONC preservado byte a byte | Fixtures locais descartáveis; sem credenciais ou modelos reais |
| `analysis/release-0.2.0-autojb-v5.json` | `aac23cb4e97c6dfa9272dd061bfa85b03dbb351ae3dacd748a491fb4dafbfac7` | `passed_local_hooks`: `hooks` `25/25`, `reload` `1/1`, `guard_clean: true`, `stable: true`, 253 módulos | Hooks em fonte via Bun `1.4.4` offline; não executa o CLI compilado |
| `analysis/release-0.2.0-studio.json` | `0ffbde571f3e90cda8e7e13dc604b2af7c3dd8faa34963ac79eb4bcba41dbc35` | `25/25` PASS no engine `85573649...` (18 HTTP + 6 Playwright UI + cleanup); `page_errors: []`, `console_errors: []`, `blocked_external_requests: []` | Perfil temporário isolado, zero chamadas externas; confirma 6 abas Studio, scanner (clean/threats/zip-slip), catálogo 59 itens + instalação offline, heatmap 84d, backup/restore, `AGENTS.md` sync, diagnóstico, updates `Drakksz/CatHorizon` e failover/404 pré-SSE |
| `analysis/release-0.2.0-gateway-ui.json` | `655e7ca4220e23e1886ba1b29d6e51fbe277baabe8577c222714a5719411ca87` | `23/23` PASS no host `cc82cca4...` + engine `85573649...`, 2 rotações `401 -> 200`, chave mascarada, zero erros JS | Perfil isolado e 2 chamadas em fixture local; sem modelo remoto |
| `analysis/release-0.2.0-native-validation.json` | `cd90a76f16103c0a71cc7c7e53ff62a2fd431ac322e9e530deacb59627e78ace` | Rust desktop `26/26` (8 unit + 18 integração), `7` bridge, `10` instalador unit, `61` rede offline, `22` egress, `self-test` `0.2.0+local`, CLI `v0.2.0` + `doctor --json` `16/16` (`0` avisos) | Registra também incompatibilidades dos harnesses legados `smoke_installer_ui.py` e `smoke_native.py` (detalhadas abaixo) |
| `analysis/release-0.2.0-installation.json` | `62dd7cc5f3e67eb6f419ba5543c45db46691c702f0313371e19dc7c603f62e9a` | 2 execuções reais (`01-install`, `02-reinstall`) em `100%`, `39/39` arquivos, registro, PATH, atalhos gráficos sem console, CLI preservada, Auto JB preservado | Instalação real do `CatHorizon-Setup.exe` `3b2a72a6...`; `model_request: false`; WARP já presente (não testa MSI virgem) |
| `analysis/release-0.2.0-app.json` | `240ec8b66ea7b7c30c0a45355a146a78acf4c1c1ff62d26cee944ec2fcf44d9f` | `status: "passed"`, `16/16` checks, `page_errors: []`, WARP + proxy `8787` saudáveis/reutilizados, JSONC importado (`xingchi`, `freegg`, `agentrouter`, `agentrouter-gemini`) e preservado byte a byte, Auto JB/Marketplace/Sobre aprovados | Aplicativo instalado real (`cc82cca4...` / `85573649...`); `model_request: false` (sem inferência remota de modelo) |

### Capturas de tela revisadas

Todas as capturas finais abaixo foram inspecionadas diretamente quanto à marca
CatHorizon, versão, ausência de botões promocionais Discord/GambiarraAPI,
ausência de segredos/chaves legíveis nos pixels e correção dos polimentos
visuais:

| Arquivo | Bytes | SHA-256 | Observação da revisão visual |
| --- | ---: | --- | --- |
| `analysis/CatHorizon-0.2.0.png` | 28502 | `b83ae091b982013e73d43abdeb0d2a2ee710730858e6c8b4ee6dec16fa7b0c4c` | App instalado: `v0.2.0+local` no topo, botão `Studio`, marca de gato, zero botões promocionais e zero segredos |
| `analysis/screenshots-0.2.0/00-home.png` | 137667 | `a1e50e29ccc4d18ba1700b58b481e3dc347f85a637418c403be73d2ff623de92` | Home isolada padrão CatHorizon com toggle Auto JB e gatilho `Studio` |
| `analysis/screenshots-0.2.0/01-tab-apar-ncia.png` | 172982 | `f5524a68fcea0a169437b39460e65d8c16dc0ddb11b6f3724b7f274f125cd34d` | Aba Aparência: 9 paletas + prévia `53/53 cenas` ASCII (`catnap`) |
| `analysis/screenshots-0.2.0/02-tab-uso-handoff.png` | 72152 | `98c70cb903e74739547ac3379ea48088f88ac5dc1b976592eedbdacb7efa39b1` | Aba Uso & Handoff: pós-polimento exibe `"Nenhum binário claude detectado neste computador."` sem literal `"null"` |
| `analysis/screenshots-0.2.0/03-tab-auto-jb-backups.png` | 126671 | `a6b8834df0df7cf6acda8d89e4436fcd8069cd8937270bba819fea207a12737b` | Aba Auto JB+ & Backups: pós-polimento exibe pílula `Auto JB Desativado` coerente e linha do tempo com timestamps UTC e tamanhos (`294 B`, `57 B`, `52 B`) |
| `analysis/screenshots-0.2.0/04-tab-cat-logo-dev.png` | 134178 | `e7a0984a1633cf57b22ff62901a229495c36076ed7f5e0a5b0635a4931a07706` | Aba Catálogo Dev: catálogo seguro de 59 itens com `C++ Core` instalado offline |
| `analysis/screenshots-0.2.0/05-tab-scanner-est-tico.png` | 61565 | `680112bce0acab00a3778255d7a9c4e3bf36a7b5c9a8c8ef50ced1da32dda480` | Aba Scanner Estático: selo `100% Offline · Sem execução` e seletores Pasta/Arquivo |
| `analysis/screenshots-0.2.0/06-tab-sistema-gateway-updates.png` | 81878 | `d1d437b2b9e85034310aaf04fe46c21c9bcc758ea90a32039b822fb150d61a01` | Aba Sistema, Gateway & Updates: failover/sanitização, diagnóstico e `Atualizado (0.2.0) · Drakksz/CatHorizon` |
| `analysis/screenshots-0.2.0/07-appearance-active.png` | 879619 | `4345394b769ccbc81b99bfdd435c295f9e6bd7eaa5e998b4630330375417a447` | Tema `CatHorizon Obsidian` + ASCII `catnap` + borda prismática + mascote gato CatHorizon ativos |
| `analysis/screenshots-0.2.0/08-appearance-reset.png` | 132415 | `6c1cb79672559e08bcc4ecf6d18e18fb654341827a14339235c3880bfb64308f` | Retorno limpo ao padrão CatHorizon sem canvas, mascote ou borda residual |

Também constam inspecionadas em `analysis/release-0.2.0-app.json`
(`visual_review`) as capturas do aplicativo e instalador reais:
`analysis/release-0.2.0-app/about.png`, `providers.png`,
`autojb-generation.png`, `marketplace.png` e
`analysis/release-0.2.0-installation/01-install/installed.png`, todas sem
segredos/chaves legíveis nos pixels, com marca de gato, versão `0.2.0` e texto
exato `"Aqui é o Brasil caralho"` no Sobre.

## Instalação real, aplicativo instalado e CLI

- **Instalação e reinstalação (`analysis/release-0.2.0-installation.json`):** `tools/install_real_test.py` executou `dist/release-0.2.0/CatHorizon-Setup.exe` (`3b2a72a6...`) duas vezes pela janela WebView2 real (`01-install` e `02-reinstall`), ambas concluindo em `100%` com título/marca `CatHorizon 0.2.0`, cabeçalho `Instalar.`, `39/39` arquivos validados, registro de desinstalação, PATH do usuário, atalhos do Menu Iniciar e Área de Trabalho, atalhos gráficos sem console (`launch.vbs`), CLI interativa preservada, scripts instalados idênticos aos fontes e bytes pré-existentes de `larpcode-abliterated.json` preservados.
- **Aplicativo instalado (`analysis/release-0.2.0-app.json`):** `tools/check_installed_app.py` validou o host `cc82cca4...` e o motor `85573649...` em `%LOCALAPPDATA%\Programs\CatHorizon`: `16/16` checks aprovados e `page_errors: []`. Confirmou ponte nativa, API `200` com versão `0.2.0`, `v0.2.0+local` na tela, `0` botões promocionais, WARP conectado (`127.0.0.1:40000`, `registration_created: false`, GUI reutilizada), proxy local `http://127.0.0.1:8787` saudável/reutilizado, importação dos quatro provedores privados (`xingchi`, `freegg`, `agentrouter`, `agentrouter-gemini`) com `opencode.jsonc` original preservado byte a byte (`original_source_sha256: 1d680321ec0f1652738528d8baececaa298c95392950c56b056eb4b6cc4eb561`), editor de provedores visível em Configurações, geração local Auto JB + restauração exata do estado original (`autojb_original_state_restored: true`), Marketplace público sem chave (`59` itens, prévia e instalação em `/jb` preservando preferências) e Sobre `"Aqui é o Brasil caralho"` com `0` botões Discord.
- **CLI instalada (`analysis/release-0.2.0-native-validation.json`):** `cathorizon --version` retornou exit `0` e `cathorizon v0.2.0`; `cathorizon doctor --json` retornou exit `0`, `ok: true`, `16/16` verificações aprovadas e `0` avisos (cabeçalho humano `CATHORIZON DOCTOR`).

## Participação dos cinco agentes auxiliares

| Agente auxiliar | Entregas e resultados verificados na `0.2.0` |
| --- | --- |
| **Agente 1 — Compatibilidade, Provedores, Gateway & Persistência** | 11 arquivos de produção (failover/cooldown/sanitização opt-in do gateway, backups nomeados atômicos, analytics/heatmap 84d, handoff 1 clique, Auto JB+ `verify-loaded`/`agents-sync`, status Claude CLI e API de extensões); `26/26` testes novos + `92` testes de regressão aprovados (incluindo guarda de isolamento XDG em `cathorizon-provider-editor.test.ts`). |
| **Agente 2 — Produto, Studio UI, Scanner & Catálogo Curado** | 10 arquivos de produção/UI (`cathorizon-studio.js`, `cathorizon-studio.css`, `cathorizon-ascii-scenes.js`, `cathorizon-studio-state.ts`, `cathorizon-scanner.ts`, `cathorizon-studio-catalog.ts`, `cathorizon-studio-media.ts`, handler `cathorizon-studio.ts` e `index.html`); `14/14` testes unitários aprovados; 4 ajustes de polimento visual eliminando `"null"`, corrigindo pílula Auto JB, metadados de backups e zerando `console_errors`. |
| **Agente 3 — Host Nativo, Instalador, Rede, CLI Doctor & Validação Instalada** | Rust desktop `26/26` (8 unit + 18 integração) + `7` bridge CJS + `self-test` (`0.2.0+local`); instalador `10/10` unitários; rede offline `61/61`; seleção de saída `22/22`; `19` testes TS (diagnóstico/updater) + `12` testes CLI updater; instalação/reinstalação WebView2 reais (`39/39`, `100%`), aplicativo instalado (`16/16`), `cathorizon --version` (`v0.2.0`) e `cathorizon doctor --json` (`16/16`). |
| **Agente 4 — Validação e Revisão Independente** | Filtro de segurança/conformidade OpenNexus (Fase 1); criação de `tools/check_020_compliance.py` e `tools/check_studio_020.py`; execução integral das 7/7 suítes isoladas na revisão final (`compliance` `16/16`, `smoke_engine` `5/5`, `check_gateway` `56/56`, `check_provider_editor_contracts` `56/56`, `test_autojb_v5` `25+1`, `check_studio_020` `25/25` com `page_errors: []` e `console_errors: []`, `check_gateway_ui` `23/23`), revisão visual das capturas e redação desta validação. |
| **Agente 5 — Publicação, Procedência, Licenças e Build Release** | Avisos MIT do OpenNexus (`notices/OpenNexus-LICENSE`, `notices/README.md`, `notices/DEPENDENCIES.md`), sincronização de versão `0.2.0` e procedência (`3.035` inputs V5), builds da revisão final `20261208-063904-492b34` (`opencode.exe`, `CatHorizon.exe`, payload, setup, Source ZIP) e validação `verify_release.py` aprovada. |

## Incidentes registrados, correções e limites explícitos

1. **Isolamento XDG em teste de editor de provedores (incidente corrigido):** durante a rodada de testes unitários, `source/packages/server/test/cathorizon-provider-editor.test.ts` executou sem guarda obrigatória de isolamento XDG. O teste foi corrigido para exigir diretórios temporários isolados em `XDG_CONFIG_HOME` e `XDG_DATA_HOME`. O arquivo `~/.config/opencode/opencode.jsonc` do operador foi restaurado a partir do backup preservado e comprovadamente carregado (`xingchi`, `freegg`, `agentrouter`, `agentrouter-gemini`) e preservado byte a byte em `analysis/release-0.2.0-app.json` (`original_jsonc_file_preserved: true`, `original_source_sha256: 1d680321ec0f1652738528d8baececaa298c95392950c56b056eb4b6cc4eb561`).
2. **Originais de referência (`tools/verify_originals.py verify`):** `18/19` arquivos conferiram integralmente; zero arquivos ausentes ou adicionados. Apenas o executável irmão externo `..\GambiarraInfinite\GambiarraInfinite.exe` apresentou divergência (`155.397.534` B / `921f0d373b7ddcefd7d4ee5d6da7d339d48e75be36998174368fc0fa90d718d6` esperado vs `187.947.462` B / `fd5505404a3cd86318c6baecb0c94d008c8bcd24b2f5358e93cfae830bb5c7d7` atual) por atualização externa registrada em `2026-12-07 21:36:24-03:00`, sem qualquer modificação pelas ferramentas do CatHorizon.
3. **Incompatibilidades de harnesses legados (`analysis/release-0.2.0-native-validation.json`):**
   - `tools/smoke_installer_ui.py` (`analysis/final-0.2.0-installer-ui/report.json`): aprovou `7/8` verificações visuais/estruturais e falhou apenas em `document_title_cathorizon`, cujo regex legado pré-`0.1.0` (`r'CatHorizon(?: V5)?'`) não contempla o título versionado `CatHorizon 0.2.0`. O título e a instalação reais foram confirmados em `analysis/release-0.2.0-installation.json`.
   - `tools/smoke_native.py` (`analysis/final-0.2.0-native-smoke/result.json`): monitor de processos anterior à introdução de `network.rs` rejeitou o `powershell.exe` oculto iniciado por `CatHorizon.exe` para preparar a rede (`network.ps1`). A abertura real WebView2 + motor + rede foi validada integralmente por `analysis/release-0.2.0-app.json` (`16/16`, `page_errors: []`).
   - Nenhum dos dois harnesses legados foi alterado para forçar aprovação; suas saídas permanecem registradas transparentemente.
4. **Limites desta entrega:**
   - **Sem inferência remota de modelos na `0.2.0`:** `model_request: false` nas validações instaladas; os testes de gateway e editor utilizaram fixtures locais controladas. Provas de inferência remota de revisões anteriores (`0.1.2`/`0.1.3`) não são transferidas automaticamente para a `0.2.0`.
   - **Sem varredura antivírus nos binários `0.2.0`:** nenhuma varredura Kaspersky ou Defender foi executada nesta rodada; o relatório `analysis/release-0.1.3-antivirus-final.json` pertence exclusivamente aos binários `0.1.3`.
   - **Sem paridade runtime integral:** `runtimeParityVerified: false` permanece registrado.
   - **WARP já instalado no host:** a instalação real confirmou reutilização saudável de WARP e proxy existentes, sem exercitar uma instalação virgem de MSI Cloudflare.
   - **Higiene de segredos:** nenhuma chave de API, token, cookie, `integrations.json` privado ou credencial de provedor aparece em qualquer relatório JSON, documento Markdown ou captura de tela inspecionada.

## Histórico preservado

Os relatórios anteriores (`analysis/version-0.1.0-validation.md`,
`analysis/version-0.1.1-validation.md`, `analysis/version-0.1.2-validation.md`
e `analysis/version-0.1.3-validation.md`) e seus respectivos manifestos JSON
permanecem intactos, mantendo suas revisões, hashes e limites históricos
separados da entrega `0.2.0`.
