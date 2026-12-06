# CatHorizon V5: reconstrução a partir da fonte integrada

A CLI Windows x64 **5.0.0** é compilada da base pública com as diferenças reais do motor V5 recuperado. Incorpora a variante web V5 reconstruída e rebatizada. O executável original serve somente como evidência; não substitui a compilação.

O manifesto final `analysis/v5-source-build.json` contém o caminho exato, tamanho, SHA-256, revisão de build e resultado selecionado para integração. `analysis/source-build.json` aponta para esta entrega e conserva o manifesto anterior em `previousPublicBuild`. O primeiro executável conhecido bom `2.3.0-cathorizon.1` permanece em `source/.cathorizon-build/20261206-130204-ea2ffd`.

## O que foi integrado

A base pública é `https://github.com/ArthurSimin/GambiarraInfinite.git`, commit `8a6028339bb8fe66312945ca4d6727fccd39cbc1`. A referência recuperada é `recovered/vault/opencode-cli.exe`, SHA-256 `e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503`. O inventário REA e os vínculos por arquivo estão em `analysis/engine-recovery.json` e nos manifestos versionáveis abaixo.

Foram integrados **76 módulos: 52 existentes e 24 novos**. Incluem biblioteca de perfis instalados, frame/enforcement Auto JB, presets, fast mode, contexto do backend, continuação autônoma, extensões, provedores personalizados, imagem, voz Whisper, marketplace, gateway local, exportação entre agentes e Rich Presence. As integrações Tor/WARP existentes e os seus consumidores recuperados foram mantidos. Nenhum serviço de inferência, VPN ou Discord foi acionado para verificar serviços externos.

Os schemas e namespaces internos `@opencode/*`, rotas `/_larpcode/`, IPC, identificadores de storage e endereços reais de serviços foram preservados. A versão de produto é **5.0.0**; as versões `2.3.0` dos manifests workspace não foram reescritas. Títulos, ajuda, comando, ACP, TUI e textos visíveis da variante web usam CatHorizon.

Dos 214 arquivos diferentes, a comparação com o transformador OpenTUI legítimo identificou **144 equivalências de AST**. Os **136 TSX transformados não foram copiados** sobre o source legítimo. Os 14 TSX com diferenças observáveis foram adaptados nos fontes originais, preservando o rebranding já feito. Os três bindings/runtime gerados permanecem sob controle dos plugins de build.

Foram conferidos **23 recursos textuais**, importando os oito que diferiam: prompt do runner, dois perfis existentes, snapshot de modelos, orientação do patch, comando de revisão e prompts GPT Astra/Kimi. Os perfis são dados do produto; não são instruções para o agente de integração. Nenhum recurso PE, runtime Bun ou executável do artefato original foi importado como fonte.

## Interface V5 e arquivo de fontes

`source/packages/v5-web/assets` contém **2.878 assets**, com **93.747.816 bytes** após formatação e rebranding. Os **2.646 módulos JavaScript** são legíveis; **995 literais de exibição** foram ajustados. Imports, rotas, protocolos, nomes de assets e URLs continuam resolvendo nos seus caminhos reais. O nome histórico do arquivo de logo permanece um identificador interno.

Esses arquivos são JavaScript gerado recuperado do deployment; **a árvore TSX original da interface web não foi recuperada**. A origem e a saída de cada asset têm hash próprio. A verificação dos assets antes do empacotamento recusa arquivos ausentes, extras ou alterados.

Inputs essenciais ficam em diretórios versionáveis:

- `source/packages/v5-recovery/provenance.json`: 76 módulos, offsets, ocorrências de sourcemap e hashes originais/integrados.
- `source/packages/v5-recovery/resources.json`: mapeamento e hashes dos 23 recursos textuais.
- `source/packages/v5-recovery/semantic-comparison.json`: comparação de todos os 214 arquivos diferentes.
- `source/packages/v5-recovery/integration.json`: hashes finais, adaptações manuais, delta de autenticação e cobertura da seleção do arquivo de fontes.
- `source/packages/v5-web/provenance.json`: origem e saída dos 2.878 assets.
- `source/script/check-v5.mjs` e `source/script/smoke-v5.ps1`: validação e receita de integração reproduzíveis.

A seleção usada por `tools/make_source_archive.py` inclui esses arquivos tracked/não ignorados. O finalizador confere cada input obrigatório contra essa seleção e contra os diretórios excluídos. **A build não depende de conteúdo em `recovered/engine-sources` nem `.cathorizon-build`.** Este último contém apenas outputs/logs e evidências de execução. Os scripts históricos de auditoria/importação consultam a recuperação para repetir a análise, não para compilar a distribuição.

A licença MIT da base e os créditos existentes permanecem. A procedência dos módulos exclusivos recuperados é explícita e não atribui automaticamente uma licença recuperada a todos os componentes.

## Build reproduzível

Execute em um processo PowerShell separado para manter intacto o ambiente do caller:

```powershell
$project = '${PROJECT_ROOT}'
$bun = 'C:\Users\Drakksz\AppData\Local\npm-cache\_npx\9ec17c29a94a501f\node_modules\bun\bin\bun.exe'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$project\tools\build_source.ps1" -Target Cli -BunPath $bun
```

Defaults: `-Variant V5 -Version 5.0.0`, canal `local`. A CLI usa `--single --skip-install --web-assets=v5 --outdir=<novo>`, com minificação, bytecode e arquivo Brotli da web. Cada build recebe diretório exclusivo e não apaga executáveis anteriores. A revisão e os hashes são separados da versão de produto.

Para exportar somente a web validada, use `-Target Web`; o wrapper escreve em output novo. `-Variant SourceUi` é uma opção explícita para o motor integrado com a UI pública e não representa paridade visual V5. Não há fallback silencioso. Os bundles Electron anteriores continuam sendo da primeira etapa pública; a entrega V5 utiliza a CLI e o host nativo da integração principal.

O runtime observado na referência é **Bun 1.4.5**. A reconstrução compila e passa nas verificações locais com **Bun 1.4.4**, versão do package manager da base. Isso comprova a compatibilidade dos caminhos verificados, não equivalência de todos os comportamentos dos runtimes.

A integração exigiu declarar `@opencode/ai: workspace:*` em `packages/server/package.json` e no lockfile, pois o gateway importava `@opencode/ai/effect`. A instalação congelada com `--ignore-scripts` resolveu esse vínculo sem mudar versões workspace. Nenhum postinstall foi executado. A primeira tentativa V5 que falhou por esse vínculo está preservada nos logs; o artefato selecionado foi compilado após a correção.

## Delta de autenticação solicitado

**FIND-NATIVE-HOST corrigido somente em `source`.** Foram removidas seis linhas de `packages/server/src/middleware/authorization.ts`: o ramo que concedia acesso com `GAMBIARRA_NATIVE_RUST=1` baseado em `Host.startsWith(...)`. O restante do arquivo conserva Basic, tokens assinados, cookies e exceções de pairing/tickets que fazem sua própria validação.

O native host pode continuar usando a variável para identificar o ambiente desktop em outros pontos. **A variável não autentica requests.** Os arquivos em `recovered` permanecem imutáveis.

O teste pelo protocolo HTTP e middleware reais usa `GAMBIARRA_NATIVE_RUST=1` e os Hosts `localhost`, `127.0.0.1`, `[::1]` e `127.0.0.1.evil`. Em cada caso, acesso anônimo/senha incorreta retorna **401**, enquanto Basic correto, token de sessão emitido para pairing e cookie válido retornam **200**; cookie adulterado retorna **401**.

A regressão foi demonstrada: antes da remoção, os quatro casos falhavam com **200 em vez de 401**. Depois passaram. Resultados:

- Antes: `source/.cathorizon-build/v5-check-2026-12-06T16-43-49-475Z/results.json`.
- Depois: `source/.cathorizon-build/v5-check-2026-12-06T16-44-03-578Z/results.json`.

Esse teste não inicia o servidor completo nem altera as demais features.

## Validação local

**120 testes passaram; 2 foram ignorados; nenhuma falha pendente nas suítes selecionadas.**

| Área | Passaram |
| --- | ---: |
| Perfis/presets, voz e configurações V5 | 14 |
| Gateway local: desligado e runtime indisponível | 2 |
| Autenticação e regressão do native host | 6 |
| CLI ACP e estatísticas | 21 |
| TUI: ciclo de vida, settings e Auto JB | 39 |
| App: catálogo, rótulos e i18n | 38 |

Os testes de perfis usam conteúdo neutro. Voz cobre limpeza de transcrição, sem iniciar Whisper. Configuração de imagens permanece separada da de texto. Gateway usa somente loopback e nenhuma inferência real. A alteração de títulos/comando da TUI exigiu atualizar expectativas antigas; a suíte corrigida passou com 39 testes e 2 skips já existentes.

As suites concluídas antes do delta de segurança não foram repetidas: o único ajuste posterior no produto foi o ramo de autorização, coberto por sua regressão. O binário final é recompilado após esse ajuste. `--version` e `--help` são verificados no artefato final isolado; formato PE32+ AMD64, tamanho e SHA-256 estão no JSON.

## Smoke para a integração principal

Use o helper versionável em processo separado. Selecione o caminho final de `cli.path` no manifesto:

```powershell
$project = '${PROJECT_ROOT}'
$manifest = Get-Content -LiteralPath "$project\analysis\v5-source-build.json" -Raw | ConvertFrom-Json
$cli = $manifest.cli.path
$smoke = "$project\source\script\smoke-v5.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $smoke -CliPath $cli -Mode Version
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $smoke -CliPath $cli -Mode Help
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $smoke -CliPath $cli -Mode Serve
```

O modo Serve cria cópia descartável do executável, cwd/XDG/perfil/temp/banco novos e usa `serve --hostname 127.0.0.1 --port 0`, sem `--service`. Basic usa usuário `opencode` e senha efêmera `OPENCODE_PASSWORD`; a integração pode fornecer essa variável antes da chamada para consultar `GET /api/info`. O helper não imprime a senha. Não execute reset, login, geração, catálogo, probe ou update nesse smoke. O harness principal adiciona snapshot/lock próprios e faz a integração host/instalador.

O plano está alinhado com `analysis/v5-smoke-execution-plan.json`:

- Catálogo: `OPENCODE_DISABLE_MODELS_FETCH=1`; atualizador: `OPENCODE_DISABLE_AUTOUPDATE=1`.
- Nenhum endpoint OTLP, chave de provedor, configuração de projeto ou perfil existente é herdado.
- WARP/Tor: remove somente no processo de smoke `larpcode.spoof.user-agent`; `LARPCODE_AUTO_ROTATE=0` isoladamente não contém esse startup. O smoke também usa `LARPCODE_WARP_ROTATE=0`, fallback/forceTor `0`, impersonate `none`.
- Descoberta: remove `gambiarra.provider.beaverai`, `larpcode.provider.puter` e providers locais Ollama/LM Studio/vLLM somente na configuração descartável.
- Gateway secundário: `GAMBIARRA_GATEWAY_ENABLED=0`; Discord: `LARPCODE_RICH_PRESENCE=0`.
- Whisper: cópia do executável distante de `deps/whisper`, cwd/perfil vazios e override para pasta inexistente. O aquecimento recuperado procura outros caminhos mesmo após override; a ausência de dependências no staging é necessária.

Não foi repetido o smoke completo `serve` nem a integração gráfica nesta tarefa. Não houve captura de rede: ausência de chamadas externas é uma restrição dos testes/ambiente preparados, não um resultado de captura.

## Comportamentos originais registrados

**FIND-JB-REMOVE preservado:** remover um JB pode deixar a seleção raw `jb:<slug>` persistida, pois `selection()` já apresenta fallback auto quando o arquivo sumiu. Reinstalar o mesmo slug pode restaurar essa seleção.

**FIND-JB-EMPTY preservado:** persona custom vazia continua produzindo contrato em `systemParts()`, enquanto AutoAgents pode retornar antes. Gateway e hook de sessão divergem nesse caso. Não se afirma contrato sempre ativo em todas as vias.

Esses achados não receberam refactor. Auto JB, presets e Auto WARP permanecem. O gateway secundário conserva o comportamento local original que aceita qualquer chave; ele é desligado no smoke e é distinto da API principal autenticada. As verificações não demonstram disponibilidade dos provedores/marketplace, integração Discord, inferência Whisper, ausência de perda no algoritmo de contexto ou execução de todos os ramos do enforcement.

Host, instalador, assinatura e integração de release pertencem à tarefa principal. Os feeds de update continuam com seus endereços upstream reais; não foi inventado feed CatHorizon.
