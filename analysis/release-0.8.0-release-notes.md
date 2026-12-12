# CatHorizon 0.8.0 — notas da entrega local

CatHorizon `0.8.0` facilita alterar a chave de uma conexão e trazer conversas
OpenCode para continuar no aplicativo. Motor, instalação/reinstalação e
importação real têm recibos próprios; produto final passou 105/105, navegador
12/12 e aceite local do main 18/18 gates. A publicação `0.8.0` aguarda conferência
remota; `0.7.0` continua a última estável publicada já comprovada por este documento.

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
UI instalada. Quatro tentativas diretas instaladas receberam HTTP 502 sem texto,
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
próprio. Não há publicação `0.8.0` comprovada aqui.

O aceite local do main passou 18/18 gates. A sincronização `delivery-only`
passou dry-run/apply/check-only, conferindo 1830 fontes, 2983 assets e 236
históricos sem alterar inputs compilados. A seleção pública cobriu 13161 arquivos
e teve zero findings no scan direcionado de chave/caminhos privados; não é um
detector universal de segredos. Esses recibos antecedem os últimos ajustes
documentais: os deliveryInputs de validação/notas diferem dos bytes atuais, e o
scan não cobre esta revisão. Main deve sincronizar esses inputs e conferir a
seleção atual antes de compor o Source ZIP. O coordenador mantém publicação e
limpeza; auxiliares 1, 2 e 4 concluíram, auxiliar 3 concluiu migração/revisão e
mantém plano de limpeza, e auxiliar 5 fecha esta documentação. Publicação remota
continua pendente de recibo próprio.

O main completou somente metadados de autoria de um teste não compilado, com
evidência exata e 4813 inputs/236 históricos preservados. Não havia colisão com
a referência `5.6.0`; a recusa anterior vinha da linha corrente sem autoria.
O freeze documental pré-build permanece histórico e o HTML compilado imutável.
`analysis/release-0.8.0-docs-final.json` identifica os oito textos pós-build
desta entrega local pré-publicação.

A origem OpenCode e o JSONC original são preservados; dados privados não entram
em docs, repositório ou assets. Marca de gato, Auto JB, Studio, sessões e escolhas
OFF continuam protegidos. Gateway e Infinite mantêm suas restrições existentes.
Não há promessa de quota ilimitada ou compatibilidade com qualquer exportação.

Passos em [USO.md](../USO.md) e escopos de prova em
[validação 0.8.0](version-0.8.0-validation.md). Os relatórios e artefatos publicados
`0.7.0` mantêm as identidades históricas.
