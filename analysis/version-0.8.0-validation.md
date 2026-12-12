# CatHorizon 0.8.0 — validação publicada e documentação posterior

Data: 2026-12-12. Responsável documental: auxiliar 5; integração e validação final: coordenador.
A versão `0.8.0` tem motor compilado, produto 105/105, instalação e
reinstalação reais, UI instalada e importação pessoal concluída. O aceite local
do main passou 18/18 gates. O relay tem resposta sintética no motor e quatro
tentativas diretas instaladas HTTP 502 no freeze, sem texto. Esta revisão mantém esses
resultados separados e não declara sucesso de todos os provedores.
A `0.8.0` foi publicada stable/latest em 2026-12-12, tag `v0.8.0`,
commit `324c1786c8958d7f4034fdd6d03538a8a36df634`, com 39 assets e Desktop
39/39 conferidos no [recibo de publicação](release-0.8.0-publication-verification.json).

## Escopo e baseline

O usuário pediu acesso fácil à troca de chaves de provedores usados e cópia
local das conversas OpenCode para continuar no CatHorizon. A minor foi definida
pelo main em [release-0.8.0-team.json](release-0.8.0-team.json).
Protocolos, reasoning, outras contas, escolhas OFF, sessões existentes,
JSONC original, marca e fontes editáveis continuam protegidos.

O baseline histórico `v0.7.0` mantém 31 assets e tag no commit
`d352f0c4ef403b308da75855d0fd2e1b91a828a3`, com atualização documental da
branch `5207e8c435ad176781b51a719c1fe245b85b3cce`. Seu manifesto compilado
permanece `8f4983d5f685c9b73cff4b4b4fef5ff371ac02819bc508b45ed48f82b046dc09`.
Os recibos e validação/notas `070` não são editados nem atribuídos ao produto novo.

## Evidências disponíveis

| Prova | Resultado e alcance |
| --- | --- |
| [Chave pontual](release-0.8.0-provider-key.json) | 23 testes/210 asserções; quatro roots, grafo 1109, zero diagnósticos e noEmit. Handlers HTTP em memória, credenciais sintéticas e XDG temporário; sem listener, upstream ou credenciais reais. |
| [Sanitização legada](release-0.8.0-provider-key-legacy-redaction.json) | Recibo posterior: 8 testes/275 asserções, três roots/grafo 1121 sem diagnósticos. GET/POST sem valores secretos, omissão preserva dados internos. Regressão do endpoint novo 10/154 é repetição e não é somada aos 23 originais. |
| [UI e importação](release-0.8.0-ui-source.json) | Revisão final de fonte: 28/28 checks com HTTP/bridge de fixture, sintaxe de 12 assets e duas ferramentas. Prévia de JSON sintético com 52191523 bytes passou, sem upload dessa amostra. Seis capturas sintéticas revistas pelo responsável; quatro registros de erro de console documentados, sem encaminhamento externo. Atalhos do composer/conexões e essa suíte não comprovam execução integrada do motor. |
| [Migração](release-0.8.0-session-migration.json) | 21 testes/94 asserções: 14 core e sete HTTP, quatro roots/grafo 1106 sem diagnósticos. Serviço nativo e DB em memória, dados sintéticos, sem histórico pessoal, ferramenta ou modelo. Continuação prova admissão/montagem do contexto, não resposta remota. |
| [Procedência corrigida](release-0.8.0-provenance-history-fix.json) | 16 casos, incluindo 14 anteriores e duas regressões. Baseline independente fixado por SHA-256; AST/compile aprovados. Plan real em somente leitura conferiu 236 registros históricos e 4807 entradas no manifesto anterior; sem re-hash da árvore compilada, selo ou build reais. |
| [Host](release-0.8.0-native-build.json) | Build do main exit 0, com bridge/Rust/self-test. Host 2111488 bytes, SHA-256 `11a6f2ce0b3c666b842907dc3e4fa5ceb5faeb6ded17cc483c80e8ccb0e6181b`. Não inicia motor, valida o editor ou importa sessões. |
| [Selo real](release-0.8.0-source-seal.json) e [build do motor](release-0.8.0-engine-build.json) | `080-stable-candidate-1`, dry-run/apply/check-only aprovados, check com `planned_writes: []`, 236 históricos preservados. Motor `20261212-111422-699f40`, 310000128 bytes; manifesto próprio vincula 1830 fontes e 2983 assets. Build não executou produto ou testes e não é aceite integral. |
| [Chave compilada](release-0.8.0-compiled-provider-key.json) | 50/50 com nove gerações SSE locais e três provedores sintéticos; protocolo, headers, modelo, reasoning, JSONC e Auto JB OFF conferidos. Wrapper carregou o catálogo global antes da geração. Sem credencial pessoal ou inferência externa; descoberta automática e precedência conflitante não foram exercitadas. |
| [Produto final](release-0.8.0-compiled-product-final.json) | 105/105, navegador 12/12 e seis GETs de assets vinculados ao manifesto, sem perfil pessoal ou inferência externa. Wrapper observa GETs passivos legados sem reparar headers ou respostas. Dois registros de console preservados; não declara console limpo. O agregado anterior 101/103 permanece falha histórica. |
| [Painéis compilados](release-0.8.0-compiled-panels.json) | 33 checks distintos: os 24 gates do runner já incluem 12 de chave; nove de importação completam 33. 208 GETs/207 assets, zero divergências de hash e quatro capturas privadas revistas. POSTs reais de troca/restauração/importação sintética, sem reparar headers de gerenciamento. Os 13 contratos da guarda são prova separada sem motor. |
| [Gateway compilado](release-0.8.0-compiled-gateway.json) | 56 contratos base e 54 de protocolos no motor exato, com fixtures locais, sem inferência remota. |
| [Migração compilada candidata 2](release-0.8.0-migration-runtime-candidate-2.json) | 22/22, incluindo 17 checks do harness e cinco do handoff, com três requisições SSE locais. Ordem/IDs/keepID/pais, histórico anterior completo na continuação e idempotência após continuar passaram. `skill(report)` foi negada por permissão antes de carregar conteúdo; nenhum conteúdo histórico executou. Perfil descartável, sem origem ou perfil pessoal. |
| [Setup GUI](release-0.8.0-setup-ui.json) | 13/13 na interface real do setup, sem instalação nessa prova. Setup `f3a0e217…`, 355031552 bytes; payload incorporado `293c9ac2…`, 353228405 bytes. |
| [Instalação/reinstalação](release-0.8.0-installation.json) | Duas fases reais concluídas em 100%, 39 arquivos por fase. Vinte configurações, dois DB/WAL e um JSONC original preservados por fase; registro/PATH/atalhos/scripts conferidos. Roots exit 0; reinstalação exigiu cleanup forçado do Job próprio. Sem modelo. |
| [UI instalada](release-0.8.0-installed-ui.json) | 11/11, quatro fingerprints do perfil iguais e 187 assets verificados, sem modelo, escrita de configurações pelo harness ou erros de página/console observados. Sem captura adicional de aparência do browser. Cleanup forçado do Job próprio, root parado/árvore encerrada, espera 0 e exit 1. |
| [Revisão visual instalada](release-0.8.0-installed-visual-review.json) | Quatro capturas privadas revistas pelo main, sem blocker ou achado maior nesses recortes. Não cobre todas as telas ou inferência. Nomes locais longos continuam truncados no menu Auto JB, sem publicação desses nomes. |
| [Relay no motor](release-0.8.0-codex-relay-engine.json) | Pedido sintético `claude-opus-5-5`, um upstream HTTP 200/SSE em 16,164 s, `stop`/`[DONE]`, por forwarder loopback restrito a um pedido, sem retry/fallback ou redirect. Não é teste do relay na UI instalada nem atestado do modelo físico remoto. |
| Relay instalado: [primeira](release-0.8.0-codex-relay-installed.json), [segunda](release-0.8.0-codex-relay-installed-verified.json), [terceira](release-0.8.0-codex-relay-installed-sse.json) e [quarta](release-0.8.0-codex-relay-installed-identity.json) | Quatro HTTP 502 sem texto em 13,884 s, 18,13 s, 22,616 s e 31,553 s. Um POST do produto por ensaio; contagem upstream/retries desconhecida. Configuração, opções, chaves, JSONC e sessões preservados. A amostra sintética do motor não reclassifica essas falhas. |
| [Aceite local](release-0.8.0-acceptance.json) | 18/18 gates do main; status `scoped_local_release_accepted`, com motor/host, manifesto, setup/payload e provas locais exatos. Mantém as falhas do relay instalado e os limites legados; publicação requer recibo remoto separado. |
| [Delivery-only](release-0.8.0-delivery-local.json) | Dry-run/apply/check-only PASS; 1830 fontes, 2983 assets e 236 históricos conferidos. Check-only sem writes; inputs compilados e arquivos source/assets intactos. |
| [Seleção pública](release-0.8.0-public-selection.json) | 13161 arquivos, zero findings na verificação direcionada de chave e caminhos privados. O escopo não é detector universal de segredos. |
| [Importação real](release-0.8.0-history-import.json) | 8/8 conversas e 5452 mensagens copiadas/verificadas, oito cópias novas, nenhuma cópia parcial desconhecida ou commit sem verificação; backup e idempotência aprovados. Originais/configurações/credenciais/permissões/sessões anteriores preservados. Sem pedido de modelo ou replay histórico; títulos, IDs, corpos, DBs e credenciais ficam privados. |
| [Autoria do teste aplicada](release-0.8.0-provider-key-test-authorship.json) | Main completou quatro campos de uma única linha `manualAdaptations` para teste não compilado, com autoria exata `5abdc35a…`, preimage canônica e 4813 inputs/236 históricos preservados. Sem alteração do teste, motor, manifesto ou guard global; não exige recompilar. |

O `delivery-local` registra a conferência anterior. O `delivery-final` posterior
incorporou os textos congelados antes da publicação, com 4813 inputs/236
históricos intactos e check-only sem writes. Ambos permanecem históricos.

Os recibos anteriores mantêm os resultados e hashes da época. No perfil da conexão, o main
testou temporariamente `Accept: text/event-stream` e depois
`Accept-Encoding: identity`; nenhum resolveu o HTTP 502. Ambos foram revertidos
e a configuração original restaurada ao SHA-256
`71d1a3be4c86a618cee4b8400f8300f8c4503d6626e80fe2c10f0b580e9cc4a9`.
Essa restauração foi informada pelo main; o auxiliar documental não abriu o
perfil. Configuração/opções/chaves/JSONC/sessões ficaram preservados.

Contagens de suítes diferentes não são somadas a reexecuções. O freeze privado UI `acfcf591…`
identificava a revisão anterior de 24 checks. Seis arquivos UI/harness mudaram
durante o fechamento pré-build; os 24 não foram reatribuídos. O recibo público
`release-0.8.0-ui-source.json` identifica a revisão posterior de 28/28 após
quatro correções. Os 21/94 Bun repetidos também não são somados como testes novos.

O agregado compilado de produto anterior conserva falha 101/103, incluindo
`compiled_key_management_auth_is_original_utf8` e `compiled_panels_passed`.
O produto final tem recibo próprio 105/105. O wrapper separa os GETs passivos
legados das asserções de autenticação dos novos painéis, sem corrigir headers
ou respostas. O PASS posterior não reclassifica a tentativa anterior.
A primeira chave compilada falhou HTTP 404, sem geração aceita; o carregamento
explícito do catálogo pelo wrapper permitiu os 50/50 posteriores.

Limites legados conhecidos: GET `/_larpcode/studio/state` não acrescenta
Authorization e recebeu 401 real. GET `/_larpcode/warp-status` emitiu Basic
Latin-1 com senha acentuada e recebeu 401 no QA dos painéis; no produto final,
com outro pareamento sintético, recebeu 200. Esses GETs passivos seguem sem
reparo e ficam fora apenas da asserção específica dos novos painéis. Chave,
editor, UI-state e migração mantêm checks dos headers originais UTF-8.
Emoji/CJK não têm aprovação ponta a ponta nessa prova. Os 24 registros de
console das páginas de painéis e os dois do produto final continuam registrados;
POSTs opcionais bloqueados não têm funcionamento aprovado por esse QA.

## Troca e restauração de chave

GET `/_cathorizon/provider-proxy/provider/key?id=<id>` retorna somente indicadores
como `apiKeyPresent`, `keyOverridden`, `canRestore` e `keyPoolConfigured`.
POST recebe `{id,apiKey}` ou `{id,restore:true}`; exige autenticação e origem
local compatível. Não regrava JSONC, endpoint, modelos ou opções. Chave vazia,
referências `{env:...}`/`{file:...}` e campos extras são recusados; o limite
da chave literal é de 8192 bytes UTF-8.

O painel **Alterar chave** exige **Substituir chave**, valor novo e **Salvar chave**.
A chave atual fica oculta e nunca é preenchida. Restauração exige confirmação
própria; pool múltiplo retorna 409 `key_pool_configured` e permanece no fluxo
avançado. O atalho não muda quais provedores pertencem ao gateway ou Infinite.

O contrato legado GET/POST `/_larpcode/custom-providers` passou a omitir
`apiKey`, `apiKeys`, valores de headers e `configPath`. O formulário completo
vazio omite chave/pool e headers desconhecidos; o backend conserva os valores.
A limpeza vazia explícita existente na API legada não é o mesmo que omitir um
campo na UI nova. Uma falha parcial de gravação/sincronização continua erro;
não representa rollback garantido. O recibo original da chave pontual descreve
o legado anterior; a correção posterior tem prova separada e não o reescreve.

## Cópia de conversas

O painel aceita `{info,messages}` ou `{data:{info,messages}}` nativos. Ele envia
POST `/_cathorizon/session-migration/import` com `source`, `location` e
`transcript:{info,messages}`. Arquivo e requisição completa têm teto de
67108864 bytes/64 MiB. O envelope também conta. Não recebe caminho de DB,
URL remota ou tabela/eventos brutos como origem. A prévia exibe metadados e
contagens sem corpo da transcrição; a gravação exige confirmação.

O core compõe `SessionTransfer.Service.import`, com criação e commit nativos
transacionais. Preserva ordem e conteúdo, remapeia IDs de sessão/mensagens,
`keepID` e vínculos operacionais conhecidos. Pais devem estar copiados antes
das filhas, na mesma instância/destino. Reimportação idêntica reconhece a cópia
mesmo após novo turno/renomeação locais; origem alterada ou outro destino gera
conflito, sem append, sincronização contínua ou sobrescrita.

Permissões, claims, inbox e automações de origem não são ativados. Mensagens
de sistema da origem não ganham autoridade no destino. Trabalho incompleto
é assentado como histórico inerte, sem repetir ferramentas ou restaurar shells.
Snapshots de workspace/fork/revert não são ativados; os avisos registram limites.

Anexos inline com bytes são transportados pelo serviço nativo. URLs externas
sem bytes ficam referências históricas indisponíveis, com aviso, sem download.
`media:` sem bytes é recusado antes da escrita, evitando usar um blob coincidente
do destino. Conteúdo vazio é contado como indisponível. A resposta traz
`counts`/`warnings`, não o histórico. O modo com blobs habilitados não foi
exercitado nesta suíte. Fixtures do limite HTTP usam teto reduzido e não medem
memória, latência ou importação real de 64 MiB. A prévia grande de UI não altera esse limite.

O runtime [candidato 2](release-0.8.0-migration-runtime-candidate-2.json) passou
22/22 no motor exato, por adapter SSE temporário e perfil sintético descartável.
Verificou cópia canônica, histórico completo na continuação, pais/filhas,
permissões removidas, IDs/`keepID`, origem intacta e reimportação idempotente
antes/depois da continuação. A chamada nova `skill(report)` alcançou a negação
canônica de permissão antes de `Skill.files`/`Skill.prepare`: nenhum conteúdo
da skill foi lido ou retornado. As três respostas SSE são locais, sem upstream.
Esse ensaio não cobre teto HTTP de 64 MiB, conflitos de origem modificada ou
corrida de importações; as fixtures de fonte têm escopo separado.

As tentativas anteriores permanecem falhas em
[migration-runtime](release-0.8.0-migration-runtime.json) e
[candidate-1](release-0.8.0-migration-runtime-candidate-1.json). A primeira
fixture recusou a definição de ferramenta antes do SSE/importação; a segunda
exigiu skill no turno de origem sem pedido correspondente. A candidata 2 ajustou
somente o adapter e o pedido sintético de continuação, preservando o harness
congelado. A tentativa pessoal inicial parou na validação offline de JSON,
antes de acesso ao perfil ou criação de cópias; seu resultado permanece falha.
A [execução real posterior](release-0.8.0-history-import.json) concluiu oito
cópias novas verificadas e 5452 mensagens, com idempotência aprovada para a
seleção e backup anterior identificado. Configurações, credenciais, permissões,
JSONC original, sessões anteriores e exportações de origem ficaram intactos.
Não houve pedido de modelo ou replay histórico. Essa execução real tem prova
própria; não é inferida dos ensaios sintéticos e não publica títulos/IDs/corpos.

## Procedência e resultados dos responsáveis

O P2 real permitia alterar recibo `070` e sua linha no inventário editável juntos.
As duas regressões falharam antes do fix; o novo helper exige o pin
`a83786b180857e003030f27e0aeac892806c186f2e1ac9519eb9a4b2d8d94445`
de [release-0.8.0-baseline.json](release-0.8.0-baseline.json), fornecido pelo main
a partir do commit publicado `5207e8c…`. Suas 255 linhas contêm 236 registros
históricos que não podem faltar, ser acrescentados ou ter metadados alterados.
Os 19 compartilhados podem evoluir. As verificações de bytes públicos/locais
e de `previousProductRelease` usam essa âncora independente, sem Git em runtime.
O recibo [anterior de 14 casos](release-0.8.0-provenance-tests.json) fica intacto;
não é aprovação retrospectiva do guard ausente. Origens `5.0.1`/`5.6.0`,
`NOASSERTION`, catálogo selado e exigência de autoria dos bytes exatos permanecem.

O [review factual](release-0.8.0-provider-key-test-metadata-review.json) confirma
que `server/test/cathorizon-provider-key.test.ts` tinha uma linha CURRENT sem
autoria. A recusa de `sync_040_provenance.py:191` veio dessa linha corrente;
não demonstra origem recuperada ou colisão de caminho. Caminho e bytes não
constam do catálogo `5.6.0` nem do inventário/compilado publicado `070`.
O main aplicou a [correção estreita](release-0.8.0-provider-key-test-authorship.json),
SHA-256 `d1d2072fe3c88750595143a633396a3c2e42a0f7dba37b76fbb7e2c481cab0c0`,
via Plan e preimage: somente `origin`, `license`, `licenseFile` e
`authorshipEvidence` desse teste não compilado. O teste `9b761028…` e a autoria
exata `5abdc35a…` conferem; 4813 inputs e 236 históricos ficaram intactos.
Não houve edição de fonte, asset, motor, manifesto ou relaxamento global.

Auxiliar 1 entregou chave e sanitização legada; auxiliar 2, UI/fixtures;
auxiliar 3, migração/fixtures; auxiliar 4 mantém exportação/seleção privadas
e revisão independente, sem conteúdo pessoal nesta documentação. Auxiliar 5
entregou os helpers de procedência, os oito textos e o HTML. Main mantém
inventários, versões, build, QA integrado, instalação, migração pessoal e publicação.
O registro canônico da equipe continua sob propriedade do main.

O freeze publicado conserva as quatro falhas de então. Uma amostra instalada
posterior retornou HTTP 502 em 16,798 s, sem texto, com um POST
do produto; contagem upstream/retries desconhecida. Foram testados juntos
`Accept: text/event-stream`, `Accept-Encoding: identity` e `Connection: close`,
sem resolver. O helper confirmou a reversão exata ao SHA-256 original
`71d1a3be…`, com configuração, credenciais, permissões, JSONC, sessões e as
oito cópias/5452 mensagens preservadas. As amostras instaladas citadas falharam.
Provas: [amostra posterior](release-0.8.0-codex-relay-installed-close.json) e [restauração da configuração](release-0.8.0-codex-relay-installed-close-configuration.json).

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
Provas: [release-0.8.0-cleanup-extra-binaries.json](release-0.8.0-cleanup-extra-binaries.json), [release-0.8.0-cleanup-deferred.json](release-0.8.0-cleanup-deferred.json), [release-0.8.0-public-files-preservation.json](release-0.8.0-public-files-preservation.json).

## Identidades pós-build, freeze documental e limites

Motor V5 `20261212-111422-699f40`, Bun `1.4.4`, 310000128 bytes, SHA-256
`47ca1cdb0390994dabc1556146c859f688bbe7a79adbea65766d7a683d5bf1bc`.
O [manifesto compilado](release-0.8.0-engine-inputs.json), 892613 bytes,
SHA-256 `623341db9cd196ec1742341204ed675ac026133fad9bd900454cc2ac7f84016c`,
vincula 1830 fontes e 2983 assets. O setup/payload instalados são os bytes dos
recibos próprios; a revisão documental não os recompila ou aprova remotamente.

O recibo [release-0.8.0-docs-prebuild.json](release-0.8.0-docs-prebuild.json)
captura historicamente oito textos `080` e `source/packages/v5-web/assets/docs/index.html`,
sem hash de si próprio ou de Source ZIP final. O HTML recebeu badge neutro
`0.8.0` e passos de chave/importação; foi inventariado e compilado pelo main.
O HTML permanece 50269 bytes, SHA-256
`06321a96edae024c46f2dfcdac239fc24545e53b2fb1ce1a1156c59e19f07714`,
com `NOASSERTION`; CSS/JS/ícones não foram editados. O recibo pré-build, seus
subjects históricos e todos os relatórios `070` ficam intactos.
Tag, Source ZIP e assets conservam o freeze pré-publicação `752fb03f…`.
Estes oito textos atualizam a branch com identidade própria no [recibo documental pós-publicação](release-0.8.0-docs-published.json).
Esta revisão não altera o HTML ou os artefatos publicados.

Esta fase usa leitura, hashes, JSON e verificações estáticas de links/estrutura.
Não repete testes de produto, source ou linkchecks históricos. Não executa
produto, navegador, modelo, build, instalação, rede, GitHub ou migração pessoal.
Chaves, títulos, IDs, corpos, DBs e capturas pessoais não são lidos nem publicados.

Fonte selada, motor/manifesto, produto final, painéis, instalação e importação
real têm recibos próprios. A publicação está comprovada no recibo remoto.
Uma resposta sintética do relay no motor não converte HTTP 502 instalado em
sucesso. Health, catálogo, prévia ou fixture não substituem importação pessoal
ou publicação. O aceite local mantém os limites legados e as falhas dos
provedores; não promete paridade integral, quota ilimitada ou disponibilidade universal.
