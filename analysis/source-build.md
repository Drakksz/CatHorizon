# CatHorizon: entrega atual V5

Entrega atual: **CatHorizon 5.0.0**, compilado com diferenças recuperadas do motor V5 e assets web V5 reconstruídos. [Relatório V5](v5-source-build.md) e [manifesto final](v5-source-build.json) contêm artefato, revisão, hashes, testes e delta de autenticação. `tools/build_source.ps1` usa `-Variant V5 -Version 5.0.0` por padrão.

O restante deste documento registra a primeira etapa pública `2.3.0-cathorizon.1`, preservada como build anterior conhecido bom. Seus bundles Electron e resultados não descrevem o produto V5 final. O manifesto anterior permanece em `previousPublicBuild` de `source-build.json`.

## Histórico: primeira build da fonte pública

CLI Windows x64, aplicativo web e bundles Electron compilaram com sucesso. A CLI foi produzida pela fonte deste checkout; nenhum executável recuperado ou publicado de outro produto foi usado como substituto.

## Origem e identidade

- Repositório: `https://github.com/ArthurSimin/GambiarraInfinite.git`.
- Commit base: `8a6028339bb8fe66312945ca4d6727fccd39cbc1`.
- Licença: MIT. `LICENSE`, créditos, URLs existentes e referências de procedência foram preservados.
- Esta é a fonte pública do fork. **Não foi estabelecido que corresponda à fonte do V5 local.**
- Versão compilada: `2.3.0-cathorizon.1`; canal `local`.
- Build real com minificação, bytecode Bun e aplicativo web incorporado. Não é uma release assinada nem um instalador final.

## Artefatos para integração

Todos os caminhos abaixo são relativos a `${USER_HOME}\Desktop\Nova pasta (6)\CatHorizon`.

| Artefato | Caminho |
| --- | --- |
| CLI CatHorizon | `source\.cathorizon-build\20261206-130204-ea2ffd\cli\cli-windows-x64\bin\cathorizon.exe` |
| CLI com nome interno compatível | `source\.cathorizon-build\20261206-130204-ea2ffd\cli\cli-windows-x64\bin\opencode.exe` |
| Manifesto da build CLI | `source\.cathorizon-build\20261206-130204-ea2ffd\build-result.json` |
| Evidência PE/execução | `source\.cathorizon-build\20261206-130204-ea2ffd\verification.json` |
| Web compilada | `source\packages\app\dist` |
| Electron: main/preload/renderer | `source\packages\desktop\out` |
| CLI incorporada ao Electron | `source\packages\desktop\resources\opencode-cli.exe` |
| Manifesto da build Electron | `source\.cathorizon-build\20261206-130453-89417e\build-result.json` |
| Diff da fonte, incluindo arquivos novos | `source\.cathorizon-build\20261206-130204-ea2ffd\source-rebranding.patch` |
| Evidência de preservação | `source\.cathorizon-build\20261206-130204-ea2ffd\source-evidence.json` |

A CLI tem **286081536 bytes**, formato **PE32+**, máquina **AMD64 / 0x8664**, optional-header magic **0x020b**. Os dois nomes de CLI e a cópia em `resources` têm SHA-256:

```text
A580BD14536386F14128828E5CABD1015A9B6B86453FF35D3B8B6D4A7759CDCE
```

O packager pode selecionar `artifacts[].path` terminado em `cathorizon.exe` no manifesto CLI. O manifesto Electron informa `desktopOutput`; seu array `artifacts` está vazio porque esse alvo gera bundles e reutiliza a CLI já compilada.

A pasta web contém 5511 arquivos e 156528505 bytes, incluindo mapas de fonte. O índice tem SHA-256 `57a27f4b45728959fee6bbe098dd787f4a297319a5268b010605180e96ec43b8`. A build Electron produziu 6002 arquivos; a verificação de sintaxe existente de main/preload passou sem executar Electron.

## Alterações realizadas

Foram alterados títulos, nome do comando, ajuda, identidade ACP, textos principais da TUI, logo/wordmark, nome de temas, manifesto web e nomes visíveis da configuração desktop. O alias `cathorizon` usa o loader existente. O executável interno continua `opencode.exe` para preservar a integração desktop e a organização dos pacotes.

`packages/app/src/brand.ts` aplica a marca aos valores dos dicionários embarcados. Chaves, placeholders, URLs, IDs de provedores e conteúdo de usuário/modelo permanecem fora da substituição. O agrupamento Console aceita os nomes CatHorizon, LarpCode e OpenCode para manter compatibilidade com servidores existentes.

Namespaces, schemas, IDs `ai.larpcode.desktop*`, IPC `larpcode:*`, rotas `/_larpcode/`, protocolo `opencode` e nomes de pacotes `@opencode/*` foram mantidos. Documentação histórica, comentários de origem e nomes de serviços upstream continuam identificáveis. Algumas mensagens do atualizador/desinstalador ainda descrevem LarpCode e seus artefatos upstream; o rebranding não criou um serviço de atualização CatHorizon.

O toggle Auto JB foi restaurado exatamente após a correção de escopo. Foram comparados 13 arquivos de editor, toggle, perfis, hook, configuração, Tor/WARP e rotação contra `HEAD`, normalizando somente CRLF/LF: todos estão sem alterações. Os perfis e presets existentes continuam embarcados. `MAX_CONTENT=750000`, `MAX_PRESETS=20` e `MAX_NAME=80` continuam como no fork. Nenhum limite de memória, função, política de provedores ou máximo técnico foi alterado para fazer a build passar.

## Reprodução da build

Dependências já instaladas: Bun **1.4.4** e 1667 pacotes do lockfile. A instalação anterior usou `bun install --frozen-lockfile --ignore-scripts`. Nenhum postinstall foi autorizado/executado por esta etapa. Vite/Rolldown e os pacotes nativos Windows necessários resolveram com essa instalação. Git, PowerShell e dependências nativas distribuídas por esses pacotes são necessários; não foi necessário compilar addons com MSVC nesta execução.

Execute o wrapper em um **processo PowerShell separado**: ele prepara variáveis de ambiente apenas para a build e não restaura o ambiente de um caller que o execute no mesmo processo.

```powershell
$project = '${PROJECT_ROOT}'
$bun = '${USER_HOME}\AppData\Local\npm-cache\_npx\9ec17c29a94a501f\node_modules\bun\bin\bun.exe'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$project\tools\build_source.ps1" -Target Cli -BunPath $bun
```

Essa chamada executa `bun run packages/cli/script/build.ts --single --skip-install --outdir=<diretório novo>`, incluindo `bun run build` em `packages/app`. Não usa `--skip-web-ui`. O builder usa o snapshot de modelos já presente no repositório.

Para repetir só a web, use `-Target Web`. Para Electron, passe o diretório de pacote retornado pela build CLI:

```powershell
$cliPackage = "$project\source\.cathorizon-build\20261206-130204-ea2ffd\cli\cli-windows-x64"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$project\tools\build_source.ps1" -Target Desktop -BunPath $bun -CliPackage $cliPackage
```

`script/build-cathorizon.ts` exige versão/arquitetura compatíveis, copia a CLI local e executa `electron-vite build` seguido de `verifyBundles`. Não baixa uma CLI upstream. Diretórios CLI são únicos; web/desktop têm marcadores de propriedade para recusar sobrescrita de outputs preexistentes desconhecidos. Não execute builds concorrentes sobre `packages/app/dist` ou `packages/desktop/out`.

## Verificações concluídas

| Área | Resultado |
| --- | --- |
| App, catálogo e i18n nativa | 38 passaram |
| CLI ACP e stats | 21 passaram |
| Ajuda CLI existente | 2 passaram; 11 casos fora do filtro |
| TUI, ciclo de vida e settings/Auto JB | 39 passaram; 2 ignorados |
| Perfis Auto JB, suíte existente | 3 passaram |
| Configuração de empacotamento desktop | 9 passaram; 2 falharam por arquivos ausentes |
| CLI compilada `--version` e `--help` | Ambos exit 0; sem stderr |
| Parser PowerShell dos scripts de build/smoke | Nenhum erro de sintaxe |

As 103 verificações de app/core/CLI/TUI passaram. Os resultados finais ficam em `source\.cathorizon-build\tests-final-20261206-125947\results.json`; Auto JB e desktop-config foram executados antes, em `source\.cathorizon-build\tests-20261206-125459`. Foram ajustadas expectativas de marca em testes existentes, sem criar uma suíte redundante.

As duas falhas desktop referem-se a `packages/desktop/resources/linux/opencode-desktop.desktop` e `packages/desktop/resources/windows/installer.nsh`. Esses arquivos não estão no commit base. Não foram inventados stubs ou removidos checks para ocultar as falhas. A compilação Electron é independente dessas entradas de instalador e passou; empacotamento host/instalador fica com a integração principal.

Saída observada da CLI compilada:

```text
cathorizon v2.3.0-cathorizon.1
```

Não foi iniciado `serve`, Electron, modelo, Tor, WARP, MSI ou serviço persistente nesta etapa. A execução de `--version`/`--help` usou XDG e perfil próprios, ambiente sem credenciais e opções locais de contenção. Não houve captura de rede para provar ausência de todo tráfego; os resultados comprovam a execução e o formato do binário.

## Smoke isolado para a integração principal

Helper preparado e validado sintaticamente: `source\.cathorizon-build\smoke-source.ps1`. O modo `Serve` foi revisado na fonte e não executado aqui, para evitar duplicar a integração runtime.

```powershell
$project = '${PROJECT_ROOT}'
$cli = "$project\source\.cathorizon-build\20261206-130204-ea2ffd\cli\cli-windows-x64\bin\cathorizon.exe"
$smoke = "$project\source\.cathorizon-build\smoke-source.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $smoke -CliPath $cli -Mode Version
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $smoke -CliPath $cli -Mode Serve
```

Cada chamada cria diretório próprio, ajusta XDG, perfil, temp e banco, remove o ambiente herdado salvo campos básicos Windows, e muda o cwd para a pasta vazia. `Serve` executa literalmente `serve --hostname 127.0.0.1 --port 0`, em primeiro plano, sem `--service`. A porta é escolhida pelo sistema e aparece em `server listening on ...`. Não altera o serviço do host.

HTTP Basic usa usuário **`opencode`**. O helper gera uma senha aleatória sem exibi-la; para a integração que fará requisições autenticadas, defina previamente `OPENCODE_PASSWORD` com uma senha efêmera própria. O helper captura somente essa credencial antes de limpar o ambiente. `OPENCODE_SERVER_PASSWORD` é alias legado suportado pelo produto; o helper recomenda o nome atual. `OPENCODE_SERVER_USERNAME` não define o usuário deste caminho: o servidor fixa `opencode`.

A única consulta necessária é `GET /api/info`, com Basic auth. Não consultar modelos, iniciar sessões, enviar prompts, usar reset, login, update ou a rota de settings durante esse smoke. A integração principal deve encerrar somente o processo de smoke que criou.

### Startup e opções existentes

| Rotina | Efeito possível | Contenção no helper |
| --- | --- | --- |
| `cli/src/index.ts` importa `util/larpcode-bootstrap` antes da CLI | Instala wrappers fetch e pode registrar diagnóstico local | `LARPCODE_FORCE_TOR=0`, `LARPCODE_CURL_IMPERSONATE=none`, `LARPCODE_REQUIRE_PROXY=0`; sem chamadas de modelo |
| `cli/src/server-process.ts:145` e `core/src/models-dev.ts:701` | Atualização imediata e periódica do catálogo | `OPENCODE_DISABLE_MODELS_FETCH=1`; snapshot embarcado permanece disponível |
| `cli/src/services/updater.ts:858` | Consulta automática de atualização | `OPENCODE_DISABLE_AUTOUPDATE=1`; canal compilado também é `local` |
| `util/src/observability.ts` e `observability/otlp.ts:63` | Envio OTLP quando endpoint foi configurado | Nenhuma variável `OTEL_*` é herdada. Sem endpoint, loggers/tracing remotos ficam vazios; `DO_NOT_TRACK` isoladamente não é o gate desse módulo |
| `core/src/plugin/larpcode-ua-spoof.ts:30` | Chama `ensureEgress()` durante ativação; pode conectar WARP ou iniciar Tor | Configuração **somente do smoke**: `plugins: ["-larpcode.spoof.user-agent", ...]` |
| `core/src/plugin/provider/local.ts:162` | Descoberta periódica em Ollama/LM Studio/vLLM locais | Configuração de smoke remove `opencode.provider.ollama`, `opencode.provider.lmstudio`, `opencode.provider.vllm` |
| Plugins externos, MCPs, configurações de projeto, Console e well-known | Instalação/descoberta/rede conforme configurações e credenciais locais | XDG, banco, perfil e cwd vazios; `OPENCODE_CONFIG_PROJECT_DISABLE=1`, `OPENCODE_DISABLE_CLAUDE_CODE=1`; nenhuma credencial/plugin externo herdado |
| Agenda persistente e aquecimento de sessões | Trabalho previamente salvo ou pings após geração | Banco novo e nenhuma sessão/modelo iniciado |

**`LARPCODE_AUTO_ROTATE=0` não bloqueia sozinho o `ensureEgress()` do startup.** Não existe neste caminho um `LARPCODE_DISABLE_WARP` reconhecido. A configuração de smoke usa o suporte existente a operações `-<plugin-id>` de `core/src/config/plugin/source.ts:116` e `core/src/plugin/supervisor.ts:34`, sem editar o produto ou desativar recursos na distribuição.

As variáveis adicionais `LARPCODE_AUTO_ROTATE=0`, `LARPCODE_FREE_FALLBACK=0`, `OPENCODE_DISABLE_FILEWATCHER=1` e `OPENCODE_DISABLE_FFF=1` afetam apenas o processo de smoke. O conteúdo passado a `OPENCODE_CONFIG_CONTENT` é:

```json
{"plugins":["-larpcode.spoof.user-agent","-opencode.provider.ollama","-opencode.provider.lmstudio","-opencode.provider.vllm"]}
```

## Limites concretos da entrega

- Installer host, assinatura, atualização e integração Electron em execução não foram produzidos/validados por esta etapa.
- As URLs de atualização herdadas continuam em `Tazmyan/LarpCode`. Não foi criado endereço CatHorizon. Acionar esse atualizador pode instalar o upstream e substituir a identidade do fork.
- Ícones de canal e alguns assets históricos continuam sendo os fornecidos pelo upstream; o wordmark e os títulos principais foram rebatizados. Não foi provada identidade visual/funcional com o V5 local.
- Vite concluiu com avisos de minificação CSS e importação dinâmica Sentry já misturada a importação estática; o log integral preserva esses avisos.
- A primeira tentativa falhou na captura PowerShell de stderr e uma tentativa intermediária excedeu o timeout de 120 s. As builds finais acima terminaram com exit 0; nenhum artefato incompleto foi escolhido para integração.
- Não foram feitas chamadas de inferência nem verificações de limites externos ou comportamento de provedores. As funcionalidades existentes foram preservadas, sem novos mecanismos de evasão.
