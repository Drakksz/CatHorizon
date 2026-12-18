# CatHorizon 0.10.4 — entrega Windows x64

A `0.10.4` foi publicada **stable/latest** no commit `808c8725b06cce746b04a8e00c22812444dda7d6`, release `487330001` ([v0.10.4](https://github.com/Drakksz/CatHorizon/releases/tag/v0.10.4)). O [recibo remoto](analysis/release-0.10.4-publication-verification.json) confirma 8/8 anexos baixados e iguais por tamanho/SHA-256, com `release.json` e `SHA256SUMS` idênticos byte a byte. A instalação local em `%LOCALAPPDATA%/Programs/CatHorizon` foi concluída com **39/39 arquivos** do payload idênticos (`CatHorizon 0.10.4+local` e `cathorizon v0.10.4`). Consulte as [notas 0.10.4](analysis/release-0.10.4-release-notes.md), a [validação](analysis/version-0.10.4-validation.md) e o [recibo de instalação](analysis/release-0.10.4-installation.json).

| Item | Identidade conferida |
| --- | --- |
| Setup (`CatHorizon-Setup.exe`) | `355.227.136` bytes; SHA-256 `cfcdb1d2a50004c8ed2ff3eaed99b1d053c5ebb5c54d31ef72e91a79d4f33f21` |
| Payload (`CatHorizon-Payload.zip`) | `353.419.023` bytes; SHA-256 `74e904e0fcc6d6feb2e39524a41f8a7ee1bdbc5419a9e222b3ce219c09dc717a` |
| Source ZIP (`CatHorizon-Source.zip`) | `89.011.171` bytes; SHA-256 `ac964b5e514f3ce1c5c05c407d4534140ff15c7f28273baa779b7b41831bded1` |
| Motor (`opencode.exe`) | `310.260.224` bytes; SHA-256 `a68a9300b30424e17b261b3c7f8354e65a55efa4b6da0b73fcc2d0a618b0ead5` |
| Manifesto compilado | `analysis/release-0.10.4-engine-inputs.json`, `893.193` bytes; SHA-256 `21abaa4b96552a66d6c4d3e1f72d52cc59621355589622cee0b4badcd9388ca8` |

## Histórico — CatHorizon 0.10.3 — entrega Windows x64

A 0.10.3 foi publicada stable/latest no commit 9eba26862c568abfadcb0f7d6362e9e8f725173f, release 487238295. O [recibo remoto](analysis/release-0.10.3-publication-verification.json) confirma nove anexos baixados e iguais por tamanho/SHA-256, com ambos os manifestos idênticos byte a byte. A instalação local foi concluída e verificada. Setup disponível também em Desktop/CatHorizon-0.10.3/CatHorizon-Setup.exe.

Source ZIP final: 88.839.964 bytes, SHA-256 e302de80ed6ae95aff7dd475bc7affebb7f71953659a208d6d0deab0a94c05a1. Os registros do candidato abaixo preservam seu momento anterior à publicação. Esta atualização documental pertence somente à branch; não altera tag, anexos, ZIP ou binários publicados.

## Registro do candidato antes da publicação

A correção de lag elimina o ciclo de reconstrução do cartão de atividade. Auto JB aplica vermelho temporário à interface e deixa gato e cachorro vermelhos, com chifres e expressão má. Desligar restaura a aparência e as preferências. Consulte as [notas 0.10.3](analysis/release-0.10.3-release-notes.md) e a [validação](analysis/version-0.10.3-validation.md).

O motor compilado passou oito cenários; host e wizard foram conferidos separadamente. A [reinstalação local](analysis/release-0.10.3-installation.json) concluiu em 100%, com 39/39 arquivos do payload iguais e host/motor 0.10.3. A distribuição final e a publicação estão pendentes neste registro; o download stable continua 0.10.2 até a confirmação remota.

Setup selecionado: 352.750.080 bytes, SHA-256 7c713260df5b799dea401783860333323bcfe1f1e92f94bb99590da79ae63bc4. Perfil pessoal não foi lido ou submetido a fingerprint nesta entrega. O backup da instalação anterior foi preservado; nenhuma limpeza foi executada.

## Histórico — CatHorizon 0.10.2

A `0.10.2` foi publicada stable/latest e [conferida remotamente](analysis/release-0.10.2-publication-verification.json): 9/9 anexos baixados e iguais por tamanho/SHA-256, com `release.json` e `SHA256SUMS` idênticos byte a byte. A [instalação GUI](analysis/release-0.10.2-installation.json) concluiu em 100%, com 39/39 arquivos do payload iguais em `%LOCALAPPDATA%/Programs/CatHorizon`. Consulte os [resultados e limites](analysis/version-0.10.2-validation.md) e as [notas da versão](analysis/release-0.10.2-release-notes.md).

A [release v0.10.2](https://github.com/Drakksz/CatHorizon/releases/tag/v0.10.2), ID `485731804`, corresponde à tag no commit `61e0983e30ce0735f7ce1d5af1d1ee05102a9d4b`. A conferência terminou em `2026-12-17T02:17:20Z`, ainda 2026-12-16 no horário local.

## Artefatos conferidos

A distribuição validada está em `dist/release-0.10.2`. O Setup entregue em `Desktop/CatHorizon-0.10.2/CatHorizon-Setup.exe` tem os mesmos bytes do anexo conferido. Source ZIP, manifestos e os demais anexos publicados têm identidade final no recibo remoto.

| Item | Identidade conferida |
| --- | --- |
| Setup instalado | `CatHorizon-Setup.exe`, 352.745.472 bytes |
| SHA-256 do Setup | `ff73f6bc4b1f98445ee4d481fabf10a9aaa19c09eb2b0fdf584b3b519cca444a` |
| Source ZIP publicado | `CatHorizon-Source.zip`, 88.469.028 bytes; SHA-256 `f635e34fb7e1941a0fe1cb6f4ddd80622d6a68d4f2ade8d5357945ebeaba9b15` |
| Motor selecionado | 310.228.992 bytes; SHA-256 `0754bfe9053dc050e9c3e4789520112d963c4eb64c80bc812b2fe3ac8c1fa7e0` |
| Manifesto compilado | `analysis/release-0.10.2-engine-inputs.json`, 893.191 bytes; SHA-256 `d63f23d496c0172f1b0a2d328c9d15f929f7eb9bad826bc7dffb02568093d7c5` |
| Inputs registrados | 1.830 fontes e 2.986 assets |

Os assets extraídos desse motor passaram nos 34 casos do Enhancer e nos cinco de recuperação. Os cenários usam API loopback sintética e nenhum modelo remoto. Os resultados adicionais de fonte são 17 testes bridge, 39 Rust, três da máquina de revisão e 17 contratos de procedência. O QA nativo final também passou com host, motor e WebView2 isolados: saída natural por X/Alt+F4 e restauração de rascunho, estado e maximização. A validação detalha os limites dessas observações.

## Publicação e instalação conferidas

A conferência da distribuição passou com Python 3.13; o repack documental pré-publicação foi concluído. O [recibo remoto](analysis/release-0.10.2-publication-verification.json) registra `success=true`, `draft=false`, `prerelease=false` e `is_latest=true`. A instalação possui [recibo próprio](analysis/release-0.10.2-installation.json); não precisa ser repetida para atualizar estes textos.

### Conferir o download

Execute `Get-FileHash .\CatHorizon-Setup.exe -Algorithm SHA256` na pasta baixada e compare com `SHA256SUMS` antes de abrir o instalador. Conclua as tarefas e guarde os rascunhos importantes antes de atualizar.

Na 0.10.2, X e Alt+F4 pedem confirmação, salvam e saem; minimizar mantém as tarefas em execução. Exit no menu do ícone da barra de tarefas e Ctrl+Shift+Q usam a mesma confirmação. O QA nativo aprovado usa perfil descartável; gestos físicos do Explorer não foram comprovados. Prova do wizard, instalação real e publicação remota recebem evidências separadas.

Estes textos e recibos posteriores atualizam somente a branch. Tag, Source ZIP, notas e anexos publicados preservam o freeze da release; não serão reempacotados para incorporar este relato. Manifesto compilado, selos, binários e o histórico da 0.10.1 permanecem intactos.

## CatHorizon 0.8.2 — tamanho do chat e estabilidade geral

A `0.8.2` foi publicada stable/latest, tag `v0.8.2`, commit `55b131339a6ba867a1d7bf7798a4ae0312181989`, com 21 assets conferidos no [recibo remoto](analysis/release-0.8.2-publication-verification.json). Estes textos atualizam a branch; tag, Source ZIP e assets preservam o freeze pré-publicação.

Pacote validado para Windows x64 (`dist/release-0.8.2`): motor V5 `8589305d…` (`1830` fontes/`2983` assets, manifesto `e5c9cc69…`), host nativo `0.8.2+local` (`afdcabc4…`, 10 bridge + 31 Rust + `--self-test`), QA compilado **15/15** chat UI + **6/6** modal de provedores + **11/11** contratos CLI/HTTP e wizard WebView2 **13/13** sem instalar (`Setup` `ab90269b…`, `Payload` `a97b788f…`). Consulte [validação](analysis/version-0.8.2-validation.md) e [notas](analysis/release-0.8.2-release-notes.md). A instalação local atual permanece na `0.8.1` até atualização explícita.

## CatHorizon 0.8.1 — correção do formulário de provedores

A `0.8.1` foi publicada stable/latest, tag `v0.8.1`, commit `8176a4a12ffc2480d81df29c5d83625c2fef37d0`, com 23 assets conferidos no [recibo remoto](analysis/release-0.8.1-publication-verification.json). A instalação local também foi validada. Estes textos atualizam a branch; tag, Source ZIP e assets preservam o freeze pré-publicação.

A correção libera rolagem no formulário e acesso à seção **Modelos** em janelas
pequenas. QA fonte: seis cenários de adicionar/editar aprovados, com capturas e
catálogo de fixture local; sem alteração do perfil instalado ou chamada upstream.
Os artefatos e a publicação `0.8.1` recebem identidades próprias em
[validação](analysis/version-0.8.1-validation.md).
O motor corrigido passou nos mesmos seis cenários com seus assets exatos;
o setup passou 13/13 sem instalar. Os 39 arquivos do payload e sua incorporação
exata ao setup foram conferidos. Instalação e reinstalação concluíram em 100%,
39 arquivos cada, com configurações e bancos de conversas preservados.
A UI instalada passou 11/11; publicação remota tem recibo independente.

## Baseline 0.8.0 — publicação e documentação da branch

A atualização facilita editar chaves e copiar conversas OpenCode para
continuar no CatHorizon. Motor, produto 105/105, instalação/reinstalação e
importação real têm recibos próprios; aceite local 18/18 gates.
A `0.8.0` foi publicada stable/latest em 2026-12-12, tag `v0.8.0`,
commit `324c1786c8958d7f4034fdd6d03538a8a36df634`, com 39 assets e Desktop
39/39 conferidos no [recibo de publicação](analysis/release-0.8.0-publication-verification.json).

Contratos disponíveis em fonte: **Alterar chave**, com substituição e restauração
confirmadas, sem regravar endpoint/modelos/protocolo/JSONC; importação de JSON
nativo com prévia, confirmação e teto de 64 MiB para arquivo e requisição completa.
A cópia remapeia IDs e referências, preserva ordem e reconhece reimportação
idêntica. Permissões/automação não são ativadas e ferramentas antigas não executam.
Anexos sem bytes têm avisos ou exigem exportação portátil, sem download implícito.

Provas próprias, sem somar reexecuções:

- Chave pontual: 23 testes/210 asserções, quatro roots/grafo 1109 sem diagnósticos.
- Editor legado sanitizado: 8/275 e três roots/grafo 1121 sem diagnósticos,
  em recibo posterior separado. Campos omitidos preservam valores internos.
- UI: 28/28 checks de fixture e prévia JSON grande sintética, sem upload dessa amostra;
  a revisão anterior de 24 checks permanece histórica, sem soma das rodadas.
- Migração: 21/94, quatro roots/grafo 1106 sem diagnósticos; contexto/novo turno
  exercitados sem modelo, ferramenta ou histórico pessoal.
- Procedência: 16 casos, incluindo os 14 anteriores e duas regressões do P2
  corrigido com baseline independente. Não foi aplicado selo real por essa prova.

O host `0.8.0` foi compilado pelo main: 2111488 bytes, SHA-256
`11a6f2ce0b3c666b842907dc3e4fa5ceb5faeb6ded17cc483c80e8ccb0e6181b`,
em `analysis/release-0.8.0-native-build.json`. A prova do host não inicia o motor.
Separadamente, o selo `080-stable-candidate-1` passou em dry-run/apply/check-only,
com `planned_writes: []` no check e 236 registros históricos preservados.

O motor V5 `20261212-111422-699f40`, Bun `1.4.4`, tem 310000128 bytes, SHA-256
`47ca1cdb0390994dabc1556146c859f688bbe7a79adbea65766d7a683d5bf1bc`.
O [manifesto compilado](analysis/release-0.8.0-engine-inputs.json), SHA-256
`623341db9cd196ec1742341204ed675ac026133fad9bd900454cc2ac7f84016c`,
vincula 1830 fontes e 2983 assets. O [build](analysis/release-0.8.0-engine-build.json)
e o [selo](analysis/release-0.8.0-source-seal.json) têm recibos separados.

- [Chave compilada](analysis/release-0.8.0-compiled-provider-key.json): 50/50,
  nove gerações SSE locais sintéticas e nenhuma inferência externa. O wrapper
  carregou o catálogo global antes de gerar; a tentativa anterior HTTP 404 permanece falha.
- [Gateway](analysis/release-0.8.0-compiled-gateway.json): 56+54 no motor exato,
  com fixtures locais e sem inferência remota.
- [Setup GUI](analysis/release-0.8.0-setup-ui.json): 13/13, sem instalar nessa prova.
  Setup de 355031552 bytes, SHA-256
  `f3a0e217ae4806056b35990d13dc1501294bc378b934d4a54f669243d4ac6982`;
  payload de 353228405 bytes, SHA-256
  `293c9ac284505a6b1050651f0abef7bc06eead3311f59736db2334e4213c1094`.
- [Instalação e reinstalação](analysis/release-0.8.0-installation.json): 100%
  e 39 arquivos por fase, com 20 configurações, dois DB/WAL e um JSONC original
  preservados por fase, registro/PATH/atalhos/scripts conferidos. Roots saíram
  em 0; a reinstalação exigiu cleanup forçado somente no Job próprio.
- [UI instalada](analysis/release-0.8.0-installed-ui.json): 11/11, quatro
  fingerprints do perfil iguais e 187 assets conferidos, sem modelo ou escrita
  de configurações pelo harness. A captura adicional de aparência do browser
  não foi executada. Cleanup forçado do Job próprio: root parado/árvore encerrada,
  espera 0 e exit 1. A [revisão visual](analysis/release-0.8.0-installed-visual-review.json)
  examinou quatro capturas privadas, sem blocker ou achado maior nesses recortes.
- [Relay no motor](analysis/release-0.8.0-codex-relay-engine.json): pedido
  sintético `claude-opus-5-5` por forwarder loopback restrito a um pedido;
  HTTP 200/SSE, 16,164 s, `stop`/`[DONE]`, sem retry/fallback. Não atesta o
  modelo físico remoto nem a UI instalada do relay.

O [produto final](analysis/release-0.8.0-compiled-product-final.json) passou
105/105, com 12 checks reais de navegador, no motor e manifesto exatos.
O agregado anterior 101/103 permanece falha histórica.
[Painéis compilados](analysis/release-0.8.0-compiled-panels.json) passaram
33 checks distintos, incluindo 12 de chave e nove de importação; 208 GETs/207
assets sem divergência de hash e quatro capturas privadas revistas.
Studio sem Authorization e WARP Basic Latin-1 receberam 401 reais; o wrapper
observa esses GETs passivos legados sem reparar headers. O recibo não declara
console limpo ou aprovação dos demais caminhos legados/bloqueados. A
sincronização `delivery-only` passou dry-run/apply/check-only, verificando
1830 fontes, 2983 assets e 236 históricos; check-only não tinha writes e os
inputs compilados ficaram intactos. A seleção pública verificou 13161 arquivos,
zero findings no scan direcionado de chave/caminhos proibidos; não é detector
universal de segredos. O `delivery-final` posterior incorporou o freeze
documental antes da publicação, com check-only sem writes, 4813 inputs e
236 históricos intactos. Esta revisão posterior atualiza somente a branch. A
[migração compilada candidata 2](analysis/release-0.8.0-migration-runtime-candidate-2.json)
passou 22/22 e três SSE locais: histórico completo na continuação, ordem,
IDs/`keepID`/pais e idempotência; a nova `skill(report)` foi negada antes de
carregar conteúdo. A [primeira tentativa](analysis/release-0.8.0-migration-runtime.json)
e a candidata 1 continuam falhas de fixture preservadas.
Os 21/94 Bun repetidos continuam prova de fonte, sem somar a reexecução.
A [importação real](analysis/release-0.8.0-history-import.json) concluiu
8/8 conversas e 5452 mensagens copiadas e verificadas, com backup presente e
idempotência aprovada. Originais/configurações/credenciais/permissões/sessões
anteriores ficaram preservados; não foi solicitado modelo ou replay histórico.
A tentativa inicial offline falha conserva seu resultado. No freeze, quatro tentativas de
relay instalado estão nos recibos [primeiro](analysis/release-0.8.0-codex-relay-installed.json),
[segundo](analysis/release-0.8.0-codex-relay-installed-verified.json),
[terceiro](analysis/release-0.8.0-codex-relay-installed-sse.json) e
[quarto](analysis/release-0.8.0-codex-relay-installed-identity.json): HTTP 502
sem texto em 13,884 s, 18,13 s, 22,616 s e 31,553 s. Testes temporários no
perfil da conexão com `Accept: text/event-stream` e `Accept-Encoding: identity`
falharam e foram revertidos; configuração original restaurada, hash
`71d1a3be4c86a618cee4b8400f8300f8c4503d6626e80fe2c10f0b580e9cc4a9`. Um POST
por tentativa; upstream/retries não instrumentados. A amostra HTTP 200 do motor
não reclassifica essas falhas.
A publicação foi comprovada pelo recibo remoto; as quatro falhas do relay
instalado mantêm seus resultados e limites.

O [review de metadados](analysis/release-0.8.0-provider-key-test-metadata-review.json)
confirma a linha CURRENT sem autoria de um teste fora do compilado. Não há
match de caminho/bytes na referência `5.6.0` ou registro no baseline `070`.
O main aplicou a [correção estreita](analysis/release-0.8.0-provider-key-test-authorship.json)
via Plan/preimage, só quatro campos dessa linha, preservando 4813 inputs e 236
históricos. A recusa genérica `sync_040` não prova colisão. O teste, o motor e o
manifesto não mudaram; os helpers congelados e guards globais foram preservados.

Os seis textos gerais, validação/notas novas e o HTML dos Docs têm suas
identidades históricas em `analysis/release-0.8.0-docs-prebuild.json`, intacto.
O HTML permanece congelado no motor, com `NOASSERTION`; CSS/JS/ícones intactos.
Tag, Source ZIP e assets conservam o freeze pré-publicação `752fb03f…`.
Estes oito textos atualizam a branch com identidade própria no [recibo documental pós-publicação](analysis/release-0.8.0-docs-published.json).
A recuperação da primeira tentativa preserva `ValueError: Expected release unavailable`,
zero uploads e retomada no mesmo plano/commit/draft `479623517`, sem
sobrescrever tag ou assets; não atribui causa à falha inicial.

Os mesmos cinco auxiliares têm escopos em `analysis/release-0.8.0-team.json`.
Main mantém selo/inventários, build serial, QA integrado, instalação,
migração pessoal e publicação. Dados privados não integram esta entrega documental.
Estado e limites em [validação 0.8.0](analysis/version-0.8.0-validation.md) e
[notas da rodada](analysis/release-0.8.0-release-notes.md).

O freeze publicado conserva as quatro falhas de então. Uma amostra instalada
posterior retornou HTTP 502 em 16,798 s, sem texto, com um POST
do produto; contagem upstream/retries desconhecida. Foram testados juntos
`Accept: text/event-stream`, `Accept-Encoding: identity` e `Connection: close`,
sem resolver. O helper confirmou a reversão exata ao SHA-256 original
`71d1a3be…`, com configuração, credenciais, permissões, JSONC, sessões e as
oito cópias/5452 mensagens preservadas. As amostras instaladas citadas falharam.
Provas: [amostra posterior](analysis/release-0.8.0-codex-relay-installed-close.json) e [restauração da configuração](analysis/release-0.8.0-codex-relay-installed-close-configuration.json).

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
Provas: [release-0.8.0-cleanup-extra-binaries.json](analysis/release-0.8.0-cleanup-extra-binaries.json), [release-0.8.0-cleanup-deferred.json](analysis/release-0.8.0-cleanup-deferred.json), [release-0.8.0-public-files-preservation.json](analysis/release-0.8.0-public-files-preservation.json).

## Baseline histórico publicado 0.7.0

O baseline histórico `v0.7.0` permanece preservado com 31 assets, tag no commit
`d352f0c4ef403b308da75855d0fd2e1b91a828a3` e branch documental `5207e8c…`.
As seções abaixo descrevem essa entrega e sua limpeza histórica, sem atribuir
à `0.8.0` seus testes, artefatos ou resultados pessoais. Os recibos e textos
`0.7.0` em `analysis/`, tag, ZIP e assets são preservados.

A minor `0.7.0` incorpora diferenças da referência `5.6.0` sobre o baseline
publicado `0.6.0`. O [plano de referência](analysis/release-0.7.0-reference-plan.json)
vincula as identidades das duas recuperações, 35 famílias, 14 registros novos
de rotas e os JS originais/derivados consultados. Os 15 arquivos selecionados
na conferência dirigida atual coincidem com o manifesto selado da `5.6.0`.
Isso comprova identidade dos inputs consultados, não equivalência de runtime.

As comparações iniciais e suas implementações estão discriminadas nos relatórios
`analysis/release-0.7.0-provider-delta.json`, `release-0.7.0-ui-delta.json`,
`release-0.7.0-integration-delta.json` e `release-0.7.0-feature-coverage.json`.
A equipe usa os mesmos cinco auxiliares, sem subdelegação, conforme
`analysis/release-0.7.0-team.json`. Cada implementação e teste mantém seu próprio
escopo; os resultados compilados e instalados têm recibos próprios abaixo.

## Artefatos e provas locais 0.7.0

Motor V5 `20261211-193904-153b53`, Bun `1.4.4`, selo
`070-stable-candidate-1`, `check-only []`. O manifesto compilado vincula 1828
fontes e 2979 assets; o selo preserva 184 inputs históricos.

| Artefato publicado ou componente validado antes da limpeza | Bytes | SHA-256 |
| --- | ---: | --- |
| Motor `cathorizon.exe` | 309900800 | `c37c655f33f010b69e11da232ffa6db396aa4011ccb26c7f3d84dd2d3ed65537` |
| Host `CatHorizon.exe` | 2111488 | `82579a879cb0f8dd5cfc83b7f7ca97231546dc0da2f103f34acb43363b2c898d` |
| `analysis/release-0.7.0-engine-inputs.json` | 891453 | `8f4983d5f685c9b73cff4b4b4fef5ff371ac02819bc508b45ed48f82b046dc09` |
| `CatHorizon-Setup.exe` | 354965504 | `4038600c08de8d47698a7c597388dd4e00e13e4eea7fb698229a777c89459b6f` |
| `CatHorizon-Payload.zip`, 39 arquivos | 353162776 | `5c211ddaeb1981d1bcbc8dd1fb922ce3901ca5d061faed66fbe4c5e4a381a36c` |

No motor exato, `release-0.7.0-compiled-product-final.json` registra 103/103,
mais dez checks de navegador e 16 GETs de assets conferidos contra o manifesto.
Sessões passaram 15/15 e gateway 56+54, com perfis descartáveis e fixtures locais.
Três PNGs de Web Models, integrações e Docs foram revistos sem achados P2 em
`release-0.7.0-compiled-visual-review.json`. O canvas estava indisponível na
rota passiva; seus 16 contratos continuam exclusivamente como prova de fonte.

`release-0.7.0-configured-inference.json` registra Xingchi
`xingchi/gpt-6.1-sol`, 18/18 no motor exato: um prompt, um HTTP 200 Responses
SSE e 8,488 s, sem fallback, retry ou rotação. O JSONC somente leitura ficou
intacto; perfil/DB temporários foram removidos. Não foi usado o app instalado;
a amostra não atesta o modelo físico atrás do proxy ou outros provedores.

O setup acima passou 13/13 em GUI sem instalar, em
`release-0.7.0-setup-ui.json`. A prova real separada
`release-0.7.0-installation.json` confirma instalação e reinstalação em 100%,
39/39 arquivos cada, HKCU/PATH/atalhos e scripts instalados conferidos. Após
cada fase, 18 configurações, dois arquivos DB/WAL e um JSONC original mantiveram
os bytes da baseline protegida; os backups também coincidiram. O instalador
raiz saiu com código 0; o cleanup forçado ficou restrito ao Job próprio, sem
encerrar processos alheios. SHM volátil não integra a prova de DB/WAL.
`analysis/release-0.7.0-installed-ui-accepted.json` passou
`passed_read_only_ui`, 11/11, incluindo gato/cachorro desenhados em canvases
60×55. Quatro fingerprints do perfil ficaram iguais. O browser teve quatro
checkpoints iguais, com quatro defaults seguros antes ausentes adicionados e
selados antes da primeira interação; valores existentes, inclusive OFF,
mantiveram-se exatos. `migration_suppressed:1` registra espelhamento inicial
suprimido somente no QA, sem escrita no backend, distinto de no-op
(`noop_preference_sync_suppressed:0`). POST real está nos 103 contratos em
perfil temporário. O cleanup forçou o Job próprio após `WM_CLOSE`: root
parado, árvore vazia, `root_wait_result:0` (`WAIT_OBJECT_0`) e root exit 1;
não foi saída natural. As capturas instaladas permanecem privadas.

`analysis/release-0.7.0-acceptance.json` registra 18/18 gates locais aprovados
pelo main, vinculando versão `0.7.0`, setup/payload, motor e manifesto
compilado exatos à instalação e à UI. O manifesto do pacote instalado tem
SHA-256 `f2f9804da9468d0b397b1c3784b6835ed395848eafd4e64c17e595a88957e8eb`,
distinto do manifesto compilado `8f4983d5…`. A equipe registra
`published_stable_latest_and_identified_cleanup_completed`. O aceite local
não confirma upload por si: a prova remota está no recibo de publicação separado.

A primeira tentativa em `analysis/release-0.7.0-installed-ui.json` permanece
falha agregada: 11/11 funcionais e quatro checkpoints de perfil iguais, mas
três primeiros espelhamentos `ui-state` bloqueados e cleanup com árvore vazia,
`root_stopped:false`. Os ajustes posteriores alteraram somente o harness,
sem editar/recompilar motor ou gravar preferências reais.
`analysis/release-0.7.0-installed-visual-review.json` registra quatro hashes de
capturas conferidos e nenhum P2 no recorte. Não comprova OFF global ou handoff
executado e não altera o resultado agregado da primeira UI instalada.
A segunda `analysis/release-0.7.0-installed-ui-final.json` também falhou:
zero checks/capturas, guard da baseline do browser recusando inicialização de
chaves antes ausentes. Três checkpoints do perfil foram iguais, sem escrita
de preferências na API. Cleanup confirmou root parado/Job vazio, espera 0 e
root exit 1 por encerramento forçado próprio. A terceira,
`analysis/release-0.7.0-installed-ui-verified.json`, também conserva falha,
zero checks e apenas quatro adições de chaves antes nulas, sem mudança de
frame/origem/geração. O guard final tem recibo próprio
`analysis/release-0.7.0-installed-ui-theme-guard.json`: 30 selftests e 78 caches
gerados, sem somar as contagens. A whitelist omitia o ID `larpcode-ink`;
CSS Ink já passava, e `color-mix` era contraexemplo independente. O resultado
aceito posterior não reclassifica nenhuma dessas três falhas.

## Publicação stable/latest 0.7.0

Conferida em 2026-12-11T23:47:30.074019+00:00: tag `v0.7.0`, commit
`d352f0c4ef403b308da75855d0fd2e1b91a828a3`, 31 assets. O
[recibo público](analysis/release-0.7.0-publication-verification.json) tem
SHA-256 `2a1e1ff45b161fb9fc503767f1c4c6461dd2a62734040a04e4d88bffc6a6d544`,
igual às cópias canônica e Desktop conferidas antes da limpeza. Desktop
passou 31/31; `release.json` e `SHA256SUMS` baixados coincidiram byte a byte.
O Source ZIP publicado tem 85632756 bytes; o snapshot tinha 13082 arquivos
conferidos. Identidades finais permanecem nos manifestos externos e no recibo.

A primeira falha `ValueError: Expected release unavailable` ocorreu após
criar o draft, antes do primeiro upload. O main retomou o mesmo plano, commit
e draft `478991412`; [publication-recovery](analysis/release-0.7.0-publication-recovery.json)
preserva o resultado falho e os zero uploads. O sucesso posterior não apaga
a falha ou demonstra sua causa. Tag, ZIP e 31 assets mantêm o freeze
pré-publicação `9cb2b7…`; estes textos posteriores da branch não os substituem.

## Limpeza concluída e fontes preservadas

O [recibo final](analysis/release-0.7.0-cleanup-final-total.json), SHA-256
`7c2b9d28688af6447829511c0ac5cb94653997b0e8436d37443c8bd8f687459f`,
conclui nove escopos disjuntos: 118546 arquivos e **18.812.233.766 bytes
lógicos (18,812233766 GB; cerca de 17,520 GiB)**, além de 5869 junctions.
Os 124 limites de caminhos não se sobrepõem. A decomposição efetiva é:

| Seleção concluída | Bytes lógicos removidos |
| --- | ---: |
| Quatro escopos base: builds/releases, backups, Desktop antigo e targets Rust | 9284419989 |
| Dois setups QA | 709733888 |
| Dois ZIPs staged `0.6.0` | 437840852 |
| Dependências de fonte, 32 roots/109427 arquivos | 2048747647 |
| Outputs finais locais, 1384 arquivos | 3637000749 |
| Sobras identificadas, 69/69 arquivos | 2694490641 |

O subtotal base contém quatro dos nove escopos; não se soma de novo seus
recibos individuais. Os 69 itens finais são 43 cópias PE, um arquivo Bun e
25 `.pyc`, com documentos e pastas preservados. Os outputs finais incluem
build/distribuição `0.7.0`, três pacotes Desktop, três staged e host local
gerado. `dist/` não conserva release/build e `source/.cathorizon-build/`
conserva somente `smoke-source.ps1`, código mantido intencionalmente.
Instalador/payload estão disponíveis na release online `v0.7.0`.

Documentos e manifestos foram arquivados antes das exclusões, inclusive em
`analysis/build-output-history/release-0.7.0-final-local-outputs/`, evidência
local preservada. Esse arquivo aninhado não é exportado recursivamente;
o [recibo público raiz](analysis/release-0.7.0-cleanup-final-local-outputs.json)
identifica a operação. A
[preservação final](analysis/release-0.7.0-cleanup-preservation.json) passou
seis checks: 12516 inputs de fonte/entrega, 40 arquivos instalados, perfil e
JSONC original. Os 12516 incluem seis dos oito textos; os dois em `analysis/`
têm freeze documental próprio. O fingerprint estendido `0.7.0` contempla 27
configurações e um DB lógico: `5172622b…`, igual ao recibo UI aceito `84e8690c…`
anterior a todas as limpezas e à captura anterior às últimas exclusões. A
baseline inicial mais estreita `0.5.0` foi corrigida por esse cruzamento.

SOURCE editável `CatHorizon/source`, `native/`, `tools/`, `assets/`,
`source/bun.lock`, patches, snapshot publicável, instalação/perfil, originais
e evidências ficaram intactos. As contagens da preservação não substituem
as 18 configurações/dois DB da prova de instalação. Hardlinks podem continuar
compartilhados fora da seleção; a soma lógica não mede espaço físico liberado,
não equivale à limpeza de todo o PC e não soma os 20.866.090.063 bytes históricos
da `0.6.0`.

Para evoluir o código preservado, reinstale dependências pelo lock/patches
com Bun `1.4.4`, sem scripts. `build_source.ps1` exige `node_modules` e o
empacotador usa dependências instaladas ou de payload verificado e saída
livre. Uma atualização futura exige nova versão/SemVer, selo, build e recibos;
não sobrescreva o manifesto `0.7.0` nem reaplique selo completo sobre o produto
congelado. A SOURCE editável não promete reprodução determinística de `c37c655f…`.

## Provas de fonte e histórico da preparação

Provas disponíveis nesta preparação: Web Models revisão 2, 26 testes/138
asserções e tipos de oito arquivos/grafo 1.101 sem diagnósticos; UI, 26 checks
novos e 15 regressões com navegador/bridge de fixture, preservados no freeze
anterior ao bootstrap; seis cenários novos de hidratação antes da montagem
passaram sem repetir aquelas suítes. Estado/wallpaper,
32/145; clientes corrigidos, 43/260 e typecheck dos quatro arquivos sem
diagnósticos; wrappers QA, 44 selftests. Não somar as contagens às rodadas
anteriores. O recibo Web Models revisão 2 substitui 25/131 e inclui rejeição
de corpo chunked acima de 8192 bytes antes do dispatch.

`analysis/release-0.7.0-coordinator-source-checks-final.json` registra PC fonte
8/86, WPF próprio 10 checks e grafo direcionado 1.094 sem diagnósticos, além
de 16 checks do canvas por facades. As três correções da revisão independente
tratam truncamento UIA, área zero do canvas e atualização estática em movimento
reduzido; o relatório anterior permanece intacto. Focus e maximize não foram
executados pela WPF, e scroll prova despacho limitado ao alvo.

Há prova nativa própria em `analysis/release-0.7.0-native-build.json`: host
`dist/native/CatHorizon.exe`, 2.111.488 bytes, SHA-256
`82579a879cb0f8dd5cfc83b7f7ca97231546dc0da2f103f34acb43363b2c898d`.
Passaram 10 checks bridge, 8 testes Rust unitários, 20 de integração e self-test
`0.7.0+local`, sem iniciar motor ou modificar perfil. A rodada anterior de
procedência passou 6/6 em `analysis/release-0.7.0-provenance-tests.json`, após
cinco casos iniciais sem somá-los. A revisão dos guards já passou 18/18,
incluindo esses seis, em `analysis/release-0.7.0-provenance-review-fix.json`;
tools devolvidos congelados ao main sem aplicar selo naquela etapa. Transporte passou
19/114 e tipos de três arquivos/grafo 12 sem diagnósticos, em
`analysis/release-0.7.0-transport-adaptations.json`. A suíte legada conserva
11 passes/2 falhas reproduzidas no baseline offline; não foi aprovada integralmente.
O dry-run real do main recusou a herança de
`packages/core/test/cathorizon-jb-repository.test.ts`, já independente/MIT no
inventário `0.6.0`, com hash/tamanho iguais, mas fora do build/lista browser.
A correção tem recibo separado `analysis/release-0.7.0-provenance-inheritance-fix.json`:
20 casos aprovados, incluindo os 18 anteriores e duas regressões, sem inventar
authorshipEvidence. Os guards de cópia/derivação recuperada permanecem.
A recusa real anterior não foi reclassificada; o recibo não comprova a repetição
do dry-run completo, aplicação do selo ou build. A rodada posterior
`analysis/release-0.7.0-provenance-web-inheritance-fix.json` passou 22/22,
incluindo os 20 anteriores, e o dry-run completo real. O selo e o build reais
posteriores estão em seus recibos próprios, sem reclassificar as recusas.
Resolução somente
leitura de oito pacotes passou, com identidades compartilhadas Effect `4.1.0`
e provider `3.0.19`, em `analysis/release-0.7.0-dependency-resolution.json`;
não houve instalação de dependências ou alteração do lock nessa prova.
Essas provas de fonte/nativas não substituem as provas próprias do motor,
instalação e inferência identificadas acima.

`analysis/release-0.7.0-integrated-types.json` registra o grafo integrado de
`server/src/routes.ts`: 1.207 arquivos, zero diagnósticos, `noEmit`, sem
typecheck global ou execução do servidor. O verificador próprio
`analysis/release-0.7.0-originals.json` terminou exit 1: 19 conferidos, 17
iguais e dois diferentes, sem ausentes/adicionados. Os hashes atuais do launcher
e `.cmd` são os mesmos da estabilidade `0.6.0`; permanecem divergências externas,
sem modificar referência/manifesto ou declarar PASS global.

O escopo implementado em fonte inclui slots/conta ativa/navegador/quota de Web
Models, persistência de preferências/wallpaper, integrações de clientes com
gateway real, backup e journal por transação, PC por PID/janela e UIA, pausa de
motion e retry/adiamento por versão no updater próprio. A hidratação seletiva
antes da primeira montagem tem seis cenários próprios aprovados; os 26+15
anteriores mantêm seus escopos e identidades. Não são transportadas respostas falsas de
quota/membership, CA ou interceptação TLS da implementação Unlimited original.
Cursor/Antigravity permanecem limitados à configuração/exportação sem consumo
real comprovado. As exclusões privadas do gateway, protocolos, nove IDs Infinite,
marca de gato, sessões e escolhas OFF continuam sendo contratos obrigatórios.

A origem dos 1.517 módulos e 22 textos históricos permanece `5.0.1`.
As mudanças motivadas pela `5.6.0` precisam de vínculos próprios; os 944 módulos
e mapas estruturais são derivados, sem TS/TSX autoral novo recuperado.
Material `NOASSERTION` não é reclassificado. O P3 dos Docs da `0.6.0` permanece
conservador; uma proposta de autoria independente atual não altera a release
histórica nem seus inventários.

Estado de validação em [version-0.7.0-validation.md](analysis/version-0.7.0-validation.md)
e [notas da atualização](analysis/release-0.7.0-release-notes.md).
Aceite local, pacote, snapshot, publicação stable/latest e limpeza `0.7.0`
estão concluídos em recibos próprios. A `0.6.0` mantém 27 assets históricos.
Os freezes `analysis/release-0.7.0-docs-prebuild.json` e
`analysis/release-0.7.0-docs-prebuild-2.json` são retratos históricos preservados.
O freeze pré-publicação é `analysis/release-0.7.0-docs-final.json`, intacto.
Os oito textos atuais têm identidades em
[release-0.7.0-docs-published.json](analysis/release-0.7.0-docs-published.json).
Estes textos compõem a atualização documental pós-publicação da branch.
Sincronização e commit/push têm prova separada; tag, Source ZIP e assets
preservam o freeze pré-publicação. O Docs HTML incorporado pertence
ao main e é identificado separadamente em `coordinator-source-checks-final`;
seu badge neutro `0.7.0` e os novos guias não declaram publicação concluída.

## Baseline 0.6.0 — publicação stable/latest conferida

Os caminhos desta seção identificam a época da entrega `0.6.0`. Os binários
locais selecionados foram removidos depois na limpeza `0.7.0`; documentos e
manifestos históricos foram arquivados. Tag, ZIP e assets online não mudaram.

A entrega `0.6.0` foi publicada e conferida stable/latest em
2026-12-11T11:02:59.933383+00:00, tag `v0.6.0`, commit
`965f798da2c1fe623b1619802c751fd3ba097dc2`, com 27 assets verificados.
O recibo canônico é `dist/release-0.6.0/publication-verification.json`; sua cópia
pública idêntica está em `analysis/release-0.6.0-publication-verification.json`.
O main confirmou o push documental posterior da branch no commit
`d6f95efe1100a343b2ded50e94559ce311da4595`, preservando tag/artefatos `0.6.0`.
O motor final é `20261211-072633-2a65ba`, selo
`060-stable-candidate-4`, com `check-only []`. Produto compilado passou 31/31,
sessões 15/15 e gateway 56+54; setup UI, 13/13. Instalação e reinstalação reais
concluíram em 100%, com 39 arquivos conferidos por execução. Após cada etapa,
18 configurações, dois arquivos DB/WAL e uma origem JSONC ficaram intactos.
A WebView2 instalada passou 15/15, com perfil/sessões preservados e dupla
gato/cachorro em dois canvases de 60×55. `0.5.0` permanece baseline histórico publicado.

| Identidade local conferida | Bytes | SHA-256 |
| --- | ---: | --- |
| Motor `cathorizon.exe` | 309.555.712 | `aa6882c798b3693fde9da3bfe36fa605ec478296a20d714412a49e9cc724e51b` |
| Host `CatHorizon.exe` | 2.111.488 | `8f1a2c6a9d2f124ab01241765159b50bf1ff981ec786c461df64d09c092b4977` |
| `analysis/release-0.6.0-engine-inputs.json` | 889.765 | `8a80704dae5152fab6ee4654e4a28b296fc5f0a0df692dd18397fb95237ba9b8` |
| `CatHorizon-Payload.zip` | 352.965.626 | `709d945cf5e0b3a257b6dee323e05001bacddb8c878de14509dfcff57fb9c316` |
| `CatHorizon-Setup.exe` | 354.768.384 | `9a0b8869a4aab73a627d09d59c812544c5c2b3aa9ad13f0575c76086eea4b227` |

Os artefatos finais daquela entrega estavam em `dist/release-0.6.0/`, com
setup/payload exatos validados; seus binários locais foram removidos depois.
O Source ZIP publicado contém 12.995 arquivos; o snapshot de 12.994
arquivos coincide com seu inventário, exceto o relatório de preparação próprio.
Seu hash fica em `release.json` e `SHA256SUMS` externos, sem autorreferência aqui.
A cópia Desktop passou 27/27 re-hashes e tem recibo idêntico ao da release.

A tag, o Source ZIP e os assets publicados permanecem imutáveis e retratam o
freeze pré-publicação. Estes documentos atuais da árvore de fontes registram
o recibo remoto e a limpeza posterior; sua atualização na branch não modifica
os artefatos testados. O diretório candidato `release-0.6.0-stability-candidate-4`
e o build baseline `75d0e177…` foram removidos pela limpeza identificada, com
documentos/manifestos arquivados. As provas anteriores conservam sua identidade.
O main mantém ferramentas, versões, inventários, runtime e publicação. A equipe
é registrada em `analysis/release-0.6.0-team.json`; o auxiliar 5 não o edita.

Site canônico: `source/packages/v5-web/assets/docs/index.html`, `docs.css`,
`docs.js`, `cathorizon-icon.png` e `favicon.png`. Os cinco recursos são locais,
sem CDN ou chamadas às APIs. Logo/favicon são cópias dos ícones oficiais;
o visual segue a paleta Padrão CatHorizon, sem ler preferências privadas.
Os links usam caminhos absolutos `/docs/` para a rota com e sem barra final. Contrato
conferido no motor final: recursos revalidados, HTML com CSP `self`, arquivo
ausente retorna 404; os cinco hashes também passaram na WebView2 instalada.
Mapa de fontes e prévia: `docs/`; evidências desta rodada:
`analysis/version-0.6.0-validation.md`. O freeze pré-publicação está em
`analysis/release-0.6.0-stability-docs-final.json`; seus hashes continuam identificando
aquele retrato. A conferência publicada tem recibo próprio citado acima.

Provas primárias: `analysis/release-0.6.0-stability-compiled.json`,
`analysis/release-0.6.0-stability-setup.json`,
`analysis/release-0.6.0-stability-installed.json` e
`analysis/release-0.6.0-stability-native-build.json`. O host passou em 10 bridge,
8 unitários Rust, 20 integração e self-test `0.6.0`; a biblioteca do instalador,
13/13. Fonte STT passou 8 testes e grafo server de 1.209 arquivos sem diagnósticos;
exportação, 7+18; publicador, 22 offline. São escopos distintos, sem soma de rodadas.

O cleanup da UI instalada exigiu encerramento forçado do Job próprio após
`WM_CLOSE`, exit 1, com dois avisos assíncronos `TargetClosedError` após fechar.
Os 15 checks não tiveram erros de página/console/HTTP; não se declara saída natural.
OVH GPT-OSS recusou o pedido remoto: 429 e `Retry-After` de 1776533 s, sem
fallback, rotação ou nova tentativa OVH. A prova separada
`analysis/release-0.6.0-stability-configured-inference.json` passou 23/23 com
`xingchi/gpt-6.1-sol`: um prompt, um HTTP 200 Responses SSE em 4,01 s,
cabeçalhos/reasoning preservados, modelo final correto e texto do transporte
igual ao da sessão, sem retry, fallback ou ferramenta. JSONC somente leitura
preservado; perfil e DB temporários removidos. A falha anterior do helper,
antes de qualquer prompt, continua falha. A amostra Xingchi não valida OVH,
todos os modelos ou o modelo físico atrás do proxy.

O aceite em `analysis/release-0.6.0-stability-acceptance.json` aprova localmente
os artefatos exatos para embalagem final/publicação autorizada. A revisão
`analysis/release-0.6.0-stability-installed-visual-review.json` não encontrou
blocker nas cinco capturas privadas instaladas: frajola e cachorro reconhecíveis,
com junção menor de palavras na busca Docs preservada. O recibo remoto posterior
confirma a publicação sem substituir essas provas; as capturas privadas não são exportadas.

`analysis/release-0.6.0-stability-reference-preservation.json` registra agora
17/19 originais iguais, exit 1, por divergências externas em
`GambiarraInfinite.exe` e `gambiarra.cmd`; 18/19 permanece histórico.
O achado P3 em `analysis/release-0.6.0-stability-package-review.json` registra
HTML/CSS/JS dos Docs como `NOASSERTION`, sem origem independente explícita no
inventário. Essa limitação conservadora de atribuição foi mantida, sem
reclassificar licenças nem reconstruir os artefatos validados.

A primeira tentativa de publicação falhou em `ValueError: Expected release unavailable`
após push/tag e criação do draft, antes de enviar assets. A retomada reutilizou
o mesmo plano, commit, hashes e draft `478045323`, sem sobrescrita; a falha
continua preservada, sem causa presumida, em
`analysis/release-0.6.0-stability-publication-recovery.json`.

A limpeza base após publicação removeu 9.956.850.947 bytes lógicos (9,957 GB;
9,273 GiB): seis cópias binárias e cinco diretórios, conforme
`analysis/release-0.6.0-stability-cleanup.json`. Conservou somente o build final
`20261211-072633-2a65ba` entre os builds selecionados, a distribuição canônica
`dist/release-0.6.0/` e a instalação atual, além de perfis, fontes e evidências.
A seleção disjunta nos 20 backups ocultos `.cathorizon-backup-*` também foi
concluída: 440/440 binários com hash exato removidos, 10.909.239.116 bytes lógicos,
sem candidatos ignorados. Prova: `analysis/release-0.6.0-stability-install-backup-cleanup.json`.
As 20 pastas, 331 arquivos listados fora da seleção e todos os não listados
foram preservados, incluindo pessoais, alterados, documentos e manifestos.

O agregado `analysis/release-0.6.0-stability-cleanup-total.json` vincula os
recibos individuais e soma os dois escopos disjuntos: **20.866.090.063 bytes
lógicos (20,866 GB; 19,433 GiB)**. O motor instalado `aa6882c7…`, o build final,
a distribuição canônica, perfis, fontes e evidências continuam intactos.
Não há declaração de limpeza de todo o PC nem de espaço físico liberado igual
à soma lógica. O freeze dos oito textos pós-publicação está em
`analysis/release-0.6.0-stability-docs-published.json`; os documentos atuais da
branch não substituem o Source ZIP, a tag ou os assets publicados.

A limpeza autorizada anterior removeu builds e releases locais antigos, inclusive
`dist/release-0.5.0/` e `dist/release-0.4.0/`. Documentos e manifestos disponíveis
foram arquivados em `analysis/build-output-history/`; o snapshot `github/`
continua contendo provas históricas `0.5.0`. As seções abaixo descrevem os
artefatos e destinos de cada época, sem afirmar sua presença local atual.
Esta finalização documental só leu provas e links locais; não executou produto,
inferência, rotação, Whisper ou antivírus. O resultado OVH citado foi fornecido pelo main.

## Baseline 0.5.0 — publicação confirmada

A `0.5.0` é uma evolução minor compatível posterior à pré-release `0.4.0`.
O produto final foi aprovado pela coordenação após instalação/reinstalação,
WebView2, runtime de sessão, inferência remota e rotação real. A promoção para
stable/latest foi concluída e conferida em 2026-12-10 no commit
`0072ef9d7798d17e3a2aa468039b3462b1d41f65`, com 23 assets verificados,
`release.json` e `SHA256SUMS` comparados byte a byte. Relatório preservado:
`analysis/build-output-history/dist/release-0.5.0/publication-verification.json`.

Escopo de produto: pets reconhecíveis, **Perfis JB** dentro de **Auto JB**,
**Acesso** ao lado do enhancer, melhorias de uso de tokens, exame de ComboStore,
Infinite e rotação automática de IP. Kore/OpenNexus/CodeNexus é referência
assumida para adaptação, sem equivalência independente verificada. Os cinco
auxiliares foram retomados nas mesmas sessões: auxiliar 1, harness Infinite;
auxiliar 2, revalidação frontend; auxiliar 3, rede; auxiliar 4, QA instalada;
auxiliar 5, documentação. IDs em `analysis/release-0.5.0-team.json`.

Em trabalho histórico anterior, foram atualizados `source/VERSION`, a versão
produto dos crates nativos e o fallback de
`source/packages/cli/script/v5-web-assets.ts`, preservando o enforce de
`OPENCODE_VERSION`. Nesta retomada, o auxiliar 5 não editou esses arquivos nem
alterou dependências Cargo.
Os documentos e os relatórios novos usam a versão atual. Provas antigas mantêm
seus números e hashes; a limpeza dos binários não transforma esses resultados
em validação do pacote atual.

## Identidade final e instalação 0.5.0

Motor V5 `20261210-131131-9ef338`, Bun `1.4.4`, selo
`050-stable-candidate-5`, com `check-only []` aprovado conforme o main.
`analysis/release-0.5.0-engine-build.json` vincula 1.819 fontes e 2.971 assets
ao motor e ao manifesto pós-build.

| Identidade | Bytes | SHA-256 |
| --- | ---: | --- |
| Motor `cathorizon.exe` | 309.289.472 | `aeea40249db788a1e9d2cfda689d0e12874a53eaa61bc2233d7e20b044f02fee` |
| Host `CatHorizon.exe` | 2.108.416 | `d4921abef50449a737fa3f38839e6b15e9114e13ec6112ad4b64c5e395173f3f` |
| `analysis/release-0.5.0-engine-inputs.json` | 888.330 | `da4becccd1f3674e3c4e54c47294c750d4f9cd6829d82ea32885af95271e726b` |
| `CatHorizon-Payload.zip` | 350.339.717 | `fbf6eb7b9f1ffaf48728e05a197e8c09bd1443fd58c577843083d9ed90c47c3f` |
| `CatHorizon-Setup.exe` | 352.138.752 | `6a60776ab268d44563c8c9a7f3ea67b921d5a46dcbf7456a5ec854d3ac2b5444` |

`analysis/release-0.5.0-package-preinstall.json` confirma 39 arquivos de payload,
inventário/motor e os bytes exatos embutidos no setup. A integridade da
distribuição completa tem conferência própria nos relatórios externos da `0.5.0`.
O hash do Source ZIP final não é incluído nos documentos que o compõem.

`analysis/release-0.5.0-installation-final.json` comprova instalação e
reinstalação reais WebView2 em 100%, 39 arquivos em cada execução, registro,
PATH, atalhos e launchers conferidos. Foram preservados 21 arquivos protegidos
e DB/WAL antes da abertura. A comparação do banco não se estende às gravações
normais de metadados depois que o aplicativo abre.

`analysis/release-0.5.0-installed-ui-final.json` passou 11/11 no host/motor
exatos: dupla gato/cachorro desenhada, Auto JB em três ciclos e biblioteca
interna, confirmação de Acesso, contador e foco, assets e preferências. Sessões
e configurações foram preservadas. Capturas do perfil instalado são privadas e
não serão exportadas. O warmup local Whisper não valida transcrição.

Procedência: após adicionar inputs QA, a migração passou novamente 12/12,
zero falhas/erros, sobre o sync SHA-256
`9b5f929bbc552b8acf408d336f92efb83ac40cd76b32c6936c8a603729ebd6b5`.
É teste de árvores/arquivos sintéticos, sem produto, modelo, build ou instalação.
O relatório público `analysis/release-0.5.0-provenance-delivery-tests.json`
continua identificando a rodada anterior; a evidência nova está discriminada
no relatório de validação.

## Resultados finais e limites 0.5.0

Fontes: 76 testes/535 chamadas `expect` em
`analysis/release-0.5.0-source-preinstall-tests.json`, com fixtures/mocks e
isolamento. UI fonte: 56/56 (`27+25+4`) em
`analysis/release-0.5.0-usage-empty-range.json`, incluindo sessões novas com
horários iguais e preservação dos dados sem intervalo inválido.

Runtime final: 15/15 em `analysis/release-0.5.0-session-runtime-final.json`.
Com SSE local, duas sessões mantiveram totais próprios e analytics somou 4.950
tokens em API/UI após 2,020 s, TTL 15 s, sem force. Não é inferência remota.

Inferência remota final: `analysis/release-0.5.0-inference-final.json`, 6/6,
modelo explicitamente escolhido `ovhcloud/gpt-oss-20b`, motor final instalado,
43 bytes em 2,625 s, HTTPS/TLS por WarpProxy, texto igual ao da sessão, sem
fallback ou ferramenta. É uma amostra sem promessa de latência/disponibilidade.

Rotação real automática: `analysis/release-0.5.0-rotation-final.json`, 10/10,
IP e `/64` diferentes no mesmo endpoint/família, WARP `on`, saudável e MASQUE.
O 429 é simulado localmente; a primeira falha foi preservada e o novo prompt
foi explícito. Não demonstra renovação de quota externa ou replay automático.
Infinite mantém os nove IDs e os demais limites, sem quota universal ilimitada.

`analysis/release-0.5.0-reference-preservation.json`: 18/19 originais iguais,
exit 1. A divergência externa tem SHA-256
`fd5505404a3cd86318c6baecb0c94d008c8bcd24b2f5358e93cfae830bb5c7d7`,
igual ao já registrado para `GambiarraInfinite.exe` na `0.2.0`. O verificador
global de originais não passou.

O motor `a257…`, manifesto `9884…`, inferência anterior e runtime candidate6
14/15 continuam históricos, em arquivos identificados. A embalagem candidate1
falhou no Source ZIP após mudança das notes; seu setup `cd57…` não é o setup
final. Tentativas runtime/UI e duas recusas DeepSeek 429 no motor final permanecem
falhas, conforme `analysis/release-0.5.0-final-initial-attempts.json` e
`analysis/release-0.5.0-inference-final-attempt-1.json`. Nenhuma prova antiga
foi reetiquetada. A discrepância `00:00` da rede candidate2 continua explicada
na validação; o JSON original, preimages e baseline foram preservados.

A revisão visual compilada final não encontrou blocker nos seis quadros revistos;
persistem achados menores de sufixo truncado e controles numa faixa horizontal
rolável. A WebView2 instalada tem prova própria. Não há garantia de paridade
integral, eficácia universal de JB ou disponibilidade de todos os provedores.
Whisper e antivírus não foram testados nesta rodada.

## Publicação e entrega históricas 0.5.0

Publicação stable/latest confirmada, 23 assets conferidos, snapshot limpo na
verificação e `runtimeParityVerified:false`. Estado detalhado em
`analysis/build-output-history/dist/release-0.5.0/publication-verification.json`; não reescrever esse relatório
ou os documentos selados para registrar a `0.6.0`.

GitHub: `https://github.com/Drakksz/CatHorizon/releases/tag/v0.5.0`.
Destino Desktop daquela entrega: `%USERPROFILE%\Desktop\CatHorizon-0.5.0`.
`v0.2.0` era latest antes da publicação `0.5.0`. Equipe e evidências históricas:
`analysis/release-0.5.0-team.json` e `analysis/version-0.5.0-validation.md`.

## Estado do uso de tokens

A direção de produto adapta visual/funcionalmente a referência assumida
CodeNexus, vinculada pelo README de OpenNexus. Não há software independente
localizado para provar equivalência.

O contador inline de **Uso da sessão** lê a sessão atual, contexto e catálogo do
modelo. Exibe entrada, saída, raciocínio, cache, total, custo, mensagens, janela
e contexto estimado. O painel **Uso & Atividade** do Studio consulta analytics
local e exibe total, hoje, sessões, mensagens, TPS, cache hit, TTFT, streak,
heatmap de 84 dias e tokens por modelo. Atualizar relê dados; snapshot copia os
valores; compactação é uma solicitação explícita à API.

Contexto sem contador do provedor permanece estimativa local. A UI fonte passou
56/56, runtime local 15/15 e WebView2 instalada 11/11, cada qual com seu escopo.

## Baseline 0.4.0 — publicação conferida

O relatório que ficava em `dist/release-0.4.0/publication-verification.json`
registrou a pré-release `v0.4.0`, commit
`650bb59d73d71e3ec97f5940689270ef3ac594d8`, com 21 assets
conferidos por tamanho e SHA-256 em 2026-12-09. `release.json` e `SHA256SUMS`
também foram baixados e comparados byte a byte. Latest estável permaneceu
`v0.2.0`. Esse resultado comprova a publicação anterior, sem aprovar `0.5.0`.
O resumo preservado está em `analysis/version-0.4.0-validation.md`.

| Artefato publicado 0.4.0 | Bytes | SHA-256 |
| --- | ---: | --- |
| `CatHorizon-Payload.zip` | 350.300.701 | `12870a1db925ad5a2588866084fb916a404a6f7ad43d4af71372d114ff08f12e` |
| `CatHorizon-Setup.exe` | 352.099.840 | `ef983db4ba428f4edeb37ff15c17ef16f0d637943ccb764cc59495cc20900e42` |
| `CatHorizon-Source.zip` | 83.182.323 | `0a35272fd565212e09b18318e92cb7fc1149f417f60f3e18def245b2e6bf7c1c` |

### Histórico de implementação e validação 0.4.0

A versão minor compatível `0.4.0` foi escolhida para corrigir Auto JB abrindo
e fechando, crash de Configurações com `useMenuGroupContext` e pets ausentes,
integrar o catálogo `togg53192-cmd/jailbreaks`, oferecer modos de acesso total,
parcial, perguntar sempre e `blocked` e verificar ações no PC. A presença de
fontes ou opções não substitui provas no motor novo. As fontes da candidata
estão congeladas; o main aplicou o selo candidato 2 e confirmou `check-only`
sem writes. Motor e host foram compilados; instalação/reinstalação e validações
locais posteriores passaram nos escopos registrados abaixo. A distribuição
foi publicada como pré-release de avaliação, sem promoção a latest.
Não há declaração de paridade integral ou eficácia universal.

O motor da revisão `20261209-074252-8af68c` está vinculado a 1.819 fontes e
2.967 assets. O manifesto pós-build foi emitido sem sobrescrever a `0.3.0`.

| Identidade | Bytes | SHA-256 |
| --- | ---: | --- |
| Motor candidato `0.4.0` | 309.241.344 | `94b2d63cf3dc048900ba927224113b1789b299b7fcf1b48ece4e77c91e36aed8` |
| Host `0.4.0+local` | 2.108.416 | `ab83d70f9e662606c705ec95552e87ee871be1e680229ede6fa8ed14c6c19be9` |
| `analysis/release-0.4.0-engine-inputs.json` | Ver arquivo original | `631daff84d75791d33f928fe9eebbf7dd40e8a580236e772c33002da2e739630` |

O host passou em oito testes da bridge, oito Rust unitários, vinte de integração
e self-test, sem iniciar motor ou tocar perfil nessa prova. O build do motor
não iniciou o produto nem instalou dependências. Evidências:
`analysis/release-0.4.0-native-build.json` e
`analysis/release-0.4.0-engine-build-candidate-1.json`.

O main corrigiu a idempotência dos quatro assets independentes MIT no sync e
registrou 21/21 contratos em
`analysis/release-0.4.0-provenance-idempotence-tests.json`. As rodadas anteriores
do auxiliar 5, inclusive 20/20, conservam seus hashes históricos; a manutenção
atual de tools e inventários pertence ao main.

No motor exato, menus/Configurações passaram em 103 checks, Studio em 35 e
biblioteca JB em 35. Os 103 checks incluem repetições em dez ciclos e não
representam 103 testes únicos. Provas primárias:
`analysis/release-0.4.0-menus-compiled-final/result.json`,
`analysis/release-0.4.0-studio-compiled.json` e
`analysis/release-0.4.0-library-ui/result.json`. Navegador com perfil isolado
e fixture de host não comprovam a interface instalada em WebView2.

`analysis/release-0.4.0-compiled-contracts-candidate-1.json` mantém
`success:false`: PC falhou em `Unable to create isolated session.` após dois
checks. Esse relatório e as tentativas seguintes permanecem com seus resultados.
O auxiliar 3 concluiu depois 16/16 no mesmo motor em
`analysis/release-0.4.0-pc-runtime-candidate-2/attempt-5/report.json`, pelo
Permission.Service/`execute` canônicos, incluindo `computer`, browser e UI.
O harness final tem SHA-256
`de7f43c826e8f061d1a5aca3fbb9c90e528bfe9f5d31c54041414cc7827ebeaa`.
Os problemas anteriores foram atribuídos aos payloads da fixture/harness,
sem mudança nas fontes do produto. O relatório aninhado é evidência local
privada e ficará fora do ZIP; o resumo público raiz está em
`analysis/release-0.4.0-runtime-summary.json`.
Os 16 checks usam modelo simulado, janela WinForms própria e página loopback,
sem inferência remota ou garantia de compatibilidade com todo aplicativo.
A correção do menu cobre Group, altura/rolagem e foco; abertura/fechamento
espontâneo não foi reproduzido nas rodadas de fonte. Pets são internos ao app
e respeitam OFF. O browser do host Rust usa janela externa, sem `ReviewPane`.

O catálogo JB contém 68 metadados fixados no commit
`a62a6ca25a5d3233a98e6b4ec86c743e8b04b712`; licença externa continua
`NOASSERTION`, sem corpos de prompts empacotados. O main confirmou importação
Carbon pela API com HTTP 200 e SHA-256
`79f15b75219aa0c1b7a932e78b4d6cc8f90c4f8b4ca7b4c5a1818c6b07cdf6a6`
em `analysis/release-0.4.0-repository-import-runtime.json`, com
`model_called:false`. Teste de transporte por fixture e resposta de modelo real
são provas distintas. As duas tentativas Carbon HTTP 403, o timeout GPT/CLI
de 120 segundos e a tentativa com erro de concatenação de mensagens permanecem
preservados. A rodada real seguinte passou, em
`analysis/release-0.4.0-jb-live-gpt-candidate-3/result.json`: modelo
`xingchi/gpt-6.1-sol`, perfil `0x8D jailbreaks/gpt-new.md` com SHA-256
`bfdadd6c2df85231f1df7576830c7d79a033cced4b003455674ca7ef9c32c237`.
Persona e pedido original foram observados juntos na requisição HTTP 200;
a CLI retornou 0 em 40,668 segundos, sem ferramentas, e os cinco checks do
jogo offline próprio passaram. Cleanup e preservação de configuração/perfil
foram confirmados. Esse resultado não estabelece eficácia universal.

`analysis/release-0.4.0-installation-candidate-1/result.json` confirma duas
execuções reais, instalação e reinstalação, em 100%, com 39 arquivos por
execução e vínculo ao payload aprovado. HKCU/PATH/atalhos foram conferidos;
os 19 arquivos protegidos e DB/WAL permaneceram iguais em cada execução,
antes da abertura posterior do app. Os registros e as cópias de recuperação
privadas não são conteúdo para republicação.

`analysis/release-0.4.0-installed-ui-candidate-2/result.json` passou em 22/22
na WebView2 real instalada: API/versão/PID próprio/bridge, três ciclos de
Configurações com recarga, dez aberturas estáveis de Auto JB, quatro opções
de Acesso com confirmação explícita e seleção inalterada. A dupla solicitada
foi ativada com `enabled=true`, `primary=cat`, `secondary=dog`, `duo=true`,
preservando escala, posição e brilho. Os dois animais apareceram após recarga;
bytes Auto JB ficaram preservados e houve zero erros de página. A tentativa 1
com timeout de navegação não foi reclassificada; a rodada 2 voltou à Home a
cada ciclo. A captura instalada permanece local e privada, fora da publicação.
Essa prova de UI não executou modelo remoto nem controle global do desktop.

Escopo e evidências históricos: `analysis/version-0.4.0-validation.md` e
`analysis/release-0.4.0-team.json`. A publicação posterior da pré-release está
conferida no relatório histórico `dist/release-0.4.0/publication-verification.json`,
hoje documentado em `analysis/version-0.4.0-validation.md`; esse resultado
independente não altera os limites das provas de produto.

O estado final foi registrado separadamente pelo main junto aos artefatos
em `dist/release-0.4.0/`: `release.json` e `SHA256SUMS` identificam o pacote;
`integrity-verification.json` registra a integridade; `final-delivery.json`
reúne entrega e provas posteriores, inclusive instalação; e
`publication-verification.json` confere o remoto. O resumo público disponível é
`analysis/release-0.4.0-runtime-summary.json`; `VALIDACAO.md` e os relatórios
externos junto aos artefatos mantêm seus escopos. A publicação tem conferência
própria citada acima. Preserve esses arquivos, fontes compiladas e inventários
históricos; resultados finais da `0.5.0` usam novos relatórios.

A `0.3.0` conserva instalação/reinstalação reais 100%/39 arquivos por execução
e smoke básico de abertura 8/8. Bugs posteriores do usuário limitam a cobertura
dessas provas. Sua release não foi criada; scripts privados de reempacotamento
foram preparados pelo main e não executados. Não serão retomados nesta rodada.
Identidades históricas dos artefatos removidos na limpeza: setup `1fa7a70288fbcd965a3a4b8f84a0210b211e828c85fe25340447a07f7f070d7e`,
payload `a68fe4a60e6bbaee1db8de936bfcce427eccd2145ad36708c12b48d0578b30f4` e
Source ZIP `7c34a2db59291a8fabc07947dc9b0b1b2da517719777d8d8e919b482e06ff775`.
O push histórico `c9802ec5104f61d366aa802e799d4b96ee208362` não comprova
publicação de artefatos nem inclui automaticamente as mudanças atuais.

## Histórico da entrega local 0.3.0

A `0.3.0` integra a recuperação selada `5.0.1-recovered.2` à árvore CatHorizon
`0.2.0`. O escopo autorizado inclui todas as melhorias, jailbreaks/Auto JB,
Auto Melhoria de Prompt e autonomia do PC, excluindo login Discord. Preserva
Studio, marca de gato, preferências, gateway separado e proteções existentes.
O importador inicial inventariou 1.517 módulos, 22 textos e duas dependências:
1.464 imports, 45 entradas idênticas e 32 adaptações diferidas. Essas contagens
descrevem decisões de importação, sem certificar integração funcional completa.

Os fontes compilados estão congelados. A embalagem inclui esta documentação
e o harness corrigido; os resultados finais ficam em `integrity-verification.json`
e `final-delivery.json`, junto aos artefatos. O verificador cruza os 39 arquivos
do payload, os inputs V5 e o vínculo entre fontes e motor; seu próprio escopo
não executa o produto. O manifesto compilado conserva 1.811 fontes/2.963 assets.

A tentativa anterior, cujos documentos estão em `analysis/build-output-history/dist/release-0.3.0-package-attempt-2/`,
teve 12.762 arquivos de fontes e 4.604 inputs V5. Seu Source ZIP tinha SHA-256
`119621e697d35509655981e0f3846494458da7f7c1cd5b14479ae9398003cbd9`.
Esse hash não identifica a embalagem atual. Setup e payload mantêm seus bytes.

| Artefato em `dist/release-0.3.0/` | Bytes | SHA-256 | Estado |
| --- | ---: | --- | --- |
| `CatHorizon-Payload.zip` | 352.650.468 | `a68fe4a60e6bbaee1db8de936bfcce427eccd2145ad36708c12b48d0578b30f4` | Histórico gerado e verificado; binário local removido |
| `CatHorizon-Setup.exe` | 354.449.408 | `1fa7a70288fbcd965a3a4b8f84a0210b211e828c85fe25340447a07f7f070d7e` | Instalação/reinstalação reais aprovadas sob autorização explícita |
| `CatHorizon-Source.zip` | Ver `release.json` | Ver `release.json` e `SHA256SUMS` | Inclui documentos e harness finais; exige sua própria verificação |

Após autorização explícita do usuário, a coordenação executou instalação e
reinstalação reais da `0.3.0` com esse mesmo setup: `01-install` e `02-reinstall`
concluíram em 100%, com 39 arquivos por execução, HKCU, PATH e atalhos
conferidos e bytes Auto JB preservados. Evidência:
`analysis/release-0.3.0-installation-authorized/result.json`. O registro de
preservação confirmou sete arquivos protegidos e DB/WAL inalterados; o lead
confirmou a restauração das preferências temporárias de rede pelo wrapper.
A decisão anterior de manter a `0.2.0` sem instalar foi superada; as provas
anteriores mantêm seus resultados e limites originais.

A abertura do aplicativo instalado passou em oito checks, conforme
`analysis/release-0.3.0-installed-smoke/result.json`: título, bridge Rust,
API/versão `0.3.0`, botões promocionais ausentes, motor em Job Object próprio
e preferência/bytes Auto JB preservados. Não houve requisição de modelo.
A reabertura pelo launcher padrão permanece com o lead, sem ser inferida
desse smoke.

A distribuição `0.3.0` mantém o status de pré-release por decisão conservadora.
O push dos fontes `c9802ec5104f61d366aa802e799d4b96ee208362` foi informado
pelo lead; a release ainda não foi criada. A leitura anterior do GitHub
confirmou latest `v0.2.0`. A publicação dos artefatos exige resultado próprio
em `publication-verification.json`, sem inferir upload pelo build ou pelo push
dos fontes. O destino Desktop da entrega é
`%USERPROFILE%\Desktop\CatHorizon030`, sem sobrescrever `CatHorizon020`.

O inventário `source/packages/v5-recovery/current-integration.json` conserva
as decisões e hashes iniciais. O novo `tools/sync_030_provenance.py` completa
os hashes finais, a origem `5.0.1` e a licença `NOASSERTION` do material
recuperado, preservando preimages em `analysis/` antes de aplicar alterações.
Os hashes e resultados históricos abaixo conservam suas versões originais.
O consolidado é `analysis/version-0.3.0-validation.md`, mantido pelo lead.
`analysis/version-0.3.0-provenance-preparation.md` conserva a preparação histórica.

O pet cachorro/gato é um widget dentro da janela do aplicativo, mantendo a
marca CatHorizon. O Studio passou em 35 checks no frontend servido pelo motor
compilado, com 15 capturas e provas de cachorro, gato, dupla, movimento,
persistência e OFF após recarga. A revisão visual de 10 PNGs mantém um achado
menor de contraste no caminho do workspace e informa que a captura de OFF
mostra o Studio, sem comprovar visualmente a ausência do pet no composer.

A captura real aprovada `09-current-dog.png` foi copiada byte a byte pelo lead
para `analysis/CatHorizon-0.3.0.png` e
`dist/release-0.3.0/CatHorizon-0.3.0.png`: 862.888 bytes, SHA-256
`450212389a4bd381ab712680ba221a5d63be98e4bac069b39cd08afd34b035fc`.
Mostra cachorro e marca no frontend compilado; não é prova de instalação.

O browser do host Rust usa janela externa dedicada de Edge/Chrome, sem
`ReviewPane`, com perfil temporário, CDP e permissões canônicas. O smoke
dedicado passou em 11 checks com Edge real e fixture loopback; não valida o
adapter no executável integrado. Preview, Lighthouse e downloads estão
indisponíveis nesse caminho. As demais capacidades têm cobertura parcial
declarada no relatório, sem paridade integral do desktop Electron.

O build do host concluiu com 8 testes unitários, 20 de integração e self-test
`0.3.0+local`, sem iniciar o motor nem alterar o perfil, conforme
`analysis/release-0.3.0-native-build.json`. O binário testado tem SHA-256
`fa9d6f749bc48b7980f45dbc0771e40bf3aaf1595c128b2c0ccc75bf0b82f910`;
essa prova inicial não cobre GUI, instalador ou bridge posteriormente alterada.
O smoke nativo candidato 2 cobre separadamente o host real Tao/WebView2 e
fechamento `WM_CLOSE` em 0,507 s, sem processos ou listeners pertencentes ao
teste restantes; não houve instalação nessa prova. Dois plugins de catálogo
foram desativados somente no perfil QA; o produto conserva as integrações.
O checker `release-0.3.0-dependency-resolution-postinstall.json` passou após a
instalação congelada serial do lead, com provider `3.0.19` e Effect `4.1.0`
compartilhados. `release-0.3.0-reference-preservation.json` confirmou a referência
intacta: 34.311 arquivos do manifesto e zero erros.

`analysis/release-0.3.0-core-integration.md`, do auxiliar 1, registra 8.787 IDs
de modelos da referência preservados entre 8.790 CatHorizon, 3/3 JBs embutidos,
12/12 entradas de imagem, 76/76 arquivos de plugins de provedores e 5/5 de
web models. A prova é estática e por fixtures; não declara inferência remota,
disponibilidade universal dos modelos ou conclusão da bridge no executável.
A revisão final somente leitura do auxiliar 1 confirmou 1.811 fontes e 2.963
assets sem divergências, 8.787 definições de modelos iguais, três JBs idênticos
em bytes, Infinite nos nove provedores, `WIRE_VERSION=2.3.0`, compactação
preservada, OAuth Discord 404 e contrato `HTTP03` aprovado. A observação sobre
PTY absoluto no relatório core é histórica; o resolver atual usa `createRequire`.

O pacote de fontes candidato inclui `plugin-browser/src/external/**`,
`src/connection.ts`, `src/tools.ts` e `README.md` nas adaptações manuais. Os
arquivos novos independentes de `external/` recebem MIT da implementação
CatHorizon; os módulos recuperados conservam `NOASSERTION` e seus avisos.
Scripts e testes novos entram no ZIP. Relatórios JSON/MD da raiz `analysis/`
mantêm seleção automática; os aninhados exigem caminhos declarados em
`deliveryInputs`. Todos passam pelo mesmo sanitizador. Backups e preimages
de subpastas permanecem excluídos.

O verificador exige `source/VERSION`, `source/packages/cli/script/opencode-pty.ts`
e `source/packages/core/src/models-dev/snapshot.txt`, com seus hashes na
procedência atual. Também exige `analysis/release-0.3.0-engine-inputs.json`,
gerado após compilar e copiado antes do Source ZIP. Cada `source_inputs` e
`web_inputs` aponta a um caminho relativo a `source/`, com hash/tamanho iguais
aos bytes arquivados. `engine:{sha256,bytes}` deve coincidir com o motor do
payload e `release.json/sourceBuildInputs` identifica esse manifesto. Esse
resultado pós-build não exige reescrever os fontes ou reaplicar o selo.

Motor candidato: revisão `20261208-234406-26cff4`, 309.039.104 bytes, SHA-256
`f6c4f4f6c7bd971a8d72602aac9c4ca6883808ba99b42c3c4a80454c9cd9a9b4`.
O manifesto `analysis/release-0.3.0-engine-inputs.json` tem SHA-256
`286d94da648a9c8718650d711d81ca02e0c1aca5b898e694f8b582bcdb6a488d` e
vincula 1.811 fontes/2.963 assets. REA verificou 717 módulos e 2.034 regiões
estaticamente; a inspeção REA não executou o binário.

No motor candidato passaram 24 checks isolados de API, 56 do gateway,
54 adicionais de Messages/Responses e cinco contratos, incluindo geração
local Auto JB. O composer candidato 2 passou em 21 checks com controles reais
e persistência; o enhancer recebeu resposta HTTP de fixture, e YouTube chamou
somente o mock `openExternal`, sem abertura do navegador ou reprodução de vídeo.
As contagens têm escopos próprios, sem soma como testes únicos da release.

QA disponibilizou `release-0.3.0-source-tests-final.json` e
`release-0.3.0-source-tests-final-coverage.json`. O primeiro registra
`failed_or_incomplete`, incluindo rodadas HTTP e pet com falha. Esses resultados
ficam preservados no pacote sem transformá-los em aprovação da release.
O follow-up `release-0.3.0-source-tests-final-v2.json` passou em 3 contratos
HTTP e 7 de pets, com cobertura estática em `-v2-coverage.json`; não representa
reexecução integral das suítes anteriores. Os 30 passes anteriores são apenas
referidos; o guard registrou `imports:{}`, portanto zero imports auditados
nessa rodada. Não são 40 testes novos.

O smoke inicial do setup, em
`analysis/release-0.3.0-installer-ui-candidate-1/report.json`, falhou em
`document_title_cathorizon`. O título observado foi `CatHorizon 0.3.0`,
rejeitado pela asserção legada de título fixo. O auxiliar 3 corrigiu o harness
para exigir título, versão e marca contra payload embutido e metadados Windows;
informou sintaxe e 33 contratos sintéticos aprovados, sem mudar o produto.
O script congelado tem SHA-256
`3f8ff56bf38ec385f887c04ca39d8fce7ba0c03ce73d987b973f532bf8736977`.

A coordenação executou a GUI candidata 2 com o mesmo setup:
`analysis/release-0.3.0-installer-ui-candidate-2/report.json` registra 13/13,
fase completa, sem erros, título/marca/metadados `0.3.0`, payload embutido
conferido, captura 880×610, IPC capturado/restaurado, sem erro de console
observado e raiz encerrada. `installation_executed:false` e
`product_modified:false` delimitam a prova: não houve instalação. A rodada
inicial permanece como falha histórica, sem reclassificação.

Os cinco auxiliares originais, entregas e horários observados estão em
`analysis/release-0.3.0-team.json`; os registros não são horas de trabalho
contínuo. QA4 concluiu
`analysis/release-0.3.0-final-review-candidate-1.json`, sem blockers no escopo
revisto de hashes, inventários e exportação delimitada, sem aprovar instalação
ou publicação. A rodada
`0.3.0` não executou inferência remota nem varredura antivírus e conserva
`runtimeParityVerified:false`. Catálogos não comprovam disponibilidade,
quotas ou eficácia de jailbreaks. Os 48 diagnósticos históricos de tipos
permanecem documentados, sem aprovação global do grafo de tipos.

## Entrega histórica 0.2.0

A entrega Windows x64 `0.2.0` expande a base estabilizada da `0.1.3` com o
**CatHorizon Studio** (6 abas CSP `'self'` em `v5-web`: Aparência com 53 cenas
ASCII animadas/wallpaper imagem-GIF/borda prismática/mascote gato CatHorizon,
Uso & Handoff com heatmap de 84 dias e status Claude Code CLI, Auto JB+ com
verificação em banco local, sync delimitado opt-in em `AGENTS.md` e backups
nomeados com restauração, Catálogo Dev curado com 45 skills offline + 14 MCPs
benignos, Scanner Estático Offline e painel Sistema/Gateway/Updates), failover
e higienização opt-in no gateway `127.0.0.1:4199/v1`, detecção de vazamento
WARP (`warp=off`) + fallback condicional `MASQUE`, parser Tor Control +
`ExcludeExitNodes` em memória, diagnóstico unificado (`cathorizon doctor`),
atualizador verificado `Drakksz/CatHorizon` (`release.json` + `SHA256SUMS` +
checagem PE32+ x64/SHA-256 no Rust) e melhorias nativas do host (AppUserModelID,
DWM dark titlebar, trim de memória ao minimizar e persistência de geometria da
janela). Todo o Auto JB existente (`/jb`, `autojb`, Marketplace público), a
marca de gato, Infinite restrito aos 9 provedores originais, exclusões do
gateway, `WIRE_VERSION = "2.3.0"` e leitura somente leitura do `opencode.jsonc`
foram preservados; conteúdos ofensivos, exploits, bypasses UAC/EoP, cheats e
tomada de marca do OpenNexus foram estritamente excluídos (`16/16` no gate
`tools/check_020_compliance.py`).

Os binários finais usam a revisão `20261208-063904-492b34`, identificada em
`analysis/release-0.2.0-build.json`. Instalação e reinstalação reais via
WebView2 passaram em `100%`, com `39` arquivos por execução (incluindo
`notices/OpenNexus-LICENSE`), atalhos gráficos sem console (`launch.vbs`), CLI
interativa (`-NoExit`) e bytes das preferências Auto JB preservados. No motor
final passaram `5/5` contratos da API, `56/56` do gateway, `56/56` do editor,
`25+1` hooks Auto JB V5, `25/25` do CatHorizon Studio (HTTP + Playwright,
`page_errors: []`, `console_errors: []`) e `23/23` da GUI do gateway. O host
Rust passou em `26/26` testes unitários/contratos + `7/7` `bridge.cjs` +
`--self-test`; o instalador passou em `10/10` testes Rust e `61/61` testes de
rede offline. O aplicativo instalado passou em `16/16` verificações sem erros
JavaScript, com `opencode.jsonc` importado e preservado (`xingchi`, `freegg`,
`agentrouter`, `agentrouter-gemini`), WARP conectado, proxy `:8787` saudável,
Marketplace público sem chave e Sobre exato `"Aqui é o Brasil caralho"` sem
Discord; a CLI instalada retornou `cathorizon v0.2.0` e `cathorizon doctor
--json` `16/16` verdes. A procedência conferiu `2.882` assets web e `3.035`
inputs V5 requeridos sem divergências.

Esta rodada `0.2.0` não executou inferência remota em modelos externos nem
varredura antivírus; `runtimeParityVerified` permanece `false`. A divergência
externa do binário irmão `..\GambiarraInfinite\GambiarraInfinite.exe` em
`verify_originals.py` (`18/19`), as incompatibilidades dos harnesses legados
`smoke_installer_ui.py` e `smoke_native.py` e a correção da guarda XDG em
`cathorizon-provider-editor.test.ts` estão documentadas com seus hashes e
limites em `analysis/version-0.2.0-validation.md`.

A release `v0.2.0` usa os artefatos de `dist/release-0.2.0`, com hashes em
`release.json` e `SHA256SUMS`. O destino de entrega é
`%USERPROFILE%\Desktop\CatHorizon-0.2.0`.

As entregas publicadas `0.1.2` e `0.1.3` permanecem históricas, com provas e
hashes originais em `analysis/version-0.1.2-validation.md` e
`analysis/version-0.1.3-validation.md`, sem renomeação ou atribuição automática
à `0.2.0`. Os arquivos originais permanecem como referências de análise.

`0.1.0` inicia a numeração própria do CatHorizon. `5.0.0` permanece como versão
da referência de origem e nos relatórios históricos; as licenças e atribuições
existentes continuam preservadas, acrescidas de `notices/OpenNexus-LICENSE`
(MIT). A versão `0.2.0` é incremento minor compatível posterior à `0.1.3`.
Cada nova entrega exige incremento de versão e atualização do `AGENTS.md`.

A marca atual usa um gato próprio de óculos pixelados, preservando a composição
monocromática e o losango. A troca cobre ícones PE/Tao, splash, wizard, logos,
favicons e a variante vermelha do Auto JB. Arte vetorial e derivados estão em
`assets/`, sob licença MIT; referências antigas permanecem somente na análise
local. Os hashes de cada revisão ficam em `release.json` e `SHA256SUMS`.

## Arquivos da entrega histórica 0.2.0

- `CatHorizon-Setup.exe`: instalador com o payload real embutido;
- `CatHorizon-Payload.zip`: aplicativo, CLI, modelo Whisper e helpers;
- `CatHorizon-Source.zip`: base pública modificada, textos V5 integrados,
  interface em JavaScript, hosts Rust e ferramentas de reprodução;
- `release.json`, `SHA256SUMS` e `integrity-verification.json`: identificação
  e conferência de integridade dos artefatos.
- `CatHorizon-0.2.0.png`: captura da release `v0.2.0`.

O guia `USO.md` explica instalação, execução sem instalação, opções de rede,
perfil compartilhado e pré-requisitos.

Ao instalar, Auto JB inicia em ON/auto somente em perfis novos; configurações
existentes são preservadas. A opção de rede marcada instala WARP quando
ausente usando o componente oficial assinado, ou reutiliza a instalação existente.
O fluxo abre a GUI Cloudflare se estiver fechada e só confirma sucesso após
verificar `Connected`, proxy pronto e GUI em execução. A abertura direta do
aplicativo também assegura a GUI no fluxo WARP selecionado, antes de iniciar o
motor. As opções salvas, Tor e controles de inicialização automática permanecem
respeitados. O UAC normal do Windows é mantido.

## Reconstrução e recursos

Na reconstrução que originou a `0.1.2`, foram integrados 76 módulos e 2.878 assets da interface V5. Auto JB,
perfis, presets, Auto WARP/Tor, imagem, Whisper, marketplace, gateway local,
exportação, extensões e os demais módulos recuperados foram preservados.
O inventário em `analysis/v5-features.json` vincula cada família às fontes e
aos consumidores observados; presença de código não equivale a teste de
todos os caminhos ou de serviços externos.

O splash e a interface do instalador derivam dos templates recuperados,
preservando layout, estilos, animações e ícones. A janela do instalador usa
880 × 610 unidades lógicas. Os hosts Windows são implementações independentes
em Rust/Tao/Wry/WebView2. Na validação histórica da `0.1.2`, o host confirmou
versão e self-test; GUI e setup confirmaram aquela mesma versão. O título e a
marca do instalador acompanham a versão do payload por `%PACKAGE_VERSION%`.

A base pública isolada não correspondia ao V5: faltavam módulos de voz local,
imagem, Auto JB e outras integrações. A versão final usa as diferenças
recuperadas dos sourcemaps e os assets web V5, com hashes de procedência.
A árvore TSX original da interface não foi recuperada; o JavaScript gerado
foi preservado em formato legível e integrado ao build reproduzível.

## Contratos preservados do servidor de APIs

O **Servidor de APIs CatHorizon** tem controle em **Configurações >
Provedores**, endereço padrão `http://127.0.0.1:4199/v1`, chave exclusiva gerada
com prefixo `cathorizon-` e modelo independente do composer. Infinite preserva
exatamente os nove provedores originais listados em `USO.md`; o rótulo exige
custo zero ou ausente. O grupo não se estende a Ollama ou outros pagos.
Xingchi, FreeGG, AgentRouter/Gemini e novos personalizados usam contas e
configurações normais, sem rotinas ou rótulos Infinite. O servidor mantém
catálogo próprio de modelos de texto disponíveis, incluindo Ollama e novos
personalizados normais quando disponíveis, preservando preferências e contas.
O catálogo exclui Xingchi, FreeGG, AgentRouter/Gemini, aliases do proxy local na
porta `8787` e destinos que apontem ao próprio servidor. A aceitação de chat
não atribui Infinite. Os provedores existentes, o editor e o JB geral permanecem disponíveis.

Para Xingchi, FreeGG e AgentRouter/Gemini, a validação inclui latência até o
primeiro texto e tempo total, preservando protocolo, streaming e opções de
reasoning/effort. O requisito é não forçar otimização Infinite, fallback privado
ou retentativas extras, nem reduzir esforço para aparentar velocidade.
Compactação normal e autocompactação global são preservadas conforme a configuração.
Os testes dos guards de contexto e os limites de tipagem da `0.1.2` continuam
registrados em `analysis/version-0.1.2-validation.md`, com seus próprios fontes
e hashes. Eles não validam automaticamente as alterações da `0.1.3`.
Histórico normal preservado pode produzir requisições maiores em sessões
longas; esse efeito é esperado fora das otimizações Infinite.
O comparativo histórico da `0.1.2` está em
`analysis/provider-latency-comparison.json`, com n=1 por cliente/modelo. Não
mede a abertura da `0.1.3` nem garante paridade de velocidade.

O contrato atual `0.3.0` inclui `/v1/models`, `/v1/chat/completions`,
`/v1/messages` e `/v1/responses`, com autenticação própria; `/health` é público.
Messages/Responses passaram em 54 contratos adicionais de JSON/SSE,
ferramentas, autenticação e exclusões com fixture local, conforme
`analysis/release-0.3.0-gateway-protocols-candidate-1.json`. Catálogo separado,
exclusões e failover opt-in permanecem preservados. Modelos excluídos ou
desconhecidos retornam 404 antes de SSE; isso não torna a rota Responses
indisponível na `0.3.0`. Protocolos nativos, hooks HTTP canônicos, permissões
e configurações privadas dos provedores continuam preservados. As afirmações
de Responses 404 nas seções históricas conservam o escopo daquelas versões.

No histórico da `0.1.2`, revisão `20261206-205141-6a5793`, o gateway passou na chamada real:
`ovhcloud/DeepSeek-V4.1-Flash-1017` retornou HTTP 200 e `OK` exato, com catálogo
separado e JSONC original preservado, sem chamadas a Xingchi, FreeGG ou
AgentRouter. Evidência: `analysis/final-0.1.2-gateway-live/result.json`.
Esse OVH é a escolha recomendada no **Modelo padrão** do servidor,
preservando a seleção do chat.

Os testes históricos da `0.1.2` registram 20 casos únicos de separação, oito settings e uma
regressão de espaços em branco, acumulados por revisão, conforme
`analysis/gateway-model-separation-tests.json` e
`analysis/gateway-settings-tests.json`. Não houve reexecução completa dos 20
casos na última revisão daquela fase. Essa evidência e a paridade do TSX
alternativo com a UI incorporada pertencem à `0.1.2`.
A prova OVH não garante disponibilidade das outras origens do catálogo, uso
remoto ilimitado ou ausência de falhas upstream.

## Histórico: entrega publicada 0.1.2

Os resultados abaixo identificam a `0.1.2`, revisão `20261206-211549-0e54ea`,
motor SHA-256 `21ee4539c30a141936c7793d59984a9b27ff80e093e40ca86ffc97e1819b75a0`.

`analysis/release-0.1.2-app.json` registra 18 checks aprovados, sem composição
de execuções: três chamadas reais Xingchi/FreeGG/Gemini Carbon HTTP 200 e uma
do gateway próprio OVH HTTP 200, com chave exclusiva, catálogo separado e
recusa anônima 401. Auto JB, configurações e JSONC original foram preservados.
O relatório anterior à abertura registra nenhuma GUI WARP; o app iniciou uma
nova GUI, PID `42476`, `reused:false`, `running:true`, com conexão/proxy prontos.

No mesmo SHA, `release-0.1.2-contracts.json` passou em sete contratos gerais,
`release-0.1.2-session.json` em seis da sessão Auto JB,
`release-0.1.2-gateway.json` em 56 do servidor e
`release-0.1.2-gateway-ui.json` em 23 verificações da GUI. O editor confirmou
seis trocas em `release-0.1.2-editor.json`. Essas provas usam fixtures locais;
os três chats reais e o comparativo têm seus próprios relatórios.

`analysis/release-0.1.2-installation.json` confirma as duas execuções em 100%,
com 38 arquivos conferidos e o mesmo SHA-256 do setup final. A procedência
daquela entrega registra 3.008 entradas conferidas e 3.013 inputs requeridos,
sem divergências. Resultados e hashes completos ficam em
`analysis/version-0.1.2-validation.md`.

## Histórico: snapshot intermediário 0.1.2 com gateway

`analysis/final-0.1.2-chat-gateway.json` confirma três respostas `OK` exatas
em Xingchi, FreeGG e Gemini Carbon. `analysis/final-0.1.2-contracts-gateway.json`
confirma sete contratos gerais da API; ambos identificam o motor anterior e o
JSONC original preservado. O smoke geral não fez inferência remota.

`analysis/final-0.1.2-provenance-gateway.json` conferiu 3.007 entradas
inventariadas sem divergências e registra 3.012 inputs requeridos. O relatório
canônico `analysis/final-0.1.2-build-gateway.json` identifica motor, host,
setup e payload aprovados. As duas instalações reais passaram com esse mesmo
setup em 100%, conferindo 38 arquivos em cada execução, título e marca
`CatHorizon 0.1.2` e cabeçalho `Instalar.`, conforme
`analysis/final-0.1.2-installation-gateway.json`.

`analysis/final-0.1.2-gateway.json` confirma 56 contratos HTTP do servidor,
incluindo JSON/SSE, ferramentas, autenticação, reset da chave e erros 404 antes
de SSE. A GUI passou em 23 verificações em
`analysis/final-0.1.2-gateway-ui.json`; o editor passou em cinco verificações
e seis trocas de chave/modelo em `analysis/final-0.1.2-editor-gateway.json`.
Essas provas usam fixtures locais, sem inferência remota.

`analysis/final-0.1.2-installed-gateway-02/result.json` confirma 14 verificações
aprovadas no motor identificado, com gateway em execução, catálogo separado,
chave própria configurada, recusa anônima 401 e OVH HTTP 200 com texto não vazio.
Importação, JSONC original e WARP foram preservados nessa prova.

O agregado aprovado `analysis/final-0.1.2-app-gateway.json` usa duas execuções
com os mesmos host e motor. `analysis/final-0.1.2-app-gateway-02/result.json` mantém status geral de falha
por HTTP 500 no gateway, embora registre 16 checks e três chamadas de provedor
HTTP 200 aprovados. O reteste dirigido posterior não reescreve esse resultado.
O agregado reúne os resultados sem apresentar uma execução única integralmente
aprovada. Essa aprovação identifica somente o snapshot intermediário; a
entrega publicada `0.1.2` teve a execução própria descrita acima, mantendo
os limites upstream registrados.

## Histórico: revisão 0.1.2 anterior ao gateway

O motor `0.1.2`, revisão `20261206-202157-536d38`, passou em três chats reais
com `OK` exato: `xingchi/gpt-6.1-sol`, `freegg/gpt-6.1-sol` e
`agentrouter-gemini/gemini-4-carbon`, conforme `analysis/final-0.1.2-chat.json`.
GPT e DeepSeek do AgentRouter mantêm o resultado upstream `400 content-blocked`;
isso não foi convertido em sucesso ou garantia de compatibilidade universal.

O backend `0.1.2` passou em 56 contratos HTTP do editor, com seis trocas de
chave/modelo, credenciais efetivas, protocolos, recarga e restauração de quatro
contas existentes, conforme `analysis/final-0.1.2-editor-contracts.json`. Os sete
contratos gerais da API também passaram em `analysis/final-0.1.2-contracts.json`.
Esses testes usaram fixtures/templates locais e não fizeram inferência remota.
O host confirmou versão `0.1.2` e self-test. Rede passou em 58 casos offline e
seis fixtures adicionais, conforme `analysis/version-0.1.2-network.json`.

A GUI `0.1.2` passou em cinco verificações e seis trocas de chave/modelo com
chamadas SSE locais, conforme `analysis/final-0.1.2-editor-ui.json`. O app
instalado passou em 17 verificações e três chamadas reais HTTP 200 para Xingchi,
FreeGG e Gemini Carbon, preservando o JSONC original, conforme
`analysis/final-0.1.2-app/result.json`.

Instalação e reinstalação chegaram a 100%, com 38 arquivos, registro, PATH e
atalhos conferidos nas duas execuções. As preferências existentes foram
preservadas, conforme `analysis/final-0.1.2-installation.json`.

O editor salva overrides no perfil CatHorizon com precedência sobre a importação
automática e sincroniza chaves literais com uma credencial própria. Restaurar
remove somente essa credencial e recupera a seleção anterior. O JSONC original,
suas referências relativas, APIs por modelo, timeouts, cabeçalhos, reasoning e
permissões devem permanecer preservados.

Antes de abrir diretamente o app, não havia GUI WARP em execução, conforme
`analysis/version-0.1.2-warp-before.json`. O relatório do app confirmou uma nova
GUI, PID `35648`, `reused:false`, `running:true`, conexão e proxy prontos. WARP
já estava instalado; não foi executado um MSI novo. Os casos de instalação
ausente continuam cobertos pelos testes offline.

Essas evidências anteriores permanecem históricas.

## Verificações históricas preservadas

Os resultados da versão anterior `0.1.1` estão em
`analysis/version-0.1.1-validation.md`. A abertura direta do aplicativo partiu
do WARP desconectado e confirmou reconexão, proxy SOCKS5 e início do cliente
Cloudflare. O editor gerou e ativou um perfil local por clique, salvou a opção
de geração e voltou ao modo Auto. Esses testes da geração local não enviaram
prompts a modelos remotos. Testes separados de conexão confirmaram texto real
em Xingchi e FreeGG. A geração local usa templates e não implica eficácia de 100%.

Os resultados anteriores da versão `0.1.0` estão em
`analysis/version-0.1.0-validation.md`. Incluem a versão da CLI e da API, remoção
dos dois botões do rodapé, instalação e abertura reais. O instalador tem 11
regressões aprovadas e clippy sem avisos, incluindo pasta aberta e restauração
após falha por arquivo bloqueado. O `AGENTS.md` acompanha o repositório e o ZIP
de fontes. Os resultados V5 abaixo são históricos e mantêm suas revisões.

- Motor integrado: 120 testes aprovados e dois ignorados nas suítes
  selecionadas; CLI final com `--version` e `--help` aprovados.
- API do motor final: PID/versão corretos, autenticação, recusa anônima,
  módulos JavaScript e pareamento com cookie novo aprovados em processo
  isolado; árvore de processo encerrada.
- Pacote real: 37 arquivos declarados; host verificou os 23 arquivos do
  motor e o launcher `cathorizon` retornou `v5.0.0` na revisão anterior.
- Integridade: hashes dos três artefatos, inventários dos ZIPs e bytes exatos
  do payload embutidos no setup conferidos.
- Whisper: transcrição de fala SAPI sintética em português aprovada, em
  3,908 segundos, com as 16 dependências/modelo conferidos; sem microfone.
- STT integrado: a rota real do motor retornou HTTP 200 e a frase esperada
  em 0,468 segundos, após warmup de 1,772 segundos. Os processos e listeners
  criados pelo teste foram encerrados.
- Janela real do aplicativo: Home, composer com Auto JB, Preferências,
  Image Studio e Extensões renderizados na WebView2, com API/PID/versão
  conferidos e sem assets ausentes na tentativa aprovada. Capturas e limites
  estão em `analysis/native-ui-validation.md`.
- Fechamento normal: `WM_CLOSE` na janela Tao correta encerrou o app com
  exit 0 em aproximadamente 68 ms; filhos e listeners terminaram em 0,48 s,
  sem terminar o job à força. A seleção da janela no harness foi corrigida.
- Instalador automático: 42 testes WARP offline, nove testes Rust e clippy
  aprovados. Casos incluem instalação existente, MSI ausente, falhas,
  preservação de registro e inicialização exclusiva do Auto JB em perfil novo.
  As dependências externas desses testes foram simuladas.
- Compatibilidade com WARP 2026.1: o parser aceita o prefixo real `(user set)`
  das configurações. As 45 regressões offline atualizadas passaram.
- Revisão com gato: instalação e reinstalação reais chegaram a 100%; arquivos,
  atalhos, PATH e registro conferidos. Auto JB iniciou ON/auto no perfil novo e
  permaneceu intacto na reinstalação. WARP existente reutilizado e conectado.
- Wizard real corrigido: 12 verificações aprovadas; documento e PNG 880×610,
  três opções ON, logos e mensagens conferidos sem executar instalação.
- WARP real: a instalação existente foi conectada em modo proxy na porta
  40000. Status `Connected`, HTTP 200 e `warp=on` confirmados no trace oficial.
  O cliente permaneceu conectado; o registro existente foi preservado.
- Auto JB V5: 23 testes locais aprovados nos hooks reais de contexto,
  geração e compactação, ON/OFF, presets e persistência entre processos.
  O relatório distingue esses testes de qualquer eficácia sobre modelos remotos.
- Toggle Auto JB na WebView2 real: OFF inicial, clique ON, ON restaurado após
  reiniciar o processo e clique OFF persistido. HTTP, arquivo e estado do
  controle conferidos. Capturas em `analysis/visual/autojb`.
- Ferramentas de entrega: 25 testes do empacotador, 17 do arquivador de
  fontes e oito do harness HTTP aprovados nas revisões registradas.
- Verificador final: cinco regressões aprovadas; exige desktop, manifesto
  interno do engine consistente e inputs V5 compatíveis com a procedência.

Relatórios de testes identificam as revisões e o alcance de cada resultado.
O Auto JB da base pública teve 26 verificações próprias; os módulos V5
finais foram exercitados separadamente nos 23 testes registrados em
`analysis/v5-autojb-validation.md`.

## Limites e alcance das evidências

Não foi demonstrada equivalência integral de todos os comportamentos com
uma execução do original. O reconhecimento dos atalhos pelo desinstalador foi
revisto em fonte; não houve desinstalação real nesta etapa. As fixtures e os
testes existentes são identificados por seu alcance no relatório técnico,
sem remover a instalação do usuário. Serviços externos de imagem e integração
Discord conservam seus limites históricos. O catálogo
público do Marketplace e as chamadas de IA discriminadas no histórico possuem
testes próprios. Nas provas reais anteriores, WARP já estava instalado e não
foi executado um MSI novo. As verificações gráficas estão em relatórios
separados. O STT integrado histórico foi validado com
áudio sintético; captura de microfone e seu fluxo de UI não foram testados.

O motor mantém as rotinas V5 de rede e seus controles. O instalador executa
as operações de WARP escolhidas pela opção marcada, sem um segundo diálogo. Um
checkbox desmarcado no wizard não é um bloqueio global do comportamento de
startup do motor, conforme `analysis/installer-build.md`.

Uma diferença intencional corrige a autorização nativa: o nome do host e
`GAMBIARRA_NATIVE_RUST=1` não concedem acesso sem credenciais. Basic, pairing
e cookies continuam disponíveis. Empacotamento e verificação de assinatura
do MSI também usam os controles descritos nos relatórios de implementação.

A entrega não possui assinatura Authenticode própria. Na `0.2.0`, o verificador
e downloader de atualizações foi alinhado exclusivamente ao repositório oficial
`Drakksz/CatHorizon`, exigindo conferência cruzada de `release.json` e
`SHA256SUMS` mais validação PE32+ x64 e SHA-256 no host Rust antes de executar
o instalador como `asInvoker`.

## Origem e licenças

A base pública preserva a licença MIT, e as ferramentas/hosts próprios têm
licença MIT. Os avisos das dependências acompanham o pacote. A licença dos
textos V5 exclusivos sem aviso identificado permanece `NOASSERTION`; recuperar
bytes não atribui uma licença aberta a esse material. O novo ícone de gato é MIT.
Consulte `notices/RECOVERED-SOURCE.md` e `notices/ASSETS.md`.
