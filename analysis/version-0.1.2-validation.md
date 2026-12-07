# Validação do CatHorizon 0.1.2

## Estado da entrega

A versão desta entrega é `0.1.2`. Os artefatos ficam em
`dist/release-0.1.2`, com release `v0.1.2` e captura
`CatHorizon-0.1.2.png`. O produto está aprovado localmente na revisão
`20261206-211549-0e54ea`, motor SHA-256
`21ee4539c30a141936c7793d59984a9b27ff80e093e40ca86ffc97e1819b75a0`.
Fonte, CLI, setup, instalação/reinstalação, API, gateway, sessão Auto JB e GUIs
têm evidências próprias aprovadas. A nova execução do aplicativo instalado
passou em 18 verificações de uma vez, com três provedores e gateway OVH HTTP 200.
O JSONC original e as preferências foram preservados, sem erros JavaScript.
O comparativo final de latência está disponível com n=1 por cliente/modelo.
Os resultados do snapshot `2d0...`, incluindo sua aprovação composta anterior,
permanecem somente nas seções históricas abaixo.

Esta validação registra as evidências anteriores à publicação da release
`v0.1.2`. Os ajustes internos permanecem em `0.1.2`, sem entrega `0.1.3`.
Os hashes da entrega ficam em `release.json` e `SHA256SUMS`; o destino é
`%USERPROFILE%\Desktop\CatHorizon-0.1.2`.
Os resultados de `0.1.0`, `0.1.1` e V5 permanecem em seus arquivos históricos,
com os nomes, versões e hashes originais. A mesma equipe de cinco agentes
auxiliares continua responsável pelas frentes já distribuídas.

## Escopo desta atualização

Esta atualização abrange o editor, o contrato de rede WARP, o servidor de APIs
separado, a delimitação de Infinite, a preservação da latência e os guias.
O editor permite adicionar e trocar chaves, endpoints, modelos e protocolos de
Xingchi, FreeGG e AgentRouter. Os overrides locais prevalecem sobre a fonte
importada automaticamente; arquivos explícitos manuais conservam sua prioridade.
O JSONC original permanece byte a byte intacto, com referências relativas à origem.

Chaves literais são sincronizadas com uma credencial própria no serviço canônico;
restaurar remove somente a credencial do editor e recupera a seleção anterior.
Referências `{env:...}` e `{file:...}` permanecem na configuração. A correção
AUTH01 alinha o POST completo: omitir `apiKey` salva a string vazia e remove a
credencial própria, em vez de conservar a chave antiga.

Preservam-se APIs por provider/modelo, timeouts, cabeçalhos, reasoning,
permissões e campos não editados. O protocolo canônico de ferramentas, Auto JB,
Marketplace, WARP assinado, UAC normal, importação em leitura, marca de gato e
isolamento do perfil continuam sendo requisitos. A versão de produto não altera
o `WIRE_VERSION` do cliente.

A validação inclui o comparativo final de latência de Xingchi, FreeGG e
AgentRouter/Gemini: três sessões no original e três no novo CatHorizon, com
opções preservadas. O relatório mede a chegada do evento de texto concluído
pela CLI e o tempo total, não o primeiro token do provedor. Uma amostra por
cliente/modelo não demonstra equivalência ou melhora universal de velocidade.
Protocolos e streaming permanecem; não foi reduzido reasoning/effort nem
forçada otimização Infinite, fallback privado ou retentativa extra para
melhorar o resultado. Tentativas internas do transporte não foram instrumentadas.
Preserve a compactação normal e a autocompactação global conforme a configuração.
Os guards não devem retirar esses recursos de provedores personalizados.
O otimizador anterior era universal. Seu isolamento agora tem prova de fonte
em `analysis/infinite-context-provider-tests.json`, sem atribuir aos testes
uma inferência remota ou a aprovação do novo setup. Preservar o histórico
normal pode aumentar o tamanho das requisições em sessões longas; esse efeito
é esperado fora das otimizações Infinite e atende ao contexto solicitado.

Nesta fase não mudam assets do composer, critério de custo, protocolo wire ou
host nativo. O TSX alternativo já alinhado ao grupo dos nove integra os fontes.
Não se atribui alteração de artefatos incorporados a esse alinhamento de fonte.

As rotinas e os rótulos **Infinite** preservam exatamente os nove provedores
originais enumerados em `USO.md` e `AGENTS.md`. O rótulo exige custo zero ou
ausente; não amplia o grupo para Ollama ou outros pagos. Xingchi, FreeGG, AgentRouter/Gemini e novos
personalizados usam contas e configurações normais. Essa delimitação preserva
o JB geral, o editor, os protocolos, a autenticação e as quotas originais.
A UI incorporada conserva a lista e o critério de custo. O alinhamento do TSX
alternativo foi somente de fonte. A nova CLI já incorpora os guards finais;
os testes de fonte e os testes de binários anteriores têm escopos distintos,
sem alegar inferência em todos os nove provedores.

## CLI atual e testes dos guards

Revisão compilada `20261206-211549-0e54ea`, versão `0.1.2`, SHA-256
`21ee4539c30a141936c7793d59984a9b27ff80e093e40ca86ffc97e1819b75a0`.
A identificação da CLI foi comunicada pelo coordenador e consta em
`analysis/release-0.1.2-provenance.json`: 3.008 entradas inventariadas
conferidas, 3.013 inputs requeridos e nenhuma divergência.

`analysis/infinite-context-provider-tests.json` confirma 18 testes aprovados,
133 asserções, zero falhas e zero operações externas detectadas pelo guard, em
Bun `1.4.4`. Foram usados histórico sintético, serviços canônicos e modelo
fixture, sem chamadas remotas. Os fontes finais foram congelados.

O transcript de privados e personalizados conserva histórico e metadados sem
ledger Infinite. Sua compactação automática/overflow segue o fluxo normal do
modelo; OVH conserva o atalho local, e compactação manual e `auto:false`
mantêm seus caminhos existentes. Os guards alteram somente essas duas rotinas,
preservando retries canônicos, ferramentas e preferências.

A checagem direcionada de tipos terminou com código 1: **17 erros preexistentes
em sete arquivos de dependências**, nenhum nos três fontes e dois testes deste
escopo. Não houve aprovação global de tipagem. O relatório identifica os
arquivos e separa esse limite do PASS dos testes executados.

Host nativo e assets da UI permanecem iguais; o host conserva SHA-256
`df2350c83c7eabae075ca38aa9e59bb685269e19dc6ab5814c744f14ba179e39`.
A paridade do TSX alternativo com os nove provedores tem 57 casos da prova
anterior informada pelo coordenador; não é teste do novo binário. A instalação
e os fluxos reais do novo binário têm as evidências atuais descritas abaixo.

## Artefatos finais

Referência canônica: `analysis/release-0.1.2-build.json`, versão `0.1.2`, revisão
`20261206-211549-0e54ea`:

| Artefato | Tamanho em bytes | SHA-256 |
| --- | ---: | --- |
| Motor `opencode.exe` e alias `cathorizon.exe` | 288386048 | `21ee4539c30a141936c7793d59984a9b27ff80e093e40ca86ffc97e1819b75a0` |
| Host `dist/native/CatHorizon.exe` | 2047488 | `df2350c83c7eabae075ca38aa9e59bb685269e19dc6ab5814c744f14ba179e39` |
| `dist/release-0.1.2/CatHorizon-Setup.exe` | 347005440 | `72cbbeeeb285d8d026fa629d70ac33761603cdfe91da71679943eb122508247f` |
| `dist/release-0.1.2/CatHorizon-Payload.zip` | 345210633 | `ee74b69ea447ec419daa05bbaf8907e741ac4c5cb4d28d782da8132fd6b71bad` |

O motor fica em
`source/.cathorizon-build/20261206-211549-0e54ea/cli/cli-windows-x64/bin/`.
O novo setup foi validado em `dist/release-0.1.2-infinite/`; o relatório de
build identifica os destinos canônicos da entrega. A identificação dos
artefatos e seus hashes usa `release.json` e `SHA256SUMS`.

## Evidências finais da revisão atual

- `analysis/release-0.1.2-app.json`: 18 verificações aprovadas em uma única
  execução, três chamadas reais Xingchi/FreeGG/Gemini Carbon HTTP 200 e uma do
  gateway próprio OVH HTTP 200 com texto não vazio. Confirma versão `0.1.2`,
  chave própria, recusa anônima 401, catálogo separado, JSONC intacto, Auto JB
  preservado e `page_errors:[]`. Não é a aprovação composta do snapshot anterior.
- `analysis/release-0.1.2-installation.json`: instalação e reinstalação em 100%,
  com o SHA-256 do novo setup em ambas as execuções. Conferiu 38 arquivos,
  registro, PATH e atalhos em cada uma, mantendo as preferências. Título e
  marca `CatHorizon 0.1.2`, cabeçalho `Instalar.`.
- `analysis/release-0.1.2-contracts.json`: sete contratos gerais da API,
  incluindo autenticação, importação, Auto JB local, Marketplace e pareamento.
- `analysis/release-0.1.2-session.json`: seis contratos da sessão Auto JB,
  com ferramenta canônica anunciada, retorno à sessão, gravação exata e ativação.
- `analysis/release-0.1.2-gateway.json`: 56 contratos do servidor próprio,
  com JSON/SSE, ferramentas, autenticação, reset da chave, seleção independente
  e erro 404 antes de SSE. Perfil isolado, dez chamadas de fixture e nenhuma remota.
- `analysis/release-0.1.2-editor.json`: cinco verificações e seis trocas de
  chave/modelo na GUI, duas por provedor, usando SSE local; original e comentários
  preservados, sem erros JavaScript.
- `analysis/release-0.1.2-gateway-ui.json`: 23 verificações da GUI, incluindo
  chave mascarada, rotações, catálogo separado, persistência e controle/listener
  em OFF e ON, com duas chamadas de fixture.
- `analysis/release-0.1.2-chat.json`: três chats reais, um por modelo,
  todos com resposta exatamente `OK`, opções originais e JSONC preservados.
  São as mesmas chamadas CatHorizon do comparativo, sem duplicação de inferência.
- `analysis/infinite-context-provider-tests.json`: isolamento das rotinas de contexto, 18 testes de fonte aprovados.
- `analysis/release-0.1.2-provenance.json`: 3.008 entradas conferidas e 3.013 inputs requeridos, sem divergências.
- `analysis/release-0.1.2-warp-before.json`: nenhuma GUI WARP antes da abertura
  (`warp_gui_running_before:false`, `count:0`). O app confirmou nova GUI com
  PID `42476`, `reused:false`, `running:true`, `connected:true` e
  `proxy_ready:true`. Não criou registro WARP nem executou um MSI novo.

Essas provas de binário identificam o motor atual `21ee...`; a prova de fonte
identifica os hashes dos três módulos finais. Fixtures e templates locais
não são contabilizados como inferência remota.

## Comparativo final de latência

`analysis/provider-latency-comparison.json` compara o OpenCode `2.4.5` com o
CatHorizon `0.1.2` no motor atual. Uma amostra por modelo e cliente (n=1),
prompt `Responda apenas OK.`, sem warmup ou alterações de effort, protocolo,
headers, timeout ou variante. Os dois clientes responderam exatamente `OK`
nos três modelos. Valores abaixo arredondados; a variação usa os valores brutos.

| Modelo | Total original (s) | Total CatHorizon (s) | Variação total | Primeiro evento de texto CatHorizon (s) |
| --- | ---: | ---: | ---: | ---: |
| `xingchi/gpt-6.1-sol` | 3,088 | 4,298 | +39,2% | 3,745 |
| `freegg/gpt-6.1-sol` | 7,150 | 6,279 | −12,2% | 5,794 |
| `agentrouter-gemini/gemini-4-carbon` | 9,344 | 12,652 | +35,4% | 12,216 |

Nesta amostra, o tempo total foi maior no Xingchi e no Carbon e menor no FreeGG.
Os tempos começam antes de criar o processo CLI e incluem startup do servidor
privado e perfil frio. Cada cliente executou um pool de três modelos, em
momentos separados. **TTFT real do provedor não foi medido:** a CLI entregou
um evento de texto concluído, sem deltas incrementais. A amostra não caracteriza
jitter, cache, percentis ou uma regressão reproduzível e não garante paridade
de velocidade. Os resumos de chat e benchmark reutilizam a evidência existente,
sem chamadas adicionais para melhorar os números. O arquivo registra os limites
de instrumentação das tentativas internas de transporte.

Na abertura direta do aplicativo, o fluxo WARP selecionado deve abrir a GUI
Cloudflare se estiver fechada e reutilizá-la se estiver em execução. Com conexão
otimizada selecionada, o instalador deve instalar o WARP oficial assinado quando
ausente e reutilizar o existente quando presente. Sucesso exige `Connected`,
proxy pronto e GUI em execução. Seleção Tor, opções salvas e UAC permanecem.

## Servidor de APIs CatHorizon: contrato e estado

Controle em **Configurações > Provedores**, endereço padrão
`http://127.0.0.1:4199/v1`, porta própria e chave exclusiva gerada com prefixo
`cathorizon-`. Os campos locais são `localGatewayApiKey` e `localGatewayModel`,
no `larpcode-settings.json` do perfil CatHorizon. A GUI oferece campo de senha e
cópia. Modelo vazio seleciona automaticamente entre os permitidos, sem mudar
`Config.model` ou o default do composer.

O servidor mantém catálogo próprio de modelos de texto disponíveis, incluindo
Ollama e novos personalizados normais quando disponíveis, preservando suas
preferências e contas. Essa elegibilidade de chat não concede badge ou
otimizações Infinite, que continuam limitados ao grupo original dos nove.
O catálogo e a seleção excluem as conexões privadas `xingchi`, `freegg`, `agentrouter`,
`agentrouter-gemini`, aliases de `localhost:8787` ou loopback equivalente e destinos que
apontem ao próprio servidor na porta configurada. Os provedores permanecem no
composer e no editor. Modelos excluídos ou desconhecidos retornam HTTP 404,
inclusive com streaming, antes de SSE; não há fallback silencioso nesse caso.

Entrada suportada: `GET /v1/models` e `POST /v1/chat/completions`, com Bearer
próprio, JSON, SSE e chamadas de ferramentas. `/health` é público.
`/v1/responses` retorna 404; isso não altera os protocolos nativos de saída dos
provedores nem os hooks HTTP canônicos. Credenciais, JSONC original, referências
relativas e permissões existentes continuam preservados.

Os testes offline registram 20 casos únicos de separação e oito settings
originais mais uma regressão de espaços em branco. O resultado é acumulado
entre revisões e retestes dirigidos; os 20 casos não foram todos reexecutados
contra o último código. Evidências: `analysis/gateway-model-separation-tests.json`
e `analysis/gateway-settings-tests.json`.

As últimas correções incluem reset da chave, normalização de espaços e
reconhecimento de aliases loopback IPv4-mapped. A regressão de settings
confirma trim ao salvar e recarregar, rejeição atômica da chave curta após trim
e limpeza do valor em branco. Os casos de separação verificam aliases do
gateway e do proxy privado, preservando destinos locais independentes.
Esses testes usam fixtures isoladas; não são novas chamadas remotas.

## Histórico: artefatos do snapshot anterior com gateway

Snapshot anterior: `analysis/final-0.1.2-build-gateway.json`, versão `0.1.2`,
revisão `20261206-205141-6a5793`. Os hashes abaixo identificam os artefatos
aprovados daquele snapshot. A CLI atual tem o SHA-256 `21ee...` identificado
acima; os hashes abaixo permanecem como registro anterior.

- Motor: `source/.cathorizon-build/20261206-205141-6a5793/cli/cli-windows-x64/bin/opencode.exe`,
  `288384512` bytes. O alias `cathorizon.exe` tem os mesmos bytes.
  SHA-256 `2d0d25678cdfd70710dcb9fca621ae5fb5764bb86b7466ae5639e23174f56cbb`.
- Host: `dist/native/CatHorizon.exe`, `2047488` bytes, mantido da revisão já
  testada em `0.1.2`. SHA-256
  `df2350c83c7eabae075ca38aa9e59bb685269e19dc6ab5814c744f14ba179e39`.
- Setup: `dist/release-0.1.2/CatHorizon-Setup.exe`, `346997248` bytes.
  SHA-256 `cde6f74f16a966446076214b0a5e0173fa13d2a924586e3ac76537daabb1cf54`.
- Payload: `dist/release-0.1.2/CatHorizon-Payload.zip`, `345202383` bytes.
  SHA-256 `00aaff9bff68d99cc99ea39e66b884a306386cd810fb35060af7407e58feb999`.

Setup e payload foram gerados em `dist/release-0.1.2-gateway/`; os caminhos
acima são seus destinos canônicos no relatório de build.

## Histórico: evidências do snapshot anterior

- **Três chats reais:** `analysis/final-0.1.2-chat-gateway.json` confirma
  Xingchi, FreeGG e `agentrouter-gemini/gemini-4-carbon`, cada um com `OK`
  exato, saída 0 e perfil isolado. O JSONC original permaneceu intacto.
- **Sete contratos gerais da API:**
  `analysis/final-0.1.2-contracts-gateway.json` confirma autenticação, recusa
  anônima, interface incorporada, importação, Auto JB local, Marketplace
  público e pareamento. Não houve inferência remota nesse smoke.
- **56 contratos HTTP do gateway:** `analysis/final-0.1.2-gateway.json`
  confirma autenticação própria, catálogo separado, JSON/SSE, ferramentas,
  reset da chave com listener ativo, porta ocupada e erros 404 antes de SSE.
  Uma execução no hash final, com dez chamadas de fixture e nenhuma inferência remota.
- **GUI do servidor:** `analysis/final-0.1.2-gateway-ui.json` confirma
  23 verificações no host e motor aprovados, incluindo chave mascarada, duas
  rotações, seletor separado, persistência e controle/listener em OFF e ON.
  As duas chamadas de modelo usam fixture local; capturas estão em
  `analysis/final-0.1.2-gateway-ui-04/`.
- **Editor de provedores:** `analysis/final-0.1.2-editor-gateway.json`
  confirma cinco verificações e seis trocas de chave/modelo, duas por provedor,
  com seis chamadas SSE locais, JSONC preservado e sem erros JavaScript.
- **Setup final:** `analysis/final-0.1.2-installation-gateway.json`
  confirma instalação e reinstalação em 100%, com o SHA-256 do setup final em
  ambas as execuções. Foram conferidos 38 arquivos, registro, PATH e atalhos
  em cada uma, preservando as preferências; título e marca `CatHorizon 0.1.2`,
  cabeçalho `Instalar.`.
- **Gateway com inferência real:**
  `analysis/final-0.1.2-gateway-live/result.json` confirma
  `ovhcloud/DeepSeek-V4.1-Flash-1017` disponível no catálogo separado,
  HTTP 200, `OK` exato, JSONC original preservado e encerramento da árvore do
  processo de teste. `private_provider_called:false`: não houve chamada a
  Xingchi, FreeGG ou AgentRouter nesse teste do gateway.
- **Procedência:** `analysis/final-0.1.2-provenance-gateway.json` registra
  3.007 entradas inventariadas conferidas sem divergências e 3.012 inputs
  requeridos, vinculados à revisão `20261206-205141-6a5793`.
- **Gateway instalado, reteste dirigido:**
  `analysis/final-0.1.2-installed-gateway-02/result.json` tem `status:passed`,
  14 checks aprovados e o mesmo hash de motor. Confirma `running:true`,
  catálogo separado, chave própria configurada, recusa anônima HTTP 401,
  OVH HTTP 200 com texto não vazio, importação, JSONC original preservado e
  WARP com conexão, proxy e GUI prontos. Não se infere resposta exata `OK`
  desse teste: seu contrato verifica texto não vazio.

## Histórico: aprovação composta do aplicativo anterior

`analysis/final-0.1.2-app-gateway.json` tem `status:passed` e
`verification_mode:combined_results_from_same_installed_host_and_engine`.
Suas duas origens são a execução ampla e o reteste dirigido, preservados:

- `analysis/final-0.1.2-app-gateway-02/result.json`: 16 checks e três chamadas
  reais Xingchi, FreeGG e Gemini Carbon HTTP 200 aprovados; gateway HTTP 500.
- `analysis/final-0.1.2-installed-gateway-02/result.json`: reteste dirigido
  com 14 checks aprovados, OVH HTTP 200 com texto não vazio, catálogo separado,
  chave própria configurada e acesso anônimo recusado por HTTP 401.

Não se somam os checks sobrepostos como casos únicos. Ambas as execuções
identificam o mesmo SHA-256 de motor final. WARP confirmou conexão, proxy e
nova GUI (`reused:false`, `running:true`); o JSONC original foi preservado.

A execução ampla conserva `status:failed` e
`own_gateway_real_inference_and_separation:false`: a chamada do gateway retornou
HTTP 500. O reteste posterior aprovou o gateway sem alteração de binários.
A aprovação é composta, não uma execução única integralmente aprovada, e não
demonstra uma causa ou correção definitiva do erro 500 observado.

Chats, API geral e gateway real identificam o mesmo SHA-256 de motor acima.
O reteste instalado observou OVH no **Modelo padrão do servidor**, independente
da seleção do chat. O footprint de 38 arquivos foi conferido nas duas execuções
do setup final identificado neste relatório.

## Tentativas anteriores do harness GUI

O relatório da GUI preserva tentativas sem Playwright no Python padrão e
snapshots anteriores à disponibilidade do catálogo. O coordenador também
registrou ajuste da sincronização da leitura de OFF no harness. O resultado
final comprova `enabled-state-False`, `listener-state-False`,
`enabled-state-True` e `listener-state-True`, sem mudança do produto.
As tentativas com `success:false` não foram apagadas nem somadas aos 23 checks;
o resultado aprovado usa o mesmo host e motor. São limites e correções do
harness, sem atribuir ao upstream uma falha anterior à inferência.

## Histórico: prova intermediária preservada

`analysis/gateway-live-public-route/result.json` registrou a primeira prova
real OVH na revisão `20261206-204353-c5fa44`, SHA-256
`758e70d3418370df06a006e163a8b75cc4057ebc0065d7b57a5598fa1b15bc9b`.
Esse é um resultado histórico; a prova atual está em
`analysis/final-0.1.2-gateway-live/result.json`.

As três tentativas anteriores com `opencode/hy4flash` pararam na conferência
do catálogo do perfil descartável, antes da inferência. Não são registradas
como falhas do upstream ou do gateway. As provas OVH usam um modelo presente
no catálogo; não demonstram funcionamento universal das outras origens.

## Artefatos 0.1.2 da revisão anterior ao gateway

Motor: revisão `20261206-202157-536d38`, executável
`source/.cathorizon-build/20261206-202157-536d38/cli/cli-windows-x64/bin/opencode.exe`,
SHA-256 `4578aa9d13b59e857a878a4f3f22af4d536c0949a8f2cecc96448d6aac8518b2`.
Os relatórios abaixo identificam esse motor como `0.1.2`, antes da revisão do
servidor separado. Esse hash não identifica o novo build com gateway.

Host desktop: versão `0.1.2` e self-test aprovados, conforme resultado comunicado
pelo coordenador; SHA-256
`df2350c83c7eabae075ca38aa9e59bb685269e19dc6ab5814c744f14ba179e39`.

Setup: `dist/release-0.1.2/CatHorizon-Setup.exe`, `346986496` bytes,
SHA-256 `599edadcf275b7e0779957ee04a9cc9f4d8471a574f438d0efb3441be2690a56`.
Payload: `dist/release-0.1.2/CatHorizon-Payload.zip`, SHA-256
`138c38fbabd5e94710b5f9cbd9a281826b11acd40dda917552aa62004daaac2b`.
Essas identificações são históricas e não se aplicam ao build final com gateway,
identificado acima. Os relatórios anteriores permanecem preservados.

## Evidências da revisão anterior ao gateway

- **Instalação e reinstalação reais aprovadas:** duas execuções em 100%, com 38
  arquivos, registro, PATH e atalhos conferidos em cada uma; preferências
  existentes preservadas. Título e marca: `CatHorizon 0.1.2`; cabeçalho:
  `Instalar.`. Evidência: `analysis/final-0.1.2-installation.json`.
- **Editor GUI aprovado:** cinco verificações e seis trocas de chave/modelo,
  duas por provedor, com seis chamadas SSE de fixture, HTTP 200, comentários e
  original preservados e sem erros JavaScript. Evidência:
  `analysis/final-0.1.2-editor-ui.json`. Não houve inferência remota nesse teste.
- **App instalado aprovado:** 17 verificações e três chamadas reais HTTP 200
  para Xingchi, FreeGG e Gemini Carbon; versão 0.1.2, importação, editor, Auto JB,
  Marketplace, Sobre e JSONC original preservado. Evidência:
  `analysis/final-0.1.2-app/result.json`.
- **Nova GUI WARP aberta pelo app direto:** antes da abertura,
  `warp_gui_running_before:false` e `count:0`, conforme
  `analysis/version-0.1.2-warp-before.json`. O app confirmou GUI com PID `35648`,
  `reused:false`, `running:true`, `connected:true` e `proxy_ready:true` no
  relatório acima. WARP estava pré-instalado; não houve execução de MSI novo.
- **Três chats reais aprovados:** `xingchi/gpt-6.1-sol`, `freegg/gpt-6.1-sol` e
  `agentrouter-gemini/gemini-4-carbon` responderam exatamente `OK`, com saída 0
  e perfis isolados. Evidência: `analysis/final-0.1.2-chat.json`. O hash do motor
  e os bytes do JSONC original permaneceram iguais antes e depois da execução.
- **Limite upstream:** `agentrouter/gpt-6.2-sol` e
  `agentrouter/deepseek-v4.1-flash` receberam `400 content-blocked`, inclusive
  no cliente original. Evidências: `analysis/provider-compatibility-final.json`
  e `analysis/agent-agentrouter-live.json`. Não há aprovação desses dois modelos.
- **56 contratos HTTP do editor aprovados:** seis atualizações e seis chamadas
  SSE locais, recarga canônica, preservação de opções, protocolos e restauração
  de quatro contas existentes. Evidência:
  `analysis/final-0.1.2-editor-contracts.json`. Credenciais reais não foram
  usadas e a árvore do processo de teste foi encerrada.
- **Sete contratos gerais da API aprovados:** autenticação, recusa anônima,
  interface incorporada, importação, geração local Auto JB, Marketplace público
  sem chave e pareamento com cookie. Evidência:
  `analysis/final-0.1.2-contracts.json`. Nenhuma inferência remota nesse smoke.
- **Rede aprovada offline:** 58 casos e seis fixtures adicionais, sem falhas,
  em `analysis/version-0.1.2-network.json`. Incluem GUI fechada, WARP ausente ou
  existente, instalação incompleta e preferências Tor. Não houve execução de
  MSI, conexão WARP real ou alteração do perfil real nesses testes.

## Evidências anteriores preservadas

- **Regressão AUTH01 aprovada:** um teste novo de rota e 13 testes de
  sincronização passaram, com ambiente concorrente e contas de fixture.
  Evidência: `analysis/agent-config-precedence-review.json`, objeto
  `auth01_followup`. Nenhuma alteração no ModelResolver global ou contas Console.

Os testes GUI/HTTP do editor e da API geral usam fixtures ou templates locais;
as três chamadas do app instalado e os três chats têm inferência real própria.
Relatórios anteriores de instalação,
reinstalação, WARP, procedência e ferramentas continuam consultáveis em
`analysis/version-0.1.1-validation.md` e `analysis/version-0.1.0-validation.md`.

## Referências da entrega

O produto foi aprovado localmente, com o comparativo final disponível. A equipe
de cinco auxiliares foi mantida. Artefatos em `dist/release-0.1.2`, release
`v0.1.2`, captura `CatHorizon-0.1.2.png` e hashes em `release.json` e
`SHA256SUMS`. O destino de entrega é
`%USERPROFILE%\Desktop\CatHorizon-0.1.2`.
O ZIP de fontes inclui o TSX alternativo alinhado e os textos da entrega; os
relatórios históricos e originais permanecem preservados. A limpeza de caches
Cargo e builds antigos usa manifestos e dry-run, sem remover fontes ou a
entrega final.

## Limites

Os três chats e a chamada OVH pelo gateway comprovam apenas os modelos e
pedidos registrados, em seus respectivos builds e momentos de teste.
Não há garantia de compatibilidade universal, disponibilidade futura ou
eficácia de 100% do Auto JB. O bloqueio GPT/DeepSeek permanece explícito.
Integrações com `integrationID` diferente do ID do provider, incluindo derivações
Console, não foram validadas pela correção AUTH01 dos três provedores alvo.
WARP estava pré-instalado na validação real 0.1.2; não foi executado um
MSI novo. Casos offline simulados não comprovam instalação real de MSI.

Não foram editados relatórios anteriores para atribuir-lhes a versão 0.1.2.
Perfis, credenciais, integrações privadas e logs privados não fazem parte dos
artefatos públicos. Esta edição documental não executou build, instalação,
inferência ou publicação.
