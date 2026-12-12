# CatHorizon 0.7.0 — estado da validação

Responsável por este documento: auxiliar 5, sessão
`ses_da30ff5acffezKuEZdxYklT5Z0`, da mesma equipe de cinco; sem subdelegação.
Atualizado em 2026-12-12 UTC, após os recibos finais. Estado: `0.7.0`
publicada stable/latest, com 31 assets e limpeza identificada concluída em
nove escopos. O aceite local de 18/18 gates, produto compilado, instalação,
UI e inferência mantêm seus limites próprios. Estes textos compõem a atualização
documental pós-publicação da branch, com recibo próprio; sincronização/push
têm prova separada.

## Escopo e identidade

A minor `0.7.0` adapta novidades da referência `5.6.0` sobre a `0.6.0`
publicada. A decisão do main está em
[release-0.7.0-version-decision.json](release-0.7.0-version-decision.json).
Versões próprias e defaults de build foram atualizados pelo main, sem trocar
dependências ou `WIRE_VERSION`. Este auxiliar não alterou esses inputs.

O baseline histórico publicado `v0.6.0` tem commit
`965f798da2c1fe623b1619802c751fd3ba097dc2`, com 27 assets. O recibo
[release-0.6.0-publication-verification.json](release-0.6.0-publication-verification.json)
e seu canônico mantêm SHA-256
`2f1d4ac0351c08fe8f0df99a268536b17b8bdc7a1c69ce57912699f43b8fbc63`.
O manifesto compilado `0.6.0` permanece
`8a80704dae5152fab6ee4654e4a28b296fc5f0a0df692dd18397fb95237ba9b8`.
Tag, Source ZIP, payload, setup e relatórios congelados não são atualizados
para simular a nova versão.
O main confirmou o push documental posterior da branch no commit
`d6f95efe1100a343b2ded50e94559ce311da4595`, também registrado em
`release-0.7.0-team.json`. Esse commit preserva tag e assets `0.6.0`; não é
publicação da atualização `0.7.0`.

## Publicação e limpeza concluídas 0.7.0

A release [v0.7.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.7.0)
foi conferida stable/latest em 2026-12-11T23:47:30.074019+00:00: commit
`d352f0c4ef403b308da75855d0fd2e1b91a828a3`, 31 assets. O
[recibo público](release-0.7.0-publication-verification.json) tem SHA-256
`2a1e1ff45b161fb9fc503767f1c4c6461dd2a62734040a04e4d88bffc6a6d544`,
igual às cópias canônica/Desktop conferidas antes da exclusão dos pacotes
locais. Desktop passou 31/31; os manifestos baixados foram byte a byte iguais.
O Source ZIP tem 85632756 bytes e o snapshot de publicação tinha 13082 arquivos
conferidos. O ZIP candidato pré-docs permanece histórico, sem substituir o final.

[release-0.7.0-publication-recovery.json](release-0.7.0-publication-recovery.json)
preserva a primeira falha `ValueError: Expected release unavailable` após
criar o draft, com zero uploads. A retomada usou o mesmo plano, commit e
draft `478991412`, sem sobrescrita. O sucesso posterior não reclassifica a
falha ou estabelece sua causa. A tag, o Source ZIP e os 31 assets conservam
o freeze pré-publicação `9cb2b7…`; estes textos posteriores da branch não
modificam esses artefatos nem incluem hash cíclico de um novo ZIP.

O [recibo final de limpeza](release-0.7.0-cleanup-final-total.json), SHA-256
`7c2b9d28688af6447829511c0ac5cb94653997b0e8436d37443c8bd8f687459f`,
registra **118546 arquivos, 18812233766 bytes lógicos (18,812233766 GB;
17,520 GiB) e 5869 junctions**, em nove escopos concluídos e 124 limites de
caminhos sem sobreposição. A soma é 9284419989 bytes dos quatro escopos base,
709733888 dos setups QA, 437840852 dos ZIPs staged `0.6.0`, 2048747647 das
dependências, 3637000749 dos outputs finais e 2694490641 das 69 sobras.
Não somar os recibos individuais outra vez ao subtotal base nem incorporar
os 20.866.090.063 bytes históricos da `0.6.0` ao total desta rodada.

Os outputs finais locais incluem build/distribuição `0.7.0`, três pacotes
Desktop, três staged e host gerado. As dependências removidas abrangem 32
roots/109427 arquivos; junctions foram removidas sem seguir seus alvos. As
69/69 sobras são 43 cópias PE, um arquivo Bun e 25 `.pyc`, com pastas e
documentos preservados. A instalação continua disponível; os pacotes para
reinstalar devem ser baixados da release `v0.7.0`. Hardlinks podem compartilhar
armazenamento externo. O total não mede espaço físico liberado ou limpeza de todo o PC.

A [preservação final](release-0.7.0-cleanup-preservation.json), SHA-256
`bd438a6a6bf95d61eef0e63403993703c654080aef58f3899e67da3ea312a9a8`,
passou seis checks: 12516 inputs de fonte/entrega, 40 arquivos instalados,
perfil e JSONC original. Os 12516 incluem seis documentos; os dois textos
em `analysis/` ficam fora desse conjunto e têm freeze documental próprio.
O perfil estendido `0.7.0` contém 27 configurações e um DB lógico; seu digest
`5172622b84f8bee1289cf733f1716e9f0806bbc0b7abf8018061850b6fc22e62`
coincide com a UI aceita `84e8690c…` anterior a todas as limpezas e com a
captura anterior às últimas exclusões. A baseline inicial usava fingerprint
mais estreito `0.5.0`; a correção foi sustentada por esse cruzamento explícito.
As contagens não substituem as 18 configurações/dois DB da prova de instalação.

SOURCE editável, `native/`, `tools/`, `assets/`, `source/bun.lock`, patches,
snapshot, instalação/perfil, referências e evidências foram preservados.
`source/.cathorizon-build/` conserva somente `smoke-source.ps1`, código
intencional; não há build/release local disponível em `dist/`. Os arquivos
aninhados de `analysis/build-output-history/` são evidência local arquivada,
não exportação pública recursiva. Os links atuais usam os recibos JSON da raiz;
o exportador e o snapshot não foram alterados por este auxiliar.

## Referência e origem dos inputs

O [plano documental](release-0.7.0-reference-plan.json) identifica a recuperação
selada `5.0.1-recovered.2` e o diretório real
`../gambiarra source/updates/20261211-reference`. A variante nominal com sufixo
`reference5.6.0` não existe. A referência nova está identificada como `5.6.0`
por documentos, metadado Windows, vault e observação CLI registrada.

| Identidade | Bytes | SHA-256 |
| --- | ---: | --- |
| Launcher original 5.6.0 | 172201371 | `f05ebb78cf536b0e09bbe0823c38cf67ff42fa985beabec46d7bcbd22f9930c5` |
| Motor original 5.6.0 | 270848512 | `4148af9e929976586c9cb7fc6ec8d3261d1dc5ea21f479dd99693cb1129bc28c` |
| Manifesto selado 5.6.0 | 2322982 | `0da8e08ce7d18c44bdcf4a5ee529297af0b0827da40e2fec3d171551e837515a` |
| Host CatHorizon 0.7.0 | 2111488 | `82579a879cb0f8dd5cfc83b7f7ca97231546dc0da2f103f34acb43363b2c898d` |

O corpus novo contém 715 VFS, 664 regiões JS, 647 bytecodes e zero sourcemaps
originais. Os 944 módulos e mapas de 40 lotes são derivados estruturais,
sem TS/TSX autoral novo recuperado ou equivalência de runtime demonstrada.
Os 1.517 módulos e 22 recursos textuais históricos CatHorizon conservam a
origem `5.0.1`; adaptações novas devem acrescentar vínculos `5.6.0`, sem
reclassificar arquivos recuperados como MIT.

Às 21:30:23 UTC, este auxiliar calculou tamanho/SHA-256 de seis JS originais
selecionados, incluindo `chunk-t8sj69tp.js` e `chunk-4ax5k2pc.js`, e nove
relatórios/índices usados. Os 15 arquivos conferem com suas entradas no manifesto
selado atual. O plano registra nomes, hashes, 35 famílias, 14 rotas AST e seis
derivados selecionados. Essa conferência não executou JS.

Os recibos de entrega anteriores registram 34.311 arquivos históricos e 12.571
novos. Uma conferência anterior deste auxiliar, concluída às 21:29 UTC,
recalculou os hashes dos dois conjuntos e dos 18 arquivos por lado da
distribuição atual, sem divergências. A rodada dirigida das 21:30 UTC não
repetiu essa leitura completa. As contagens não são testes de comportamento.

O PE reconstruído da referência `20261211-103741-196e3a` tem identidade própria,
distinta do motor original e do CatHorizon. Os relatórios existentes observam
apenas `--version` e `--help`, exit 0, com saídas salvas iguais. Isso não é
inferência de modelo, login, renderização ou paridade funcional. Não foi feita
extração ou nova análise binária nesta tarefa.

## Identidade e provas do artefato 0.7.0

| Artefato | Bytes | SHA-256 |
| --- | ---: | --- |
| Motor V5 `20261211-193904-153b53` | 309900800 | `c37c655f33f010b69e11da232ffa6db396aa4011ccb26c7f3d84dd2d3ed65537` |
| Manifesto `release-0.7.0-engine-inputs.json` | 891453 | `8f4983d5f685c9b73cff4b4b4fef5ff371ac02819bc508b45ed48f82b046dc09` |
| Setup local | 354965504 | `4038600c08de8d47698a7c597388dd4e00e13e4eea7fb698229a777c89459b6f` |
| Payload local, 39 arquivos | 353162776 | `5c211ddaeb1981d1bcbc8dd1fb922ce3901ca5d061faed66fbe4c5e4a381a36c` |

O manifesto captura 1828 fontes e 2979 assets. Build, testes de fonte,
contratos com fixtures e inferência real são provas distintas. Nenhum resultado
`0.6.0` é atribuído a esses bytes novos.

| Evidência própria | Resultado | Alcance |
| --- | --- | --- |
| [Freeze fonte final](release-0.7.0-source-freeze-final.json) e [selo](release-0.7.0-source-seal.json) | `070-stable-candidate-1`; dry-run/apply/check-only exit 0, `planned_writes: []` no check; 184 inputs históricos preservados | Selo não é aceite funcional. Os oito textos dos freezes pré-build mantêm identidade histórica; esta rodada tem edição documental separada. |
| [Build do motor](release-0.7.0-engine-build.json) | V5/Bun `1.4.4`, exit 0, build `20261211-193904-153b53`, CLI própria `0.7.0` | Build sem iniciar produto ou usar perfil pessoal; runtime tem recibos abaixo. |
| [Produto final](release-0.7.0-compiled-product-final.json) e [QA final](release-0.7.0-compiled-qa-final.json) | 103/103, mais 10/10 do navegador e 16 GETs de assets conferidos pelo manifesto | Motor exato, perfis e contas sintéticos, sem inferência, login Web Models ou execução dos clientes externos. |
| [Revisão visual compilada](release-0.7.0-compiled-visual-review.json) | Três PNGs com hashes conferidos, sem achados P2 | Web Models, integrações e Docs no recorte observado; não todas as telas/resoluções. Canvas indisponível na rota passiva, sem prova visual compilada dos 16 contratos de motion. |
| [Sessões](release-0.7.0-compiled-sessions.json) | 15/15; analytics real do motor com respostas SSE locais | Não é inferência remota; cleanup do Job e fixtures confirmado. |
| [Gateway](release-0.7.0-compiled-gateway.json) | 56 contratos base e 54 de protocolos, todos aprovados | Fixtures HTTP/SSE locais, chave/catálogo próprios e autenticação; não valida consumidores externos ou serviço remoto. |
| [Inferência configurada](release-0.7.0-configured-inference.json) | Xingchi `xingchi/gpt-6.1-sol`, 18/18, um prompt e um HTTP 200 Responses SSE em 8,488 s | Sem fallback/retry/rotação, reasoning/cabeçalhos preservados e texto conferido. JSONC somente leitura intacto; perfil/DB temporários removidos. Não usou app instalado; não atesta o modelo físico, outros provedores ou quota futura. |
| [GUI do setup](release-0.7.0-setup-ui.json) | 13/13 no setup `4038600c…` | Sem instalação, lançamento de produto ou alteração solicitada de PATH/registro. Cleanup forçado do Job, root exit 1; não confundir com as instalações reais. |
| [Instalação/reinstalação](release-0.7.0-installation.json) | Duas GUI reais, 100%, 39/39 arquivos por execução; `success:true` | Setup/payload acima, HKCU/PATH/atalhos/scripts validados; preservação e cleanup discriminados abaixo. Não é prova da UI instalada. |
| [UI instalada aceita](release-0.7.0-installed-ui-accepted.json) | `passed_read_only_ui`, 11/11 no host/motor exatos, quatro fingerprints do perfil iguais | Quatro checkpoints de browser iguais com quatro defaults seguros antes nulos selados antes da interação; um espelhamento inicial suprimido somente no QA, sem backend write. Cleanup forçado, não natural. |
| [Guard final de tema](release-0.7.0-installed-ui-theme-guard.json) | 30 selftests e 78 caches CSS gerados aprovados | Causa reproduzida em fonte pública: ID `larpcode-ink` ausente na whitelist, embora o CSS Ink já passasse. `color-mix` é contraexemplo independente. Somente harness alterado. |
| [Aceite local do main](release-0.7.0-acceptance.json) | `passed_scoped_stable_release_acceptance`, 18/18 gates | Vincula versão, setup/payload instalados, motor e manifesto compilado exatos. Não é confirmação de upload ou substituição de evidências históricas. |

Após cada instalação real, 18 configurações, dois arquivos DB/WAL e uma origem
JSONC protegida mantiveram os bytes da baseline; o main confirmou igualdade
dos backups por fase. O recibo confirma oito checkpoints de observação de
processos, preservação de configurações/sessões lógicas e integridade do payload
incorporado no setup. O instalador raiz saiu com código 0 e o cleanup forçado
ficou limitado ao Job próprio. Não foram encerrados processos alheios. SHM
volátil está fora da prova de DB/WAL; checkpoints não são um bloqueio do Windows
contra abertura concorrente do app.

O manifesto do pacote instalado tem SHA-256
`f2f9804da9468d0b397b1c3784b6835ed395848eafd4e64c17e595a88957e8eb`,
distinto do manifesto de inputs compilados `8f4983d5…`. Os gates de versão e
identidade do pacote, junto dos pins de setup `4038600c…` e payload `5c211dda…`,
vinculam as instalações reais à decisão de aceite. A equipe finalizada pelo
main registra `published_stable_latest_and_identified_cleanup_completed`,
SHA-256 `5cafccbc542d7c7ab746150060e6c7fb99acbe4384c51bb03a412465767603a1`.
O recibo de aceite local permanece com a decisão original; upload e limpeza
têm provas separadas, sem reescrever aquele resultado.

### UI instalada aceita: prova somente leitura

O novo `release-0.7.0-installed-ui-accepted.json` tem SHA-256
`84e8690c1431a9d1ef4845e147e63f05b8b7ff26bff8505cbb31fd601c21022c`
e 11/11 checks: bridge, versão/PID exatos, draft vazio, contador/foco,
analytics, três ciclos Auto JB/biblioteca, confirmação de Acesso e escolhas
salvas, sem error boundary. Gato e cachorro foram desenhados em dois canvases
60×55. Nenhum modelo foi chamado por esse ensaio.

Os quatro fingerprints do perfil foram iguais, inclusive após o cleanup.
O browser teve quatro checkpoints iguais com frame/origem/geração preservados.
Durante a janela limitada de inicialização de 15 segundos, foram aceitas
somente quatro adições seguras de chaves antes nulas: `opencode-color-scheme`,
`opencode-theme-css-dark`, `opencode-theme-css-light` e `opencode-theme-id`.
Um selo único congelou as chaves antes da primeira interação; todos os valores
preexistentes, inclusive OFF, permaneceram exatos. Isso não prova ausência de
mudanças transitórias entre observações ou de efeitos antes do attachment.

`migration_suppressed:1` significa um primeiro espelhamento completo, igual
ao snapshot validado do browser e com arquivo API ausente, atendido somente
pelo QA para manter leitura. Não houve escrita real de backend; o contador
de no-op é zero. Essa supressão não valida POST, que tem prova real separada
nos 103 contratos em perfil temporário. Não houve mutação bloqueada residual,
erro de página/console/HTTP ou requisição externa encaminhada nesse ensaio.

O fechamento exigiu terminar o Job próprio após `WM_CLOSE`.
`root_stopped:true`, `tree_termination_confirmed:true`, `root_wait_result:0`
(`WAIT_OBJECT_0`) e `root_exit_code:1` confirmam o encerramento forçado; não
é saída natural. Capturas instaladas são privadas e não entram na release.
A revisão das quatro imagens anteriores pertence à tentativa original,
sem reatribuição ao novo recibo ou prova visual de OFF global/handoff executado.

### Primeira UI instalada: falha preservada

[release-0.7.0-installed-ui.json](release-0.7.0-installed-ui.json) conserva
`status: failed`, SHA-256
`fb9077d864ea269f4477e255db03ff799e715cad506bc4d9f0392b800a44b33a`.
Os 11 checks funcionais passaram, incluindo bridge, versão/PID, contador/foco,
Auto JB/Acesso e gato+cachorro desenhados em canvases 60×55. Os quatro
checkpoints de perfil foram iguais, inclusive após o cleanup. O agregado
falhou porque três primeiros espelhamentos `ui-state` foram bloqueados pelo
guard e a consulta imediata do cleanup registrou árvore vazia com
`root_stopped:false`; isso não é PASS global ou saída natural.

O auxiliar 4 ajustou somente o harness `070`: a supressão limitada do primeiro
espelhamento exige arquivo API ausente e payload completo idêntico à baseline
validada do browser. O recibo final identifica esse caso como
`migration_suppressed`, separado de no-op, sem gravar preferências reais.
A espera limitada pelo handle Windows foi
confirmada na segunda tentativa abaixo. A API real já teve POST exercitado no
perfil temporário dos 103 contratos. Nenhum input compilado foi
editado/recompilado para os ajustes do harness. As quatro capturas da primeira
tentativa instalada são privadas e não serão exportadas.

[release-0.7.0-installed-visual-review.json](release-0.7.0-installed-visual-review.json)
registra a revisão do auxiliar 2, com hashes 4/4 e nenhum P2 no recorte. As
imagens não demonstram OFF global, handoff executado, rolagem de toda a lista
ou aprovação de toda a UI. Essa revisão mantém a tentativa agregada falha e
não substitui o recibo final de runtime/preservação/encerramento.

### Segunda UI instalada: falha antes dos checks

[release-0.7.0-installed-ui-final.json](release-0.7.0-installed-ui-final.json)
também permanece `status: failed`, com zero checks e zero capturas. O nome
`final` do arquivo não é aceite. O guard da baseline do browser, capturada no
attachment antes da montagem, detectou diferença após onboarding; segundo o
main, eram chaves antes ausentes inicializadas pela UI. Os três checkpoints
do perfil em disco permaneceram iguais. Não houve escrita de preferências
pela API, mutações encaminhadas ou chamada de modelo; `migration_suppressed`
e `noop_preference_sync_suppressed` ficaram em zero.

O cleanup desta segunda tentativa foi confirmado: `root_stopped:true`,
`tree_termination_confirmed:true`, `root_wait_result:0`, `root_exit_code:1`,
com encerramento forçado somente do Job próprio. Isso corrige a confirmação
de cleanup sem tornar a UI aprovada ou a saída natural.

O guard posterior preservou exatamente as chaves não nulas da captura e selou
a inicialização permitida das ausentes antes da interação, sem reescrever
opções do usuário. O main confirma OFF inalterado; a prova está nos snapshots
e fingerprints, sem inferência pelas capturas.

### Terceira UI instalada e causa do guard

[release-0.7.0-installed-ui-verified.json](release-0.7.0-installed-ui-verified.json)
permanece `failed`, zero checks, SHA-256
`30f28ece6009a636770be6b0b2b9a1957a8c0a79dcba063b1a9a79fc20b93eea`.
O diagnóstico registrou somente quatro adições de chaves antes nulas, com
frame/origem/geração e fingerprints do perfil preservados. Cleanup: espera
0, root exit 1 e Job vazio. A rejeição continuava no guard de aparência.

[release-0.7.0-installed-ui-theme-guard.json](release-0.7.0-installed-ui-theme-guard.json)
reproduziu a causa apenas com fontes públicos: `THEME_IDS` omitia
`larpcode-ink`, selecionado pelas duas entradas. Seus quatro caches CSS já
passavam antes da alteração; as quatro verificações de ID eram recusadas.
Hex em `color-mix` foi um contraexemplo independente, não a causa atribuída
à tentativa instalada. O parser também ganhou regras limitadas de cores e
sombras, mantendo recusas de conteúdo ativo e limites explícitos.

A rodada final passou 30 selftests distintos, incluindo helpers anteriores,
e 78 casos de caches gerados: 72 de temas estáticos, quatro Ink e dois do
contraexemplo controlado. Esses casos não são somados como testes novos. O
primeiro parser recusou sombras v2 legítimas em tentativa preservada; a
rodada final corrigiu isso. O wrapper final é `49a38eb0…`, 77950 bytes;
nenhum fonte funcional, asset, inventário ou binário foi alterado para o ajuste.
As três tentativas falhas mantêm seus próprios hashes e estados; o resultado
aceito posterior não as converte em PASS.

A primeira prova de produto compilado também permanece falha em
`release-0.7.0-compiled-product.json`, com 98 checks. O harness exigia seleção
vazia após restaurar, embora `selectedModel` continue lembrado, e omitia Basic
no primeiro fetch do Studio. O helper final compara com o status real e envia
Basic somente na mesma origem. A repetição passou 103/103 sem alterar fontes
do produto; o resultado anterior não foi convertido em PASS.

O pacote candidato pré-docs conserva o retrato anterior. Setup/payload e
Source ZIP finais foram publicados com os bytes conferidos nos recibos.
As cópias locais selecionadas foram removidas depois; a distribuição online
e seus manifestos externos continuam disponíveis. Estes textos pós-publicação
não recompõem o ZIP publicado ou mudam seus hashes.

## Provas de fonte e nativas

| Evidência | Resultado observado | Limite |
| --- | --- | --- |
| [Herança de procedência](release-0.7.0-provenance-inheritance-fix.json) | 20 métodos aprovados, incluindo os 18 anteriores e duas regressões; zero falhas/erros | Corrige recusa de MIT histórico fora do build com metadados/hash/tamanho exatos, sem nova autoria. A falha do dry-run completo anterior permanece; esta prova não executa o planejamento/selo real ou aprova motor. |
| [Herança web final](release-0.7.0-provenance-web-inheritance-fix.json) | 22/22, incluindo os 20 anteriores; dry-run completo real exit 0 | Preserva integralmente MIT web legado somente com inventário histórico, captura compilada e bytes atuais iguais. Testes/planejamento não aplicam selo; o selo posterior tem recibo separado. |
| [Web Models, revisão 2](release-0.7.0-webmodels-accounts.json) | 26 testes/138 asserções; tipos de oito arquivos/grafo 1.101 sem diagnósticos | Substitui 25/131. Inclui corpo chunked acima de 8192 bytes: 413, cancelamento e nenhum dispatch. Browser/CDP/geração são mocks; sem login, conta ou inferência reais. |
| [UI e bootstrap](release-0.7.0-ui-delta.json) | 26 checks novos e 15 regressões no freeze anterior; seis cenários posteriores de bootstrap aprovados, com captura própria | Os 26+15 não foram repetidos ou reatribuídos às identidades novas. Navegador com HTTP/bridge simulados, sem motor completo; erros induzidos permanecem identificados. |
| [Transporte](release-0.7.0-transport-adaptations.json) | Suíte nova 19 testes/114 asserções; três roots de tipos/grafo 12 sem diagnósticos | Suíte legada completa: 11 passes/2 falhas, reproduzidas no baseline no mesmo ambiente offline. Não aprovada integralmente. Sem resposta real de mirrors ou troca de egress. |
| [Estado/wallpaper](release-0.7.0-feature-coverage.json) | `implemented_ui_compatibility`: 32 testes/145 asserções; três arquivos de tipos/grafo 527 sem erros próprios | Testes isolados e HTTP em memória; Studio e arquivos anteriores preservados. As rotas compiladas são exercitadas no recibo de produto separado. |
| [Clientes corrigidos](release-0.7.0-integration-delta.json) | 43 testes/260 asserções; quatro roots de tipos/grafo 2.992 sem diagnósticos | Inclui os 33 casos da base e dez regressões. Corrige os dois P2 com journal e limite HTTP durante leitura. Sem aplicações externas ou configurações reais. |
| [Wrappers QA](release-0.7.0-qa-harness-review-fix.json) | 44 selftests distintos: 26 dedicados e 18 helpers reutilizados, sem falha/erro/skip | Não são checks do produto instalado. Reforçam Jobs, readiness, preservação por checkpoints e cleanup limitado. |
| [PC final](release-0.7.0-coordinator-source-checks-final.json) | Fonte 8 testes/86 asserções; WPF próprio 10 checks; dois roots de tipos/grafo 1.094 sem diagnósticos | UIA/valor/invoke, minimizar/restaurar, caminho inválido e truncamento exercitados. Focus/maximize não executados; scroll comprova despacho. Job próprio encerrado de forma forçada e árvore vazia confirmada. |
| [Motion final](release-0.7.0-coordinator-source-checks-final.json) | 16 checks por facades do componente incorporado e sintaxe JS exit 0 | Pausa e atualização estática, incluindo os dois P2 do canvas; sem navegador/screenshot do motor nesse ensaio. |
| [Resolução de dependências](release-0.7.0-dependency-resolution.json) | 8 resoluções, Effect `4.1.0` e provider `3.0.19` com identidade compartilhada | Somente metadados, sem executar módulos, instalar dependências ou alterar lock. Não comprova tipos, build ou comportamento. |
| [Tipos integrados](release-0.7.0-integrated-types.json) | `server/src/routes.ts`: grafo 1.207, zero diagnósticos e `noEmit` | Inclui os layers integrados, sem typecheck global, execução de servidor ou aceite de motor. |
| [Originais](release-0.7.0-originals.json) | 19 arquivos conferidos, 17 iguais e dois diferentes; exit 1; sem ausentes/adicionados | Launcher e `.cmd` têm os mesmos hashes divergentes da estabilidade `0.6.0`. Referência/manifesto não alterados; verificação global não passou. |
| [Host nativo](release-0.7.0-native-build.json) | 10 bridge, 8 unitários Rust, 20 integração e self-test `0.7.0+local` aprovados | Motor não iniciado; perfil não modificado. Não prova instalação, UI integrada, WARP real ou inferência. |
| Conferência do host pelo auxiliar 5 | Arquivo `dist/native/CatHorizon.exe` possui 2111488 bytes e SHA-256 `82579a87…`, igual ao relatório | Leitura dos bytes; nenhum comando do host repetido. |
| Plano de referência | JSON válido; 35 IDs de famílias, 14 métodos/caminhos/offsets e seis vínculos de derivados coincidem com os índices existentes | Validação documental, sem execução do produto. |

Comando do build nativo informado no relatório do main:

```powershell
powershell -NoProfile -File tools/build_native_desktop.ps1 -Configuration Release
```

Este auxiliar não executou o comando nativo nem repetiu as suítes dos demais
responsáveis. Executou os testes isolados dos clientes na fase P2 anterior,
conforme seu recibo próprio; nesta fase apenas atualiza documentação e hashes.

A conferência anterior em 2026-12-11T22:16:28 UTC encontrou os dois tools de
procedência já editados depois do recibo dos 18 casos. O recibo identifica
`sync_070` como `5927b07c…`/27764 bytes e `test_070` como `4e995736…`/23948 bytes;
a leitura posterior encontrou `021cd735…`/28268 bytes e `11b654cf…`/27146 bytes.
O novo recibo de herança identifica esses dois hashes e seus 20 casos, sem
reatribuir os 18 anteriores aos bytes novos. O primeiro freeze pré-build conserva
a observação de divergência válida naquela etapa; não é reescrito.

O dry-run real do main falhou em
`Independent authorship evidence required: packages/core/test/cathorizon-jb-repository.test.ts`.
Esse teste já constava como independente/MIT no inventário `0.6.0`, com bytes
atuais iguais, mas não constava dos inputs compilados ou da lista independente
do browser. O guard exigia evidência nova mesmo para essa herança já registrada.
A correção aceita a linha histórica somente com todos os metadados exigidos e
hash/tamanho exatos; arquivo novo/editado ainda exige evidência, e cópias ou
declarações derivadas `5.6.0` continuam protegidas contra MIT conflitante.

Os 20 casos incluem duas regressões novas; a reprodução real delimitada foi
somente leitura do guard sobre a linha JB. O recibo não repete o dry-run
completo ou aplica selo na árvore real. A falha anterior continua no histórico;
planejamento completo, selo e build foram concluídos depois, com os recibos
próprios acima e sem nova execução dessas etapas por este auxiliar.

A herança web posterior acrescentou dois casos, totalizando 22, sem somar
reexecuções. A tentativa intermediária preservou exit 1 com
`Source changed during web inheritance tests.`; a rodada final confirmou
hashes estáveis dos dois tools. O dry-run completo passou com as 34 inscrições
e preservou os 184 inputs históricos. A elegibilidade exige inventário e
captura compilada anteriores, sem conceder MIT por nome de arquivo.

Em `release-0.7.0-originals.json`, os SHA-256 atuais divergentes são
`f05ebb78cf536b0e09bbe0823c38cf67ff42fa985beabec46d7bcbd22f9930c5`
para `GambiarraInfinite.exe`, 172201371 bytes, e
`b3e6172d389a626093212fe194ffe7de2264a47c404a2a9d6c2399798a5cf77c`
para `gambiarra.cmd`, 1112 bytes. A comparação dos dois recibos confirmou os
mesmos hashes registrados em `release-0.6.0-stability-reference-preservation.json`.
Não foi repetido o verificador pelo auxiliar; 17/19 e exit 1 não são PASS global.

## Resultados e falhas anteriores preservados

As contagens atuais substituem as rodadas anteriores do mesmo escopo; não são
somadas. O recibo de Web Models revisão 2 registra o freeze anterior 25/131 e
as falhas TS2352 das duas fixtures corrigidas antes do typecheck final.
Clientes conserva 33/201, a primeira rodada P2 40 PASS/2 FAIL/249 asserções e
o resultado posterior 43/260. As duas falhas P2 eram simulações que interceptavam
`rename` sem `unlink`; o harness de interrupção passou a cobrir ambos.

O recibo UI mantém as tentativas com erro de cleanup, colisão de aliases Solid,
changelog bloqueado e sincronização de fixtures. Os HTTP 503/409/502 induzidos
nas rodadas aprovadas são casos de erro deliberados, não falhas omitidas.
O recibo QA preserva nove falhas de subteste e um erro de cleanup da tentativa
anterior, corrigidos antes dos 44 selftests.

O novo freeze UI registra os hashes anteriores e acrescenta somente seis
cenários de bootstrap; não converte os resultados 26+15 em novas execuções
nem os atribui a todos os bytes alterados depois. O guard de procedência tem
dois contraexemplos com `AssertionError: ValueError not raised` antes do fix;
os 18 casos posteriores incluem os seis já existentes, sem soma de rodadas.

Transporte mantém dois erros da suíte legada: `Expected < 5000; received 12000`
em compactação Pollinations e `Selected WARP route is unavailable or unverified`
em fixture sem prova de WARP. Ambos ocorreram também com a fonte publicada
anterior no mesmo ambiente offline, 11 passes/2 falhas/28 asserções. Essa
reprodução não aprova a suíte ou o produto antigo e não reclassifica falhas.
O recibo também conserva as falhas iniciais de cancelamento e de tipos nas
fixtures anteriores aos 19/114 e ao typecheck final aprovados.

`release-0.7.0-coordinator-source-checks-final.json` preserva como predecessor
`release-0.7.0-coordinator-source-checks.json`: motion 13 e WPF 9 pertencem à
etapa anterior. Os resultados finais são motion 16 e WPF 10, com truncamento
UIA e canvas zero/estático corrigidos. As tentativas PC com import Effect
incorreto e WinForms sem os padrões UIA necessários continuam falhas.

## Contratos já localizados em fonte

Os arquivos core/handler de `cathorizon-client-integrations` e
`cathorizon-ui-state` já existem. A leitura de `server/src/routes.ts` identifica
ambos os layers no grafo de fonte. As rotas de clientes foram testadas por este
auxiliar em memória na correção P2, sem motor compilado. O contrato iniciado
pelo auxiliar 3 e atualizado pelo auxiliar 5 está em
[release-0.7.0-client-integrations.md](release-0.7.0-client-integrations.md).

| Superfície de fonte | Entrada/efeito observado | Limite |
| --- | --- | --- |
| `GET /_cathorizon/client-integrations` e alias `/_larpcode/unlimited` | Estado próprio passivo; inspeção de um cliente requer `inspect=1`, `client` e `consent=1` | Não retorna chave, quota fabricada ou prova de instalação/login. O handler exige autenticação configurada, origem local e origem da requisição compatível. |
| `POST <prefix>/plan`, `/toggle`, `/model`, `/restore` | Gera plano para alvo/cliente explícito; ainda não aplica arquivos | Mesmo toggle OFF prepara restauração, sem executá-la silenciosamente. |
| `POST <prefix>/sync` | Aplica plano revisado com `client`, `planId`, `planHash` e `confirm:true`, conferindo preimages | Plano expira em dez minutos e é consumido na aplicação. Mudanças posteriores bloqueiam restauração automática. |
| `POST <prefix>/export` | Mesmo plano revisado; retorna arquivo, por padrão com placeholder de credencial | Incluir chave exige `includeCredential:true` explícito. Cursor/Antigravity têm `canSync:false`, exportação descritiva manual. |
| `GET/POST /_larpcode/ui-state` | `{ok:true,state}`; merge `{state:{chave:string ou null}}` devolve contagem | Chaves até 180 caracteres, valores até 262144, soma até 2097152 e JSON até 16 MiB; campos sensíveis/prototype recusados. |
| `GET/POST/DELETE /_larpcode/ui-wallpaper` | Bytes de imagem, upload binário e remoção; ausente retorna 404 | 20 MiB, validação de tipo/magic bytes e `no-store`/`nosniff`; independente do Studio de 25 MiB. |

As rotas UI seguem senha/pairing quando exigidos e a política de origem/CORS.
Os módulos `web-models/accounts.ts`/`browser.ts`, manager, adapters, tipos,
plugin e handler têm freeze revisão 2 e provas próprias no recibo de contas.
O status é passivo; refresh de quota, verificação e login exigem ação explícita
e podem abrir browser próprio quando usados fora dos mocks. `installChromium:true`
retorna indisponibilidade, sem download implícito. Erros HTTP são sanitizados;
excesso do corpo Web Models retorna 413, enquanto clientes preserva 400.

## Resultado dos cinco auxiliares

O coordenador é `ses_da7d97228ffeSTLlfQIJGvBLXZ`; propriedade e coordenação
estão em [release-0.7.0-team.json](release-0.7.0-team.json). O quadro abaixo
registra os relatórios efetivamente lidos nesta etapa, com a execução serial
do motor, instalação e inferência atribuída ao main.

| Auxiliar e sessão | Evidência | Estado lido |
| --- | --- | --- |
| 1 — `ses_da31068acfferfJg5SEIzBl9o3` | [webmodels-accounts](release-0.7.0-webmodels-accounts.json), [transport-adaptations](release-0.7.0-transport-adaptations.json) | Contas revisão 2 26/138 e transporte novo 19/114 congelados, tipos focados sem diagnósticos. Duas falhas legadas de transporte reproduzidas no baseline e mantidas. |
| 2 — `ses_da3104d70ffeXxE43fY7EZykax` | [ui-delta](release-0.7.0-ui-delta.json), [compiled-visual-review](release-0.7.0-compiled-visual-review.json), [installed-visual-review](release-0.7.0-installed-visual-review.json) | UI/updater 26+15 anteriores e bootstrap posterior 6/6 preservados. Revisou três PNGs compilados e quatro privados da primeira UI instalada sem P2 no recorte; não comprova OFF global/handoff ou altera a falha original. |
| 3 — `ses_da3102fc0ffeUWDObwGa9VdugD` | [provenance-web-inheritance-fix](release-0.7.0-provenance-web-inheritance-fix.json), [configured-inference](release-0.7.0-configured-inference.json) | Guards finais 22/22 e dry-run completo real aprovados; 20/18/6 anteriores preservados. Entregou helper de inferência executado depois pelo main: Xingchi 18/18. Não atribuir aplicação do selo ou execução de modelo ao auxiliar. |
| 4 — `ses_da31015b4ffeI5peuiVK04yc1g` | [feature-coverage](release-0.7.0-feature-coverage.json), [qa-harness-review-fix](release-0.7.0-qa-harness-review-fix.json), [installed-ui-theme-guard](release-0.7.0-installed-ui-theme-guard.json) | 35 famílias, estado/wallpaper 32/145 e QA anterior 44 selftests preservados. Guard instalado final 30 selftests e 78 caches gerados, sem somar rodadas; main executou a UI aceita 11/11. |
| 5 — `ses_da30ff5acffezKuEZdxYklT5Z0` | [reference-plan](release-0.7.0-reference-plan.json), [integration-delta](release-0.7.0-integration-delta.json), [freeze pré-publicação](release-0.7.0-docs-final.json) e [freeze pós-publicação](release-0.7.0-docs-published.json) | Plano, clientes P2 43/260 e tipos sem diagnósticos concluídos; revisão PC/motion entregue e três P2 corrigidos pelo main. Publishers: 31 guards offline anteriores, sem nova execução. Oito textos pós-publicação e novo freeze, sem mudar inputs compilados; publicação e limpeza executadas pelo main. |

## Contratos da adaptação

Web Models migra a conta única em memória, preservando diretório/metadados,
e grava o formato de slots somente em ação explícita. Há conta ativa, escolha
de navegador, quota e cooldown com os limites do recibo. Uma quota
observada esgotada não pode virar disponível porque houve erro de refresh ou
reset de espera local. Limite de conversa e quota da conta têm efeitos diferentes;
troca de conta não deve repetir pedidos após texto ou raciocínio parcial.

As integrações de Claude Code, Codex, Antigravity e Cursor usam endpoint concreto
do gateway próprio, chave exclusiva, modelos elegíveis e backup/restauração.
Status e prévia não escrevem arquivos. O gateway mantém os privados, aliases
`8787` e autorreferência fora de seu catálogo; modelo explícito excluído retorna
404 antes de SSE. Não há ampliação dos nove provedores Infinite.

Configuração de cliente, exportação e execução real são níveis diferentes de
evidência. Cursor e Antigravity têm limites de consumidor/configuração; não
há promessa de equivalência à ponte de interceptação original. O suporte
Claude a `count_tokens` exige contrato específico; Messages existente não
aprova automaticamente esse endpoint. Quotas/membership falsos, CA, interceptação
TLS, mudanças globais de ambiente/registro e encerramento de clientes alheios
ficam fora da adaptação.

O backend `ui-state` troca dicionário de strings/null; StudioState possui schema
próprio. A compatibilidade usa arquivos próprios, sem converter preferências
arbitrárias para Studio nem ativar efeitos silenciosamente. O upload de
compatibilidade usa 20 MiB; Studio mantém 25 MiB e suas escolhas. Main integra
as rotas e os painéis preservando pets, OFF, marca de gato e sessões.

O PC independente acrescenta focus/window_state/scroll e metadados/InvokePattern/
ValuePattern UIA, limitado ao PID e à janela explícitos. A ferramenta pede
permissão canônica antes do helper e não oferece input global ou clipboard.
Senhas e leitura de valores UIA ficam excluídas; foco pode ser recusado pelo
Windows e o despacho não prova tratamento por todo controle. A WPF não exerceu
focus/maximize; o teste de scroll envia mensagens ao alvo próprio. O limite de
profundidade/irmãos/fila da árvore agora sinaliza truncamento.

O canvas de esforço pausa com blur, página oculta, offscreen, área zero,
movimento reduzido ou modo leve. O quadro estático acompanha a razão escolhida
sem agendar loop. O updater no Studio preserva `Drakksz/CatHorizon`, retry
explícito, adiamento da versão exata e execução da bridge somente por clique.
As provas usam facades/HTTP e bridge simulados; não baixam/verificam um setup real.

`cathorizon-ui-bootstrap.js` aguarda a instância autenticada de
`startUiPreferencesSync().ready` antes de avaliar os consumidores e o tema
preliminar. A entrada `assets/index.html` usa o bootstrap; os dois módulos de
entrada index existentes conservam seus bytes. Os seis cenários novos cobrem
as duas entradas, sessão por cookie/token da origem atual, OFF local,
remoção durante hidratação, erro e timeout. Um GET e uma instância por documento;
o Studio reutiliza o sincronizador, sem monkeypatch de `Storage.prototype`.

O prazo de 1400 ms limita somente a espera da hidratação, sem incluir download,
avaliação e renderização dos módulos. Falha/timeout libera a montagem e descarta
resposta tardia sem POST de defaults. A primeira raiz do cenário de timeout
foi observada em 2004,3 ms na fixture; não se promete abertura em 1400 ms.
OFF local e mudanças durante a leitura prevalecem. Os resultados 26+15 anteriores
continuam vinculados às identidades anteriores, sem reexecução generalizada.

Transporte usa arrays de mirrors do mesmo modelo, cancela perdedores e mantém
o stream vencedor cancelável. O rescue preserva ferramentas exigidas por
`tool_choice`/histórico e prioriza o catálogo até 16 definições; mais de 16
necessárias faz desistir desse rescue. As opções explícitas de effort/saída,
mensagens e credenciais mantêm seus contratos; não há alternância forçada de
direct/WARP/Tor ou renovação de quota. A escolha do vencedor ocorre em 2xx
com body, antes de comprovar texto ou término remoto; falha posterior não
inicia outra geração. A corrida pode iniciar dois pedidos antes do cancelamento,
que não desfaz processamento/cobrança remotos. EOF limpo conserva completador
de término herdado e não certifica conclusão upstream.

## Documentação e licenças

Os oito textos atuais identificam o aceite local, a publicação stable/latest
e a limpeza concluída `0.7.0`, preservando as três tentativas falhas de UI.
O primeiro freeze documental
`release-0.7.0-docs.json` conserva seus bytes e o retrato daquela etapa; não é
regenerado para fazer os textos atuais parecerem idênticos ao estado anterior.
O primeiro freeze pré-build `release-0.7.0-docs-prebuild.json` também permanece
intacto. `release-0.7.0-docs-prebuild-2.json` é também histórico: tipos
integrados, originais e herança de procedência com os limites daquela etapa.
`release-0.7.0-docs-final.json`, SHA-256 `9cb2b7…`, identifica os textos
pré-publicação da tag/ZIP/assets e fica intacto. O novo
[release-0.7.0-docs-published.json](release-0.7.0-docs-published.json) captura
os oito textos posteriores da branch e recibos de publicação/limpeza, sem
hash de si próprio. O relatório da equipe lido foi finalizado pelo main;
este auxiliar não o edita nem reatribui seus resultados históricos.
Esta edição não reaplica o selo, altera assets ou atualiza o relatório da equipe.

O main assumiu o HTML incorporado e acrescentou badge neutro `0.7.0` e guias
de contas, clientes e ações por janela. O recibo final do coordenador identifica
45309 bytes e SHA-256
`d75bc4dccaadb2537c6506cbe50131537418cbd0fe40d22ac3315944a5f0fc15`.
A revisão somente leitura conferiu 12 artigos, 71 IDs únicos, links locais e
ícones oficiais em bytes exatos. CSS, pesquisa JavaScript e ícones mantêm as
identidades anteriores. O auxiliar 5 não altera esses assets nesta fase, nem
repete o linkcheck HTML já concluído para esses mesmos bytes. Não há aprovação
visual do Docs por esse resultado estático. A prova visual compilada posterior
tem três capturas e recibo próprios; a instalação tem validação separada.

O P3 dos Docs `0.6.0` permanece `NOASSERTION`, como registrado em
`release-0.6.0-stability-package-review.json`. Este auxiliar não reclassifica
os três arquivos ou edita o inventário web nesta fase.
O histórico desta sessão registra o pedido de criar documentação própria
HTML/CSS/JS em 2026-12-10T23:15:30 UTC, a área exclusiva do auxiliar 5 e as
edições posteriores de conteúdo/tema. Os hashes `0.6.0` desses três arquivos
não aparecem nos manifestos das recuperações `5.0.1` ou `5.6.0`.

Esse conjunto fundamentou uma proposta histórica de atribuição própria ao main,
sem autorização para este auxiliar alterar inventários. A ausência de hash nos
originais sozinha não comprova autoria. O inventário atual foi lido e mantém
`NOASSERTION` nos três arquivos; o HTML registra
`origin: cathorizon_adaptation_of_recovered_source` e vínculo adicional `5.6.0`.
O registro canônico atual e o P3 histórico são preservados, sem reclassificação
por esta rodada documental ou presunção de licença para ícones e outros assets.

## Comandos e alcance deste auxiliar

Foram usados `rg`, leitura de arquivos, consultas read-only do ai-memory e
programas Python 3.13 com `-B` por stdin para JSON, vínculos, tamanhos e SHA-256.
O freeze pós-publicação captura os oito textos e identidades dos recibos e
inputs consultados em somente leitura. A conferência documental limita-se aos
hashes/tamanhos, UTF-8/conflitos e destinos novos/alterados nos textos. O
linkcheck HTML anterior é reutilizado somente porque seu hash permanece o
mesmo; links externos não são buscados. O recibo histórico
[release-0.7.0-docs-prebuild-2.json](release-0.7.0-docs-prebuild-2.json)
não descreve os bytes atuais nem será regenerado.

Não há novos testes ou execução de produto, navegador, modelos, rede, Cargo,
build, instalação, snapshot ou publicação nesta fase documental. As suítes de
clientes da etapa P2 permanecem identificadas no relatório específico. Não
foram lidos HOME/configurações de clientes reais; referências, perfis,
credenciais, inventários e recibos anteriores permanecem preservados.

## Estado da entrega e atualizações futuras

Publicação stable/latest e limpeza dos nove escopos estão concluídas. Os oito
textos compõem a atualização documental pós-publicação da branch, identificada
pelo recibo próprio. O registro de sincronização/push tem prova separada;
tag, Source ZIP e assets preservam o freeze pré-publicação. Não há nova execução
de produto ou limpeza nesta fase documental.

Para uma atualização funcional futura, escolha nova versão conforme SemVer,
novo selo, build, manifesto e recibos. O código editável e fontes nativos,
tools/assets, lock e patches foram mantidos. Reinstale `node_modules` com Bun
`1.4.4`, `bun install --cwd source --frozen-lockfile --ignore-scripts`.
O builder exige dependências instaladas; o empacotador aceita dependências
da instalação ou payload `v0.7.0` verificado, em saída livre. Ele cria
`analysis/release-$Version-engine-inputs.json` somente se ausente e recusa
bytes divergentes se existir. Os exemplos `0.7.0` descrevem a base congelada:
não sobrescreva esse manifesto ou reaplique selo completo sobre o produto
publicado. Não se promete determinismo ou reproduzir `c37c655f…` só pela SOURCE.

A integração e a publicação já estão autorizadas; não há nova etapa de permissão.
Este documento referencia o aceite local do main e os recibos próprios de
build, instalação, UI e inferência, além dos recibos remoto e de limpeza.
Saúde/listagem ou resposta de fixture não substitui inferência real. Não há alegação de
equivalência integral, quota ilimitada, eficácia universal ou ausência de malware.
