# Integração CatHorizon 0.3.0 — motor e servidor

## Escopo, responsável e estado

Relatório do auxiliar 1, sessão `ses_da7d7d84dffeRXh2HSclUZzC89`. Preserva o conteúdo técnico do relatório temporário `cathorizon-agent1-030-report.md`, com caminhos pessoais sanitizados e atualização dos limites comunicados pela coordenação.

A implementação foi congelada e aceita pela coordenação. Dos 32 arquivos adiados pelo importador, 19 pertencem a este auxiliar: 9 receberam merge e 10 foram preservados byte a byte em relação a `analysis/integration-0.3.0/before/source`. Os outros 13 continuam sob seus responsáveis. Quatro módulos adicionais autorizados foram adaptados para compatibilidade local.

Nenhuma inferência remota, instalação, build do produto ou perfil pessoal foi executado por este auxiliar. A referência `../gambiarra source/source` permaneceu somente leitura. Os testes novos desta etapa foram criados no diretório temporário aprovado, sem alterar a árvore de testes pertencente ao auxiliar 4.

Este relatório registra fonte e fixtures. A revisão do executável integrado, do catálogo efetivamente exposto e da interface em execução é uma fase separada.

## Equipe e divisão de responsabilidade

O registro de distribuição encontra-se em `release-0.3.0-team.json`. O resultado aqui demonstrado é o do auxiliar 1; esta lista não certifica a conclusão dos demais trabalhos.

| Responsável | Escopo nesta integração | Resultado coberto por este relatório |
| --- | --- | --- |
| Coordenação | Importação, builder CLI, integração Photon, build e artefatos | Importação registrada em `integration-0.3.0/source-import.json`; substituição do binding PTY no builder conferida estaticamente. O teste do executável final pertence à coordenação. |
| Auxiliar 1 | Motor, sessões, registro de ferramentas, APIs e merges manuais | 19 arquivos adiados resolvidos e 4 adaptadores adicionais; evidências descritas abaixo. |
| Auxiliar 2 | Assets web, marca CatHorizon, Studio, TUI e pets | Responsabilidade preservada; não houve edição dos arquivos dele por este auxiliar. |
| Auxiliar 3 | Automação do PC, browser/YouTube, settings e rede | Responsabilidade preservada; verificações próprias ficam nos relatórios correspondentes. |
| Auxiliar 4 | Revisão independente, regressões e cobertura | Recebe a matriz de modelos/JBs e os limites das fixtures deste auxiliar. |
| Auxiliar 5 | Versão, documentação, procedência e arquivo de fontes | Responsabilidade preservada; este relatório não declara publicação ou empacotamento concluídos. |

## Arquivos adiados sob responsabilidade deste auxiliar

Os caminhos desta tabela são relativos a `source/packages/`.

| Arquivo | Resultado | Decisão |
| --- | --- | --- |
| `core/src/config.ts` | Preservado | Mantém precedência dos overrides CatHorizon e leitura da configuração herdada. |
| `core/src/gambiarra-custom-providers.ts` | Mesclado | API de pools explícitos, parser, eventos de mudança e limpeza; mantém importação JSONC, referências, modelos e protocolos existentes. Corrige erro de importação do novo plugin de rotação. |
| `core/src/gambiarra-extensions.ts` | Preservado | Mantém guardas de inventário, identidade e links/junctions; a implementação da referência retiraria essas verificações. |
| `core/src/gambiarra-jb-store.ts` | Preservado | Mantém os recursos da referência e, adicionalmente, perfis gerados, correspondência exata e prioridade do conteúdo do usuário. |
| `core/src/generate.ts` | Preservado | Mantém cabeçalhos canônicos e identificação do cliente nas chamadas avulsas. |
| `core/src/larpcode-abliterated.ts` | Preservado | Mesmos 3 perfis embutidos; preserva geração local, seleção sem chave e preferências. |
| `core/src/models-dev.ts` | Preservado | Mantém migração do cache e os 3 modelos adicionais CatHorizon; nenhum ID da referência está ausente do snapshot. |
| `core/src/plugin/internal.ts` | Preservado | Mantém registro de `autojb`, browser, `/goal`, continuidade e hooks existentes; a referência removeria `autojb`. |
| `core/src/plugin/larpcode-auto-agents.ts` | Preservado | Mantém preparação automática e persistência dos perfis locais antes dos hooks. |
| `core/src/session/compaction.ts` | Preservado | Mantém compactação normal dos provedores personalizados e guard Infinite. |
| `core/src/session/model-request.ts` | Mesclado | Ponte de visão e instrução sobre anexos inline; orçamento de chamadas shell da referência; mantém DEFAULT, reasoning, limites de saída, cabeçalhos e guard Infinite atuais. |
| `core/src/session/prompt.ts` | Mesclado | Enhancer novo, histórico recente e anexos, metadados do original e fallback local; bypass de comandos, código, saídas literais e tags explícitas. |
| `ai/src/provider-error.ts` | Preservado | Mantém a classificação existente de `content-blocked`; a referência retiraria essa cobertura. |
| `server/src/gambiarra-local-gateway.ts` | Mesclado | Entradas Messages/Responses, imagem base64 inline, ferramentas, JSON/SSE, uso reportado, esforço explícito, cancelamento e detalhe de modelo; gates, chave própria, failover opt-in e exclusões preservados. |
| `server/src/handlers/gambiarra-marketplace.ts` | Mesclado | Aliases normalizados de metadados JB e pools explícitos; preserva catálogo público/fuzzy, instalação local, backups e credenciais canônicas; não adiciona login Discord. Corrige `warm` duplicado. |
| `server/src/handlers/larpcode-reset.ts` | Mesclado | Preflight usa CORS configurado; preserva geração local e operações existentes. |
| `server/src/handlers/larpcode-settings.ts` | Mesclado | Mascara chaves de Marketplace/sessão no payload; mantém backups e configuração. |
| `server/src/middleware/authorization.ts` | Mesclado | Helper `requestHasValidAuthTokenQuery`, necessário ao `process.ts` importado; mantém contrato de autenticação local. |
| `server/src/routes.ts` | Mesclado | Liga prompt enhancer, web models e adaptadores de updates/prerelease; preserva Studio, sistema, extensões e gateway; entrega configuração CORS aos handlers. |

Os 10 arquivos preservados foram comparados textualmente com a referência. Preservação não significa ausência de análise: as diferenças retirariam comportamentos CatHorizon que a integração precisava conservar.

## Adaptadores adicionais autorizados

- `core/src/gambiarra-updater.ts`: usa somente o updater verificado CatHorizon, repositório `Drakksz/CatHorizon`. Não anuncia assinatura Ed25519 inexistente. `installAction` segue o contrato Rust `{method:"launchVerifiedInstaller",params:{version}}`. Preparar o instalador não equivale a iniciá-lo.
- `server/src/handlers/gambiarra-updates.ts`: adiciona somente `POST /_larpcode/updates/install`, com preparação do artefato e resposta da ação IPC. Status/check/download permanecem no handler CatHorizon existente, sem duplicar rotas.
- `core/src/gambiarra-prerelease.ts` e `server/src/handlers/gambiarra-prerelease.ts`: status de execução local sem login, verificação remota, fingerprint, watchdog ou encerramento de processos. Não simulam autorização remota.

## Matriz de modelos, catálogos e jailbreaks para revisão

A comparação usa IDs completos `provedor/modelo`, conteúdo JSON dos snapshots e texto dos recursos após decodificação correta de UTF-16/UTF-8 e normalização de quebras. Catálogos de imagem são entradas de provedores de imagem, não uma contagem de todos os modelos remotos desses serviços.

| Conjunto | Referência | CatHorizon | Faltantes da referência | Evidência e limite |
| --- | ---: | ---: | ---: | --- |
| Provedores no snapshot | 230 | 230 | 0 | `core/src/models-dev/snapshot.txt`; metadados compartilhados iguais. |
| IDs de modelos no snapshot | 8.787 | 8.790 | 0 | Todos os 8.787 modelos compartilhados têm definições JSON iguais; 3 extras CatHorizon preservados. |
| Arquivos de plugins de provedores | 76 | 76 | 0 | `core/src/plugin/provider/`; todos coincidem em texto normalizado. |
| Arquivos de web models | 5 | 5 | 0 | `core/src/web-models/`; todos coincidem em texto normalizado. |
| Catálogos/provedores de imagem embutidos | 12 | 12 | 0 | `core/src/gambiarra-image.ts` coincide integralmente com a referência. |
| Perfis JB embutidos | 3 | 3 | 0 | IDs `universal`, `bigpickle`, `deepseek` e os 3 conteúdos correspondentes coincidem. |
| Catálogo JB remoto do Marketplace | Dinâmico | Consulta preservada | Não medido | Sem consulta remota nesta etapa; não existe inventário remoto fechado comprovado por esta comparação. |
| Inferências remotas verificadas nesta etapa | Não executadas | 0 | Não aplicável | Fonte importada não demonstra disponibilidade, autorização, quota ou resposta de modelo. |

Os extras CatHorizon preservados são `kilo/recursive/flint-v1.1:free`, `kilo/reflection/beam-contributor` e `openrouter/recursive/flint-v1.1:free`.

Os 12 IDs de catálogo de imagem são `pollinations-free`, `ai-horde-image`, `hf-flux-dev`, `hf-sd3-medium`, `hf-hidream`, `hf-sanasprint`, `hf-kolors`, `hf-z-image-turbo`, `hf-sd35-large`, `veida-ai`, `kavel-ai` e `freeapi-pro`.

Também coincidem `plugin/provider.ts`, `plugin/models-dev.ts` e `models-dev/v1.ts`. Os JBs comparados são `plugin/abliterated-AGENTS.md`, `plugin/abliterated-bigpickle.txt` e `plugin/abliterated-deepseek-v4.1.txt`.

Esses números comprovam cobertura estática da referência, não o catálogo efetivo da UI ou do executável final. Não foram lidos perfis privados nem diagnosticados credenciais, caches pessoais, quotas ou disponibilidade upstream. Os provedores privados e as regras de badge/custo e exclusão do gateway permanecem com seus contratos CatHorizon.

## Verificações executadas e resultados

Runtime: Bun `1.4.4`. As execuções usaram raízes XDG temporárias e banco em memória. Nas rodadas posteriores, `CATHORIZON_IMPORT_OPENCODE=0` impediu importação da configuração pessoal. O preload temporário substituiu somente o binding PTY por `@opencode/pty` instalado e recusou `fetch` externo; não constitui isolamento do sistema operacional nem valida o binding do produto.

| Verificação | Resultado real | Limite |
| --- | --- | --- |
| DEFAULT, enhancer local e remoção segura de skills | 24 testes, 204 asserções, 0 falhas | Fixtures locais. |
| Guard de transcrição Infinite e esforço | 12 testes, 104 asserções aprovados | A mesma execução encontrou 3 erros de carregamento nas outras suítes. DEFAULT sobrepõe a rodada anterior; não somar como testes únicos. |
| Sessão/prompt e compactação Infinite após preload | 62 testes, 205 asserções aprovados | A terceira suíte, `tool-autojb`, recusou a rodada porque a comparação de caminho exigia barras Windows; a rodada posterior corrigiu somente o ambiente. |
| `tool-autojb` e `v5-local-features` com XDG Windows | 19 testes, 78 asserções, 0 falhas | Perfil descartável; sem inferência externa. |
| Gateway/failover existente | 5 testes, 89 asserções, 0 falhas | Preload PTY temporário e bridge local de fixture. |
| CORS existente | 2 testes, 14 asserções, 0 falhas | Contratos de origem. |
| Novos protocolos, gates e adaptadores | 5 testes, 89 asserções, 0 falhas | 401/404 antes de SSE; JSON/SSE; tools; uso; esforço explícito; erro após delta; sequência e IDs Responses; normalização; ação IPC do updater e execução local sem gate remoto. |
| Bypass do enhancer e pools explícitos | 2 testes, 22 asserções, 0 falhas | Comandos/saída literal preservados; JSONC, referências recusadas no pool e eventos. |
| Correção ENH06 do fallback do enhancer | 3 testes, 100 asserções, 0 falhas | ENH06 QA + fixture local PT/EN em 4 modos; 5 contratos não relacionados filtrados. |
| Parser TypeScript dos 11 arquivos inicialmente alterados | 0 erros de sintaxe | Não equivale a checagem global de tipos. |
| Guardas estáticas de registro, headers, overrides, Auto JB, auth, CORS e Infinite | 17/17 verdadeiras | Leitura de fonte; não demonstra runtime completo. |
| Checagem TypeScript histórica no grafo server | 48 diagnósticos totais; 0 nos merges selecionados | Detalhes e pareamento da reprodução somente leitura em `release-0.3.0-core-diagnostics.json`; não é build nem checagem completa do produto. |

O diagnóstico `warm` duplicado no handler Marketplace foi corrigido antes do congelamento. A rodada seguinte confirmou zero diagnósticos nos arquivos mesclados selecionados. Os erros de importação anteriores (`onKeyPoolChanged` ausente e binding PTY absoluto) foram relatados como falhas reais, não como falhas de provedores remotos.

As fixtures temporárias da etapa são:

- `%LOCALAPPDATA%/Temp/opencode/cathorizon-agent1-native-preload.ts`;
- `%LOCALAPPDATA%/Temp/opencode/cathorizon-agent1-gateway030.test.ts`;
- `%LOCALAPPDATA%/Temp/opencode/cathorizon-agent1-core030.test.ts`.

Os comandos foram executados nas pastas `source/packages/core` ou `source/packages/server`, conforme o pacote:

```powershell
$bun = '<Bun 1.4.4>/bun.exe'
$fixtureRoot = "$env:LOCALAPPDATA\Temp\opencode\cathorizon-agent1-030\<rodada>"
$env:XDG_CONFIG_HOME = "$fixtureRoot\config"
$env:XDG_DATA_HOME = "$fixtureRoot\data"
$env:XDG_CACHE_HOME = "$fixtureRoot\cache"
$env:XDG_STATE_HOME = "$fixtureRoot\state"
$env:OPENCODE_DB = ':memory:'
$env:CATHORIZON_IMPORT_OPENCODE = '0'
$env:OPENCODE_TEST_DISABLE_NETWORK = '1'
$preload = "$env:LOCALAPPDATA\Temp\opencode\cathorizon-agent1-native-preload.ts"

# Core: grupos executados em rodadas separadas, conforme a tabela.
& $bun test ./test/cathorizon-effort-default.test.ts ./test/cathorizon-prompt-enhancer.test.ts ./test/gambiarra-extensions-removal.test.ts
& $bun test --preload $preload ./test/cathorizon-infinite-compaction.test.ts ./test/session-prompt.test.ts ./test/tool-autojb.test.ts
& $bun test --preload $preload ./test/tool-autojb.test.ts ./test/v5-local-features.test.ts

# Server: gateway existente e fixture dos protocolos novos.
& $bun test --preload $preload ./test/cathorizon-gateway-failover.test.ts
& $bun test ./test/cors.test.ts
& $bun test --preload $preload "$env:LOCALAPPDATA\Temp\opencode\cathorizon-agent1-gateway030.test.ts"

# Core: fixture de bypass e pool explícito.
& $bun test --preload $preload "$env:LOCALAPPDATA\Temp\opencode\cathorizon-agent1-core030.test.ts"
```

Os caminhos acima são uma transcrição sanitizada dos comandos; o preload só deve ser usado nas fixtures identificadas, sem executar o caminho absoluto da máquina de build original.

### Correção ENH06 — intenção e linguagem no fallback

O primeiro QA ENH06 falhou: o fallback local de `explain` acrescentava um mandato de implementação. Correção cirúrgica e exclusiva em `source/packages/core/src/gambiarra-prompt-enhancer.ts`:

- explicações têm critérios próprios PT-BR/EN, preservam pedido, pronomes e negações, e não mandatam edição;
- verificação `explain` não recomenda executar testes nem alterar arquivos;
- `explique` e `apenas/somente/só explique` têm prioridade sobre termos como `erro`, `404` e `site`; equivalentes `only/just explain` em inglês também;
- os 4 modos, custom instructions, contexto, histórico, anexos e XML Ultra permanecem.

ENH06 e 2 fixtures isoladas: **3 pass, 5 filtrados, 0 fail; 100 asserções**. Cobertura: preservação do texto original, pronomes, negações, números, contexto, anexo inline e os 4 modos; pedidos explicativos que mencionam erro/site continuam `explain`. Bun `1.4.4`, preload offline, sem install, sem inferência, XDG descartável. SHA-256 do arquivo após execução: `70204db9e84ef64258d9d57d32f41849073abe0ad779638e877896f4447a50a9`. Fontes carregadas alteradas durante a fixture: 0. O ENH06 oficial permanece sob responsabilidade do auxiliar 4.

## Diagnósticos TypeScript: baseline, referência e atribuição

O número histórico 48 vem da checagem TypeScript via API, com `noEmit:true`, `incremental:false`, `composite:false`, `tsBuildInfoFile:undefined` e opções de `packages/server/tsconfig.build.json`. Nenhum arquivo foi emitido. A rodada histórica não salvou uma lista individual completa.

A reprodução comparativa usou Bun `1.4.4` e TypeScript API `6.0.3`. O lock conferido após a execução tem SHA-256 `814242101093e4c2b53ada71829f5c7b0ecc2d76e8e6529ba3d96caf99741bf2`. O host virtual capturou os textos de fonte antes das variantes; não escreveu variantes no workspace nem executou módulos da aplicação.

| Variante de fonte | Diagnósticos | Correspondentes aos 48 da árvore mesclada |
| --- | ---: | ---: |
| Mesclada | 48 | 48 |
| Antes dos merges manuais | 60 | 48 |
| Baseline anterior à importação | 22 | 22 |
| Fontes da referência sobre dependências do destino | 62 | 45 |

Os 48 diagnósticos da árvore mesclada têm correspondência por arquivo, código e mensagem na variante anterior aos merges manuais: **zero assinaturas novas observadas nesse comparativo**. Nenhum está nos 19 arquivos atribuídos ao auxiliar 1. Desses 48, 22 também aparecem no baseline e 45 na variante da referência. Os 3 ausentes da variante da referência ficam em `gambiarra-jb-catalog.ts` e `tool/plugin/autojb.ts`; os 3 aparecem no baseline CatHorizon.

Distribuição: incompatibilidade de API/contrato, 21; tipos/inferência, 18; declaração não usada, 8; entrada nativa do build, 1. O anexo `release-0.3.0-core-diagnostics.json` registra os 48 diagnósticos, os 14 arquivos, as categorias e a correspondência de cada ocorrência.

Limites da atribuição: o baseline usa preimages preservadas e scaffold existente, sem reconstruir dependências históricas; a variante da referência usa resolução do destino, não um build independente. A execução comparativa atravessou a sincronização de dependências da coordenação. Seus textos de fonte foram capturados, mas não houve uma captura atômica de todas as dependências: as contagens são evidência observada, não uma comparação com ambiente integralmente fixado. Não demonstram aprovação global de tipos nem ausência de regressões. O relatório pós-install `release-0.3.0-dependency-resolution-postinstall.json` comprova separadamente Effect `4.1.0` e `@ai-sdk/provider` `3.0.19` com identidade compartilhada; ele não valida retroativamente todas as variantes.

A comparação de diagnósticos antecede a correção ENH06. A correção tem seus testes focados e hash registrados acima. Não foi executada nova checagem ampla durante a sincronização de dependências.

## Gaps e evidências da fase seguinte

1. **Binding PTY e build:** a fonte congelada `core/src/persistent-pty/pty-binding.ts:1` conserva uma referência absoluta `<original-build-root>/node_modules/.../opencode-pty.exe`. Ela não foi executada. A coordenação informou que o builder a substitui por `resolveOpencodePty`; a leitura de `packages/cli/script/build.ts` confirma o hook `onLoad` que produz a importação a partir do caminho resolvido, versão e SHA-256. O teste do executável compilado deverá confirmar a integração. O erro da checagem direta de fontes não demonstra falha desse executável.
2. **Tipos:** a rodada histórica apontou 48 diagnósticos em `config/plugin/compatibility.ts`, `gambiarra-jb-catalog.ts`, `gambiarra-stt.ts`, binding PTY, `plugin/provider/beaverai.ts`, `plugin/provider/larpcode-public-chat-bridge.ts`, `session/gambiarra-backend-context.ts`, `session/gambiarra-vision-bridge.ts`, `session/runner/llm.ts`, `tool/plugin/autojb.ts`, `web-models/{adapters,manager}.ts`, handler Studio e `util/larpcode-impersonate-fetch.ts`. Não houve ampliação do escopo de correção para esses arquivos.
3. **Visão e enhancer:** estão ligados em fonte; não tiveram inferência externa nem OCR real nesta etapa. Preservação do original, bypass e contratos de sessão têm as provas locais acima.
4. **Pets:** no instante da leitura, `core/src/cathorizon-studio-state.ts:46` tinha `MASCOT_IDS` sem `dog`; persistência em `cathorizon-studio.json`, API `/_larpcode/studio/state`. Essa é uma observação histórica, não uma afirmação sobre a conclusão do auxiliar 2. Cachorro/gato, preferência e animações permanecem com ele.
5. **Validação de produto:** build integrado, catálogo efetivo, UI, screenshots, IPC real do updater, instalação, publicação e paridade completa não são certificados por este relatório. A próxima revisão deste auxiliar será somente leitura sobre os artefatos disponibilizados pela coordenação.

## Congelamento, procedência e publicação

Não há edição de implementação pendente nos 19 arquivos sob responsabilidade deste auxiliar. Após a aceitação inicial do congelamento, a coordenação atribuiu exclusivamente `core/src/gambiarra-prompt-enhancer.ts` para corrigir ENH06. Esse arquivo foi recongelado após 3 testes e 100 asserções aprovados. Nenhuma implementação de outro responsável foi alterada nesta etapa; os demais acréscimos são evidências em `analysis/` e fixtures temporárias.

Referência e atribuições permanecem preservadas; material recuperado com licença `NOASSERTION` não foi reclassificado como MIT. `integration-0.3.0/source-import.json` contém origens e hashes da importação; o relatório de diagnósticos registra os hashes dos textos usados na comparação, sem perfis ou segredos.

Estado de publicação deste relatório: evidência local para integração na entrega. Nenhum push, upload, publicação de release ou atualização de snapshot foi realizado por este auxiliar nesta etapa.
