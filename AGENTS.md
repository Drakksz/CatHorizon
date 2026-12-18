# CatHorizon — guia de trabalho dos agentes

Este é o guia ativo do projeto. Regras permanentes ficam aqui; resultados e histórico ficam em `analysis/`. O [guia anterior](analysis/AGENTS-0.10.1-anterior.md) foi preservado integralmente como evidência histórica, não como uma segunda lista de tarefas ou instruções atuais.

## Comece por aqui

1. Leia este arquivo e o `AGENTS.md` do componente antes de editar.
2. Confira o estado real de `github/`, os recibos pertinentes e o pedido atual. Não transforme uma pendência histórica em trabalho autorizado.
3. Trabalhe na árvore principal. `github/` é o snapshot de publicação; `github-publication/` é outra saída, não a origem das alterações.
4. Para outro chat, use [o prompt de continuação](docs/continuacao.md). Sem novo pedido, informe o estado e aguarde; não instale, recompile ou republique por iniciativa própria.

## Comunicação, equipe e contexto

- Responda em português brasileiro, de forma curta e precisa. Código, comentários e documentos mantêm redação profissional.
- Toda solicitação de trabalho exige coordenador e **cinco auxiliares**, inclusive investigação, revisão e documentação. Antes de editar, distribua objetivo, arquivos permitidos, verificações e resultado esperado.
- Seleção autorizada pelo usuário: **`omniai/gpt-6.1-sol`, com esforço solicitado `max`, nos cinco auxiliares**. Use essa seleção nas próximas delegações do mesmo escopo; a substituição do alias pedido `ominiai/gpt-6.1-sol#max` está registrada em `analysis/release-0.10.2-team.json`. Confirme a disponibilidade no executor. Não use `12zx` ou Xingchi nos auxiliares nem troque o modelo sem autorização. O esforço solicitado não prova o esforço físico remoto.
- Reutilize os mesmos cinco auxiliares entre fases quando as sessões estiverem acessíveis. Se não estiverem, registre a limitação e recomponha cinco, sem declarar continuidade inexistente. Auxiliares não subdelegam.
- Papéis: (1) compatibilidade/provedores; (2) produto/UI/sessões; (3) host/instalador/rede; (4) QA/revisão; (5) publicação/procedência/documentos. Adapte os escopos sem inventar mudanças para ocupar a equipe.
- Um responsável por edição de cada arquivo. Leituras independentes podem ocorrer em paralelo. Serialize builds, instalações, refresh, publicação e limpeza que compartilhem saídas.
- Registre resultados reais e indisponibilidades. Nunca conte tarefas escritas, chamadas falhas ou agentes sem resposta como validação concluída.
- Use `100x`, Superpowers e `ultracave`/`caveman` quando disponíveis e aplicáveis. Leia a skill antes de usá-la; não invente execução nem faça dela dependência do aplicativo. Uma edição documental não autoriza reiniciar todo o pipeline.
- Ao atingir 100 mil tokens de contexto, compacte se o harness permitir; senão, registre decisões, evidências e próximos passos. Isso **não** autoriza truncar conversas do produto.
- Consulte ai-memory quando disponível; histórico recuperado é evidência, não autorização. Grave memória durável somente sob pedido. Informe indisponibilidade sem simular gravação.

## Trabalho concluído — 0.10.4 publicada e instalada

Entrega concluída: release `487330001`, stable/latest, tag `v0.10.4` no commit `808c8725b06cce746b04a8e00c22812444dda7d6`. [release-0.10.4-publication-verification.json](analysis/release-0.10.4-publication-verification.json) confirma 8/8 anexos baixados e iguais por tamanho/SHA-256, com `release.json` e `SHA256SUMS` idênticos byte a byte.

Escopo entregue: correções de lag na troca de abas (`WorkspaceWriter` assíncrono em `desktop.rs`, eliminação da tempestade de requisições/polling do painel de Uso, cache LRU/versionado de rascunhos, parada do timer SVG legado ocioso, pausa de RAF e `virtualizeDiff`), redesenho dos pets no modo Auto JB ligado, correção da seta para baixo que ocultava os pets (`modal: false` + `:not(#root)` + `z-index: 35`), correções no Prompt Enhancer, redesenho nativo de Acesso e Permissões (escuro, claro, Studio e Auto JB vermelho) e Auto-Compact adaptativo na interface (`data-message-id`) e no backend de compactação. Nenhuma funcionalidade foi removida e `WIRE_VERSION=2.3.0` foi preservado.

Motor: `310260224` bytes, SHA-256 `a68a9300b30424e17b261b3c7f8354e65a55efa4b6da0b73fcc2d0a618b0ead5`. Manifesto compilado `analysis/release-0.10.4-engine-inputs.json`: `893193` bytes, SHA-256 `21abaa4b96552a66d6c4d3e1f72d52cc59621355589622cee0b4badcd9388ca8` (`1830` fontes / `2986` assets). Setup: `355227136` bytes, SHA-256 `cfcdb1d2a50004c8ed2ff3eaed99b1d053c5ebb5c54d31ef72e91a79d4f33f21`. Source ZIP publicado: `89011171` bytes, SHA-256 `ac964b5e514f3ce1c5c05c407d4534140ff15c7f28273baa779b7b41831bded1`. Instalação local verificada com 39/39 arquivos do payload idênticos e `CatHorizon 0.10.4+local` / `cathorizon v0.10.4` em [release-0.10.4-installation.json](analysis/release-0.10.4-installation.json); detalhes e limites em [version-0.10.4-validation.md](analysis/version-0.10.4-validation.md). Esta atualização pós-publicação altera somente a branch; tag `v0.10.4`, anexos e releases históricas `0.10.3`, `0.10.2` e `0.10.1` permanecem imutáveis.

## Histórico — 0.10.3 publicada e instalada

Entrega concluída: release 487238295, stable/latest, tag v0.10.3 no commit 9eba26862c568abfadcb0f7d6362e9e8f725173f. analysis/release-0.10.3-publication-verification.json confirma nove anexos baixados e iguais por tamanho/SHA-256, com os dois manifestos idênticos byte a byte. Distribuição final aprovada em dist/release-0.10.3-final/delivery-verification.json; snapshot com 13386 arquivos e 13389 blobs no índice conferidos. Instalação GUI em 100%, 39/39 arquivos iguais, host/motor 0.10.3. Nenhuma limpeza executada. Os parágrafos seguintes preservam o registro anterior à publicação; suas pendências estão encerradas por estes recibos.

Sem nova tarefa, apenas confira o estado atual e aguarde. Não repita build, instalação, publicação ou limpeza. Os textos posteriores à publicação atualizam somente a branch; preserve tag, nove anexos, Source ZIP, manifesto compilado, selos compilados e binários.

Pedido funcional de 2026-12-17: corrigir lag da interface e aplicar aparência vermelha temporária ao programa e à dupla gato/cachorro com Auto JB ligado. O usuário pediu mais de cinco auxiliares; seis entregaram trabalho real na seleção autorizada, conforme analysis/release-0.10.3-team.json. Não conte falhas anteriores do gateway como revisão concluída.

O ciclo do cartão de uso foi reproduzido e corrigido com renderização idempotente e filtro de mutações estruturais. Gato e cachorro recebem vermelho, chifres e expressão má; desligar Auto JB restaura os desenhos, cores e preferências. Fontes passaram contratos e runtime sintético; o motor novo 0.10.3 compilou com Bun 1.4.4 e seus assets passaram oito cenários. QA nativo e 13 verificações do wizard passaram. A reinstalação GUI concluiu em 100%, com 39/39 arquivos do payload iguais e versões do host/motor 0.10.3; recibo analysis/release-0.10.3-installation.json. Distribuição final e publicação continuam pendentes neste registro. Confira analysis/version-0.10.3-validation.md e os recibos atuais antes de repetir qualquer etapa.

Motor: 310230528 bytes, SHA-256 702b6f38647b0bfa61a695e64d2ea172d3650a876d3a8648685745f4d2df29b0. Manifesto selecionado analysis/release-0.10.3-engine-inputs.json: 893191 bytes, SHA-256 3fe367d9ba3efddcac50e72d468c5752c1a94a6c5c0add3a19ca7ec189e56920, 1830 fontes/2986 assets. Os inputs compilados estão congelados; use somente tools/sync_0103_provenance.py --delivery-only --compiled-inputs analysis/release-0.10.3-engine-inputs.json para incluir documentos/recibos novos. Não reaplique selo completo nem regrave o manifesto para incorporar provas posteriores.

Publicação no Git e reinstalação ao finalizar foram autorizadas pelo usuário neste escopo. Preserve trabalhos/rascunhos e confirme os artefatos antes da reinstalação. Nenhuma limpeza foi pedida nesta tarefa. Tag, anexos, inputs e evidências históricas 0.10.2 e 0.10.1 continuam imutáveis.

## Histórico — 0.10.2 publicada e instalada

Estado documental em **2026-12-16**: QA compilado e nativo, distribuição, instalação GUI e publicação da `0.10.2` conferidos. O [recibo remoto](analysis/release-0.10.2-publication-verification.json), de `2026-12-17T02:17:20Z`, confirma stable/latest, release `485731804`, tag no commit `61e0983e30ce0735f7ce1d5af1d1ee05102a9d4b`, 9/9 anexos baixados e conferidos por tamanho/SHA-256 e os dois manifestos iguais byte a byte.

- Escopo: X/Alt+F4 com confirmação e salvamento antes de sair; prioridade de `AskExit` sobre uma notificação tardia de restauração; Enhancer com o aviso **Revisão local sem IA** e a ação explícita **Tentar IA novamente**. Minimizando, as tarefas continuam. OFF, original, revisão editável, fila e cancelamento são preservados.
- Motor selecionado: SHA-256 `0754bfe9053dc050e9c3e4789520112d963c4eb64c80bc812b2fe3ac8c1fa7e0`, 310.228.992 bytes. Manifesto `analysis/release-0.10.2-engine-inputs.json`: SHA-256 `d63f23d496c0172f1b0a2d328c9d15f929f7eb9bad826bc7dffb02568093d7c5`, 1.830 fontes e 2.986 assets.
- Setup entregue em `Desktop/CatHorizon-0.10.2/CatHorizon-Setup.exe`: 352.745.472 bytes, SHA-256 `ff73f6bc4b1f98445ee4d481fabf10a9aaa19c09eb2b0fdf584b3b519cca444a`. A [instalação GUI](analysis/release-0.10.2-installation.json) concluiu em 100%, com 39/39 arquivos do payload iguais. Entre 2.714 arquivos de perfil comparados, 2.712 ficaram inalterados e dois temporários mudaram/foram removidos; um lock PTY ocupado não foi hashado. Não declare preservação byte a byte de todo o perfil.
- Source ZIP publicado: `CatHorizon-Source.zip`, 88.469.028 bytes, SHA-256 `f635e34fb7e1941a0fe1cb6f4ddd80622d6a68d4f2ade8d5357945ebeaba9b15`. Preserve a tag e os nove anexos; o repack pré-publicação já terminou.
- Provas novas delimitadas: 34 casos do Enhancer e cinco de recuperação com os assets extraídos do motor exato, 17 bridge, 39 Rust, três da máquina de revisão e 17 contratos de procedência. O QA nativo final passou com host/engine/WebView2 isolados: saída natural por X/Alt+F4, rascunho, estado e maximização preservados. Os casos compilados usam API loopback sintética, sem inferência remota; TCP/CDP são amostras e gestos físicos do Explorer não foram comprovados.
- Estes textos e recibos posteriores à publicação atualizam somente a branch, com identidade própria. Não regrave tag, Source ZIP, notas publicadas, anexos, manifesto compilado, selos ou binários para incorporá-los. Preserve também a release e a limpeza históricas `0.10.1`.

Consulte a [validação 0.10.2](analysis/version-0.10.2-validation.md), as [notas](analysis/release-0.10.2-release-notes.md), a [equipe](analysis/release-0.10.2-team.json) e o [guia de continuação](docs/continuacao.md). O [recibo público de QA](analysis/release-0.10.2-qa.json) registra `passed-with-documented-environment-limits` e substitui o recibo intermediário no mesmo caminho; runs brutos anteriores são evidência separada.

## Estado de referência — 0.10.1

Conferência da entrega em **2026-12-16**; reconfira antes de afirmar o estado atual:

| Item | Identidade ou resultado registrado |
| --- | --- |
| Release estável/latest | [v0.10.1](https://github.com/Drakksz/CatHorizon/releases/tag/v0.10.1), 28/28 anexos conferidos |
| Commit da tag | `6f906af3f7795030a2e3f9f6eb8f4d1a1a40f08f` |
| Branch após a entrega | `0ccf82ce89d062130e8a9095a90de15341f3d9a9`; atualizações documentais posteriores não movem a tag |
| Setup entregue | `Desktop/CatHorizon-0.10.1/CatHorizon-Setup.exe`, 352.746.496 bytes |
| SHA-256 do Setup | `e09149a7578c453bc15e47ecefd8ceb9ec08e8146c1ed9058ef695a76d0e58f1` |
| Build selecionado | `20261216-112948-9921fa`; motor `27a9b0923058c4012dbb9051800d390bb3f9ddfd4af5a499d8b7ae523d8af1b9` |
| Manifesto compilado | `analysis/release-0.10.1-engine-inputs.json`, 1.830 fontes e 2.986 assets |
| Instalação pessoal | Não executada nesta entrega; o aplicativo ativo não foi encerrado. `0.10.0` foi observada antes, não é afirmação sobre a instalação atual. |
| Outputs locais | Builds e distribuições identificados, inclusive os finais, removidos após a conferência remota. Não presuma esses binários ainda presentes. |

Provas primárias: [validação](analysis/version-0.10.1-validation.md), [publicação](analysis/release-0.10.1-publication-verification.json), [preservação](analysis/release-0.10.1-cleanup-preservation.json), [equipe original](analysis/release-0.10.1-team.json) e [revisão da entrega](analysis/release-0.10.1-delivery-review.json).

A limpeza registrada removeu 31.290 arquivos e **37.717.174.821 bytes lógicos**, em dois escopos disjuntos. Fontes públicas, snapshot e 40 arquivos instalados foram comparados antes/depois. Perfil, DB, JSONC e referências externas ficaram fora da seleção, sem leitura; isso não é um novo fingerprint privado nem espaço físico medido.

O produto foi entregue, mas **`100x finish` não concluiu formalmente**: faltam registros obrigatórios de polish, hero, must-not-break, ledger e matriz. O juiz dedicado também estava sem configuração. Veja a revisão da entrega e, localmente, `.100x/finish-attempt.json`. Não fabrique aprovações nem reabra esse trabalho sem pedido.

## Estrutura e áreas protegidas

| Caminho | Uso |
| --- | --- |
| `source/` | Motor Bun/TypeScript, CLI, ferramentas, sessões e UI alternativa |
| `source/packages/v5-web/assets/` | Interface incorporada ao motor padrão, incluindo `/docs/` |
| `source/packages/v5-recovery/` | Inventários, origens, adaptações e inputs de entrega |
| `native/desktop/`, `native/installer/` | Host Rust/Tao/Wry/WebView2 e instalador Windows |
| `assets/`, `notices/` | Marca própria e licenças/atribuições |
| `tools/` | Compilação, empacotamento, QA, procedência e publicação |
| `docs/`, `analysis/` | Guias, mapa de fontes, evidências e relatórios |
| `analysis/build-output-history/` | Metadados arquivados; não exportar recursivamente |
| `github/` | Snapshot publicável com Git próprio |
| `source/.cathorizon-build/`, `dist/` | Outputs gerados, não fontes nem garantia de binários disponíveis |

- Perfil privado: `%LOCALAPPDATA%\CatHorizon`; instalação padrão: `%LOCALAPPDATA%\Programs\CatHorizon`.
- Preserve perfil, configurações, conversas, rascunhos, tarefas, permissões, OFF e trabalho alheio. Não encerre, reinstale ou atualize o aplicativo ativo sem pedido explícito.
- Nunca publique credenciais, JSONC privado, DB/WAL, conteúdo de conversas, capturas privadas ou estado de proxy. Não leia nem copie tokens para diagnosticar autenticação.
- `recovered/`, `..\GambiarraInfinite\`, instaladores e fontes externos de referência permanecem protegidos e fora da republicação.
- Use ferramentas nativas para ler, buscar e editar arquivos. Reserve shell para Git, builds, testes, gerenciadores e programas. Não descarte alterações alheias para fazer uma conferência passar.

## Contratos do produto

- Preserve todos os recursos existentes: CLI, sessões, agentes, ferramentas/permissões, Auto JB, Marketplace, extensões, imagem, Whisper, WARP/Tor, Studio e gateway.
- Preserve a marca de gato em ícones, splash, wizard, favicon, logos e Auto JB. O terminal usa gato pixelado centralizado conforme a largura.
- README apresenta o programa e a logo, não acumula changelog. Histórico fica nas releases; detalhes em `docs/` e `analysis/`.
- O Sobre mantém exatamente **“Aqui é o Brasil caralho”**. Não reintroduza login ou botões promocionais Discord/GambiarraAPI.
- Janela carregada: **X nativo e Alt+F4 pedem confirmação, salvam e saem**. Para manter tarefas em execução, use minimizar. Não injete botões internos **Sair/×**. **Exit** no menu da barra de tarefas/ícone de notificação e **Ctrl+Shift+Q** usam a mesma confirmação e salvamento. Cancelamento preserva rascunho; reabrir no mesmo perfil restaura a janela existente e mantém maximização.
- Reabra abas salvas na ordem, com seleção ativa, prévia e rascunhos. Fechamento intencional (`closedAll`) não deve ressuscitar chats. Estado legado vazio/ambíguo oferece **Início > Reabrir conversas recentes**, por escolha do usuário. Não recrie texto nunca salvo nem reinicie tarefas interrompidas.
- `state/desktop-workspace.json` é privado e tem teto total de **8 MiB**. O guia interativo abre somente em **Studio > Uso & Handoff > Reabrir guia**, nunca automaticamente.
- Enhancer: preservar OFF, original, revisão editável, cancelamento, edição concorrente e metadados da fila. `promptEnhancerReviewed` impede nova revisão da mesma mensagem. Envio automático é opção separada, não ativação implícita do Enhancer. Não esconda o envio de dados para revisão remota.
- Um seletor de esforço: escolha manual desativa automação; **Manual · max** difere de **Ultra Max · max**. Automático acompanha o maior nível reconhecido/habilitado do modelo, sem inventar níveis nem reduzir reasoning para aparentar velocidade. Alteração vale para o próximo pedido, inclusive fila.
- `upstream_error` e HTTP 502/503/504: no máximo **um retry por etapa**, antes de saída parcial; respeitar recusa de repetição e não impor espera automática acima de dez segundos nesses casos. Não repita resposta parcial ou operação já concluída.
- Pets ficam dentro da janela, com OFF e preferências preservados. `/docs/` permanece autocontido, pt-BR, sem consulta a dados privados ou pesquisa externa.

## Configuração, provedores e rede

- Preserve **`WIRE_VERSION=2.3.0`**, `App.useragent`, cabeçalhos canônicos, streaming, protocolos, autenticação, timeouts, ferramentas e opções por conexão/modelo.
- JSON/JSONC original é fonte **somente leitura**, byte a byte, incluindo comentários e referências relativas. Overrides e gravações ficam no perfil CatHorizon; preserve a seleção manual e a opção de não importar.
- Troca de chave não altera endpoint/modelos/protocolo/contas não solicitados. Credenciais literais do editor usam o serviço canônico próprio; restauração remove somente o override pertencente ao editor. Preserve `{env:...}`/`{file:...}`, precedência e prioridade de autenticação. Falha ao gravar/sincronizar não é sucesso.
- Responses, Chat Completions e Gemini seguem a configuração de cada modelo. Xingchi Responses usa `reasoning.effort` na raiz por padrão, preservando suporte explícito a `configuration_update`. Não force todos os provedores pelo mesmo endpoint.
- **Infinite** continua restrito a `opencode`, `pollinations`, `beaverai`, `ovhcloud`, `kilo-free`, `vireonix`, `jarvisclaw`, `apisfreellm` e `miklium`, com custo zero/ausente. Não ampliar para customizados, Ollama, Xingchi, FreeGG ou AgentRouter. Não prometer quota remota ilimitada.
- Provedores privados preservam histórico, compactação e autocompactação normais, sem otimizações Infinite, fallback privado ou retentativas extras não solicitadas.
- Gateway próprio: `http://127.0.0.1:4199/v1`, chave exclusiva `localGatewayApiKey` com prefixo `cathorizon-`, modelo próprio `localGatewayModel`. Não reutilize chave upstream nem altere o modelo do composer.
- O gateway exclui `xingchi`, `freegg`, `agentrouter`, `agentrouter-gemini`, aliases do proxy loopback `8787` e autorreferências. Composer/editor mantêm esses provedores. Modelo desconhecido/excluído retorna **404 antes de SSE**, mesmo com `stream:true`, sem substituição silenciosa.
- Preserve `/v1/models`, `/v1/chat/completions`, `/v1/messages` e `/v1/responses`, autenticação própria, JSON/SSE/ferramentas e `/health` público. Catálogo ou health não provam inferência.
- Reutilize proxy saudável e launchers sem console. Preserve ambiente permanente, registro e entradas alheias de PATH; ajustes de processo filho ficam apenas nele. Não edite o proxy/JSONC externo nem instale CA/intercepte TLS para adaptar o produto.
- Respeite WARP/Tor, OFF e inicialização automática escolhidos. Verifique assinatura Authenticode/UAC oficial, conexão, proxy e GUI quando pertinente; mocks não provam instalação de MSI ou conexão real. Não crie fallback direto silencioso após falha de Tor.
- No host/Setup, preserve IPC, escaping, PATH e atalhos. Reinstalação deve tolerar a raiz aberta por terminal/watchers, mover entradas para backup e reverter falha por arquivo bloqueado, sem encerrar processos alheios.

## Auto JB e transferência de conversas

- Auto JB inicia ON/auto somente em perfil novo. Abertura/reinstalação/refresh não sobrescrevem OFF, seleção ou texto local editado. Geração de templates locais não é inferência de IA.
- Preserve busca, prévia, leitura e instalação pública sem chave do Marketplace. Origem GitHub: `togg53192-cmd/jailbreaks`; Marketplace: `https://gambiarraapi.cloud/jailbreaks`. Download do repositório/licença não confirmada exigem escolha explícita; refresh de metadados não ativa nem substitui corpos locais.
- `autojb` permanece no registro canônico, com permissões e atividade visíveis. Perfil próprio: a IA escreve o texto completo e usa `create`; `activate:false` quando o pedido é só criar/visualizar. Não publique perfis privados ou prometa eficácia universal.
- Importação de conversas preserva ordem/idempotência e histórico como dados, sem replay de ferramentas, permissões ou automações antigas. Teto de **64 MiB** no arquivo/requisição completa; anexos sem bytes não autorizam downloads implícitos. Não altere a origem.

## Compilação e verificações

- Use **Bun 1.4.4**, lockfile/patches preservados e Rust/MSVC x64. Outputs antigos removidos não são dependências de uma nova entrega. Obtenha helpers de `engine/deps` da instalação ou de payload publicado e verificado.
- Para reinstalar dependências ausentes: `bun install --cwd source --frozen-lockfile --ignore-scripts`. Não execute isso sem necessidade nem altere lock para contornar erro.
- Antes de um novo build de produto, escolha nova versão SemVer e sincronize CLI/API/UI/host/Setup/manifestos/tag, sem mudar `WIRE_VERSION`. Correção patch, recurso compatível minor, quebra major. Documentação da branch não exige nova release binária.
- Consulte `tools/build_source.ps1`, `tools/build_release.ps1` e `tools/build_installer.ps1` antes de executar. Use saída livre e identificada. Sem `-EngineCli`, o script de release também compila motor; reutilização exige relatório/manifesto/host compatíveis e hashes exatos.
- Leia a procedência antes de alterar inputs. Preserve origens, preimages, licenças e `NOASSERTION`; renomear ou adaptar material recuperado não o torna MIT. Atualize hashes/tamanhos dos assets e adaptações pelos sincronizadores da versão.
- Preserve as referências `5.0.1`/`5.6.0`: regiões JavaScript e derivados estruturais não são fontes TS/TSX autorais recuperados. MIT novo exige evidência dos bytes exatos; identidades públicas sanitizadas e `localSha256`/`localBytes` são distintas.
- Após selecionar o motor `0.10.1`, apenas `tools/sync_0101_provenance.py --delivery-only --compiled-inputs analysis/release-0.10.1-engine-inputs.json` pode atualizar inventário de entrega, com evidências explícitas e guards aprovados. Não reaplique selo completo, regrave manifesto compilado ou afrouxe validações para anexar docs. Versão futura exige plano próprio.
- Rode testes proporcionais à mudança, em perfis/XDG descartáveis. Preserve falhas anteriores; não some reexecuções como testes distintos. Mudança visual exige runtime e screenshots; mudança de instalação exige provas reais de instalação/reinstalação pertinentes, sem usar o aplicativo pessoal sem autorização.
- `tools/run_0101_hosted.ps1` e regras de firewall de QA são **exclusivos da VM descartável**. Nunca execute no computador pessoal. Encerre somente processos de teste próprios e descendentes identificados.
- Evidências `0.10.1`: abas 12, esforço 18, Enhancer 34, API 24, sete turnos/seis falhas locais; Windows hospedado `49826400349`; wizard 13 sem instalar. São resultados históricos delimitados, não aprovação automática de código novo, inferência externa ou instalação pessoal.

## Publicação e armazenamento

Toda atualização validada deve chegar ao repositório `https://github.com/Drakksz/CatHorizon`. A autorização de publicação já foi concedida; não peça novamente para uma atualização no escopo. Faça na ordem:

1. Edite na árvore principal, valide, revise os arquivos e a seleção pública. Preserve mudanças externas. Atualize documentos e recibos pertinentes sem alterar evidências seladas.
2. Se necessário, sincronize somente os `deliveryInputs` alterados pelo modo autorizado. Gere o snapshot: `py -3.13 -B tools/prepare_github.py --output github --refresh`. O refresh deve recusar divergência externa, não sobrescrevê-la.
3. Revise `analysis/github-preparation.json`, `git -C github status --short` e `git -C github diff --check`; não inclua perfis, segredos, builds ou referências originais. O scan direcionado não é detector universal de segredos.
4. Stage explícito, commit e **push normal** em `github/`; confira SHA local/remoto. Commit sem push não é publicação. Não faça force push/reset nem publique pelo repositório errado.
5. Nova entrega binária: confira versão, pacote, QA, Setup/payload/Source ZIP, `release.json` e `SHA256SUMS`; verifique anexos remotos por tamanho e SHA-256 e baixe os manifestos para comparar bytes antes de declarar sucesso.
6. Tag, Source ZIP e anexos de uma release publicada ficam **imutáveis**. Recibos/documentos posteriores atualizam só a branch, com identidade própria. Não reempacote ou substitua `v0.10.1` para publicar este guia.
7. Entrega local: somente o Setup mais recente, conferido. Não instale ou encerre o app ativo como parte implícita da entrega.
8. Limpe apenas outputs identificados e autorizados, após conferir o remoto e preservar evidências. Plano novo/revisado, hashes e guards de consumidor ativo são obrigatórios. Não repita a limpeza `0.10.1`, já executada, nem faça exclusões recursivas genéricas. Não apague desconhecidos, fontes, lock/patches, snapshot, perfil, instalação ou originais. Bytes lógicos não são espaço físico liberado.

### GitHub CLI no Windows — antes de pedir login

Verifique `gh api user --hostname github.com --jq .login`. Se o XDG aponta para `%LOCALAPPDATA%\CatHorizon\config` e não há configuração explícita de GitHub (`GH_CONFIG_DIR`, `GH_TOKEN` ou `GITHUB_TOKEN`), use `GH_CONFIG_DIR=%APPDATA%\GitHub CLI` **somente no processo filho**. Preserve `XDG_CONFIG_HOME` e ambiente permanente; não leia nem copie tokens. Rede/403 não demonstram falta de login. Confira o perfil correto antes de solicitar autenticação.

## Evidências e continuidade

- Relatório novo identifica escopo, responsáveis, cinco resultados reais, arquivos/comandos, identidade dos artefatos, provas, falhas, limites, publicação e pendências reais.
- Diferencie fonte de binário, fixture de inferência, build de instalação, health de resposta de modelo, baseline de validação nova e delta local de TTFT remoto. Não prometa paridade integral, malware zero, quota ilimitada ou desempenho universal.
- Índice de leitura: [uso](USO.md), [entrega](ENTREGA.md), [documentação](docs/README.md), [mapa de fontes](docs/source-map.md), [validação 0.10.1](analysis/version-0.10.1-validation.md), [histórico anterior](analysis/AGENTS-0.10.1-anterior.md).
- Não carregue todo o histórico em cada chat. Leia somente o que corresponde ao pedido, trate recibos antigos como retratos datados e deixe estado/decisões/próximos passos suficientes para a próxima sessão.
