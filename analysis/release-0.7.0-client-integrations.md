# Contrato das integrações de clientes CatHorizon 0.7.0

O layer `CatHorizonClientIntegrationsLayer`, exportado de
`source/packages/server/src/handlers/cathorizon-client-integrations.ts`, deve ser
adicionado pelo main ao grafo autenticado. Não altera o lifecycle do gateway.
Importar o módulo ou construir o layer não inspeciona clientes nem inicia serviços.

Os mesmos handlers atendem `/_cathorizon/client-integrations` e o alias
`/_larpcode/unlimited`. O alias histórico não promete quota ilimitada. IDs canônicos:
`claude-code`, `codex`, `cursor`, `antigravity`. Os campos antigos `agentId`/`clientId`
e os nomes ClaudeCode/Claude Code/Codex/Cursor/Antigravity são aceitos nos POSTs;
campos simultâneos devem identificar o mesmo cliente.

| Requisição | Entrada | Resultado e efeitos |
| --- | --- | --- |
| `GET <prefix>` | Nenhuma | `{ok:true,clients,agents,models,gateway,limitations}`; não lê configuração do cliente, não escreve e não inicia o gateway. `clients` inclui `id`, `label`, `available`, `configured`, `enabled`, `selectedModel`, `model`, `capabilities`, `instructions`, `docsURL`. `available:null` significa não inspecionado. Não retorna chave, caminho local, conteúdo de configuração ou quota fabricada. |
| `GET <prefix>?inspect=1&client=codex&consent=1` | Alvo e consentimento explícitos | Inspeciona apenas metadados do diretório de configuração conhecido desse cliente. Isso não comprova instalação, login ou capacidade de inferência. |
| `POST <prefix>/plan` | `{client,operation:"configure"|"restore",model?}` | Gera plano sem escrever. Ler a configuração escolhida exige esta ação explícita da UI. |
| `POST <prefix>/toggle` | `{client,enabled,model?}` | `true` gera plano de configuração; `false` gera plano de restauração. Não aplica a alteração. |
| `POST <prefix>/model` | `{client,model}` | Gera plano para a seleção exata; não altera preferências automaticamente. |
| `POST <prefix>/restore` | `{client}` | Gera plano para restaurar os bytes anteriores da configuração pertencente à integração. |
| `POST <prefix>/sync` | `{client,planId,planHash,confirm:true}` | Aplica somente o plano revisado, ainda válido e com preimages atuais; restauração segue o mesmo endpoint. |
| `POST <prefix>/export` | `{client,planId,planHash,confirm:true,includeCredential?:boolean}` | Retorna `{ok,filename,content,containsGatewayCredential}`. Por padrão usa placeholder; somente `includeCredential:true` inclui a chave própria do gateway no download deliberado. Não grava arquivos do cliente. |

O primeiro plano de configuração exige modelo explícito do catálogo permitido do
gateway. Nas seleções posteriores, `/toggle` pode reutilizar o modelo já registrado.
Plano retorna `planId`, `planHash`, `clientId`, `operation`, `selectedModel`,
`expiresAt`, `dryRun:true`, `canSync`, `changedFields`, alvo conhecido abreviado e
instruções. Dura dez minutos, é usado uma vez na aplicação e expira ao reiniciar o
motor. `confirm:true` sem o ID e hash revisados não aplica nada. Respostas não são
cacheáveis. Erros retornam código limitado; não ecoam parâmetros, arquivos ou tokens.
Corpos JSON são limitados a 8192 bytes durante a leitura, inclusive quando
chegam em chunks sem `Content-Length`. O leitor é interrompido ao ultrapassar
o limite, antes de concatenar o restante do corpo. A rejeição mantém a resposta
HTTP 400 do contrato de entrada inválida.

Claude Code usa `.claude/settings.json`, com merge JSONC e backup dos bytes
anteriores. Codex recebe perfil adicional `cathorizon` e provider Responses em
`.codex/config.toml`; seu perfil padrão, reasoning e tabelas anteriores permanecem.
O comando manual é `codex --profile cathorizon`. A chave é a chave real do gateway
CatHorizon, sem representar login ou assinatura de Anthropic/OpenAI. Esses caminhos
são fixos sob HOME, nunca fornecidos por HTTP. Links/junctions, hardlinks,
configuração inválida, alteração posterior ou plano concorrente são recusados.

Cursor e Antigravity informam `compatibility:"limited_manual_export"` e
`canSync:false`. O arquivo exportado descreve protocolo, endpoint e catálogo
CatHorizon; não é apresentado como arquivo nativo reconhecido por esses aplicativos.
Um cliente ou extensão precisa oferecer os campos de API correspondentes.

Status usa somente o estado próprio da integração; não certifica que o arquivo
externo ainda está igual. Plan e sync conferem os bytes reais com consentimento.
Backups privados ficam em `~/.cathorizon/client-integrations/backups`. Uma edição
do usuário após sync bloqueia a restauração automática, preservando ambos os
conteúdos. O backup permanece após restaurar. Nenhum endpoint aceita caminho,
root, segredo ou baseURL arbitrários.

Cada aplicação também grava um journal privado em
`~/.cathorizon/client-integrations/transactions`, com a preimage imediata,
operação, hash posterior e vínculo ao backup original. O estado aponta para o
journal por ID e SHA-256 antes de substituir ou remover a configuração.
O journal usa validação `Schema`, limites de tamanho e as mesmas recusas de
links/hardlinks dos backups. A troca de modelo A para B conserva A nessa
transação; o backup original continua sendo o destino da restauração explícita.

Após uma interrupção, o usuário deve revisar um plano novo. A recuperação
aceita somente os bytes exatos anteriores ou posteriores da transação pendente,
reconfere journal e backup no plano e na aplicação, e recusa qualquer terceira
versão editada pelo usuário. Uma transação concluída retira esse vínculo do
estado: preimages de journals antigos não autorizam restauração sobre edições
posteriores. Falha ao finalizar o estado deixa a transação detectável e não
anuncia aplicação completa. Backups e journals privados são preservados.
Essas garantias têm regressões de interrupção lógica e reinício do manager;
não constituem prova de durabilidade contra queda de energia do Windows.

Não há autostart, processo externo, CDP, CA, alteração do registro, leitura de tokens
de contas, respostas de membership ou quota. WARP/Tor, JSONC original, exclusões do
gateway e os nove IDs Infinite mantêm seus contratos. O gateway precisa já estar
habilitado para sync. A UI deve mostrar a chave exportada apenas mediante ação
explícita, em campo de senha; nunca persistir esse conteúdo em logs ou telemetria.

O getter depende de `getGatewayStatus()` e `listGatewayModels()` de forma passiva.
O factory `makeClientIntegrationsLayer(manager)` permite testes com um manager
construído por `createClientIntegrations({gateway,models,homeDirectory})`; toda
execução de teste usa HOME e armazenamento temporários. O main mantém routers,
metadados, build e validação dos artefatos finais.

A correção dos dois P2 foi cedida ao auxiliar 5 da mesma equipe. A suíte final
executou os 33 casos da base e dez regressões novas: 43/43, 260 chamadas
`expect`, sem somar a rodada anterior de 33/201. Typecheck direcionado dos quatro
arquivos TS passou com TypeScript 6.0.3 e zero diagnósticos. São testes de fonte
e HTTP em memória, sem cliente, listener, configuração real ou modelo. Os
resultados, tentativas anteriores e hashes atuais constam de
`analysis/release-0.7.0-integration-delta.json`.
