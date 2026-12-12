# CatHorizon 0.8.0 — notas da versão publicada

CatHorizon `0.8.0` facilita alterar a chave de uma conexão e trazer conversas
OpenCode para continuar no aplicativo. Motor, instalação/reinstalação e
importação real têm recibos próprios; produto final passou 105/105, navegador
12/12 e aceite local do main 18/18 gates.
A `0.8.0` foi publicada stable/latest em 2026-12-12, tag `v0.8.0`,
commit `324c1786c8958d7f4034fdd6d03538a8a36df634`, com 39 assets e Desktop
39/39 conferidos no [recibo de publicação](release-0.8.0-publication-verification.json).

## Alterar chave com menos passos

Use **Alterar chave** em **Configurações > Provedores** ou o atalho no seletor
de modelos do composer. Escolha a conexão, marque **Substituir chave**,
preencha **Nova chave** e clique em **Salvar chave**. O valor atual fica oculto;
endpoint, modelos, protocolo, cabeçalhos, reasoning e demais contas são preservados.
O JSONC original permanece intacto.

**Restaurar credencial anterior** pede confirmação e remove somente a chave
criada por esse atalho. Conjuntos de várias chaves continuam na configuração
avançada. No editor completo, campos vazios mantêm a chave e o pool existentes.
Respostas de gestão mostram indicadores de estado sem devolver valores secretos.

## Continuar uma conversa do OpenCode

Em **Configurações > Exportar / Importar**, use **Importar conversas do OpenCode**.
O menu do projeto também oferece **Importar sessão**. Escolha o JSON nativo,
confira a prévia e **Projeto de destino** e clique em **Confirmar importação**.
Arquivo e requisição completa devem caber em 64 MiB, incluindo o envelope.
Backups de banco não são aceitos por esse painel.

A cópia mantém a ordem e referências de compactação, remapeia IDs e reconhece
reimportação idêntica sem duplicar uma conversa já continuada. Importe os pais
antes das filhas. Uma origem alterada ou outro destino gera conflito; não há
sincronização automática ou sobrescrita da cópia local.

Permissões e automações da origem não são restauradas. Chamadas históricas de
ferramentas não executam durante a importação. Anexos com bytes são transportados;
referências externas sem bytes têm avisos ou exigem exportação portátil, sem
download implícito. Confira modelo, Acesso e avisos antes de continuar.

## Evidências e limites

Chave, sanitização legada, UI e migração têm suítes sintéticas próprias: 23/210,
8/275, 28/28 e 21/94, sem somar reexecuções. A prévia de um JSON grande não prova
upload ou importação real desse arquivo. No motor exato, chave passou 50/50 com
nove SSE locais, gateway 56+54 e migração sintética 22/22 com três SSE locais,
histórico completo na continuação e idempotência. A nova chamada `skill(report)`
foi negada antes de carregar conteúdo; ferramentas históricas não executaram.
As tentativas anteriores continuam falhas nos seus recibos.

Setup GUI passou 13/13 sem instalar nessa prova. Instalação e reinstalação
reais separadas concluíram em 100%, 39 arquivos por fase, preservando 20
configurações, dois DB/WAL e um JSONC original por fase. A UI instalada passou
11/11 e quatro fingerprints do perfil iguais. O main reviu quatro capturas
privadas sem blocker ou achado maior nesses recortes, sem aprovar todas as telas.

O relay solicitado respondeu no motor a um pedido sintético `claude-opus-5-5`:
HTTP 200/SSE, 16,164 s, `stop`/`[DONE]`, por forwarder restrito a um pedido,
sem retry/fallback. A prova não atesta o modelo físico remoto ou seu fluxo na
UI instalada. No freeze, quatro tentativas diretas instaladas receberam HTTP 502 sem texto,
em 13,884 s, 18,13 s, 22,616 s e 31,553 s. Um POST do produto por tentativa;
contagem upstream/retries desconhecida. `Accept: text/event-stream` e
`Accept-Encoding: identity` foram testados somente no perfil da conexão, sem
resolver; ambos foram revertidos e a configuração original restaurada ao hash
`71d1a3be4c86a618cee4b8400f8300f8c4503d6626e80fe2c10f0b580e9cc4a9`.
Configuração, opções, chaves, JSONC e sessões foram preservados. As quatro
falhas não são convertidas em sucesso pelo ensaio sintético do motor.

Os painéis compilados passaram 33 checks distintos, incluindo 12 de chave e
nove de importação, com 208 GETs/207 assets conferidos e quatro capturas.
Studio passivo sem Authorization e WARP com Basic Latin-1 receberam 401 reais
nos ensaios delimitados. O wrapper os observou sem reparar headers; esses
limites legados não são aprovação dos fluxos ou prova de console limpo.
O agregado anterior de produto 101/103 conserva sua falha histórica.

A importação real concluiu 8/8 conversas e 5452 mensagens, com backup e
idempotência verificados. Originais/configurações/credenciais/permissões/sessões
anteriores ficaram preservados, sem solicitar modelo ou replay histórico.
A falha offline inicial permanece histórica; a execução posterior tem recibo
próprio. A publicação `0.8.0` tem conferência remota independente.

O aceite local do main passou 18/18 gates. A sincronização `delivery-only`
passou dry-run/apply/check-only, conferindo 1830 fontes, 2983 assets e 236
históricos sem alterar inputs compilados. A seleção pública cobriu 13161 arquivos
e teve zero findings no scan direcionado de chave/caminhos privados; não é um
detector universal de segredos. O `delivery-final` posterior incorporou os
textos congelados antes da publicação, com check-only sem writes. Os mesmos
cinco auxiliares mantêm os resultados registrados pelo coordenador.

O main completou somente metadados de autoria de um teste não compilado, com
evidência exata e 4813 inputs/236 históricos preservados. Não havia colisão com
a referência `5.6.0`; a recusa anterior vinha da linha corrente sem autoria.
O freeze documental pré-build permanece histórico e o HTML compilado imutável.
Tag, Source ZIP e assets conservam o freeze pré-publicação `752fb03f…`.
Estes oito textos atualizam a branch com identidade própria no [recibo documental pós-publicação](release-0.8.0-docs-published.json).

A origem OpenCode e o JSONC original são preservados; dados privados não entram
em docs, repositório ou assets. Marca de gato, Auto JB, Studio, sessões e escolhas
OFF continuam protegidos. Gateway e Infinite mantêm suas restrições existentes.
Não há promessa de quota ilimitada ou compatibilidade com qualquer exportação.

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

Passos em [USO.md](../USO.md) e escopos de prova em
[validação 0.8.0](version-0.8.0-validation.md). Os relatórios e artefatos publicados
`0.7.0` mantêm as identidades históricas.
