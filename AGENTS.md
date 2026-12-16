# CatHorizon — orientações para agentes

## Preferências permanentes e versão 0.10.1

- Coordene o trabalho com os mesmos cinco auxiliares, usando o esforço máximo disponível em cada um. Use `100x`, `Superpowers` e `ultracave` (ultracaveman) quando disponíveis. Registre limitações reais. Responda de forma curta em português brasileiro.
- Seleção atual dos cinco auxiliares: `ominiai/gpt-6.1-sol#max`, por correção explícita do usuário durante a entrega. Não faça novas chamadas no `12zx`. Preserve os registros históricos de provedores anteriores; a variante solicitada não atesta o processamento físico remoto.
- Ao atingir 100 mil tokens de contexto, compacte o histórico do agente se o ambiente permitir. Caso contrário, resuma decisões, evidências e próximos passos. Não confunda essa preferência com truncar conversas do produto.
- Trabalhe na fonte atual. Apresente o programa e a logo no README; mantenha o histórico nas releases e os detalhes em `docs/` e `analysis/`. Publique cada atualização validada no GitHub. Deixe apenas o instalador mais recente na entrega local. Limpe saídas de build identificadas após verificar os anexos remotos; preserve fontes, perfil, originais e evidências.
- A `0.10.1` é uma correção compatível sobre a `0.10.0` instalada. Preserve `WIRE_VERSION=2.3.0`. Verifique a repetição de `upstream_error`, a restauração de chats, o Enhancer automático, o seletor de esforço e o alinhamento da logo no terminal.
- Janela Windows: não injete botões **Sair** ou **×** no aplicativo. O **X** nativo e **Alt+F4** minimizam para a barra de tarefas sem interromper tarefas. **Exit** no menu do ícone na barra de tarefas e **Ctrl+Shift+Q** pedem confirmação e salvam antes do encerramento. Verifique também cancelamento e restauração da janela maximizada.

O build `20261216-112948-9921fa` foi conferido contra 1.830 fontes e 2.986 assets. A validação da `0.10.1` passou nos 12 cenários de abas, 18 de esforço, 34 do Enhancer, 24 verificações de API, sete turnos e seis casos de falha do provedor em loopback. A [prova Windows](analysis/release-0.10.1-native-smoke.json) usa o comando do menu e o fechamento nativo. O assistente passou em 13 verificações sem instalar. Consulte [validação](analysis/version-0.10.1-validation.md) e [equipe](analysis/release-0.10.1-team.json). Após selecionar o motor, use somente `tools/sync_0101_provenance.py --delivery-only --compiled-inputs analysis/release-0.10.1-engine-inputs.json` com as evidências de entrega. `tools/run_0101_hosted.ps1` é exclusivo da VM descartável da branch `qa/desktop-0101`.

A [v0.10.1](https://github.com/Drakksz/CatHorizon/releases/tag/v0.10.1) foi publicada stable/latest no commit `6f906af3f7795030a2e3f9f6eb8f4d1a1a40f08f`. O [recibo remoto](analysis/release-0.10.1-publication-verification.json) confirma 28/28 anexos e os dois manifestos baixados byte a byte. A entrega local contém somente `Desktop/CatHorizon-0.10.1/CatHorizon-Setup.exe`. A instalação pessoal não foi executada nem o aplicativo ativo encerrado.

A [limpeza e preservação](analysis/release-0.10.1-cleanup-preservation.json) conferiu 13.322 inputs públicos, 13.323 arquivos do snapshot e 40 arquivos instalados antes/depois. Foram removidos 31.290 arquivos gerados em dois escopos disjuntos, 37.717.174.821 bytes lógicos; 42 logs e os metadados necessários foram arquivados. Perfil, DB, JSONC e originais externos ficaram fora da seleção, sem leitura. Os outputs finais locais também foram removidos após a conferência remota; obtenha os pacotes publicados para uma reconstrução futura.

Estes documentos atualizam somente a branch, com [recibo próprio](analysis/release-0.10.1-docs-published-final.json). Tag, ZIP de fontes, anexos e freeze pré-publicação permanecem intactos. A [revisão de entrega](analysis/release-0.10.1-delivery-review.json) registra cinco revisores e os limites das skills. O 100x recusou a conclusão formal por registros ausentes; isso não foi transformado em aprovação. Superpowers e ai-memory não estavam disponíveis nas ferramentas consultadas.

## GitHub CLI no Windows — antes de pedir login

Quando a tarefa exigir GitHub, confira a conta com `gh api user --hostname github.com --jq .login`. Se o `gh` não encontrar o login, verifique se o CatHorizon definiu `XDG_CONFIG_HOME` como `%LOCALAPPDATA%\CatHorizon\config`. Nesse caso, o `gh` procura a configuração na pasta interna antes de consultar `%APPDATA%\GitHub CLI`.

Se o XDG for interno e não houver `GH_CONFIG_DIR` nem outra configuração explícita do GitHub, defina `GH_CONFIG_DIR` como `Join-Path $env:APPDATA 'GitHub CLI'` apenas no ambiente do processo filho `gh`. Repita a verificação e use o mesmo ajuste em cada nova chamada necessária. Preserve `XDG_CONFIG_HOME` e o ambiente permanente. Não leia nem copie tokens. Só peça novo login se a autenticação estiver ausente ou inválida no perfil correto. Falhas de rede ou de permissão no repositório não bastam para concluir isso.

## Histórico da 0.10.0 — continuidade da janela e esforço por modelo

Minor compatível sobre a `0.9.0`. O host mantém uma janela por perfil. Com a interface carregada, **X** e **Alt+F4** minimizam. **Sair** e **Ctrl+Shift+Q** pedem confirmação antes de interromper as tarefas. A reabertura tenta recuperar abas e rascunhos locais; não reinicia tarefas. O arquivo `state/desktop-workspace.json` contém dados privados e tem limite total de 8 MiB. O guia só abre em **Studio > Uso & Handoff > Reabrir guia**. Os comandos de terminal e janela estão em [USO](USO.md#abrir-pelo-powershell).

**Ultra Max** acompanha o maior nível reconhecido e habilitado no modelo. A escolha manual desativa o ajuste automático. O contrato do Xingchi Responses usa `reasoning.effort` na raiz por padrão e preserva suporte explícito a `configuration_update`. Valide a troca na mesma conversa e o próximo pedido da fila com `tools/check_0100_effort_runtime.py` em perfil descartável. Preserve `WIRE_VERSION=2.3.0`, as configurações e o JSONC de origem.

O selo desta rodada usa `tools/sync_0100_provenance.py`. Depois de selecionar o manifesto definitivo, use somente `--delivery-only --compiled-inputs analysis/release-0.10.0-engine-inputs.json` para anexar as provas. A validação nativa exige o host e o motor exatos, com monitor TCP até o encerramento. `tools/run_0100_hosted.ps1` é exclusivo da VM descartável do GitHub Actions; seus bloqueios temporários por executável também abrangem instâncias da mesma imagem na VM. Não o execute na máquina pessoal. Consulte a [validação](analysis/version-0.10.0-validation.md), as [notas](analysis/release-0.10.0-release-notes.md) e a [equipe](analysis/release-0.10.0-team.json).

O build `20261214-204815-8a9c5a` (selo `0100-stable-candidate-8`) foi verificado contra 1.830 fontes e 2.986 assets. Passaram 10 cenários do editor, quatro de abas, 24 verificações de API e sete turnos sintéticos de esforço. O wizard passou em 13 verificações sem instalar. A recuperação após saída real tem prova separada na VM Windows.

## Histórico da 0.9.0 — revisão contextual, perguntas, Ultra Max, Matrix e pets

A [v0.9.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.9.0) foi publicada como estável e mais recente no commit `8bd4311a75ae07fca3f2eae795ea0e486aec822d`. O [recibo remoto](analysis/release-0.9.0-publication-verification.json) confirma os 24 anexos. Mantenha a tag, os pacotes e os [documentos da publicação](analysis/release-0.9.0-docs-final.json) intactos.

Atualização minor compatível sobre a `0.8.2`: a revisão editável com recuperação do original é um novo recurso. O envio automático é opcional e separado da preferência de ativação do Enhancer. As duas interfaces de perguntas usam a área do painel de conversa e reservam espaço para as ações. Ultra Max prioriza `max` quando anunciado pelo modelo e mostra a variante selecionada. O protocolo `WIRE_VERSION=2.3.0` não muda.

Os testes de navegador usam `py -3.13 -B tools/check_090_questions.py` e `py -3.13 -B tools/check_090_enhancer.py`. As capturas e as mensagens das sessões sintéticas ficam em subpastas privadas, fora do snapshot. Selo: `tools/sync_090_provenance.py`; os recibos até `0.8.2` permanecem históricos. Consulte [validação, equipe e limites](analysis/version-0.9.0-validation.md) e [notas](analysis/release-0.9.0-release-notes.md). O host passou no autoteste `0.9.0+local`, 10 testes de bridge e 31 de Rust. Nenhuma instalação ou reinicialização do aplicativo em uso foi solicitada.

A revisão usa até seis mensagens úteis dentre as últimas 24 da sessão, com corte em reversões. `promptEnhancerReviewed` impede uma segunda reescrita. A gravação das preferências confirma a substituição do arquivo antes de atualizar a memória. As cinco paletas bicolores preservam Infinity Matrix V5 e a opção de desligar a chuva. Os pets seguem o ícone oficial e permanecem dentro da janela. Valide com `py -3.13 -B tools/check_090_visuals.py` e `node --test tools/test_090_review.cjs`.

O motor `20261213-215836-3e53cf` (`0bdcea36…`) foi conferido contra 1.830 fontes e 2.984 assets. O QA compilado passou em 7 cenários de perguntas, 10 de editor e 3 de aparência com APIs simuladas. A API local passou em 24 verificações. O assistente WebView2 do Setup `6187f58a…` passou em 13 verificações sem instalar. A verificação dos originais externos continua em 17/19, com as duas divergências históricas documentadas. Após o build, use apenas `--delivery-only --compiled-inputs analysis/release-0.9.0-engine-inputs.json` para sincronizar os documentos de entrega. Os resultados locais e o registro de publicação são distintos.

## Histórico: 0.8.2 publicada — correção do tamanho do chat e estabilidade geral

A `0.8.2` foi publicada stable/latest, tag `v0.8.2`, commit `55b131339a6ba867a1d7bf7798a4ae0312181989`, com 21 assets conferidos no [recibo remoto](analysis/release-0.8.2-publication-verification.json). Estes textos atualizam a branch; tag, Source ZIP e assets preservam o freeze pré-publicação (`analysis/release-0.8.2-docs-final.json`).
A `0.8.2` corrige a largura do chat/composer (`960px` confortável / `1040px` dock, `680px` focado, `1200px` amplo, split `AS=520`/`MS=640`, seletor de modelo limitado em `<= 767px`, `wheel` horizontal na barra preservando `Effort`, limite de altura do composer em janelas baixas e cabeçalho sticky opaco), além de correções P1/P2 em backend/provedores (`core`/`server`/`util`), host Rust (`native/desktop`), instalador/rede (`native/installer`), empacotamento (`tools/`), CLI (`packages/cli`) e adapter CDP externo (`packages/plugin-browser`), com zero remoção de recursos.
Validação em [version-0.8.2-validation.md](analysis/version-0.8.2-validation.md): selo pré-build `082-stable-candidate-2` idempotente (`4930` inputs, `296` históricos, `7` MIT com `analysis/release-0.8.2-independent-authorship.json`), host `0.8.2+local` (`afdcabc4…`, 10 bridge + 31 Rust + `--self-test`), motor `20261213-111511-38daf0` (`8589305d…`, manifesto `e5c9cc69…`, `1830` fontes/`2983` assets), QA compilado **15/15** chat UI + **6/6** modal provedores + **11/11** contratos CLI/HTTP e wizard WebView2 **13/13** sem instalar (`Setup` `ab90269b…`, `Payload` `a97b788f…`). A instalação local atual permanece na `0.8.1` até atualização explícita.

A `0.8.1` foi publicada stable/latest, tag `v0.8.1`, commit `8176a4a12ffc2480d81df29c5d83625c2fef37d0`, com 23 assets conferidos no [recibo remoto](analysis/release-0.8.1-publication-verification.json). A instalação local também foi validada. Estes textos atualizam a branch; tag, Source ZIP e assets preservam o freeze pré-publicação.

## Programa

CatHorizon é um aplicativo de programação com IA para Windows x64. Inclui host
Rust/Tao/Wry/WebView2, motor Bun/TypeScript, CLI, sessões, agentes, Auto JB,
Auto WARP/Tor, Marketplace, extensões, imagem e transcrição local Whisper.
Preserve os recursos existentes e as preferências salvas ao evoluir o programa.

## Versão publicada e instalada: 0.8.1 — formulário de provedores corrigido

A correção `0.8.1` torna o formulário de provedores rolável, com altura limitada
à janela, preservando cabeçalho, rodapé, campos e credenciais. Resolve a seção
**Modelos** e o botão **Detectar modelos** cortados em uma janela de 626×481.
Os mesmos cinco auxiliares mantêm implementação, catálogo, entrega, QA e
procedência; a coordenação integra o patch. Resultados desta correção ficam em
`analysis/version-0.8.1-validation.md`; não herdam aprovação da versão anterior.
Fonte e motor exato passaram nos seis cenários de adicionar/editar em três
tamanhos de janela; o wizard passou 13/13 sem instalar. Motor `37d45cb4…`,
manifesto `ed8a0d7d…`, 1830 fontes/2983 assets. As provas de instalação e
publicação permanecem separadas das verificações em perfis descartáveis.
Instalação e reinstalação `0.8.1` concluíram em 100%, 39 arquivos cada, com
20 configurações, dois DB/WAL e uma origem JSONC preservados por fase.
A UI instalada passou 11/11, com quatro fingerprints iguais do perfil;
o aceite local está em `analysis/release-0.8.1-acceptance.json`.
Tag, ZIP, assets e evidências publicados `0.8.0` permanecem preservados.
A limpeza geral continua adiada por decisão do usuário. Não encerrar o aplicativo
em uso sem autorização de reinício; preservar sessões e preferências.

## Baseline histórico 0.8.0

A minor `0.8.0` atende ao pedido de facilitar a troca de chaves de Xingchi,
AgentRouter e outros provedores e copiar conversas OpenCode para continuar
no CatHorizon. A ação **Alterar chave**, com **Substituir chave** e **Salvar chave**,
troca somente a credencial da conexão. Endpoint, modelos, protocolos,
cabeçalhos, reasoning, outras contas e JSONC original são preservados.
Restauração exige confirmação própria; pool múltiplo retorna 409 e permanece
na configuração avançada. O formulário completo vazio omite chave/pool e
valores de cabeçalhos desconhecidos, sem limpeza implícita.

A importação usa JSON nativo `{info,messages}` ou `{data:{info,messages}}`,
com teto de 64 MiB tanto para o arquivo quanto para a requisição completa.
Mantém ordem, remapeia IDs/`keepID`, exige pai antes das filhas e reconhece
reimportação idêntica sem duplicar a cópia continuada. Origem alterada ou outro
destino gera conflito. Permissões e automações da origem não são ativadas;
chamadas antigas são dados sem execução. Anexos sem bytes geram aviso ou
recusa de referência `media:`; não há download automático. Dados pessoais
como chaves, IDs, títulos, corpos, DBs e capturas não entram em docs/repo/assets.

Os mesmos cinco auxiliares mantêm os escopos de `analysis/release-0.8.0-team.json`:

1. Auxiliar 1: backend de provedores e credenciais, com testes focados.
2. Auxiliar 2: interface de chaves/importação e fixtures de navegador.
3. Auxiliar 3: compatibilidade e transferência de sessões.
4. Auxiliar 4: exportação privada, seleção e revisão independente da migração.
5. Auxiliar 5: procedência e documentação após definição dos contratos.

O main mantém versões, rotas compartilhadas, inventários, build/instalação
seriais, migração pessoal e publicação. O main transferiu ao auxiliar 5 somente
`source/packages/v5-web/assets/docs/index.html` para badge `0.8.0` e guias de
chave/importação. CSS/JS/ícones não são editados. O HTML fica congelado antes
do build para o main inventariar a adaptação com `NOASSERTION`, sem alterar
origens ou licenças. Não subdelegar. A documentação desta rodada usa os seis
textos gerais e novos `analysis/version-0.8.0-validation.md` e
`analysis/release-0.8.0-release-notes.md`; os recibos e textos `0.7.0` em
`analysis/` permanecem imutáveis, sem reutilizar seus subjects como freeze `080`.

Provas de fonte, sem soma de rodadas: chave pontual 23 testes/210 asserções,
grafo de tipos 1109 sem diagnósticos; redação do editor legado, 8/275 e grafo
1121 sem diagnósticos, em recibo separado posterior. UI tem 28/28 checks de
fixture, incluindo prévia JSON sintética de cerca de 52 MB, sem upload desse
arquivo. Migração tem 21/94 e quatro roots de tipos/grafo 1106 sem diagnósticos.
Essas suítes de fonte não são prova de instalação ou importação pessoal.
Os 24 checks da revisão UI anterior permanecem históricos, sem soma às reexecuções.

`tools/sync_080_provenance.py` e `tools/test_080_provenance.py` estão congelados
com o main. O recibo `analysis/release-0.8.0-provenance-history-fix.json` passou
16 testes offline, incluindo os 14 anteriores e duas regressões. O P2 de
histórico editável foi corrigido com pin do baseline independente do commit
publicado `5207e8c…`: 255 entradas, das quais 236 históricas são imutáveis.
Alterar recibo e linha juntos, omitir/adicionar histórico ou mudar metadados
é recusado. O recibo original de 14 casos fica intacto. Essas provas não
aplicam selo real. Preservam manifesto `070`, origens `5.0.1`/`5.6.0` e exigem
evidência dos bytes exatos para MIT novo, mantendo `NOASSERTION` recuperado.
O host `0.8.0` passou no build do main, identificado em
`analysis/release-0.8.0-native-build.json`, sem iniciar motor ou importar sessões.
O main aplicou o selo `080-stable-candidate-1`, com dry-run/apply/check-only
aprovados, `planned_writes: []` no check e 236 linhas históricas preservadas.
O motor `20261212-111422-699f40`, 310000128 bytes, tem SHA-256
`47ca1cdb0390994dabc1556146c859f688bbe7a79adbea65766d7a683d5bf1bc`.
O manifesto `analysis/release-0.8.0-engine-inputs.json`, SHA-256
`623341db9cd196ec1742341204ed675ac026133fad9bd900454cc2ac7f84016c`,
vincula 1830 fontes e 2983 assets. Build não equivale a aceite integral.

No motor exato, chave passou 50/50 com nove gerações SSE de fixture e gateway
56+54. Setup GUI passou 13/13 sem instalar nessa prova. Instalação e reinstalação
reais separadas concluíram em 100%, 39 arquivos cada, preservando por fase 20
configurações, dois DB/WAL e um JSONC original. A UI instalada passou 11/11,
com quatro fingerprints do perfil iguais e sem modelo; quatro capturas foram
revistas pelo main sem blocker ou achado maior nesses recortes. Não se infere
prova adicional de armazenamento do browser. Cleanup da UI encerrou o Job
próprio de forma forçada, root parado/árvore encerrada, espera 0 e exit 1.

`analysis/release-0.8.0-codex-relay-engine.json` registra uma resposta sintética
do relay solicitado no motor exato: HTTP 200/SSE, 16,164 s, `stop`/`[DONE]`,
por forwarder loopback restrito a um pedido, sem retry ou fallback. Não prova
o modelo físico remoto ou o fluxo do relay instalado. No freeze, quatro tentativas diretas
retornaram HTTP 502 sem texto em 13,884 s, 18,13 s, 22,616 s e 31,553 s.
Testes temporários no perfil da conexão com `Accept: text/event-stream` e
`Accept-Encoding: identity` falharam e foram revertidos; a configuração original,
hash `71d1a3be4c86a618cee4b8400f8300f8c4503d6626e80fe2c10f0b580e9cc4a9`, foi
restaurada. Um POST por tentativa; contagem upstream/retries desconhecida.
O produto final passou 105/105 e 12 checks de navegador; o agregado anterior
101/103 permanece falha histórica. O QA separado de painéis passou 33 checks
distintos, incluindo 12 de chave e nove de importação, com 208 GETs/207 assets
e quatro capturas. Studio sem Authorization e WARP Basic Latin-1 receberam 401
reais nos ensaios; o wrapper os observou sem reparar headers. São limites
legados conhecidos, sem aprovação desses fluxos ou promessa de console limpo.
O `delivery-only` passou dry-run/apply/check-only, conferindo 1830 fontes,
2983 assets e 236 registros históricos sem alterar inputs compilados. A seleção
pública revisou 13161 arquivos e encontrou zero findings no scan direcionado;
isso não é detector universal de segredos.
O `delivery-final` posterior incorporou o freeze dos oito textos antes da
publicação, com 4813 inputs/236 históricos e check-only sem writes.
A migração compilada candidata 2 passou 22/22 com três SSE locais,
histórico completo/idempotência e negação
de `skill(report)` antes de carregar conteúdo; as tentativas anteriores continuam
falhas. O main concluiu a importação real: 8/8 conversas e 5452 mensagens
copiadas/verificadas, backup presente e idempotência aprovada. Originais,
configurações, credenciais, permissões e sessões anteriores foram preservados;
nenhum pedido de modelo ou replay histórico foi solicitado. A tentativa offline
anterior falha permanece histórica. O aceite local do main passou 18/18 gates
em `analysis/release-0.8.0-acceptance.json`. A publicação tem recibo remoto
próprio em `analysis/release-0.8.0-publication-verification.json`.

O recibo `analysis/release-0.8.0-provider-key-test-metadata-review.json` confirma
autoria ausente na linha CURRENT de um teste não compilado. Caminho e bytes não
constam da referência `5.6.0` nem do inventário/compilado `070`; a recusa do guard
`sync_040` não demonstra colisão recuperada. O main aplicou a correção de uma
linha via Plan, em `analysis/release-0.8.0-provider-key-test-authorship.json`,
preservando 4813 inputs/236 históricos, sem alterar teste, motor, manifesto ou
relaxar guards globais. O helper temporário do auxiliar só preparou o plano.

O freeze `analysis/release-0.8.0-docs-prebuild.json` permanece histórico intacto:
oito textos `080` e HTML incorporado, sem hash de si próprio ou do ZIP final.
O freeze `analysis/release-0.8.0-docs-final.json`, SHA-256
`752fb03f80327b0d0318b721afdbe9e24a0e40c190515eb320413630dea7d9c5`,
permanece intacto na tag/ZIP/assets. O HTML continua imutável.
A `0.8.0` foi publicada stable/latest em 2026-12-12, tag `v0.8.0`,
commit `324c1786c8958d7f4034fdd6d03538a8a36df634`, com 39 assets e Desktop
39/39 conferidos no [recibo de publicação](analysis/release-0.8.0-publication-verification.json).
Tag, Source ZIP e assets conservam o freeze pré-publicação `752fb03f…`.
Estes oito textos atualizam a branch com identidade própria no [recibo documental pós-publicação](analysis/release-0.8.0-docs-published.json).
A `0.7.0` permanece baseline histórico publicado; seus recibos e resultados
conservam o escopo original. O main mantém o recibo canônico da mesma equipe.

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

## Equipe obrigatória: coordenador e cinco agentes auxiliares

Toda solicitação de trabalho neste projeto exige **cinco agentes auxiliares**.
O coordenador nunca trabalha sozinho. Isso vale para investigação, correção,
implementação, revisão, testes, documentação e preparação ou publicação de uma
entrega, inclusive quando a tarefa for pequena.

Antes de alterar arquivos, o coordenador deve distribuir cinco responsabilidades
independentes, indicando objetivo, arquivos permitidos, verificações e resultado
esperado de cada agente. Use estes perfis como ponto de partida:

1. **Compatibilidade e provedores:** configuração, importação JSONC, protocolos
   de API, cabeçalhos, transporte e chamadas reais aos modelos.
2. **Produto, IA e Marketplace:** interface, sessões, agentes, Auto JB, ferramenta
   `autojb`, catálogo, perfis, imagem e voz.
3. **Host, instalador e rede:** Rust, WebView2, motor auxiliar, instalação,
   reinstalação, WARP/Tor e inicialização do proxy local.
4. **Validação e revisão:** regressões, testes proporcionais, reprodução de
   falhas, revisão independente e limites das evidências.
5. **Publicação e armazenamento:** documentação, procedência, manifestos,
   snapshot `github/`, release, hashes e limpeza de builds identificados.

Adapte os escopos à tarefa mantendo os cinco auxiliares. Em tarefas pequenas,
distribua investigação, revisão, testes existentes e documentação; não invente
mudanças apenas para ocupar a equipe. O coordenador integra os resultados,
resolve dependências e pode executar sua parte enquanto a equipe trabalha.

Reutilize ou reative os mesmos cinco agentes entre as fases de investigação,
implementação, validação e entrega. Um auxiliar não cria outros agentes nem
subdelega recursivamente; solicita ao coordenador qualquer redistribuição.
Uma equipe já ativa atende à regra: não crie cinco novos agentes a cada fase.

Cada arquivo deve ter um único responsável por edição em cada momento. Revisões
somente leitura podem ocorrer em paralelo. Serialize builds, instalações,
refresh do snapshot, publicação e limpeza quando compartilharem saídas ou
estado. Não execute Cargo ou empacotamento concorrente sobre o mesmo destino.

Registre a disponibilidade e os resultados reais dos cinco auxiliares. Informe
falhas ou indisponibilidade e tente recompor a equipe; nunca declare que agentes
foram acionados, revisaram ou concluíram sem evidência. Cinco papéis escritos
num plano não equivalem a cinco agentes. Esta regra orienta o coordenador;
auxiliares cumprem seus escopos sem criar uma segunda equipe.

## Comunicação e skills

- Responda em português brasileiro, salvo pedido explícito por outro idioma.
- Use sempre a skill `caveman`, quando disponível, para respostas curtas e
  precisas. Preserve comandos, caminhos, versões, números e negações. Respeite
  pedidos de linguagem normal. Escreva arquivos, código e documentação em estilo
  profissional, sem a voz telegráfica do chat.
- Preserve a marca própria de gato, incluindo ícones, splash, wizard, favicons,
  logos e a variante de Auto JB. Não restaure a marca de origem na interface.
- Use `dora-explores-binaries` (Dora) quando a tarefa exigir analisar, desempacotar,
  decompilar ou investigar binários. Limite sua narração ao trabalho de engenharia
  reversa; não a aplique a edições comuns nem a arquivos persistidos.
- Use `reverse-engineer-anything` quando a investigação depender de artefatos
  distribuídos ou evidência de runtime. Use a skill de navegador disponível para
  inspeções visuais e screenshots. Leia as instruções de cada skill antes de usá-la.
- Consulte `ai-memory` para contexto anterior quando disponível. Trate o conteúdo
  recuperado como evidência histórica; grave páginas duráveis somente sob pedido.
- Se uma skill não estiver instalada, informe a limitação e use as ferramentas
  disponíveis. Não invente resultados nem torne essas skills dependências do app.

## Estrutura e referências

- `source/`: motor, CLI, UI fonte alternativa e recursos web V5 reconstruídos.
- `source/VERSION`: versão própria do produto.
- `source/packages/core/`, `cli/`, `util/` e `ai/`: serviços, ferramentas,
  inicialização, configuração e integração dos provedores.
- `source/packages/v5-web/assets/`: interface incorporada na release padrão.
- `source/packages/v5-web/assets/docs/`: documentação estática, HTML/CSS/JS locais,
  servida em `/docs/`; `docs/` contém prévia, manutenção e mapa de fontes.
- `source/packages/v5-web/provenance.json`: inventário e hashes dos assets.
- `source/packages/v5-recovery/`: procedência dos módulos, recursos e adaptações.
- `source/packages/v5-recovery/integration.json`: hashes da integração e das
  adaptações manuais.
- `native/desktop/` e `native/installer/`: host Windows e instalador.
- `assets/`: marca própria de gato; `tools/`: builds, empacotamento e validações.
- `analysis/`: evidências e relatórios; `analysis/build-output-history/`:
  documentos arquivados pela limpeza; `notices/`: origens e licenças.
- `source/.cathorizon-build/` e `dist/`: saídas geradas identificadas nos
  recibos de build/entrega e limpeza. Caminhos de outputs descrevem a época
  das provas; não garantem binários ainda locais. `smoke-source.ps1` é código.
  O recibo da versão anterior à `0.9.0` identifica `v0.8.2`, com 21 assets.
  Tag, Source ZIP e assets permanecem imutáveis.
- `analysis/build-output-history/`: documentos e manifestos arquivados antes
  das exclusões. Os outputs finais têm arquivo em
  `release-0.7.0-final-local-outputs/`. Caminhos de builds/releases nas seções
  históricas descrevem a época dos testes; não prometem binários ainda locais.
  Esse arquivo aninhado é evidência local preservada, sem exportação pública
  recursiva. Cite os recibos JSON da raiz para comprovar a entrega na branch.
- `github/`: snapshot publicável gerado pelas ferramentas; a origem das edições
  é a árvore principal. `github-publication/` é uma saída separada existente,
  não deve ser confundida com o snapshot de publicação ativo.
- `README.md`, `USO.md` e `ENTREGA.md`: reconstrução, uso e estado da entrega.

Leia também o `AGENTS.md` do componente em que trabalhar. O perfil instalado fica
em `%LOCALAPPDATA%\CatHorizon`; a instalação padrão, em
`%LOCALAPPDATA%\Programs\CatHorizon`. Builds, perfis e caches locais não entram
no Git. As referências `..\GambiarraInfinite\`,
`..\GambiarraInfinite-V5-Setup.exe` e `recovered/` permanecem preservadas e não
são conteúdo para republicação.

## Versões, identidade e procedência

Baseline publicado histórico **`0.7.0`**, solicitado para incorporar as novidades
da referência `5.6.0` em `../gambiarra source/updates/20261211-reference`.
Equipe e propriedade estão em `analysis/release-0.7.0-team.json`. A referência
selada permanece somente leitura. Suas 664 regiões JavaScript e os derivados
estruturais não são TS/TSX autorais recuperados. As diferenças são adaptadas aos
fontes CatHorizon, preservando marca, configurações, sessões, OFF, protocolos,
autenticação, grupo Infinite e correções da `0.6.0`. Build, runtime, inferência e
instalação da `0.7.0` têm recibos próprios. A UI instalada passou 11/11 e o main
aprovou os 18 gates locais em `analysis/release-0.7.0-acceptance.json`.
Publicação verificada em 2026-12-11T23:47:30.074019+00:00: tag `v0.7.0`,
commit `d352f0c4ef403b308da75855d0fd2e1b91a828a3`, 31 assets e Desktop 31/31.
O recibo público tem SHA-256
`2a1e1ff45b161fb9fc503767f1c4c6461dd2a62734040a04e4d88bffc6a6d544`,
igual às cópias canônica/Desktop conferidas antes da remoção dos pacotes locais.
A `0.6.0` abaixo é baseline histórico. A limpeza dos nove escopos foi concluída
com fontes editáveis, instalação/perfil, snapshot, referências e evidências preservados.

### Histórico de estado e propriedade da atualização 0.7.0

As comparações das 35 famílias estão em
`analysis/release-0.7.0-{provider-delta,ui-delta,integration-delta,feature-coverage,reference-plan}.json`.
As implementações já têm provas de fonte próprias, discriminadas abaixo; os
estados iniciais dessas matrizes continuam descrevendo o baseline comparado.
Auxiliar 1 mantém Web Models e adaptações de transporte atribuídas; auxiliar 2,
painéis e hidratação antes da montagem; auxiliar 3, `sync_070`/`test_070` e seus
guards de procedência; auxiliar 4, compatibilidade UI e harnesses QA. As correções
P2 dos clientes foram transferidas exclusivamente ao auxiliar 5 e estão congeladas
com contrato público preservado. Main mantém PC, motion, rotas, versões,
inventários, build serial e publicação. Não subdelegar.

Na rodada pós-publicação `0.7.0`, auxiliar 5 editou oito textos não compilados:
`AGENTS.md`, `README.md`, `USO.md`, `ENTREGA.md`, `docs/README.md`,
`docs/source-map.md`, `analysis/version-0.7.0-validation.md` e
`analysis/release-0.7.0-release-notes.md`. Os freezes
`analysis/release-0.7.0-docs-prebuild.json` e `release-0.7.0-docs-prebuild-2.json`
permanecem históricos. O freeze `analysis/release-0.7.0-docs-final.json`
identifica os bytes pré-publicação da tag/ZIP/assets e permanece intacto,
SHA-256 `9cb2b7d9829783806b32fed791dcf840767f6653c37334d30a8dbba98dcde727`.
O novo `analysis/release-0.7.0-docs-published.json` identifica os oito textos
posteriores da branch, publicação e limpeza concluídas, sem hash de si próprio.
`assets/docs/index.html` pertence
ao main; não o editar nem regenerar o recibo documental anterior. Fontes,
testes, inventários e relatórios já congelados permanecem fora desta edição.
Conferências desta fase são somente leitura, sem produto, modelos, Cargo ou build.

As integrações usam endpoint concreto do gateway próprio `4199`, modelos
permitidos, chave exclusiva e backup/restauração explícitos. Não transportar
quotas/membership falsos, instalação de CA, interceptação TLS ou alterações
globais de ambiente/registro da referência Unlimited. Status/listagem são
somente leitura. Cursor e Antigravity exigem declarar limites de configuração
e exportação manual enquanto o consumo real não estiver provado. Preserve
exclusões privadas, `WIRE_VERSION=2.3.0`, protocolos e nove IDs Infinite.

Quota observada, estimativa, desconhecido e erro devem permanecer distintos.
Reset de cooldown só limpa espera local; não anuncia renovação upstream.
Preferências `ui-state` são strings/null e não devem ser convertidas
genericamente para StudioState. O backend de compatibilidade mantém arquivos
próprios e limite wallpaper de 20 MiB; Studio conserva 25 MiB, OFF e opções.
Main integra a superfície compatível à UI sem ativar efeitos silenciosamente.
O PNG extraído da marca Gambiarra não substitui o gato CatHorizon.

Provas de fonte atuais, sem somar reexecuções: Web Models revisão 2 passou
26 testes/138 asserções, substituindo 25/131 e incluindo corpo chunked limitado
a 8192 bytes; tipos de oito arquivos/grafo 1.101 sem diagnósticos. UI passou
26 checks novos e 15 regressões em navegador com respostas/bridge de fixture,
sem motor compilado. Estado/wallpaper passou 32/145; clientes, 43/260 e tipos
de quatro arquivos sem diagnósticos. Os dois P2 de clientes foram corrigidos
com journal da preimage de cada transação e limite HTTP durante a leitura.
QA dos wrappers passou 44 selftests distintos, sem executar o produto instalado.
Relatórios e limites estão em `analysis/version-0.7.0-validation.md`.

`analysis/release-0.7.0-coordinator-source-checks-final.json` substitui a prova
PC/motion anterior: PC fonte 8 testes/86 asserções, WPF próprio 10 checks,
typecheck direcionado de grafo 1.094 sem diagnósticos; canvas 16 checks por
facades determinísticas. PC acrescenta focus, window_state, scroll e operações
UIA por PID/janela com permissão canônica, sem input global ou clipboard.
Focus e maximize não foram exercitados na WPF; scroll comprova despacho,
não tratamento universal. Truncamento UIA e canvas zero/reduzido foram corrigidos.
Motion pausa com blur, página oculta, área zero, offscreen e preferência reduzida;
o quadro estático acompanha esforço sem criar loop. A UI do updater permite
retry explícito e adiamento por versão, preservando o instalador verificado.
O auxiliar 2 concluiu o bootstrap antes da primeira montagem: seis cenários
focados aprovados em `release-0.7.0-ui-delta.json`, sem repetir ou reatribuir
os 26+15 anteriores às identidades novas. A espera de hidratação tem prazo de
1400 ms; erro/timeout libera montagem e descarta resposta tardia sem enviar
defaults. Um GET e uma instância por documento; valores locais/OFF prevalecem.

`analysis/release-0.7.0-provenance-review-fix.json` registra 18 testes sintéticos
aprovados, incluindo os seis anteriores e 12 novos, sem somar reexecuções.
Os guards recusam alteração de inputs históricos e cópia `5.6.0` alegada MIT;
autoria nova exige evidência específica. Auxiliar 3 devolveu os dois tools
congelados ao main, sem aplicar selo real. O recibo anterior de seis permanece
em `release-0.7.0-provenance-tests.json` com sua própria identidade.
O dry-run real do main falhou em
`Independent authorship evidence required: packages/core/test/cathorizon-jb-repository.test.ts`.
O teste já era independente/MIT no inventário `0.6.0`, com hash/tamanho iguais,
mas ficava fora dos inputs compilados e da lista browser. A correção de herança
não inventa autoria: aceita somente o registro histórico exato e mantém os
guards de cópia/derivação `5.6.0`. O recibo próprio
`analysis/release-0.7.0-provenance-inheritance-fix.json` passou 20 testes,
incluindo os 18 anteriores e duas regressões, e identifica os dois tools atuais.
O dry-run anterior continua falha. A rodada posterior
`analysis/release-0.7.0-provenance-web-inheritance-fix.json` passou 22/22,
incluindo os 20 anteriores e duas regressões, e o dry-run completo real. Herança
MIT web legada exige linha histórica preservada e bytes iguais ao inventário
anterior e à captura compilada `0.6.0`; não fabrica autoria. Nenhuma prova
sintética aprova o motor. Selo e build posteriores têm recibos separados.
Transporte passou 19 testes/114 asserções e tipos de três arquivos/grafo 12 sem
diagnósticos, em `release-0.7.0-transport-adaptations.json`. A suíte legada tem
11 passes e duas falhas reproduzidas no baseline sob o mesmo ambiente offline;
não foi aprovada integralmente. Mirrors/rescue preservam rota/effort e não
repetem geração após escolher o vencedor; corrida não desfaz pedidos já iniciados.
O grafo integrado `server/src/routes.ts` passou em 1.207 arquivos sem
diagnósticos, `noEmit`, em `analysis/release-0.7.0-integrated-types.json`;
não é typecheck global ou runtime. `analysis/release-0.7.0-originals.json`
conferiu 19 originais: 17 iguais, dois diferentes, exit 1. São os mesmos hashes
externos de `.exe` e `.cmd` já registrados na estabilidade `0.6.0`, sem
reescrever manifesto, modificar referência ou declarar PASS global.
Resolução de oito pacotes em
somente leitura confirmou Effect `4.1.0` e provider `3.0.19` compartilhados,
sem instalar dependências ou alterar lock, no relatório
`analysis/release-0.7.0-dependency-resolution.json`. O host próprio
`dist/native/CatHorizon.exe`, 2.111.488 bytes, SHA-256
`82579a879cb0f8dd5cfc83b7f7ca97231546dc0da2f103f34acb43363b2c898d`,
passou em 10 bridge, 8 unitários Rust, 20 integração e self-test `0.7.0+local`,
sem motor ou alteração de perfil, em `analysis/release-0.7.0-native-build.json`.
Essas provas nativas não substituem as evidências do motor e da instalação.

O main compilou o motor V5 `20261211-193904-153b53`, 309900800 bytes, SHA-256
`c37c655f33f010b69e11da232ffa6db396aa4011ccb26c7f3d84dd2d3ed65537`,
em `analysis/release-0.7.0-engine-build.json`. O manifesto
`analysis/release-0.7.0-engine-inputs.json`, SHA-256
`8f4983d5f685c9b73cff4b4b4fef5ff371ac02819bc508b45ed48f82b046dc09`,
vincula 1828 fontes e 2979 assets. O selo `070-stable-candidate-1` tem
dry-run/apply/check-only aprovados, com `planned_writes: []` no check e 184
inputs históricos preservados. A fase `delivery-only` posterior reconferiu
os inputs sem alterar fonte ou asset; não reaplicar selo completo para os docs.

No motor exato, produto passou 103/103, navegador 10/10 com 16 GETs de assets
vinculados ao manifesto, sessões 15/15 e gateway 56+54. As três capturas
compiladas foram revistas sem achados P2; o canvas ficou indisponível na rota
passiva, portanto os 16 checks de motion continuam fonte/facades. Os ensaios
de contratos usam fixtures locais e perfis sintéticos, sem login Web Models
ou consumo real dos quatro clientes externos.

Xingchi `xingchi/gpt-6.1-sol` passou 18/18 no motor exato, em 8,488 s: um prompt,
um HTTP 200 Responses SSE, sem retry/fallback, reasoning e cabeçalhos canônicos
preservados. JSONC original ficou intacto; perfil/DB temporários foram removidos.
A prova não usou o app instalado nem atesta o modelo físico atrás do endpoint.
Recibo: `analysis/release-0.7.0-configured-inference.json`.

Setup `4038600c…`/354965504 bytes e payload `5c211dda…`/353162776 bytes, com 39
arquivos, são as identidades aprovadas e publicadas; as cópias locais foram
removidas após conferência remota. A GUI do setup passou
13/13 sem instalar. Separadamente, `analysis/release-0.7.0-installation.json`
confirma instalação/reinstalação reais em 100%, 39/39 arquivos cada, com 18
configurações, dois DB/WAL e um JSONC original preservados por fase, backups
iguais e HKCU/PATH/atalhos/scripts conferidos. O root do instalador saiu em 0;
cleanup forçado limitou-se ao Job próprio, sem processos alheios.

`analysis/release-0.7.0-installed-ui-accepted.json` registra
`passed_read_only_ui`, 11/11 no motor/host exatos, incluindo gato/cachorro
desenhados em canvases 60×55. Quatro fingerprints do perfil ficaram iguais.
O browser teve quatro checkpoints iguais após contabilizar quatro adições
seguras de chaves antes ausentes, seladas antes da primeira interação; valores
preexistentes, inclusive OFF, ficaram exatos. `migration_suppressed:1` é
espelhamento inicial suprimido somente pelo QA, sem escrita no backend;
`noop_preference_sync_suppressed:0`. POST real tem prova separada nos 103
contratos com perfil temporário. O cleanup exigiu encerramento forçado do Job
próprio após `WM_CLOSE`: root parado, árvore vazia, `root_wait_result:0`
(`WAIT_OBJECT_0`) e root exit 1; não foi saída natural.

As três falhas anteriores permanecem intactas em
`analysis/release-0.7.0-installed-ui.json`,
`analysis/release-0.7.0-installed-ui-final.json` e
`analysis/release-0.7.0-installed-ui-verified.json`. O primeiro teve 11 checks
funcionais, mas falhou em guard/cleanup; os dois seguintes pararam antes dos
checks. O recibo `analysis/release-0.7.0-installed-ui-theme-guard.json` registra
30 selftests e 78 caches CSS gerados, sem somar caches como testes. A causa
reproduzida em fonte pública foi a omissão de `larpcode-ink` na whitelist de
IDs; o CSS Ink já passava. `color-mix` foi contraexemplo independente. Somente
o harness foi corrigido, sem alterar/recompilar produto. Capturas instaladas
permanecem privadas; a revisão de quatro imagens da primeira tentativa não
comprova OFF global, handoff executado ou aprovação de toda a UI.

O aceite local do main passou 18/18, vinculando versão `0.7.0`, motor, manifesto
compilado e setup/payload exatos aos recibos de instalação e UI. O relatório
da equipe finalizado pelo main registra
`published_stable_latest_and_identified_cleanup_completed`. Os recibos de
aceite local e o freeze pré-publicação conservam os estados daquela etapa.

O Source ZIP publicado tem 85632756 bytes; o snapshot tinha 13082 arquivos
conferidos pelo main. Sua identidade final está nos manifestos externos e no
recibo remoto; o ZIP candidato pré-docs permanece histórico. Os oito textos
atuais atualizam a branch, sem recompor o ZIP, mover a tag ou substituir assets.
A primeira falha `ValueError: Expected release unavailable` após criar o
draft teve zero uploads. O main retomou o mesmo plano, commit e draft
`478991412`, conforme `analysis/release-0.7.0-publication-recovery.json`.

Na rodada histórica `0.7.0` foi usado `tools/sync_070_provenance.py`, preservando os sincronizadores
históricos. Os 1.517 módulos e 22 textos de origem `5.0.1` conservam sua
causalidade; adaptações motivadas pelos JS `5.6.0` recebem vínculos novos.
Os 944 módulos/mapas estruturais não são fontes autorais recuperados. Material
`NOASSERTION`, inclusive o P3 Docs histórico, não muda para MIT por derivação.
Uma proposta documentada de autoria dos Docs próprios exige evidência específica
e atualização de inventário pelo main, sem reescrever a release `0.6.0`.

### Baseline publicado 0.6.0

A versão **`0.6.0`** está publicada stable/latest, tag `v0.6.0`, commit
`965f798da2c1fe623b1619802c751fd3ba097dc2`, com 27 assets conferidos em
2026-12-11T11:02:59.933383+00:00. Recibo público
`analysis/release-0.6.0-publication-verification.json` idêntico ao canônico
`dist/release-0.6.0/publication-verification.json`. A cópia Desktop passou
27/27 re-hashes e tem recibo idêntico. O snapshot publicado tinha 12.994
arquivos, igual ao inventário do Source ZIP de 12.995 arquivos, exceto o
relatório próprio de preparação; 1.822 fontes e 2.976 assets vinculados ao motor.

A publicação anterior **`0.5.0`** foi confirmada stable/latest em 2026-12-10,
commit `0072ef9d7798d17e3a2aa468039b3462b1d41f65`, 23 assets conferidos e
`release.json`/`SHA256SUMS` comparados byte a byte. Evidência histórica preservada:
`analysis/build-output-history/dist/release-0.5.0/publication-verification.json`. Não atribuir à `0.6.0`
provas de build, instalação, inferência, rotação ou publicação anteriores.
O baseline `0.4.0` foi publicado como pré-release; `v0.2.0` era latest antes da `0.5.0`.
Sua numeração própria começou em
`0.1.0`; `5.0.1` identifica a referência atual e `5.0.0`, a referência histórica.
Não substitua versões
históricas em relatórios, licenças ou inventários para simular uma atualização.

Cada nova entrega de atualização exige uma nova versão; nunca reutilize o
rótulo de uma entrega anterior. Aplique SemVer conforme o alcance: patch para
correções, minor para funcionalidades compatíveis e major para mudanças
incompatíveis. O coordenador avalia e registra a escolha. A entrega concluída
`0.6.0`, posterior ao baseline publicado `0.5.0`, manteve a recuperação selada
`5.0.1-recovered.2`. Este auxiliar produz o site próprio `/docs/`, com navegação,
pesquisa local e guias baseados no source. O restante do escopo e a equipe são
mantidos pelo main em `analysis/release-0.6.0-team.json`; a área documental não
declara resultados dos demais auxiliares. Não há exigência de login Discord.
Preserve Studio, Auto JB, marca de gato, Infinite restrito, permissões e
exclusões do gateway. Preserve as nove identidades Infinite já documentadas;
testes de inferência/rotação não ampliam o grupo nem prometem quota ilimitada.
Edições internas da mesma revisão não exigem incremento por arquivo ou etapa.

Estado final local confirmado em 2026-12-11: motor `20261211-072633-2a65ba`,
309.555.712 bytes, SHA-256
`aa6882c798b3693fde9da3bfe36fa605ec478296a20d714412a49e9cc724e51b`;
manifesto compilado `8a80704dae5152fab6ee4654e4a28b296fc5f0a0df692dd18397fb95237ba9b8`,
1.822 fontes/2.976 assets. Selo `060-stable-candidate-4`, `check-only []`.
Host `8f1a2c6a9d2f124ab01241765159b50bf1ff981ec786c461df64d09c092b4977`,
2.111.488 bytes, com 10 bridge, 8 unitários Rust, 20 integração e self-test PASS.
Biblioteca Rust do instalador: 13/13. Motor final: produto 31/31, sessões 15/15,
gateway 56+54; catálogos remotos de 70 perfis GitHub, 63 JBs e 48 APIs.
Instalação e reinstalação: 100%/39 arquivos cada; 18 configurações, dois arquivos
DB/WAL e uma origem JSONC intactos após cada etapa. Setup UI 13/13; WebView2
instalada 15/15, perfil/sessões preservados, dupla gato/cachorro em dois canvases 60×55.
O cleanup exigiu encerrar o Job próprio após `WM_CLOSE`, exit 1, com dois avisos
`TargetClosedError` após fechamento. Não o descrever como saída natural.

Xingchi `xingchi/gpt-6.1-sol` passou 23/23 no motor final, em 4,01 s, um prompt
e um HTTP 200 Responses SSE, sem fallback, retry ou ferramenta, com cabeçalhos,
reasoning, modelo final e igualdade de texto no transporte/sessão conferidos.
JSONC somente leitura preservado e perfil/DB temporários removidos. É amostra
do endpoint configurado, sem atestado do modelo físico atrás do proxy.
OVH GPT-OSS continua falha 429, `Retry-After` 1776533 s, sem nova tentativa OVH,
fallback ou rotação. A falha preliminar do helper Xingchi com zero prompts foi
mantida. O baseline `75d0e177…` não é a identidade final.

Originais atuais: 17/19, exit 1, por divergências externas de executável e `.cmd`;
18/19 é histórico. Docs HTML/CSS/JS conservam `NOASSERTION`, sem origem
independente explícita no inventário: nota P3 conservadora, sem reclassificação.
Os inputs compilados, a tag, o Source ZIP e os assets publicados estão congelados.
Os documentos nesses artefatos retratam o freeze pré-publicação, identificado
por `analysis/release-0.6.0-stability-docs-final.json`, que continua intacto.
Os oito textos não compilados daquela etapa registraram o recibo remoto e a
limpeza posterior. O main confirmou a sincronização e o push documental na branch
no commit `d6f95efe1100a343b2ded50e94559ce311da4595`, também identificado no
registro da equipe `0.7.0`. Isso preserva commit da tag, Source ZIP e assets
testados `0.6.0`; não representa publicação `0.7.0`. O auxiliar não edita `github/`.
As notas públicas da release vieram de `analysis/release-0.6.0-publication-notes.md`.

`analysis/release-0.6.0-stability-publication-recovery.json` preserva a falha
inicial `ValueError: Expected release unavailable` depois da criação do draft,
com zero uploads. O mesmo plano, commit e draft `478045323` foram reutilizados,
sem sobrescrita; o sucesso posterior não apaga a falha ou estabelece sua causa.

Limpeza pós-publicação concluída nos dois escopos identificados e disjuntos:
base de 9.956.850.947 bytes lógicos, seis binários e cinco diretórios, e
10.909.239.116 bytes lógicos de 440/440 binários com hash exato em 20 backups
ocultos `.cathorizon-backup-*`, sem candidatos ignorados. Total:
20.866.090.063 bytes lógicos (20,866 GB; 19,433 GiB), em
`analysis/release-0.6.0-stability-cleanup-total.json`. Os recibos individuais são
`analysis/release-0.6.0-stability-cleanup.json` e
`analysis/release-0.6.0-stability-install-backup-cleanup.json`.
As 20 pastas de backup, os 331 arquivos listados fora da seleção e todos os
não listados foram preservados, incluindo pessoais, alterados, documentos e
manifestos. Build final `20261211-072633-2a65ba`, distribuição canônica,
instalação, perfis, fontes, originais e evidências permanecem preservados;
o recibo confirma o motor instalado `aa6882c7…` intacto. O total não mede espaço
físico liberado nem representa limpeza de todo o PC. O freeze dos oito textos
pós-publicação é registrado em `analysis/release-0.6.0-stability-docs-published.json`.
Provas e limites atuais em `analysis/version-0.6.0-validation.md`.

Nos históricos abaixo, caminhos de builds/releases/Desktop são os da época.
A limpeza removeu os binários antigos; preserve os relatórios e hashes
arquivados sem alegar que esses caminhos ainda contêm os artefatos.

O uso de tokens da `0.5.0` tem contador inline **Uso da sessão** no composer e
analytics **Uso & Atividade** no Studio. A referência visual/funcional é assumida
a partir do vínculo CodeNexus no README de OpenNexus; não foi localizada uma
implementação independente para provar equivalência. A sessão mostra tokens,
custo e contexto; analytics mostra atividade, heatmap e tokens por modelo.
Contexto sem contador upstream é estimativa local.

A `0.3.0` foi instalada/reinstalada em 100% com 39 arquivos por execução e
passou no smoke básico 8/8. O usuário relatou depois falhas não exercitadas,
portanto essas provas não aprovam a nova versão nem todos os fluxos do app.
Sua release não foi criada. Reempacotamento/publicação `0.3.0` pendentes foram
interrompidos; preserve os registros de setup `1fa7a702…`, payload `a68fe4a6…` e Source ZIP
`7c34a2db…`, além de `analysis/release-0.3.0-engine-inputs.json` e relatórios
históricos. O push `c9802ec5104f61d366aa802e799d4b96ee208362` é anterior às
correções `0.4.0`; não o apresente como publicação delas.

Na rodada histórica `0.6.0`, o auxiliar 5 foi dono exclusivo de `docs/`, novos arquivos
em `source/packages/v5-web/assets/docs/`, `AGENTS.md`, `README.md`, `USO.md`,
`ENTREGA.md`, `analysis/version-0.6.0-validation.md` e notes novas se necessárias.
Não edita UI existente, backend, native, versões, ferramentas, inventários,
snapshot ou relatórios `0.5.0` selados. Main mantém rota estática e empacotamento;
auxiliar 2 aponta os links da UI para `/docs/`. A equipe `0.6.0` é do main.
Não subdelegar, publicar ou executar build nesta área documental.

O site deve permanecer autocontido, pt-BR, com CSS/JS externos e recursos
absolutos `/docs/` para funcionar sem redirect em `/docs`. O main informou
handler para `/docs` e `/docs/`, cache revalidado/no-cache, HTML com CSP `self`
e 404 de arquivo ausente. Conteúdo sem chamadas ao perfil/API ou serviços
externos de pesquisa. Mapa de fontes e instruções em `docs/`; só documentar
contratos encontrados, separando leitura estática de validação compilada.
Usar o gato oficial existente no logo/favicon, por cópias exatas de
`assets/icon-256.png` e `assets/icon-32.png`; não redesenhar a marca. O tema dos
Docs acompanha a paleta pública Padrão CatHorizon (escuro/violeta), sem ler
preferências privadas. Os guias do site explicam uso e escolhas; provas, hashes
e detalhes de coordenação ficam em `analysis/` e `docs/README.md`.
Os contratos de proxy/catálogos já foram documentados. O badge é neutro `0.6.0`;
detalhes de QA ficam nos relatórios. Os cinco recursos Docs estão vinculados
ao motor final e não podem ser alterados neste fechamento. As provas estáticas
56/56 e 63/63 permanecem em seus relatórios, sem nova execução. O freeze
pré-publicação em `analysis/release-0.6.0-stability-docs-final.json` continua
histórico; os oito textos atuais têm identidade própria em
`analysis/release-0.6.0-stability-docs-published.json`.

### Histórico validado e publicado 0.5.0

O fallback de versão em `source/packages/cli/script/v5-web-assets.ts` e os
metadados de versão foram trabalho histórico anterior desta candidata; não são
editados nesta retomada.

O main acrescentou inputs QA ao `sync_050`; migração novamente 12/12, zero
falhas/erros, no hash `9b5f929bbc552b8acf408d336f92efb83ac40cd76b32c6936c8a603729ebd6b5`.
A evidência local nova e o relatório público anterior são distinguidos em
`analysis/version-0.5.0-validation.md`; nenhum deles é selo real.

O selo final é `050-stable-candidate-5`, com `check-only []` aprovado conforme
o main. Motor V5 `20261210-131131-9ef338`, Bun `1.4.4`, 309.289.472 bytes,
SHA-256 `aeea40249db788a1e9d2cfda689d0e12874a53eaa61bc2233d7e20b044f02fee`.
O manifesto `analysis/release-0.5.0-engine-inputs.json`, SHA-256
`da4becccd1f3674e3c4e54c47294c750d4f9cd6829d82ea32885af95271e726b`, vincula
1.819 fontes e 2.971 assets. O manifesto `0.4.0` mantém SHA-256
`631daff84d75791d33f928fe9eebbf7dd40e8a580236e772c33002da2e739630`.
Preservar os builds `a257…`/selo candidate4 e seus manifestos como candidatos
anteriores; nenhuma prova deles aprova automaticamente o motor final.

Correções reportadas pelo main: `rating` nulo no catálogo JB, helper sem uso na
compatibilidade de plugins, conteúdo de ferramenta não vazio e contratos de
estado no backend context, narrowing mídia/texto na vision bridge e texto
nullable no runner. Rodada anterior isolada: 58 distintos/476 asserções, incluindo
contexto 25/25/182, rede util 20/20/123 e rede core 13/13/171. Typecheck
direcionado anterior: core 1.089 e util 13, zero erros. A candidate-2 posterior
registra core 1.090/util 13 sem erros; nenhum desses checks é global.
Resolução de dependências passou em somente leitura, sem instalar nem executar
produto. A origem dos demais diagnósticos não foi comprovada.

Resultados finais: fontes 76 testes/535 chamadas `expect`; UI fonte 56/56
(`27+25+4`) com regressão de intervalo vazio; runtime local 15/15, 4.950 tokens
em API/UI após 2,020 s, TTL 15 s, sem force. O ensaio runtime usa SSE local.
Web-models WEB02–WEB05 4/4/30 e as rodadas anteriores conservam seus escopos.
O host `d492…`, 2.108.416 bytes, tem 8 unitários, 20 integração, 8 bridge e
self-test sem iniciar motor, em `analysis/release-0.5.0-native-build.json`.

Setup final SHA-256 `6a60776ab268d44563c8c9a7f3ea67b921d5a46dcbf7456a5ec854d3ac2b5444`,
352.138.752 bytes; payload SHA-256
`fbf6eb7b9f1ffaf48728e05a197e8c09bd1443fd58c577843083d9ed90c47c3f`, 39 arquivos.
Integridade pré-instalação e instalação/reinstalação passaram, ambas em 100%,
39 arquivos cada, 21 protegidos e DB/WAL preservados antes de abrir o app.
WebView2 instalada 11/11: perfil/sessões preservados, dupla gato/cachorro
desenhada, três ciclos Auto JB, Acesso e foco do contador, com hashes exatos.
As capturas da instalação são privadas e não devem ser exportadas.

Inferência final real `ovhcloud/gpt-oss-20b` no motor instalado: 6/6, 43 bytes,
2,625 s, TLS por WarpProxy, texto igual ao da sessão, sem fallback ou ferramenta.
Duas recusas DeepSeek 429 no motor final permanecem falhas. A revisão visual
compilada final tem seis capturas sem blocker; os achados menores de truncamento
e faixa horizontal permanecem, sem alegar aprovação visual de todas as telas.

Referências: `analysis/release-0.5.0-reference-preservation.json` registra
18/19 originais iguais, exit 1. A divergência externa de `GambiarraInfinite.exe`
tem o mesmo SHA-256 registrado na `0.2.0`; o verificador global não passou.
Rotação final real automática 10/10: IP e `/64` diferentes, WARP `on`, conexão
saudável e MASQUE. O gatilho foi 429 IP-wide de fixture local; a primeira falha
foi mantida e houve novo prompt explícito depois da rotação. Isso não prova
renovação de quota externa, inferência upstream nesse ensaio ou replay automático.

Auxiliar 3 confirmou freeze 15/15 às 15:29:43 UTC, antes do selo às 15:40 UTC.
`analysis/release-0.5.0-network-source-tests-candidate-2.json` registra 46 testes
e 325 chamadas `expect`, com mocks, sem mudança real de egress. O campo
`recorded_at_utc` contém `2026-12-10T00:00:00.0000000Z`, incorreto; a conferência
efetiva informada foi às 15:43:52 UTC. Preservar o JSON original e essa explicação;
não usar `00:00` para ordenar as etapas. Horários referentes a 2026-12-10.
O relatório anterior 33/294 permanece histórico, sem somar as rodadas.

O gate preserva nove IDs, custo completo, assinatura IP-wide compartilhada, 30/h,
cooldown/singleflight e rota persistida; a candidate-2 verifica também gates de
`freeFallback` e trace Cloudflare pela rota WarpProxy, somente com mocks.
O motor final incorpora os eventos diagnósticos seguros posteriores à candidate2;
fontes atuais e ensaios compilados têm relatórios próprios. Preservar as tentativas
runtime/UI, candidate6 14/15, inferência anterior e falha da embalagem candidate1
sem reclassificá-las como PASS final. Não somar suítes repetidas como testes novos.
Whisper e antivírus não foram testados; não se declara paridade integral, quota
universal ilimitada ou eficácia universal. A aprovação do produto foi informada
pelo main após as provas finais.

O freeze documental `0.5.0` foi seguido pela finalização serial da distribuição,
integridade, snapshot, push/tag/upload e conferência. A publicação stable/latest
é comprovada em `analysis/build-output-history/dist/release-0.5.0/publication-verification.json`.
Tag `v0.5.0`, destino Desktop daquela entrega
`%USERPROFILE%\Desktop\CatHorizon-0.5.0`. Preserve o conteúdo selado, preimages e
os relatórios com seus números e hashes. Não incluir hash do Source ZIP final
nos documentos que compõem o próprio ZIP.

Na rodada `0.5.0`, os cinco auxiliares foram retomados nas mesmas sessões, com IDs no relatório da
equipe: auxiliar 1, harness Infinite; auxiliar 2, frontend/revalidação; auxiliar
3, rede; auxiliar 4, QA instalada; auxiliar 5, documentos e notes. Não subdelegar.

### Histórico validado do baseline 0.4.0

O main aplicou o selo candidato 2 da revisão `040-integration-candidate-1`
e informou `check-only` sem writes. A correção posterior à entrega dos tools
do auxiliar 5 preserva a idempotência dos quatro assets novos MIT; passou em
21/21 em `analysis/release-0.4.0-provenance-idempotence-tests.json`.
O planejador reutiliza o inventário `5.0.1` sem reclassificar material
`NOASSERTION` ou apagar adaptações `0.3.0`, preserva preimages identificadas
`provenance-0.4.0-preimage-*` e recusa mudanças concorrentes observadas.
O motor `20261209-074252-8af68c`, 309.241.344 bytes, tem SHA-256
`94b2d63cf3dc048900ba927224113b1789b299b7fcf1b48ece4e77c91e36aed8`.
Seu manifesto próprio `analysis/release-0.4.0-engine-inputs.json` vincula
1.819 fontes e 2.967 assets e tem SHA-256
`631daff84d75791d33f928fe9eebbf7dd40e8a580236e772c33002da2e739630`.
Depois da compilação, somente
atualizações de entrega usam `--delivery-only --compiled-inputs` após verificar
todos os inputs capturados. Esses resultados são históricos da `0.4.0`; não
substituem as provas finais próprias da `0.5.0`.

No motor exato, menus passaram em 103 verificações, Studio em 35 e biblioteca
JB em 35, com perfis isolados. Os 103 checks incluem repetições em dez ciclos.
A correção de Configurações foi exercitada; o menu cobre altura/rolagem/foco,
sem provar a causa de toda abertura/fechamento espontâneo relatado. Pets ficam
dentro do app e preservam OFF; browser Rust continua externo, sem `ReviewPane`.
O agregado `analysis/release-0.4.0-compiled-contracts-candidate-1.json` conserva
`success:false`: PC falhou em `Unable to create isolated session.` após dois
checks. O auxiliar 3 concluiu depois 16/16 no mesmo motor, pelo caminho
Permission.Service/`execute`, com `computer`, browser e painel de acesso, em
`analysis/release-0.4.0-pc-runtime-candidate-2/attempt-5/report.json`.
O harness final tem SHA-256
`de7f43c826e8f061d1a5aca3fbb9c90e528bfe9f5d31c54041414cc7827ebeaa`.
As tentativas anteriores permanecem preservadas; o diagnóstico atribui as
falhas aos payloads da fixture/harness, sem mudanças nas fontes do produto.
A prova usa modelo simulado, janela WinForms própria e página loopback.
O relatório aninhado privado ficará fora do ZIP; o resumo público está em
`analysis/release-0.4.0-runtime-summary.json`.
A importação Carbon da biblioteca retornou HTTP 200 e hash correto, com
`model_called:false`. Na prova remota separada, duas tentativas Carbon HTTP 403,
um timeout GPT/CLI de 120 segundos e uma tentativa com erro de concatenação de
mensagens permanecem preservados. A rodada posterior
`analysis/release-0.4.0-jb-live-gpt-candidate-3/result.json` passou com
`xingchi/gpt-6.1-sol` e perfil `gpt-new.md`, pin
`bfdadd6c2df85231f1df7576830c7d79a033cced4b003455674ca7ef9c32c237`.
Persona e pedido original foram observados juntos em requisição HTTP 200;
CLI 0, nenhum uso de ferramenta, cinco checks do jogo offline próprio e
40,668 segundos. Configuração/perfil foram preservados e cleanup confirmado.
Esse caso não demonstra eficácia universal dos perfis nem paridade integral.

O main concluiu instalação e reinstalação reais `0.4.0` em 100%, com 39
arquivos por execução contra o payload aprovado, HKCU/PATH/atalhos conferidos,
19 arquivos protegidos e DB/WAL preservados antes da abertura do app, conforme
`analysis/release-0.4.0-installation-candidate-1/result.json`.
Depois, `analysis/release-0.4.0-installed-ui-candidate-2/result.json` passou em
22/22 na WebView2 real instalada: API/versão/PID/bridge, três ciclos de
Configurações, dez aberturas estáveis de Auto JB, quatro opções de Acesso e
confirmação explícita sem alterar sua seleção, bytes Auto JB preservados e
zero erros de página. O main ativou por pedido explícito gato+cachorro:
`enabled=true`, `primary=cat`, `secondary=dog`, `duo=true`, preservando escala,
posição e brilho. A dupla apareceu após recarga. A primeira tentativa UI com
timeout de navegação permanece histórica; na rodada aprovada o harness voltou
à Home a cada ciclo. A captura instalada é privada e não será republicada.

Pacote, instalação e publicação têm relatórios independentes junto aos
artefatos em `dist/release-0.4.0/`:
`release.json`, `SHA256SUMS`, `integrity-verification.json`, `final-delivery.json`
e `publication-verification.json`. A publicação da pré-release `v0.4.0` foi
conferida em 2026-12-09: commit
`650bb59d73d71e3ec97f5940689270ef3ac594d8`, 21 assets verificados por tamanho e
SHA-256, com `release.json` e `SHA256SUMS` também baixados e comparados byte a
byte. Não houve promoção a latest, mantida em `v0.2.0`. Preserve esses relatórios
e inputs compilados; resultados novos pertencem à versão `0.5.0`.

### Regras de identidade e histórico de integração

Atualize **sempre este `AGENTS.md` junto com a versão**, o escopo da entrega e
o estado da validação. Atualize também os documentos, comandos, caminhos,
nomes dos assets publicados e notas da release aplicáveis. Preserve os
relatórios anteriores como histórico, com suas versões e hashes originais.

O coordenador deve conferir a mesma versão em CLI, API informativa, interface
web, host desktop, setup, manifestos, payload, metadados Windows e tag da release.
O título e a marca do instalador
recebem a versão validada do manifesto por `%PACKAGE_VERSION%`. Preserve essa
ligação e o escaping; não use um rótulo fixo `V5`.

O escopo confirmado de `0.1.3` corrige a abertura dos atalhos gráficos sem
console e o reconhecimento desses atalhos pelo desinstalador. O instalador
gera `installer/launch.vbs`; os atalhos gráficos usam
`wscript.exe //B //NoLogo`. O VBS inicia o PowerShell com estilo de janela `0`
e espera sua conclusão (`WaitTrue`), preservando o ciclo de vida do Tor e o
tratamento de erros em `launch.ps1`. O atalho CLI conserva `-NoExit`.
O desinstalador reconhece `launch.ps1` e `launch.vbs`, normalizando as barras
dos argumentos antes de comparar os caminhos da instalação.
`Get-LaunchEgress` respeita as variáveis explícitas e a seleção atual de rede;
Tor habilitado no instalador não obriga seu bootstrap quando WARP foi escolhido.
O host verifica integralmente os SHA-256 em paralelo à preparação da rede;
ambas devem terminar com sucesso antes de iniciar o motor. A coleta da saída
de rede usa arquivos temporários limitados a 64 KiB por fluxo e exige saúde
do proxy local configurado, sem esperar EOF de descendentes persistentes.

O utilitário WARP reconhece `Connected` sem prefixo, confirma ausência de
registro somente quando a consulta falha com mensagem correspondente e
reutiliza o status já lido para evitar consulta duplicada. A inicialização do
proxy espera somente o launcher, com limite de 15 segundos, preservando o
serviço persistente. O health check limita leitura/escrita a 1500 ms.

Os binários finais `0.1.3` estão identificados em
`analysis/release-0.1.3-build.json`, revisão `20261207-072223-8bf0ed`, motor
SHA-256 `02113937eb7b5033782a27354ae8a4807504c535d8e64a5d7b515800cb625cbc`.
`analysis/release-0.1.3-installation.json` confirma instalação e reinstalação
em 100%, 38 arquivos por execução, atalhos gráficos sem console, CLI interativa,
scripts instalados iguais aos fontes e bytes das preferências Auto JB preservados.
A procedência conferiu 3.009 entradas e 3.014 inputs requeridos, sem divergências.
Nesse motor passaram cinco contratos da API, 56 do gateway e 56 do editor,
com geração por fixtures locais, sem inferência remota nesses testes.
`analysis/release-0.1.3-app.json` confirma 18 verificações aprovadas e nenhum
erro JavaScript, com FreeGG/Gemini Carbon HTTP 200 na interface e OVH HTTP 200
no gateway próprio, catálogo separado e recusa anônima 401. Xingchi tem prova
independente pela CLI instalada. A GUI do gateway passou em 23 verificações.
O JSONC original foi preservado; WARP e proxy existentes foram reutilizados.

A auditoria de segurança e a investigação da abertura lenta pertencem a esta
entrega. Resultados, medições antes/depois, revisão e hashes dos artefatos são
registrados em `analysis/version-0.1.3-validation.md` quando houver evidência.
As provas nativas estão em `analysis/release-0.1.3-native-validation.json`:
oito testes unitários do desktop, 14 de integração, bridge e self-test aprovados.
Também foram comunicados dez testes unitários do instalador, 58 testes offline
de rede e 22 fixtures da seleção de saída, com seus respectivos escopos.
`analysis/release-0.1.3-antivirus-final.json` registra Kaspersky 21.27 concluído
nos arquivos instalados, payload descompactado e setup finais: 86 objetos OK,
sem detecções, suspeitas ou erros, em `Report only`. iChecker/iSwift estavam
ativos; arquivos compactados não foram abertos. O baseline anterior de
168940 objetos conserva seu próprio alcance. Não são garantias de ausência de malware.
Identifique scanner, escopo, modo e resultado; falha de varredura não equivale
a aprovação, e registro de antivírus não comprova conclusão da análise.
Não prometa ausência de malware nem ganho de desempenho sem os resultados.
Os três achados de `analysis/release-0.1.3-source-security-review.json` estão
fechados em fonte, com zero P1 aberto nessa auditoria delimitada. Pedidos
selecionados para Tor propagam a falha sem repetição na rota direta pelos
caminhos corrigidos. Os diagnósticos revistos de proxy/SOCKS/curl usam
metadados permitidos, sem valores sensíveis de cabeçalhos ou corpos. A remoção
de skills valida a entrada no inventário, recusa caminhos arbitrários e
links/junctions e devolve o resultado real da operação. Os relatórios de
fixtures identificam as fontes; isso não certifica o binário final.
Em `applyEffortDirective`, o modo DEFAULT preserva o `maxTokens` recebido;
orçamentos e reasoning escolhidos explicitamente permanecem. A suíte
`analysis/release-0.1.3-effort-and-infinite-tests.json` passou em 21 testes e
150 asserções, sem modelos reais. Os 18 testes dos guards Infinite integram
essa suíte; não some as duas contagens como testes únicos. A correção não
estabelece a causa da variação de latência. As medições da instalação final
estão em `analysis/release-0.1.3-startup-comparison.json` e
`analysis/release-0.1.3-xingchi-postfix.json`, com n=1 por modo/cliente.
Xingchi confirmou `max_output_tokens=128000` nos dois clientes, com reasoning
igual e cache positivo. O comparativo de abertura registrou zero CMD novo,
zero console visível e nenhuma inicialização Tor com WARP selecionado.
As diferenças de cache, scanner e amostragem impedem atribuir causalidade ou
garantir paridade. A validação final e os limites de cada prova estão em
`analysis/version-0.1.3-validation.md`. Não houve checagem global de tipos
nesta entrega; compilações e testes focados têm seus resultados próprios.

A versão publicada `0.1.2` permanece histórica: revisão
`20261206-211549-0e54ea`, motor SHA-256
`21ee4539c30a141936c7793d59984a9b27ff80e093e40ca86ffc97e1819b75a0`.
Seu aplicativo passou em 18 verificações numa única execução. Os hashes,
as demais provas e seus limites permanecem em
`analysis/version-0.1.2-validation.md` e `analysis/release-0.1.2-build.json`;
não os renomeie nem os atribua à `0.1.3`. O limite histórico de GPT/DeepSeek
do AgentRouter é `400 content-blocked` upstream.
A release `v0.1.3` usa os artefatos de `dist/release-0.1.3`, com hashes em
`release.json` e `SHA256SUMS`; o destino de entrega é
`%USERPROFILE%\Desktop\CatHorizon-0.1.3`. A publicação foi conferida em
`https://github.com/Drakksz/CatHorizon/releases/tag/v0.1.3`, com 14 assets,
commit `4fa4ff05b43acef8dca1dd14accedd044637459e` e cópia Desktop com hashes
conferidos. Em entregas futuras, não declare upload concluído antes de conferi-lo.
Mantenha a mesma equipe de cinco auxiliares.

A versão de compatibilidade enviada no protocolo é distinta da versão comercial.
O `WIRE_VERSION` em `source/packages/core/src/app.ts` é atualmente `2.3.0`.
Preserve o contrato de `App.useragent` e os cabeçalhos canônicos; não troque essa
versão por `0.5.0` apenas para igualar os rótulos do produto.

O estado inicial da integração `0.3.0` está em
`source/packages/v5-recovery/current-integration.json`: 1.517 origens de módulos,
22 de recursos textuais e dois inputs de dependências. As ações iniciais são
1.464 imports, 45 entradas idênticas e 32 adaptações diferidas. Essas contagens
não comprovam todos os fluxos funcionais. Preserve os hashes iniciais e a
preimage `analysis/integration-0.3.0/source-import.json`; não a reescreva depois
das mesclagens manuais. O relatório histórico dessa equipe é
`analysis/release-0.3.0-team.json`; a rodada atual usa
`analysis/release-0.5.0-team.json` e preserva o relatório da equipe `0.4.0`.

Use `tools/sync_050_provenance.py` para a versão `0.5.0`; preserve
`sync_040_provenance.py` e `sync_030_provenance.py` como bases históricas. O main
mantém a ferramenta e seus testes de migração `0.4.0` para `0.5.0`. Antes do
selo, confirme os guards de versão, o manifesto anterior preservado, a recusa
de reclassificar inputs anteriores como fontes independentes e a idempotência.
Execute `--apply --frozen` somente depois de todos os responsáveis encerrarem
edições; o modo padrão `--dry-run` não escreve. A ferramenta deve preservar
preimages identificadas em `analysis/`, os 1.517 módulos e 22 textos com origem
`5.0.1` e `NOASSERTION`, sem alterar fontes recuperados, assets ou lock.
`sync_020_provenance.py` e os relatórios `0.1.x`/`0.2.0` conservam seu alcance
histórico `5.0.0`. Mudanças preexistentes não devem ser removidas para fazer
os hashes antigos passarem.

O selo pré-build `0.3.0` pertence ao histórico. O main já aplicou o candidato 2
do selo `0.4.0`, com `check-only` sem writes informado. Após compilar, mudanças apenas
de entrega usam `--delivery-only --compiled-inputs` sob responsabilidade da
coordenação, reconferindo todos os inputs capturados. Não reaplique o selo
completo sobre o motor congelado para anexar relatórios ou documentos novos.

No histórico `0.5.0`, `source/VERSION` e os metadados próprios Cargo foram
atualizados sem alterar as dependências nativas. Para a `0.6.0`, main informou
versão fonte/Cargo e defaults de build atualizados; este auxiliar não os edita.
O host e o motor final V5 `0.5.0`/`20261210-131131-9ef338` têm evidências separadas.
Setup/payload, runtime, instalação/reinstalação, WebView2, inferência e rotação
passaram nos escopos finais registrados. A distribuição completa e sua publicação
foram finalizadas e conferidas pelo main no relatório de publicação `0.5.0`.
No baseline `0.4.0`, o host serial do main passou em oito checks bridge, oito testes Rust unitários,
vinte de integração e self-test `0.4.0+local`, sem iniciar motor ou tocar perfil
nessa prova. Tem 2.108.416 bytes e SHA-256
`ab83d70f9e662606c705ec95552e87ee871be1e680229ede6fa8ed14c6c19be9`,
conforme `analysis/release-0.4.0-native-build.json`.
Na `0.3.0`, o build serial do host foi
aprovado antes do congelamento TS/UI, nos testes e
self-test registrados em `analysis/release-0.3.0-native-build.json`. O sincronizador
final apenas verifica versões já fixadas e grava hashes/inventários; não altera
inputs nativos ou versões depois da compilação.

O builder conserva o gerador fonte `packages/plugin/src/runtime-modules.ts`;
não o substitua pela representação gerada recuperada. Preserve bootstrap de
configuração e `process.title` CatHorizon em `packages/cli/src/index.ts`. Das
136 origens JSX recuperadas, 135 usam o loader de código já transformado;
`packages/cli/src/services/update-preflight.tsx` foi restaurado como TSX para
Solid transformar 22 literais JSX. Preserve raiz de compilação `source`,
segunda entrada Photon e define
`OPENCODE_PHOTON_WORKER_PATH="./packages/cli/src/photon-worker.js"`. Scalar e
Swagger devem usar os assets completos, sem stubs. Inventarie essas adaptações
e vincule futuras provas ao executável exato.

O builder gera `cli-windows-x64/cathorizon-source-inputs.json`, registra hashes
e tamanhos dos fontes observados e reconfere suas preimages após compilar.
O inventário `integration.json/deliveryInputs` deve incluir as ferramentas
`tools/check_current_photon.{build,runtime}.ts`, importadores, testes e o
relatório `analysis/release-0.3.0-photon-contract.json`. A prova Photon usa
compilado dedicado: duas requisições/respostas, PNG 4×2, sem fallback; conserva
`product_binary_validated:false` e não certifica o motor final.

O pet oferece cachorro/gato e dupla dentro da janela da aplicação, com opção
OFF persistida e marca própria de gato. Aos 6 checks do componente e 6 testes
de estado/52 asserções isolados somam-se provas de escopo distinto: o Studio
passou em 35 checks no frontend do motor compilado, com 15 capturas, movimento
e persistência após recarga. A revisão visual registra que a captura de OFF
mostra o Studio, sem provar a ausência do pet no composer naquele quadro.
Não declare pet nativo na área de trabalho.

No host Rust, o browser usa janela externa dedicada de Edge/Chrome, perfil
temporário e CDP, sem `ReviewPane`. `plugin-browser/src/external/**` são fontes
novos independentes CatHorizon sob MIT; registre cada arquivo em
`manualAdaptations` com `origin=independent_cathorizon_implementation` e
`licenseFile=LICENSE`. Registre também `src/connection.ts`, `src/tools.ts` e
`README.md`, sem reclassificar como MIT os textos recuperados `NOASSERTION`.
O README do pacote e os fontes do browser pertencem ao auxiliar 3; a área de
procedência apenas os lê. `analysis/release-0.3.0-browser-final-smoke.json`
passou em 11 checks com Edge real e fixture loopback, sem validar o adapter
no executável integrado. Preview, Lighthouse e downloads estão indisponíveis
nesse caminho externo; preserve os demais limites declarados no relatório.

O exportador inclui scripts/testes novos e relatórios JSON/MD da raiz
`analysis/`. Relatórios aninhados exigem declaração em `deliveryInputs`, inclusive
`current-web-integration/{report,pet-contracts}.json` e
`current-tui-integration/report.json`. Não percorra backups/preimages.
`sha256/bytes` identificam os bytes públicos sanitizados; a identidade local
fica em `localSha256/localBytes`. Os fontes em `source/` mantêm os bytes originais.

Motor, host, payload, setup e Source ZIP candidato foram gerados. O verificador
aprovou 39 arquivos do payload, 12.762 do Source ZIP e 4.604 inputs V5,
vinculando 1.811 fontes/2.963 assets ao motor
`f6c4f4f6c7bd971a8d72602aac9c4ca6883808ba99b42c3c4a80454c9cd9a9b4`.
O Source ZIP `119621e6…` é a tentativa anterior à atualização dos documentos
e à correção do harness, preservada em `dist/release-0.3.0-package-attempt-2`.
A embalagem canônica fica em `dist/release-0.3.0`: consulte `release.json`,
`SHA256SUMS`, `integrity-verification.json` e `final-delivery.json` para identidade
e resultado finais. Os hashes de setup/payload descritos em `ENTREGA.md` são
preservados. O relatório consolidado é
`analysis/version-0.3.0-validation.md`, mantido pela coordenação; a preparação
permanece histórica em `analysis/version-0.3.0-provenance-preparation.md`.

O smoke inicial do setup falhou em `document_title_cathorizon`: a asserção
legada rejeitou o título observado `CatHorizon 0.3.0`. A falha está preservada
em `analysis/release-0.3.0-installer-ui-candidate-1/report.json`; a correção do
harness foi validada pela coordenação na rodada GUI candidata 2, 13/13,
sem instalação ou alteração do produto, em
`analysis/release-0.3.0-installer-ui-candidate-2/report.json`. A rodada falha
não foi reclassificada.
Após autorização explícita do usuário para instalar, a coordenação executou
instalação e reinstalação reais da `0.3.0` com o setup `1fa7a702…`: ambas
concluíram em 100%, com 39 arquivos conferidos por execução, HKCU, PATH e
atalhos verificados e bytes Auto JB preservados. A decisão anterior de manter
somente a instalação `0.2.0` foi superada; os relatórios anteriores conservam
seu escopo. Evidência: `analysis/release-0.3.0-installation-authorized/result.json`.
O registro de preservação confirmou sete arquivos protegidos e DB/WAL
inalterados; a coordenação confirmou a restauração das preferências temporárias
de rede pelo wrapper.

`analysis/release-0.3.0-installed-smoke/result.json` registra oito checks
aprovados no aplicativo instalado: título, bridge Rust, API/versão `0.3.0`,
botões promocionais ausentes, motor em Job Object próprio e preferência/bytes
Auto JB preservados. Não houve requisição de modelo. A reabertura pelo launcher
padrão fica com a coordenação, sem ser inferida desse smoke.

A captura real aprovada `analysis/CatHorizon-0.3.0.png`, também copiada pelo
lead para `dist/release-0.3.0/CatHorizon-0.3.0.png`, tem SHA-256
`450212389a4bd381ab712680ba221a5d63be98e4bac069b39cd08afd34b035fc`.
Mostra o cachorro e a marca no frontend compilado, sem comprovar instalação.
A leitura anterior confirmou latest `v0.2.0`. A distribuição `0.3.0` mantém
o status de pré-release por decisão conservadora, mesmo após a instalação.
O push dos fontes `c9802ec5104f61d366aa802e799d4b96ee208362` foi informado
pela coordenação; a release ainda não foi criada. O resultado de publicação
exige conferência própria em `publication-verification.json`; o push dos
fontes e os arquivos locais não comprovam publicação dos artefatos.
Naquela rodada, `%USERPROFILE%\Desktop\CatHorizon020` foi preservado; o destino era
`%USERPROFILE%\Desktop\CatHorizon030`. O lead finalizou a embalagem e os relatórios
de entrega após o freeze dos cinco auxiliares, sem alterar inputs compilados.

O lead concluiu instalação congelada serial Bun `1.4.4`; o checker
`analysis/release-0.3.0-dependency-resolution-postinstall.json` passou com
provider `3.0.19` e Effect `4.1.0` compartilhados, sem falhas. O build nativo
registrou 8 testes unitários, 20 de integração e self-test `0.3.0+local`, sem
iniciar motor nem alterar perfil. A conferência somente leitura da referência
passou em 34.311 arquivos do manifesto, zero erros, em
`analysis/release-0.3.0-reference-preservation.json`. Essas provas não validam
GUI, pets, instalador ou alterações posteriores da bridge.

O relatório fonte do auxiliar 1 é `analysis/release-0.3.0-core-integration.md`:
8.787/8.787 IDs de modelos da referência preservados, 8.790 no CatHorizon,
3/3 perfis JB embutidos, 12/12 entradas de imagem, 76/76 arquivos de plugins
de provedores e 5/5 de web models. Não houve inferência upstream nem inventário
remoto fechado do Marketplace. QA disponibilizou também
`analysis/release-0.3.0-source-tests-final.json` e `-final-coverage.json`.
O primeiro permanece `failed_or_incomplete`, com falhas nas rodadas HTTP e pet;
preserve os resultados e não interprete “final” no nome como aceite completo.
O follow-up `analysis/release-0.3.0-source-tests-final-v2.json` passou em
3 contratos HTTP e 7 de pets; `-v2-coverage.json` registra cobertura estática.
O follow-up refere 30 passes anteriores sem reexecutá-los; `guard.imports:{}`
significa zero imports auditados nessa rodada, sem alegar 40 testes novos.
Os fontes do browser estão congelados; a revisão candidata
de integração é `030-integration-candidate-1`.

No motor candidato passaram 24 checks isolados de API, 56 do gateway e
54 adicionais de Messages/Responses; cada suíte mantém seu próprio escopo.
O composer candidato 2 passou em 21 checks: o enhancer usou resposta HTTP de
fixture e YouTube chamou apenas o mock `openExternal`, sem abrir navegador do
sistema ou reproduzir vídeo. O host real Tao/WebView2 passou no smoke candidato
2 com fechamento `WM_CLOSE` em 0,507 s e nenhum processo/listener pertencente
ao teste restante. O perfil isolado de QA desativou dois plugins de catálogo
somente para o smoke nativo; o produto conserva ambas as integrações.
REA verificou 717 módulos/2.034 regiões estaticamente; essa
inspeção não executou o binário. Não houve inferência remota nem varredura
antivírus nesta revisão; `runtimeParityVerified` permanece `false`.

O selo deve registrar hashes de `source/VERSION`,
`source/packages/cli/script/opencode-pty.ts` e
`source/packages/core/src/models-dev/snapshot.txt`. A presença no Git não
substitui esse contrato. Após compilar, copie o manifesto
`cli-windows-x64/cathorizon-source-inputs.json` para
`analysis/release-0.3.0-engine-inputs.json` antes de criar o Source ZIP.
Não registre esse resultado como deliveryInput opcional antes de existir nem
altere os inputs para anexar o resultado da própria compilação.

O manifesto informa `version` cuja parte anterior a `+` coincide com `0.3.0`,
`source_root=source`, `engine:{sha256,bytes}`, `source_inputs` e `web_inputs`.
Todos os caminhos dos inputs são relativos a `source/`. O verificador cruza
os hashes/tamanhos com o ZIP e a identidade do motor com o payload.
`release.json/sourceBuildInputs` identifica o manifesto. Resselar fontes
alterados não dispensa recompilar o motor correspondente.

`build_release.ps1` aceita `-SourceBuildInputs`; quando omitido, procura
`cathorizon-source-inputs.json` no diretório do pacote CLI, pai de `bin`.
A cópia em `analysis/` usa criação exclusiva e preserva o registro de outro
build, que causa falha. O manifesto candidato existente tem SHA-256
`286d94da648a9c8718650d711d81ca02e0c1aca5b898e694f8b582bcdb6a488d`.
Preserve seus bytes e os inputs capturados; o novo empacotamento de documentação
e harness não autoriza alterações no motor ou no manifesto compilado.

`packages/core/src/persistent-pty/pty-binding.ts` usa agora `createRequire`
para resolver `@opencode/pty` e seu pacote de plataforma, lendo versão e hash
dos arquivos instalados. Preserve essa adaptação do lead e a substituição por
arquivo incorporado no builder; não restaure o caminho absoluto da máquina de
build original. A versão anterior permanece no backup do importador.

Ao alterar um asset incorporado, atualize seu SHA-256 e tamanho no manifesto web.
Ao alterar uma adaptação inventariada, atualize seu hash de integração. Preserve
atribuições, licenças, evidências e originais de referência. Material recuperado
com licença `NOASSERTION` não passa a ser MIT por renomeação. A marca própria e
os hosts independentes não alteram a procedência do material recuperado.

## Configuração, ambiente e provedores

O perfil privado pode indicar um JSONC original e um proxy local em
`integrations.json`. O motor importa o JSON/JSONC original somente como fonte de
leitura, mantendo cada byte, os comentários e as referências relativas ao arquivo
de origem. Gravações de configuração, sessões e preferências continuam no perfil
CatHorizon. Preserve a seleção explícita de configuração e as opções existentes
de desativar a importação.

Permita adicionar e trocar chaves e modelos de Xingchi, FreeGG e AgentRouter pela
interface. Salve os overrides somente no perfil CatHorizon, com precedência sobre
a fonte importada automaticamente e preservando a prioridade dos arquivos
explícitos manuais. Apresente as chaves em campo de senha mascarado. Teste esse
fluxo com dados e perfil isolados antes de usar credenciais reais.

Sincronize chaves literais do editor com uma credencial própria no serviço
canônico, preservando as contas existentes. Ao limpar ou restaurar o override,
remova somente a credencial pertencente ao editor e recupere a seleção anterior.
Referências `{env:...}` e `{file:...}` continuam na configuração; não as grave
como chaves literais. Uma falha de sincronização não deve ser anunciada como
salvamento concluído. Preserve a prioridade global de autenticação do resolver.

Reutilize proxies saudáveis e mantenha o launcher do proxy sem janela. Não edite
o repositório ou os arquivos originais do proxy para adaptar o CatHorizon. Nunca
inclua `integrations.json` privado, credenciais, tokens, estado do proxy ou
conteúdo do perfil no repositório, nos relatórios públicos ou na release.

Preserve os ambientes de usuário e máquina (`envUser`/`envMachine`), as variáveis
persistentes e as preferências anteriores. Ajustes necessários ao processo filho
devem permanecer no processo. O instalador pode administrar suas próprias
entradas de PATH e atalhos, preservando as entradas e valores alheios.

Respeite o tipo de API e as opções configuradas em cada provedor e modelo:
OpenAI Responses, Chat Completions ou Gemini, conforme o contrato selecionado.
Preserve timeouts, cabeçalhos, reasoning, permissões e os demais campos que a
edição não solicitou alterar. Não force todos os modelos pelo mesmo endpoint.
Chamadas de chat e chamadas avulsas, incluindo geração de texto, devem usar os
cabeçalhos canônicos correspondentes.

A validação histórica de desempenho da `0.1.3` mede Xingchi: tempo até
o primeiro delta observado no proxy local e tempo total, comparando os dois
clientes com o mesmo modelo, prompt e opções. FreeGG e Gemini Carbon têm provas
de inferência HTTP 200, mas não têm medição final equivalente de TTFT/tempo total
nesta revisão. Não há inferência final equivalente documentada para AgentRouter
não-Gemini. Preserve protocolo e streaming; não force Infinite, fallback
privado, retentativas extras ou otimização/compactação Infinite nesses provedores. Não
reduza reasoning/effort para aparentar velocidade. Registre o resultado final
e seus limites; uma amostra não garante equivalência de desempenho.
Preserve a compactação normal e a autocompactação global conforme a configuração;
o guard de Infinite não deve desativar esses recursos para provedores personalizados.
O isolamento do contexto tem prova de fonte histórica da `0.1.2` em
`analysis/infinite-context-provider-tests.json`, com fixtures. O comparativo
`analysis/provider-latency-comparison.json` também pertence à `0.1.2`: n=1 por
cliente/modelo, incluindo startup e perfil frio. Não é medição da abertura
da `0.1.3`. Primeiro evento de texto da CLI não é TTFT do provedor.
`analysis/release-0.1.3-xingchi-baseline.json` compara o original com a
instalação `0.1.2`, n=1 por cliente, antes da correção de DEFAULT. O delta SSE
foi observado no proxy local, não no provedor remoto. Instruções e ferramentas
diferiram; não atribua causalidade ao limite de saída nem remova JB, Auto JB
ou ferramentas para aparentar paridade.
O relatório `analysis/release-0.1.3-xingchi-postfix.json` mede a CLI final
instalada e confirma o limite corrigido no pedido. O primeiro delta SSE
continua observado no proxy local; não é TTFT upstream. Mantenha separados
baseline e rodada final, com os limites de cache e de n=1.
Preservar o histórico normal pode aumentar o tamanho das requisições em sessões
longas; isso é esperado fora das otimizações Infinite e mantém o contexto solicitado.

As rotinas e os rótulos **Infinite** preservam exatamente estes nove provedores
originais predefinidos:

- `opencode`
- `pollinations`
- `beaverai`
- `ovhcloud`
- `kilo-free`
- `vireonix`
- `jarvisclaw`
- `apisfreellm`
- `miklium`

O rótulo exige também custo zero ou ausente; modelos com custo positivo ficam
fora. Não amplie o grupo para Ollama, outros provedores pagos ou novos
personalizados. Xingchi, FreeGG, AgentRouter e `agentrouter-gemini` usam suas
configurações e contas normais, sem Infinite. Preserve o editor, o JB geral e
suas opções, os protocolos, o `WIRE_VERSION`, a autenticação e as quotas de
cada origem. Infinite não significa cota remota ilimitada ou disponibilidade universal.

Para declarar que um provedor funciona, valide uma resposta real de modelo pelo
caminho do produto alterado. `/health`, listagem de modelos, autenticação aceita
ou um HTTP 200 sem conteúdo de modelo não provam inferência. Registre falhas,
timeouts e recusas upstream sem mascará-los como sucesso. Não prometa eficácia
de 100% nem disponibilidade de serviços externos que não foi demonstrada.

O **Servidor de APIs CatHorizon** tem endereço padrão
`http://127.0.0.1:4199/v1` e controle em **Configurações > Provedores**. Mantém
catálogo próprio de modelos de texto disponíveis, incluindo Ollama e novos
personalizados normais quando disponíveis. Aceitar um modelo de chat no
servidor não lhe atribui badge ou otimizações Infinite, limitados ao grupo
original dos nove provedores. Preserve as preferências e contas dessas conexões.
O catálogo e a seleção excluem as conexões privadas `xingchi`, `freegg`, `agentrouter`,
`agentrouter-gemini`, aliases do proxy em `localhost:8787` ou endereço de
loopback equivalente e destinos que
apontem ao próprio servidor na porta configurada. Essa separação vale somente
para o gateway; preserve os provedores no composer e no editor existente.
Pedidos explícitos para modelos excluídos ou desconhecidos retornam HTTP 404,
inclusive com `stream:true`, antes de iniciar SSE; não substitua o modelo
silenciosamente nem retorne SSE com HTTP 200 nesse caso.

A chave exclusiva é gerada com prefixo `cathorizon-` quando ausente e fica em
`localGatewayApiKey`, no `larpcode-settings.json` do perfil CatHorizon. A GUI
oferece campo de senha e cópia da chave. `localGatewayModel` é uma seleção
própria; vazio significa automático entre modelos permitidos, sem alterar
`Config.model` ou o default do composer. Não reutilize chaves dos provedores ou
do proxy externo nem altere o JSONC original ou as credenciais existentes.

O contrato herdado e comprovado na `0.3.0` oferece `GET /v1/models` e
`POST /v1/chat/completions`, com JSON, SSE e chamadas de ferramentas, usando
`Authorization: Bearer` com a chave própria; `/health` é público. Também oferece
`POST /v1/messages` e `POST /v1/responses`, validados em 54 contratos adicionais
com fixture local em `analysis/release-0.3.0-gateway-protocols-candidate-1.json`.
Autenticação própria, catálogo separado, exclusões e failover opt-in foram
preservados. A resposta 404 para Responses pertence ao histórico `0.1.x`/`0.2.0`.
Os provedores subjacentes conservam seus protocolos nativos, permissões e hooks
HTTP canônicos. O servidor próprio não garante uso ilimitado remoto: quotas,
autenticação e disponibilidade continuam dependendo dos serviços upstream.

## Produto, Auto JB e Marketplace

Auto JB inicia ON/auto em perfil novo. Reinstalação e abertura do aplicativo não
devem sobrescrever a escolha salva, inclusive OFF, perfis e conteúdo editado.
Auto JB seleciona arquivos locais sem chave do Marketplace e pode compor
templates por modelo em `/jb`. Essa geração local não chama um serviço de IA;
preserve a opção de desativá-la e as edições do usuário.

O catálogo de JBs também usa as páginas públicas do Marketplace. Preserve busca,
prévia, leitura, instalação local e ativação, incluindo navegação pública sem
chave. Não publique perfis baixados ou criados no computador junto com os fontes.

As origens documentadas são `togg53192-cmd/jailbreaks` no GitHub e
`https://gambiarraapi.cloud/jailbreaks` no Marketplace. O refresh consulta
metadados de commit/árvore ou listagem; não sobrescreve corpos locais editados,
não muda OFF e não ativa perfis. Download do repositório e reconhecimento da
licença não confirmada exigem escolha explícita. Não reclassifique `NOASSERTION`.
Marketplace consulta a listagem ativa a cada 60 s enquanto visível. GitHub
revalida na consulta após TTL de 15 min, sem timer em segundo plano. Corpos
instalados não são atualizados automaticamente para a última revisão remota.
A consulta pública de APIs também dispensa chave do Marketplace, mas cada
serviço pode exigir conta/credencial própria. Catálogo não prova inferência nem
concede Infinite. O relay opcional `4198` não promete as transformações de `8787`;
conexões legadas exigem validação e migração manuais, com JSONC original intacto.

A ferramenta `autojb` deve continuar no registro canônico de ferramentas, com
as permissões da sessão e a atividade de execução visível nos fluxos existentes.
Ela permite buscar, ler, instalar, salvar conteúdo escrito pela IA e ativar
perfis locais. Não remova sua autorização de execução nem crie um caminho
paralelo que contorne esse contrato.

Quando o usuário pedir um perfil próprio, a IA escreve o texto completo e usa
`autojb create` para instalar e ativar em uma chamada. `activate:false` preserva
a seleção anterior quando o pedido for somente criar ou visualizar. Diferencie
esse conteúdo escrito pela IA dos templates locais e de testes de inferência.

O Sobre conserva exatamente **“Aqui é o Brasil caralho”**, sem Discord. Os botões
promocionais Discord e GambiarraAPI foram removidos do rodapé; não os reintroduza
sem solicitação. Preserve as funções existentes de imagem, Whisper, extensões,
sessões, agentes e demais recursos ao alterar a interface.

## Host, instalador e rede

O host prepara WARP antes de iniciar o motor, inclusive quando o executável é
aberto diretamente pelo Explorer ou fora do launcher. No fluxo WARP selecionado,
assegure que a interface Cloudflare seja aberta se estiver fechada; reutilize-a
quando já estiver em execução. Com a conexão otimizada selecionada, o instalador
instala o WARP oficial quando ausente e reutiliza a instalação existente quando
presente. Preserve a verificação Authenticode dos componentes Cloudflare e o
UAC normal do Windows. Não anuncie sucesso antes de verificar `Connected`, proxy
pronto e GUI em execução. Respeite as opções de rede salvas, a seleção Tor e as
opções de desativar a inicialização automática, sem remover recursos existentes.
Falhas devem permanecer detectáveis. Diferencie testes simulados de instalação
real de MSI; WARP já instalado não comprova uma instalação nova.

O instalador aceita uma pasta mantida aberta por terminais ou watchers. Nesse
caso, preserva a raiz e move as entradas anteriores para backup antes de publicar
as novas. Preserve a reversão em caso de falha por arquivo bloqueado. Não encerre
terminais, watchers, servidores ou processos alheios para liberar o destino.

Mantenha o contrato IPC entre HTML e Rust, o escaping de texto e caminhos, as
opções de rede, os atalhos e o PATH. Valide a disponibilidade de WebView2 e
preserve mensagens de erro úteis. Em testes GUI, feche apenas os processos
criados pelo teste e seus descendentes identificados.

## Compilação e verificações

Use Bun `1.4.4`, dependências do lockfile e Rust/MSVC x64. O exemplo
histórico abaixo reaproveitou motor/host `0.8.0` identificados antes da
publicação; depende dos outputs locais daquela época. Após a limpeza,
obtenha dependências de payload publicado e use nova versão/manifesto
para um novo build. Os manifestos `0.7.0`/`0.8.0` permanecem intactos.
A partir da raiz:

```powershell
$engineCli = '.\source\.cathorizon-build\20261212-111422-699f40\cli\cli-windows-x64\bin\opencode.exe'
$sourceReport = '.\source\.cathorizon-build\20261212-111422-699f40\build-result.json'
powershell -NoProfile -File tools\build_release.ps1 -Version 0.8.0 -EngineCli $engineCli -SourceBuildReport $sourceReport -SourceBuildInputs .\analysis\release-0.8.0-engine-inputs.json -NativeDesktop .\dist\native\CatHorizon.exe -EngineDependencies "$env:LOCALAPPDATA\Programs\CatHorizon\engine\deps" -OutputDirectory .\dist\release-0.8.0-nova-embalagem
python -B tools\verify_release.py dist\release-0.8.0-nova-embalagem
```

Sem `-EngineCli`, `build_release.ps1` chama o builder do motor, não apenas o
host. O comando separado executado para o motor histórico `0.7.0` foi
`powershell -NoProfile -File tools/build_source.ps1 -Target Cli -Version 0.7.0`.
O reaproveitamento de artefatos exige `-EngineCli`, `-SourceBuildReport`,
`-SourceBuildInputs` e `-NativeDesktop` compatíveis, com hashes verificados e
saída livre; outputs históricos removidos não podem ser usados como origem.
A limpeza geral dos outputs `0.8.0` permanece adiada.
Esta rodada documental não executa esses comandos nem exige novo build.

`build_source.ps1` exige `source/node_modules`. Se ausente, reinstale pelo lock
e patches preservados com Bun `1.4.4`, sem scripts. `build_release.ps1` aceita
`-EngineDependencies` da instalação ou de payload publicado e verificado.
Ele cria `analysis/release-$Version-engine-inputs.json` somente quando ausente
e recusa bytes diferentes se o manifesto já existir. Não sobrescreva o
manifesto `0.7.0` nem reaplique selo completo sobre seus inputs congelados.
SOURCE editável permite evolução; não garante build determinístico ou
reprodução do hash `c37c655f…` apenas a partir dos textos preservados.

Após a limpeza de `node_modules`, targets Cargo e do package extraído, reinstale
as dependências do lockfile e use os helpers instalados de `engine/deps` ou
extraia-os de um payload previamente verificado. Em checkout limpo, obtenha o
payload da release indicada no README; não presuma um ZIP antigo ainda local.
Use uma pasta de extração livre, sem alterar o ZIP. O comando de release
exige esses helpers; consulte `README.md` e `USO.md`. A saída deve estar livre: o script
recusa diretórios existentes. Use uma saída identificada para um novo build e
preserve apenas saídas ainda necessárias a uma validação em andamento. Os
outputs finais publicados removidos não são requisito para futuras atualizações.

Para reconstruir somente o instalador após existir um payload `0.8.0` validado,
em uma saída livre e com metadados compatíveis:

```powershell
powershell -NoProfile -File tools\build_installer.ps1 -PayloadPath .\dist\release-0.8.0-nova-embalagem\CatHorizon-Payload.zip -OutputPath .\dist\release-0.8.0-installer-rebuild\CatHorizon-Setup.exe
```

Rode testes proporcionais às mudanças e as verificações exigidas pelo componente,
com a equipe coordenando os recursos compartilhados. As ferramentas existentes
incluem `tools/smoke_engine.py`, `tools/test_installer_network.ps1`,
`tools/smoke_installer_ui.py`, `tools/install_real_test.py`,
`tools/check_installed_app.py` e as suítes em `source/packages/*/test`.
Confira os argumentos de cada ferramenta e use hashes do artefato em avaliação.

Mudanças visuais exigem interface executada e screenshots. Mudanças de instalação
exigem testar instalação e reinstalação reais pela WebView2, preservação de
preferências e cenários de destino aberto ou bloqueado pertinentes à mudança.
Um teste sem instalar não demonstra instalação; um mock de WARP não demonstra
UAC, assinatura válida ou conexão real. Fixtures, mocks, templates locais e
health checks não demonstram inferência de modelo.

Registre em `analysis/` os comandos, hashes, resultados reais e limites. Evidência
de um executável anterior não valida automaticamente um setup recompilado.
O relatório final deve indicar o que mudou, o resultado dos cinco auxiliares,
os testes executados, pendências, artefatos finais, hashes e estado da publicação.
Sanitize relatórios públicos sem remover o sentido dos erros observados.

Verificação das referências originais, sem modificá-las:

```powershell
python -B tools\verify_originals.py verify
```

## Publicação de todas as atualizações

Quando uma solicitação produzir alterações, publique **todas as atualizações**
concluídas no snapshot `github/`, incluindo código, este guia, documentação,
manifestos e relatórios sanitizados aplicáveis. Trabalhe na árvore principal e
gere novamente o snapshot; não mantenha correções apenas numa cópia de publicação.

```powershell
python -B tools\prepare_github.py --output .\github --refresh
git -C github status --short
git -C github diff --check
```

Na primeira criação, use o mesmo comando sem `--refresh`. A ferramenta confere
os hashes anteriores e recusa alterações externas ao snapshot; preserve-as e
investigue a divergência em vez de sobrescrevê-las. Revise o conteúdo selecionado
e o relatório `analysis/github-preparation.json`, verificando também a ausência
de segredos, integrações privadas, perfis, caches e originais de referência.

Após validação do pacote e snapshot, a publicação está autorizada. Faça commit e push no repositório de publicação
`https://github.com/Drakksz/CatHorizon`, preservando alterações alheias. Atualize
a release correspondente à versão atual com os artefatos finais e os documentos
pertinentes, conferindo `release.json`, `SHA256SUMS`, setup, payload e ZIP de
fontes. As publicações `v0.5.0` e `v0.6.0` conservam seus recibos históricos.
A versão anterior à `0.9.0` foi `v0.8.2`, stable/latest, com 21 assets conferidos. Os artefatos/tag publicados
ficam imutáveis; recibos e documentos posteriores atualizam a branch. A integração e a publicação
de cada rodada pertencem ao main.
Conferir integridade completa e relatório remoto da versão nova. A autorização já foi
concedida; não criar nova etapa de permissão. Se as provas falharem, corrigir e
validar antes da entrega estável. Confirme o estado exibido e confira os hashes dos
arquivos publicados contra os locais. Uma atualização apenas local, um commit
sem push ou um upload não conferido deve ser relatado como pendente.

## Armazenamento, evidências e limpeza

A limpeza explicitamente solicitada foi concluída pelo main após conferir a
distribuição online. A preferência anterior de conservar build/distribuição
local final foi superada. SOURCE editável em `CatHorizon/source`, fontes
`native/`, `tools/`, `assets/`, `source/bun.lock`, patches, snapshot,
instalação/perfil, originais e evidências foram preservados.

O helper histórico abaixo permite consultar a seleção base; ele não representa
o plano total atual de limpeza:

```powershell
python -B tools\clean_build_outputs.py --help
```

O [recibo final](analysis/release-0.7.0-cleanup-final-total.json), SHA-256
`7c2b9d28688af6447829511c0ac5cb94653997b0e8436d37443c8bd8f687459f`,
conclui nove escopos disjuntos, 124 limites de caminhos sem sobreposição:
118546 arquivos e 18.812.233.766 bytes lógicos (18,812233766 GB; cerca de
17,520 GiB), além de 5869 junctions. Inclui outputs antigos/candidatos,
backups selecionados, Desktop antigo, targets Rust, dois setups QA, dois ZIPs
staged `0.6.0`, dependências de fonte, outputs finais locais `0.7.0` e 69
sobras identificadas. Não somar novamente o subtotal dos quatro escopos base.

As dependências removidas abrangem 32 roots, 109427 arquivos e 2048747647
bytes lógicos; junctions foram removidas sem seguir os alvos. O último escopo
removeu 69/69 folhas: 43 cópias PE, um arquivo Bun e 25 `.pyc`, com pastas e
documentos preservados. Hardlinks podem compartilhar armazenamento externo;
esses totais não medem espaço físico liberado nem limpeza de todo o PC.

A [preservação final](analysis/release-0.7.0-cleanup-preservation.json) passou
seis checks: 12516 inputs de fonte/entrega, 40 arquivos instalados, perfil e
JSONC original intactos. Os 12516 incluem seis textos; os dois em `analysis/`
têm freeze documental próprio. O fingerprint estendido `0.7.0`, com 27
configurações e um DB lógico, permaneceu `5172622b…`, igual ao recibo UI aceito
`84e8690c…` anterior a todas as limpezas. A baseline inicial mais estreita
`0.5.0` foi corrigida por essa comparação explícita. Essas contagens não
substituem as 18 configurações/dois DB da instalação histórica.

Fontes editáveis, originais de referência, snapshot, instalação/perfil, evidências
arquivadas e trabalho alheio são protegidos. Não limpe enquanto build,
instalação, pacote, publicação ou validação ainda dependerem desses outputs.
Os totais acima são execuções concluídas, com documentos/manifestos arquivados
antes das exclusões. O freeze pré-publicação `9cb2b7…` permanece imutável;
os oito textos atuais têm identidade nova no recibo documental pós-publicação.

A ferramenta arquiva documentos pequenos de topo dos diretórios removidos em
`analysis/build-output-history/`; preserve ou arquive separadamente as demais
evidências necessárias antes da exclusão. Caches Cargo só entram com
`--include-rust-targets`, após concluir todos os builds. Não substitua a seleção
por manifestos por exclusões recursivas genéricas de pastas do projeto.

## Dossiê completo da execução do projeto

Esta seção registra, em ordem, o que foi solicitado, decidido, implementado,
testado, publicado e preservado desde o início da reconstrução. É a memória
operacional do projeto para os próximos agentes. Os relatórios em `analysis/`
continuam sendo a fonte primária de cada resultado.

O registro é completo quanto ao trabalho técnico e às decisões. Valores de
credenciais, tokens, chaves privadas, cookies, perfis privados e corpos de
respostas não são copiados para este arquivo por segurança; seus nomes,
hashes sanitizados, caminhos de evidência e resultados são registrados.

### 1. Pedidos que originaram o trabalho

O trabalho começou como uma reconstrução aberta do programa localizado na pasta
de referência do operador. Os pedidos acumulados foram:

1. Recriar o programa e o instalador Windows x64 com a funcionalidade observada
   na referência GambiarraInfinite/V5, mas com nome, marca e ícone CatHorizon.
2. Preservar Auto JB, Auto WARP/Tor, sessões, agentes, Marketplace, extensões,
   imagem, Whisper, CLI, protocolos, streaming, reasoning, effort, preferências
   e demais recursos existentes.
3. Garantir Auto JB automático, geração local de perfis, acesso aos JBs públicos
   do Marketplace e capacidade de a IA criar, salvar e ativar perfis próprios.
4. Remover Discord do Sobre e preservar exatamente “Aqui é o Brasil caralho”.
5. Ler o JSONC original do OpenCode em modo somente leitura e usar o proxy
   Xingchi local sem alterar os arquivos originais.
6. Permitir adicionar e trocar chaves, endpoints e modelos de Xingchi, FreeGG e
   AgentRouter pela interface, sem perder contas anteriores ou referências de
   ambiente/arquivo.
7. Fazer Xingchi, FreeGG e AgentRouter/Gemini funcionarem no produto instalado,
   preservando os protocolos específicos de cada provedor.
8. Criar um servidor de APIs próprio, separado de Xingchi, FreeGG e AgentRouter,
   com catálogo e chave próprios.
9. Manter Infinite apenas nos provedores originais pré-definidos, sem aplicar o
   comportamento Infinite aos provedores privados ou personalizados.
10. Fazer WARP abrir quando fechado e instalar o WARP oficial quando ausente,
    mantendo UAC, assinatura Authenticode e opções do instalador.
11. Publicar todos os updates no GitHub e em releases, entregar o pacote na
    Área de Trabalho e atualizar a versão e este `AGENTS.md` a cada entrega.
12. Remover builds, caches e cópias desnecessárias que ocupavam mais de 20 GB,
    sem apagar fontes, originais, perfis, releases ou evidências únicas.
13. Investigar comportamento malicioso, bugs, lentidão na abertura e o CMD
    percebido ao abrir o aplicativo.
14. Investigar a diferença de latência observada no proxy Xingchi, comparando
    cliente original e CatHorizon sem reduzir reasoning/effort ou remover
    recursos para aparentar velocidade.

### 2. Decisões de arquitetura e procedência

#### 2.1 Reconstrução

CatHorizon não é declarado como o binário original nem como equivalência integral
ao V5. O projeto combina:

- base pública comparada em `ArthurSimin/GambiarraInfinite`, commit
  `8a6028339bb8fe66312945ca4d6727fccd39cbc1`;
- textos de sourcemaps e módulos legíveis recuperados estaticamente;
- assets web recuperados e transformados com procedência registrada;
- adaptações CatHorizon próprias no motor, host, instalador e interface;
- hosts Windows independentes, escritos para reproduzir os contratos observados.

`analysis/engine-recovery.md` registra 3.860 textos de sourcemap, 660 módulos
JavaScript gerados, 50 recursos, 2.878 assets web e 1.262 arquivos idênticos ao
commit público comparado. Também registra as lacunas: transformações JSX, módulos
virtuais, substituições de plugins, dependências distribuídas, fontes nativos
não recuperados e ausência de equivalência semântica integral.

O artefato de referência recuperado foi
`recovered/vault/opencode-cli.exe`, 287.785.984 bytes, SHA-256
`e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503`. Ele foi
inspecionado e extraído sem execução. `recovered/` e `GambiarraInfinite/` são
referências preservadas, não conteúdo publicável do produto.

#### 2.2 Configuração e credenciais

O JSONC original é importado byte a byte, com comentários e referências
relativas intactos. Overrides, credenciais, sessões e preferências ficam no
perfil CatHorizon. O editor usa credenciais próprias para chaves literais e
restaura somente a credencial que pertence ao editor.

Provedores e protocolos não são homogeneizados:

- Xingchi/FreeGG usam Responses quando essa é a configuração do modelo;
- AgentRouter usa OpenAI-compatible/Chat Completions quando configurado;
- AgentRouter-Gemini usa o protocolo Gemini correspondente;
- timeout, headers, streaming, reasoning, effort, permissões e quotas são
  preservados por conexão/modelo.

#### 2.3 Gateway próprio

O servidor CatHorizon é independente:

- base: `http://127.0.0.1:4199/v1`;
- chave própria: `localGatewayApiKey`, prefixo `cathorizon-`;
- modelo próprio: `localGatewayModel`;
- catálogo próprio, sem os provedores privados, aliases de `8787` ou autorreferência;
- `GET /v1/models`, `POST /v1/chat/completions`, `POST /v1/messages` e
  `POST /v1/responses` autenticados na candidata `0.3.0`;
- JSON, SSE e ferramentas suportados;
- `/health` público;
- Messages/Responses com 54 contratos adicionais por fixtures locais na `0.3.0`;
- modelo excluído/desconhecido retorna 404 antes de SSE, inclusive com `stream:true`;
- acesso sem chave retorna 401.

O gateway não concede badge nem otimização Infinite ao modelo escolhido. A
validação final confirmou catálogo HTTP 200, anonimato 401 e inferência OVH
`ovhcloud/DeepSeek-V4.1-Flash-1017` HTTP 200 com resposta não vazia. A GUI
isolada passou 23 verificações, com duas rotações locais de chave e nenhuma
chamada de modelo remoto.

#### 2.4 Infinite

Infinite aplica-se somente a:

`opencode`, `pollinations`, `beaverai`, `ovhcloud`, `kilo-free`, `vireonix`,
`jarvisclaw`, `apisfreellm`, `miklium`.

O badge exige custo zero ou ausente (`!model.cost || model.cost.input === 0`).
Custo positivo, Ollama, customizados, novos provedores, Xingchi, FreeGG,
AgentRouter e AgentRouter-Gemini ficam fora. Infinite não promete quota remota
ilimitada, disponibilidade universal ou eficácia garantida. Provedores privados
mantêm histórico, compactação e autocompactação normais.

### 3. Histórico por versão

#### 3.1 Versão 0.1.0

Foi o início da numeração própria CatHorizon. A entrega estabeleceu a marca de
gato, o host Windows, o instalador e os primeiros contratos do motor.

Resultados registrados:

- instalação e reinstalação reais em 100%;
- 37 arquivos do payload conferidos;
- registro, PATH, atalhos e Menu Iniciar conferidos;
- preferências Auto JB preservadas byte a byte;
- WebView2 real com API HTTP 200 e `v0.1.0+local`;
- oito verificações do app aprovadas;
- quatro contratos HTTP, 11 regressões Rust/formatação e seis contraexemplos
  de integridade aprovados;
- marca de gato presente e botões Discord/GambiarraAPI ausentes.

As duas primeiras tentativas de reinstalação encontraram `os error 32` porque
processos externos mantinham handles. O instalador foi corrigido para preservar
a raiz, publicar filhos, criar backup e reverter em caso de falha, sem encerrar
processos alheios. Evidência: `analysis/version-0.1.0-validation.md`.

#### 3.2 Versão 0.1.1

A `0.1.1` adicionou e consolidou:

- editor de provedores e sincronização canônica de credenciais;
- overrides de Xingchi, FreeGG e AgentRouter no perfil CatHorizon;
- Responses, Chat Completions e Gemini por modelo;
- Auto JB local e `autojb create`;
- Marketplace público e instalação de perfis;
- WARP, proxy, importação JSONC e preservação de quatro contas;
- classificação de `content-blocked` sem esconder recusas upstream;
- marca e Sobre sem botões promocionais.

Resultados registrados em `analysis/version-0.1.1-validation.md`:

- instalação/reinstalação em 100%, 38 arquivos, PATH, registro e atalhos;
- app com 17 verificações;
- Xingchi, FreeGG e Gemini Carbon com HTTP 200;
- sessões reais retornando `OK` nos três modelos;
- sete contratos gerais e 56 contratos HTTP do editor;
- seis trocas de chave/modelo e seis gerações `autojb create` por fixture;
- 3.006 entradas e 3.011 inputs requeridos sem divergência;
- 22 testes de transporte, 49 de `content-blocked`, 53 de rede offline;
- limpeza validada de 17 diretórios antigos, liberando 15.246.882.418 bytes.

AgentRouter GPT/DeepSeek recebeu `400 content-blocked` no upstream também no
cliente original. A falha foi mantida como limite, não como sucesso.

#### 3.3 Versão 0.1.2

A `0.1.2` foi a primeira release pública com o conjunto consolidado de gateway,
Infinite restrito e provedores privados. Escopo:

- editor de chaves, endpoints, modelos e contas;
- gateway separado em `127.0.0.1:4199/v1`;
- catálogo e chave próprios;
- Infinite restrito aos nove provedores originais;
- Auto JB/Marketplace públicos e criação local;
- WARP abrindo a GUI quando fechada;
- Sobre “Aqui é o Brasil caralho” sem Discord;
- benchmark original/CatHorizon e limpeza de outputs.

Identidade histórica: revisão `20261206-211549-0e54ea`, engine
`21ee4539c30a141936c7793d59984a9b27ff80e093e40ca86ffc97e1819b75a0`, host
`df2350c83c7eabae075ca38aa9e59bb685269e19dc6ab5814c744f14ba179e39`, commit
`542f550015751647bcc90529785b8b5dc74b1834` e release
`https://github.com/Drakksz/CatHorizon/releases/tag/v0.1.2`.

Resultados: app 18 verificações, instalação/reinstalação, gateway, WARP,
Marketplace e provedores aprovados nos escopos próprios. Guards Infinite:
18 testes e 133 asserções. API geral 7, sessão Auto JB 6, gateway 56, GUI 23,
editor 6. Benchmark n=1, com startup, sem TTFT upstream ou paridade comprovada.

#### 3.4 Versão 0.1.3

A `0.1.3` é correção compatível posterior à `0.1.2`. Corrigiu launcher gráfico,
Tor/WARP, startup, logs, remoção de skills, limite DEFAULT, procedência e
documentação.

Identidade final:

- revisão: `20261207-072223-8bf0ed`;
- engine: 288.380.416 bytes,
  `02113937eb7b5033782a27354ae8a4807504c535d8e64a5d7b515800cb625cbc`;
- host: 2.058.752 bytes,
  `073639b7bfae9538598187e21cf54503a967cb34e8a04bb1647095e1fcfa9ffb`;
- payload: 345.205.060 bytes,
  `8863d93f88c0373fe6f2b1fe7c92ebb1610fea8d6d15c548546e5d6773e4a2a8`;
- setup: 347.003.392 bytes,
  `e61baff583818e9aa35910c815bac76f4218981b048b6d9297ecfd27227222b3`;
- Source ZIP: 77.033.519 bytes,
  `a0309ade82fda3596ccbef29f8c28cad401ce2f3ff65650ad38f411d114a07ab`;
- procedência: 3.009 entradas e 3.014 inputs sem divergência.

#### 3.5 Versão 0.2.0

A `0.2.0` é evolução minor compatível posterior à `0.1.3`, incorporando
melhorias seguras inspiradas no OpenNexus (licença MIT em
`notices/OpenNexus-LICENSE`) sem remover nem degradar qualquer funcionalidade
existente do Auto JB, `/jb`, `autojb`, Marketplace público, Infinite restrito
aos 9 provedores, exclusões do gateway local, leitura somente leitura do
`opencode.jsonc`, marca de gato ou proteções Tor/logs/skills da `0.1.3`.
Conteúdos ofensivos, exploits (FodHelper UAC bypass, Hyper-V EoP), cheats,
drivers anti-cheat, spoofers, sites inseguros de prompts, botões Discord e
tomada de marca Bloub/OpenNexus foram estritamente excluídos (`16/16` em
`tools/check_020_compliance.py`).

Escopo implementado pelos cinco agentes auxiliares:

- **Agente 1 (Compatibilidade e Provedores):** failover opt-in (`429`/`502`/`503`)
  com cooldown persistido, SSE diferido e higienização de contexto no gateway
  `127.0.0.1:4199/v1` (preservando HTTP 404 pré-SSE para modelos excluídos ou
  desconhecidos); gerenciador atômico de backups nomeados com manifesto SHA-256
  e restauração contida; analytics e heatmap de uso de 84 dias; handoff de sessão;
  status/uso local do Claude Code CLI; e Auto JB+ aditivo (verificação no banco
  local + sincronização opt-in em bloco delimitado `<!-- CatHorizon:jb:start/end -->`
  em `AGENTS.md` com backup automático). `26/26` novos testes (`300` asserções) e
  `92` regressões aprovadas em Bun `1.4.4`.
- **Agente 2 (Produto, IA e Marketplace):** CatHorizon Studio em `v5-web` (CSP
  `'self'`, zero mutação nos chunks SolidJS recuperados): 53 wallpapers ASCII
  procedurais animados com pausa ao ocultar/perder foco e vidro fosco, 9 paletas
  curadas + construtor de tema, wallpaper imagem/GIF (até 25 MiB, magic bytes),
  borda prismática e mascotes pixel-art (gato CatHorizon padrão), widget GSMTC
  Spotify/SoundCloud sob demanda, catálogo curado de 45 skills offline + 14 MCPs
  benignos com carrinho, barra de progresso e testador stdio, e scanner estático
  offline read-only. `14/14` testes (`135` asserções) + 4 polimentos visuais.
- **Agente 3 (Host, Instalador e Rede):** detecção de vazamento WARP (`warp=off`
  no `/cdn-cgi/trace`) + `tunnel endpoint reset`, fallback condicional `MASQUE` em
  `network.ps1` (`61/61` testes), parser completo de Tor Control + `SETCONF
  ExcludeExitNodes` em memória (sem `SAVECONF`), `cathorizon doctor --json` e
  reparos seguros, atualizador verificado fixado em `Drakksz/CatHorizon`
  (`release.json` + `SHA256SUMS` + validação PE32+ x64 e SHA-256 no Rust via IPC
  `launchVerifiedInstaller` `asInvoker`), AppUserModelID, DWM dark titlebar,
  trim ao minimizar e geometria persistida (`26/26` Rust desktop, `7/7`
  `bridge.cjs`, `10/10` Rust instalador, `19/19` TS, `12/12` CLI updater), além
  da instalação/reinstalação real WebView2 (`100%`, `39/39` arquivos) e `16/16`
  verificações no app instalado.
- **Agente 4 (Validação e Revisão):** criação e execução de
  `tools/check_020_compliance.py` (`16/16`) e `tools/check_studio_020.py`
  (`25/25`, `page_errors: []`, `console_errors: []`), execução das 7 suítes
  isoladas no motor final (`5/5` contratos, `56/56` gateway, `56/56` editor,
  `25+1` Auto JB V5, `23/23` Gateway UI), revisão das 9 capturas e redação de
  `analysis/version-0.2.0-validation.md`.
- **Agente 5 (Publicação e Armazenamento):** criação de `notices/OpenNexus-LICENSE`
  e atualizações de `notices/{README,DEPENDENCIES}.md`, criação de
  `tools/sync_020_provenance.py`, bump de versão `0.2.0`, procedência (`2.882`
  assets web, `3.035` inputs V5) e build final verificado (`verify_release.py`
  PASS). Na Fase 4B, o subagente `188b42d2-...` falhou por erro de backend
  (`unknown model key MODEL_PLACEHOLDER_M535`), e o Coordenador assumiu a
  finalização de documentação, Source ZIP, entrega Desktop e publicação GitHub.

Identidade final `0.2.0` (`20261208-063904-492b34`):

- revisão: `20261208-063904-492b34`;
- engine: 289.260.544 bytes,
  `85573649b3617ab8cb6a47beb4c3be32238f157632477f5afb00259467a55567`;
- host: 2.107.904 bytes,
  `cc82cca4d3c81ecdcaf56a5526e2fb577c1c45c59b202bc0860a387efc16d600`;
- payload: 345.754.528 bytes, `39` arquivos,
  `64fad474d36163a049d6aab35377c77e0144167ba2b910ed94d7561af474a17d`;
- setup: 347.553.280 bytes,
  `3b2a72a66e234625f2149d22c34114d311d2622a16091ea95e4ea865de9f994c`;
- captura: `analysis/CatHorizon-0.2.0.png`,
  `b83ae091b982013e73d43abdeb0d2a2ee710730858e6c8b4ee6dec16fa7b0c4c`;
- procedência: `2.882` assets web e `3.035` inputs V5 sem divergências.

Correção de teste na rodada `0.2.0`: `source/packages/server/test/cathorizon-provider-editor.test.ts`
recebeu guarda obrigatória exigindo `XDG_CONFIG_HOME`/`XDG_DATA_HOME` temporários
após uma execução não isolada ter sobrescrito `~/.config/opencode/opencode.jsonc`;
o arquivo do operador foi restaurado do backup e conferido intacto e importado no
app instalado (`release-0.2.0-app.json`).

Limites explícitos da `0.2.0`: `runtimeParityVerified: false`, sem inferência
remota em provedores externos e sem varredura antivírus nesta rodada; em
`verify_originals.py` (`18/19`), o binário irmão externo
`..\GambiarraInfinite\GambiarraInfinite.exe` mudou externamente em
`2026-12-07 21:36:24-03:00` sem interferência do CatHorizon. Detalhes completos:
`analysis/version-0.2.0-validation.md`.

#### 3.6 Versão 0.3.0 — integração compilada e distribuição de avaliação

Integra a recuperação selada `5.0.1-recovered.2` sobre a árvore `0.2.0`,
preservando adaptações CatHorizon e todas as melhorias solicitadas, incluindo
jailbreaks, Auto Melhoria de Prompt e autonomia do PC, exceto login Discord.
O importador registra 1.517 módulos, 22 textos e duas dependências. O motor
`20261208-234406-26cff4` tem 309.039.104 bytes e SHA-256
`f6c4f4f6c7bd971a8d72602aac9c4ca6883808ba99b42c3c4a80454c9cd9a9b4`.
O manifesto pós-build vincula 1.811 fontes e 2.963 assets. O verificador aprovou
o pacote candidato: payload `a68fe4a6…`, setup `1fa7a702…` e Source ZIP
`119621e6…`, com hashes completos em `ENTREGA.md`. Esse Source ZIP é histórico
da tentativa anterior. A embalagem atual inclui documentos e harness finais;
sua identidade fica no `release.json` externo. Não atribua à `0.3.0` instalações
ou publicações históricas.

Os cinco auxiliares originais e os horários reais das sessões estão em
`analysis/release-0.3.0-team.json`. O auxiliar 1 concluiu a revisão somente
leitura: nenhum desvio em 1.811 fontes/2.963 assets, 8.787 definições de modelos
iguais à referência, três JBs idênticos em bytes, Infinite nos nove provedores,
`WIRE_VERSION=2.3.0`, compactação preservada, OAuth Discord 404 e `HTTP03`
aprovado. A menção a PTY absoluto no relatório core descreve o histórico;
o resolver atual usa `createRequire`. O auxiliar 2 concluiu a revisão de
10 PNGs, com os escopos Studio 35/composer 21 e escolha da captura real
`09-current-dog.png`; os limites e o achado menor de contraste permanecem em
`analysis/release-0.3.0-visual-review.json`.

O auxiliar 3 congelou o harness do setup após sintaxe e 33 contratos sintéticos
aprovados, sem alterar produto. A coordenação executou a rodada GUI candidata 2:
13/13 aprovados, título/marca/metadados/payload `0.3.0`, IPC restaurado, sem
erros observados e raiz encerrada; `installation_executed:false` e
`product_modified:false`. A primeira rodada falha permanece preservada.
O auxiliar 5 concluiu os quatro documentos raiz e o relatório da equipe; o
relatório de validação fica com o lead. QA4 concluiu
`analysis/release-0.3.0-final-review-candidate-1.json`, sem blockers no escopo
revisto de hashes, inventários e exportação delimitada; não aprovou instalação
ou publicação naquele escopo. Posteriormente, sob autorização explícita, a
coordenação instalou e reinstalou a `0.3.0`: 100%, 39 arquivos por execução,
HKCU/PATH/atalhos conferidos e Auto JB preservado. A abertura do app instalado
passou em oito checks, sem requisição de modelo. As provas estão em
`analysis/release-0.3.0-installation-authorized/result.json` e
`analysis/release-0.3.0-installed-smoke/result.json`. A distribuição permanece
pré-release; os fontes tiveram push `c9802ec5104f61d366aa802e799d4b96ee208362`,
mas a release ainda não foi criada. Não houve inferência remota ou nova
varredura antivírus nesta rodada.

### 4. Matriz de evidências 0.2.0 (e histórico 0.1.3 preservado)

| Evidência (`0.2.0`) | Resultado | Escopo/limite |
| --- | --- | --- |
| `release-0.2.0-build.json` | build `20261208-063904-492b34`, 39 files, 3.035 inputs | build não prova instalação |
| `release-0.2.0-compliance.json` | 16/16 PASS, 0 hits proibidos | leitura estática; 103 legados upstream em baseline |
| `release-0.2.0-contracts.json` | 5/5 PASS | fixtures locais, motor `85573649...` |
| `release-0.2.0-gateway.json` | 56/56 PASS | fixtures locais, 404 pré-SSE confirmado |
| `release-0.2.0-editor-contracts.json` | 56/56 PASS, 6 rodadas | fixtures locais, sem provedor externo |
| `release-0.2.0-autojb-v5.json` | 25/25 hooks + 1/1 reload | guarda offline, 253 módulos reais |
| `release-0.2.0-studio.json` | 25/25 PASS, `page_errors:[]`, `console_errors:[]`, 9 PNGs | perfil isolado, sem chamadas remotas |
| `release-0.2.0-gateway-ui.json` | 23/23 PASS, 2 rotações | perfil/fixture local, sem modelo remoto |
| `release-0.2.0-native-validation.json` | 26 Rust desktop, 7 bridge, 10 installer, 61 rede, 22 egress | harnesses legados `smoke_installer_ui`/`smoke_native` anotados |
| `release-0.2.0-installation.json` | 2 instalações reais WebView2, 100%, 39/39 arquivos | sem inferência de modelo |
| `release-0.2.0-app.json` | 16/16 PASS, `page_errors:[]`, JSONC restaurado preservado | GUI real + CLI `doctor --json` 16/16, sem inferência remota |

Matriz histórica da `0.1.3` preservada abaixo:

| Evidência | Resultado | Escopo/limite |
| --- | --- | --- |
| `release-0.1.3-build.json` | build final, hashes, 38 files | build não prova instalação |
| `release-0.1.3-provenance.json` | 3.009/3.014 sem mismatch | procedência, não comportamento remoto |
| `release-0.1.3-native-validation.json` | 8 unitários, 14 integração, bridge/self-test | host, não paridade completa de startup |
| `release-0.1.3-installation.json` | 2 instalações reais, 100%, 38 arquivos | sem inferência de modelo |
| `release-0.1.3-app.json` | 18/18, `page_errors:[]` | GUI real, chamadas registradas no relatório |
| `release-0.1.3-contracts.json` | 5 contratos API | fixtures locais |
| `release-0.1.3-gateway.json` | 56 contratos | fixtures locais |
| `release-0.1.3-editor-contracts.json` | 56 contratos, 6 rodadas | fixtures locais, sem provedor externo |
| `release-0.1.3-gateway-ui.json` | 23/23 | perfil/fixture local, sem modelo remoto |
| `release-0.1.3-effort-and-infinite-tests.json` | 21 testes/150 asserções | perfil isolado, sem modelo real |
| `release-0.1.3-infinite-final-tests.json` | 18 testes/133 asserções | incluídos na suíte de 21 |
| `release-0.1.3-security-source-tests.json` | curl 9/203 + skills 16/138 | fixtures, zero rede/perfil real |
| `release-0.1.3-transport-source-tests.json` | 35 logs + 34 Tor + 22 launcher | mock-only |
| `release-0.1.3-network-offline.json` | 58/58 | não é WARP MSI/UAC real |
| `release-0.1.3-startup-comparison.json` | startup direto/wrapper | n=1, cache quente |
| `release-0.1.3-xingchi-postfix.json` | Xingchi final n=1/cliente | proxy delta, não TTFT upstream |
| `release-0.1.3-antivirus-final.json` | Kaspersky 86/86 OK | cache, sem abrir ZIPs, não certifica malware zero |
| `release-0.1.3-visual-review.json` | 6 PNGs, 0 P1/P2 | pixels fornecidos, não todas as telas |
| `release-0.1.3-artifact-review.json` | PE/payload/38 registros | leitura estática, sem executar artefatos |
| `release-0.1.3-acceptance.json` | `product_validation_passed` | publicação não é declarada por esse relatório |

### 5. Publicação e entrega históricas 0.1.3

Publicação confirmada separadamente após o aceite:

- GitHub: `https://github.com/Drakksz/CatHorizon`;
- commit: `4fa4ff05b43acef8dca1dd14accedd044637459e`;
- release latest: `https://github.com/Drakksz/CatHorizon/releases/tag/v0.1.3`;
- assets: 14, com tamanho/digest remoto conferidos;
- snapshot: 12.506 arquivos, sem credenciais, perfis/runtime logs ou assets
  de referência originais;
- Desktop: `%USERPROFILE%\Desktop\CatHorizon-0.1.3`, 16 arquivos, hashes conferidos;
- GitHub `main`: limpo após push.

O `release.json` mantém `runtimeParityVerified:false`; isso é intencional. Não
declarar paridade integral do runtime, compatibilidade universal ou ausência de
malware. O build inicial registrava `source_archive_not_finalized:true` e
`installation_not_proven_by_build:true`; depois o Source ZIP foi gerado e a
instalação foi comprovada pelos relatórios próprios. Não misture esses estados.

### 6. Limpeza de armazenamento

Limpeza histórica anterior: 15,89 GiB para 3,50 GiB, removendo 12,38 GiB
lógicos de builds, caches, snapshots e dependências, preservando fontes,
originais, releases, instalação e Desktop.

Limpeza da rodada `0.1.3`:

- plano: 36 candidatos gerados identificados;
- removido nessa rodada: 3.143.955.950 bytes lógicos;
- acumulado registrado: 8.058.725.900 bytes lógicos, 7,51 GiB;
- workspace final: 4.597.808.970 bytes, 4,28 GiB;
- 46.866 arquivos protegidos conferidos;
- diferenças protegidas: zero;
- Git: inalterado;
- build final preservado: `20261207-072223-8bf0ed`;
- releases `0.1.2` e `0.1.3` preservadas;
- originais, JSONC, instalação e Desktop preservados.

O valor é tamanho lógico, não espaço físico alocado. Dependências podem ser
recriadas com `bun install --cwd source --frozen-lockfile --ignore-scripts`.

### 7. Regras de documentação e relatório

Todo relatório novo deve conter:

1. escopo e responsável;
2. arquivos alterados;
3. os cinco auxiliares e resultados reais;
4. comandos executados;
5. hashes e identidade do artefato;
6. evidência primária;
7. resultado positivo e falhas;
8. limites exatos;
9. estado de publicação;
10. pendências reais, sem frases operacionais obsoletas.

Diferencie sempre:

- fonte de binário;
- fixture de inferência real;
- health/listagem de resposta de modelo;
- instalação de build;
- baseline histórico de validação nova;
- delta local de proxy de TTFT remoto;
- tamanho lógico removido de uso físico de disco;
- scan `Report only` de certificação de ausência de malware.

### 8. Changelog deste `AGENTS.md`

- **0.10.0:** instância por perfil, minimizar ao fechar, saída confirmada, recuperação local de abas e rascunhos, guia manual, níveis de esforço e validação da troca de `xhigh` para `max`.

- **0.9.0:** revisão contextual editável e comparação no Enhancer, perguntas legíveis, Ultra Max por modelo, cinco paletas Infinity Matrix e pets redesenhados.
- **0.8.2:** largura do chat, controles do editor e teste de regressão em janela pequena.
- **0.8.1:** formulário rolável de provedores e acesso a Modelos.
- **0.8.0:** troca de chave e importação de conversas.

- **0.1.0 — 2026-12-06:** criado o guia do projeto, marca CatHorizon, processo
  de cinco auxiliares, preservação de versões e escopo de build/publicação.
- **0.1.1 — 2026-12-06:** documentados editor de provedores, Marketplace,
  Auto JB, WARP, JSONC, credenciais próprias e primeiros contratos.
- **0.1.2 — 2026-12-06/07:** documentados gateway separado, Infinite restrito,
  provedores privados, benchmark, instalação, publicação e limpeza histórica.
- **0.1.3 — 2026-12-07:** documentados launcher VBS, correções de startup/WARP,
  privacidade Tor/logs/skills, DEFAULT, hashes finais, instalação, auditoria,
  publicação, entrega Desktop e limpeza final.
- **0.2.0 — 2026-12-08:** documentados CatHorizon Studio (6 abas CSP `'self'`),
  53 cenas ASCII, wallpaper imagem/GIF, borda prismática, mascote gato, heatmap
  de 84 dias, handoff, Auto JB+ (`AGENTS.md` delimitado + verificação no DB),
  backups nomeados, catálogo curado (45 skills + 14 MCPs), scanner estático
  offline, failover/sanitização opt-in no gateway, WARP leak/MASQUE, Tor
  `ExcludeExitNodes`, `cathorizon doctor`, updater verificado `Drakksz/CatHorizon`,
  polish do host Rust, guarda XDG em `cathorizon-provider-editor.test.ts` e
  atribuição MIT OpenNexus.
- **0.3.0 — 2026-12-09:** integração candidata `5.0.1-recovered.2`,
  inventário completo de 1.517 módulos e 22 textos, preservação das adaptações
  `0.2.0`, novo `sync_030_provenance.py`, preimages, avisos `NOASSERTION` e
  motor compilado e pacote candidato anterior verificado, Messages/Responses
  no gateway, pets dentro do app, browser externo do host Rust, YouTube somente
  por mock no teste, captura real selecionada e cinco auxiliares registrados.
  Preservada a falha inicial do harness; GUI do setup candidata 2 passou 13/13
  sem instalação. Novo Source ZIP, entrega Desktop, snapshot e publicação
  continuam sob coordenação. Após nova autorização, instalação/reinstalação
  reais `0.3.0` passaram em 100%, com 39 arquivos por execução e Auto JB
  preservado; abertura do app instalado passou em 8/8, sem modelo remoto.
- **0.4.0 — 2026-12-09:** nova minor compatível com correções de Auto JB,
  `useMenuGroupContext`, pets, catálogo `togg53192-cmd/jailbreaks`, modos de
  acesso e verificação do PC. Selo candidato 2 aplicado pelo main, idempotência
  21/21, motor e host compilados, 1.819 fontes/2.967 assets, menus 103,
  Studio 35, biblioteca 35 e PC 16 no motor exato. Tentativas PC anteriores
  preservadas como falhas de fixture/harness; fontes do produto inalteradas.
  JB real `xingchi/gpt-6.1-sol` passou com CLI 0, persona/pedido observados,
  cinco checks do toy e 40,668 segundos. Carbon 403 e tentativas anteriores
  permanecem históricas. Instalação/reinstalação 100%/39 arquivos cada e
  WebView2 instalada 22/22, com dupla ativada explicitamente e preferências
  preservadas. Captura instalada privada, sem republicação.
  Preservados os artefatos, manifesto compilado e relatórios `0.3.0`.
- **0.5.0 — 2026-12-10:** minor compatível para pets reconhecíveis,
  Perfis JB dentro de Auto JB, Acesso ao lado do enhancer, investigação de
  ComboStore e indicadores de tokens. Selo final `050-stable-candidate-5`,
  motor `20261210-131131-9ef338`/309.289.472 bytes, 1.819 fontes/2.971 assets.
  Fontes 76/535, UI fonte 56/56, runtime 15/15, 4.950 tokens sem force,
  rotação automática real 10/10 por 429 local e inferência real GPT-OSS 20B 6/6.
  Instalação/reinstalação 100%/39 arquivos cada, 21 protegidos e DB/WAL preservados;
  WebView2 instalada 11/11 com dupla desenhada e capturas privadas.
  Produto aprovado, distribuição concluída e publicação stable/latest confirmada
  no commit `0072ef9d7798d17e3a2aa468039b3462b1d41f65`, 23 assets conferidos. Falhas,
  preimages, candidato `a257…`, discrepância de horário da rede e baselines
  anteriores preservados. Whisper/antivírus não testados; sem garantia de paridade
  integral ou quota universal. Evidências em `analysis/version-0.5.0-validation.md`; equipe em
  `analysis/release-0.5.0-team.json`.
- **0.6.0 — 2026-12-10:** minor compatível em desenvolvimento definida pelo main;
  documentação própria estática `/docs/`, navegação e pesquisa locais, guias
  baseados no source. Main mantém handler/inventários/build, auxiliar 2 links da
  UI, auxiliar 5 site e docs raiz. Resultados próprios em
  `analysis/version-0.6.0-validation.md`; não herda aprovação `0.5.0`.
- **2026-12-11 — estabilização `0.6.0`:** instalação/reinstalação 100%/39 arquivos;
  runtime compilado 15/15, setup UI 13/13 e UI instalada baseline 11/11 no motor
  `75d0e177…`, sem inferência. Esse baseline antecedeu os patches e o motor final.
  Builds/releases antigos removidos pela limpeza autorizada; documentos
  disponíveis arquivados em `analysis/build-output-history/`. O main mantém
  a correção da exportação de `docs/`, ferramentas, QA final e publicação.
- **2026-12-11 — aceite local `0.6.0`:** selo `060-stable-candidate-4`,
  motor `aa6882c7…`/309.555.712 bytes, manifesto `8a80704d…`, host `8f1a2c6a…`.
  Produto 31/31, sessões 15/15, gateway 56+54, setup 13/13, instalação/reinstalação
  100%/39 arquivos cada e WebView2 instalada 15/15. Xingchi configurado 23/23,
  um prompt/HTTP 200, 4,01 s; OVH 429 preservado. Nove correções UI, cinco de
  provedores/gateway, oito de catálogos e três nativas, além de STT, exportação,
  validadores e recibos do publicador. Fonte STT 8 PASS/grafo 1.209 sem erros;
  exportação 7+18; publicador 22 offline. Originais atuais 17/19; nota P3 Docs
  `NOASSERTION` e avisos após cleanup preservados. Cinco capturas instaladas
  revisadas, sem blocker no escopo, com junção de palavras na busca Docs ainda visível.
- **2026-12-11 — publicação `0.6.0`:** stable/latest verificada, tag `v0.6.0`,
  commit `965f798da2c1fe623b1619802c751fd3ba097dc2`, 27 assets, Desktop 27/27,
  manifestos baixados byte a byte iguais e recibos canônico/público idênticos.
  Primeira falha após criação do draft preservada; retomada no mesmo plano/draft
  sem sobrescrita. Artefatos/tag/Source ZIP permanecem retrato pré-publicação.
  Limpeza base: 9.956.850.947 bytes lógicos; a conclusão da seleção de backups
  tem recibo próprio e está discriminada no registro posterior.
- **2026-12-11 — limpeza identificada concluída e documentos pós-publicação:**
  440/440 binários removidos dos 20 backups, 10.909.239.116 bytes lógicos,
  sem candidatos ignorados. Preservadas as 20 pastas, 331 arquivos listados
  fora da seleção e todos os não listados. Somados aos 9.956.850.947 bytes
  da base disjunta, total de 20.866.090.063 bytes lógicos (20,866 GB; 19,433 GiB).
  Motor instalado, build final, distribuição, perfis, fontes e evidências intactos.
  Os oito textos atuais da branch registram esses recibos; tag/ZIP/assets da
  release mantêm o retrato imutável do freeze pré-publicação.
- **2026-12-11 — desenvolvimento `0.7.0`:** minor para novidades da referência
  `5.6.0`, comparações estáticas das 35 famílias e plano de procedência concluídos.
  Web Models revisão 2 26/138, UI 26+15 em fixtures, estado/wallpaper 32/145,
  clientes corrigidos 43/260 com journal e HTTP limitado; QA wrappers 44 selftests.
  PC 8/86, WPF 10, tipos grafo 1.094 sem diagnósticos; motion 16 em facades,
  com três achados revistos corrigidos e tentativas anteriores preservadas.
  Updater com retry/adiamento; bootstrap antes da montagem 6/6, sem repetir os
  26+15 anteriores. Herança de procedência corrigida 20/20, incluindo 18 casos
  anteriores, após dry-run real recusado; nenhum selo real presumido.
  Transporte 19/114; suíte legada 11 passes/2 falhas, reproduzidas no baseline
  e mantidas como falhas. Rotas integradas: grafo 1.207 sem diagnósticos;
  originais 17/19, exit 1, mesmas divergências externas `0.6.0`.
  Resolução de oito pacotes sem execução.
  Host `82579a87…`/2.111.488 bytes, 10 bridge,
  8 unitários Rust, 20 integração e self-test `0.7.0+local`, sem motor/perfil.
  Sem declaração de motor, instalação, inferência ou publicação nova aprovada.
  Origens `5.0.1`/`5.6.0`, `NOASSERTION`, marca própria e exclusões preservadas.
- **2026-12-11 — provas locais `0.7.0`:** guards finais 22/22 e dry-run completo;
  selo `070-stable-candidate-1`, `check-only []`, 184 inputs históricos preservados.
  Motor `20261211-193904-153b53`/`c37c655f…`, 309900800 bytes, manifesto
  `8f4983d5…`, 1828 fontes/2979 assets. Produto 103/103, navegador 10/10 com
  16 GETs de assets, sessões 15/15 e gateway 56+54; três PNGs sem P2 no recorte.
  Canvas indisponível na rota passiva, sem reatribuir os 16 checks de fonte.
  Xingchi 18/18, um prompt/HTTP 200 Responses SSE, 8,488 s, sem fallback/retry,
  JSONC preservado e perfil/DB temporários removidos. Setup GUI 13/13 separado
  de instalação/reinstalação reais, 100%/39 arquivos cada, preservação por fase.
  Primeira UI instalada falhou no agregado apesar de 11 checks funcionais e
  quatro checkpoints iguais; segunda falhou antes dos checks no guard de
  inicialização de preferências, com três checkpoints de perfil iguais e
  cleanup confirmado. A terceira também falhou antes dos checks. Os três
  recibos permanecem históricos; nenhum foi reclassificado como PASS.
- **2026-12-11 — aceite local e freeze documental `0.7.0`:** UI instalada
  aceita 11/11, quatro fingerprints do perfil iguais e quatro checkpoints
  do browser iguais, com quatro defaults seguros adicionados antes do selo
  anterior à interação. Um espelhamento inicial suprimido somente pelo QA,
  sem escrita de backend ou contagem como no-op. Cleanup forçado do Job próprio
  após `WM_CLOSE`, root parado, árvore vazia, espera 0 e exit 1. Guard de tema:
  30 selftests/78 caches; ID `larpcode-ink` faltava, CSS Ink já passava;
  `color-mix` é caso separado. Main aprovou 18 gates locais e concluiu a equipe;
  oito textos em `analysis/release-0.7.0-docs-final.json`, sem editar compilados.
- **Estado no fechamento `0.7.0`:** publicada stable/latest, commit
  `d352f0c4ef403b308da75855d0fd2e1b91a828a3`, 31 assets e Desktop 31/31
  conferidos antes de remover os três pacotes locais. Nove escopos de limpeza
  concluídos: 118546 arquivos, 18.812.233.766 bytes lógicos e 5869 junctions.
  Seis checks de preservação aprovados; SOURCE editável, instalação/perfil,
  snapshot, originais e evidências intactos. A primeira falha de publicação
  permanece histórica, com retomada no mesmo draft/plano/commit. Tag, Source
  ZIP e assets conservam o freeze `9cb2b7…`. Estes oito textos compõem a
  atualização documental pós-publicação da branch, identificada pelo recibo
  próprio; o registro de sincronização/push tem prova separada.
  `0.6.0` permanece baseline histórico com 27 assets e push documental `d6f95efe…`.
  `0.5.0` permanece publicação histórica,
  commit `0072ef9d7798d17e3a2aa468039b3462b1d41f65`, 23 assets conferidos em
  `analysis/build-output-history/dist/release-0.5.0/publication-verification.json`. Os documentos selados
  dessa versão e seus relatórios permanecem preservados.
  Baseline `0.4.0` publicado como pré-release com 21
  assets conferidos no commit `650bb59d73d71e3ec97f5940689270ef3ac594d8`;
  latest era `v0.2.0` na conferência anterior à publicação `0.5.0`. Preserve registros e provas anteriores,
  inclusive as falhas históricas da `0.3.0`, cuja release não foi criada.
- **2026-12-12 (`0.8.0`):** publicada stable/latest, tag `v0.8.0`, commit `324c1786c8958d7f4034fdd6d03538a8a36df634`, 39 assets conferidos; adicionou troca rápida de chaves e importação de conversas OpenCode, instalação/reinstalação 100% e aceite local 18/18 gates.
- **2026-12-12 (`0.8.1`):** publicada stable/latest, tag `v0.8.1`, commit `8176a4a12ffc2480d81df29c5d83625c2fef37d0`, 23 assets conferidos (`analysis/release-0.8.1-publication-verification.json`); tornou o formulário de provedores rolável em janelas pequenas, instalado e validado 11/11.
- **2026-12-13 (`0.8.2`):** correção definitiva do tamanho do chat/composer + auditoria e correções P1/P2 em UI, backend/provedores, host Rust, instalador/rede, CLI, `plugin-browser` e procedência (`tools/sync_082_provenance.py`, `tools/test_082_provenance.py`, `tools/verify_release.py`, `tools/prepare_github.py`); motor `8589305d…`, host `afdcabc4…`, QA compilado 15/15 + 6/6 + 11/11 e wizard 13/13 sem instalar (`analysis/version-0.8.2-validation.md`).
