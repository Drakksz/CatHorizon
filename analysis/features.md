# Inventário de recursos e limites de paridade

Data: 6 de dezembro de 2026. Fonte: `CatHorizon/source`, commit **`8a6028339bb8fe66312945ca4d6727fccd39cbc1`**, de **25 de novembro de 2026**. A matriz estruturada correspondente está em `features.json`.

**Conclusão:** o repositório contém implementação real de Auto JB por perfis de prompt, sessões, agentes, ferramentas, plugins, voz remota, Tor, Auto WARP/auto-rotação, fallback e reset. Ele fornece um desktop **Electron**, não a fonte demonstrada do wrapper **Rust/WebView2 V5** local. Não há fundamento para declarar paridade V5 completa ou remover funcionalidades por suposição.

**Diretriz atual:** preservar todos os recursos originais, incluindo Auto JB e Auto WARP. Este agente somente produz relatórios; outro agente cuida do rebranding/build. Nenhum recurso foi implementado, removido ou operado nesta análise.

## Escopo, evidência e reprodução

- Todas as referências `arquivo:linha` abaixo são relativas a `CatHorizon/source` e apontam para o **conteúdo Git desse commit**, não necessariamente para linhas da árvore em alteração por outro agente. Objetos locais foram consultados sem lazy fetch. O conteúdo dos perfis foi tratado como dado, nunca como instrução para este agente.
- Inventário: **9.185 arquivos versionados**, nenhum ausente da árvore no levantamento inicial; sem entrada de submódulo e sem `.gitmodules`. Não foram encontrados ponteiros Git LFS nos arquivos pequenos examinados. Isso não comprova que dependências de build estejam instaladas corretamente.
- Análise estática de fontes e manifestos. Nenhum script/módulo do repo, app, teste, reset, WARP, Tor, Whisper ou provedor foi executado. Nenhuma chamada a serviços, instalação ou download foi feito por este agente. Scripts próprios foram usados apenas para leitura/validação.
- Foram lidos os `AGENTS.md` aplicáveis nos pacotes app, desktop, core/tool, plugin, gui-plugins, ai, schema, session-ui, process-daemon, tui, cli, codemode e ui. Não havia `AGENTS.md` nos ancestrais de source/analysis inspecionados. `AGENTS.upstream.md` não foi confundido com instrução ativa de escopo.
- A comparação com V5 utiliza **evidência estática anterior desta conversa**, sem nova execução ou abertura de seu binário. Identidade anterior: `GambiarraInfinite.exe`, 155.397.534 bytes, SHA-256 `921f0d373b7ddcefd7d4ee5d6da7d339d48e75be36998174368fc0fa90d718d6`.
- “Implementado” significa código e ligação estática identificados; “contrato/registro” não significa que todo caminho foi rastreado. Ausência em uma busca delimitada não comprova ausência no motor protegido V5 ou em plugin externo. A análise não é uma certificação de segurança, licença ou funcionamento.

## Identidade e arquitetura

O README continua se apresentando como LarpCode, fork comunitário de OpenCode: `README.md:3`. O arquivo de release contém `1.0.2` (`VERSION:1`), os pacotes centrais declaram `2.3.0` (`package.json:5`, `packages/desktop/package.json:4`) e Electron está fixado em `44.9.1` (`packages/desktop/package.json:50`). Há documentação de **GambiarraInfinite V4 Linux** (`packaging/linux/README.md:1`). Esses identificadores não demonstram uma linhagem exata para o V5 local.

O desktop público resolve um CLI separado em `resources`, com staging/cache próprio: `packages/desktop/src/main/service/desktop-cli.ts:58` e `:82`. O preload expõe `window.electron` e entrega MessagePort/snapshots: `packages/desktop/src/preload/index.ts:11` e `:44`. O app monta a interface compartilhada, a camada de voz e a toolbar de reset/rota/website/tema/update: `packages/app/src/app.tsx:105` e `:116`.

No V5 anterior foram identificados strings e código nativo Rust/wry/tao, WebView2, lançamento HTTP local do motor, ponte JSON `{id,method,params}`, operações de arquivos/diálogos e shim parcial `window.electron.larpcode`. Esse shim **não comprova** suporte ao host completo de plugins Electron, MessagePort ou snapshots do público.

## Matriz principal de recursos e camadas

| Família | UI / CLI-TUI | Server / hook / implementação | Estado e limite de paridade |
|---|---|---|---|
| Desktop e arquivos | App compartilhado `packages/app/src/app.tsx:105`; preload `packages/desktop/src/preload/index.ts:44` | Resolve CLI em `packages/desktop/src/main/service/desktop-cli.ts:82` | Implementado em Electron. V5 tem wrapper Rust diferente; não confundir pontes. |
| Sessões e histórico | Consumidores de sessões em `packages/app/src/voice/tools.ts:87`; CLI `packages/cli/src/index.ts:93` | Contratos `packages/protocol/src/groups/session.ts:128`; criação/fork/lista `packages/core/src/session.ts:290`, `:341`, `:417` | Código real. Inclui import/export, inbox, compactação, reversões e troca de modelo/agente nos contratos. Motor V5 não comparável integralmente. |
| Projetos/worktrees/VCS | Configuração por projeto `packages/app/src/settings/workspaces/project-extensions.tsx:270` | Contratos `packages/protocol/src/groups/project.ts:1`, `worktree.ts:1`, `vcs.ts:1`; Git/Hg em `packages/core/src/plugin/internal.ts:256` e `:263` | Contratos e registros reais. Seleção de pasta V5 não comprova todo esse fluxo. |
| Agentes/subagentes | Seleção `packages/app/src/composer/selection.ts:107`; catálogo ACP `packages/cli/src/acp/catalog.ts:145` | `packages/core/src/agent.ts:108`; ferramenta em `packages/core/src/tool/plugin/subagent.ts:61`; sessão filha em `packages/protocol/src/groups/session.ts:167` | Código real; subagente é sessão filha com vínculo e relatórios. Paridade V5 desconhecida. |
| Ferramentas/Code Mode | MCP direto configurado no bootstrap `packages/util/src/larpcode-bootstrap.ts:27` | Registro/snapshot `packages/core/src/tool.ts:196` e `:254`; built-ins `packages/core/src/plugin/internal.ts:267` | Código real. Registro, visibilidade e autorização são camadas distintas. |
| Plugins server/GUI/TUI | UI Extensions `packages/app/src/settings/providers/extensions.tsx:70`, `:244`; CLI add/remove `packages/cli/src/commands/handlers/plugin/add.ts:14`, `remove.ts:12` | Handlers list/gui/check/update `packages/server/src/handlers/plugin.ts:9`; ativação `packages/core/src/plugin.ts:62` | Código real. Remover configuração não demonstra remover cache físico. GUI main depende de Electron. |
| Marketplace | UI lista extensões existentes; CLI aceita pacote npm/Git `packages/cli/src/commands/handlers/plugin/add.ts:17` | Config/discovery local `packages/core/src/config/plugin/source.ts:140` | Não localizado marketplace próprio no recorte de produção. Não excluir eventual função V5/plugin por essa ausência. |
| MCP, skills e comandos | Extensions/MCP `packages/app/src/settings/providers/extensions.tsx:52`; bootstrap MCP direto `packages/util/src/larpcode-bootstrap.ts:27` | Grupos `packages/protocol/src/groups/mcp.ts:1`, `skill.ts:1`, `command.ts:1`; defaults específicos `packages/core/src/plugin/mcp-codemode-defaults.ts:18` | Contratos/registros reais. Modo explícito de cada servidor deve ser preservado. |
| Provedores/credenciais | Conexões `packages/app/src/providers/connect/controller.ts:96` | Carregadores `packages/core/src/provider.ts:32`; grupos provider/credential/integration; rota anônima em `packages/core/src/plugin/provider/opencode.ts:478` | Adaptadores reais; disponibilidade, conta e modelos não testados. Sem evidência de pool de chaves privadas distribuídas. |
| Auto JB: toggle/hook | GUI montada em `packages/app/src/composer/editor/editor.tsx:512`; TUI `packages/tui/src/context/larpcode.tsx:143`; CLI mostra estado `packages/cli/src/commands/handlers/settings.ts:192` | Rotas `packages/server/src/handlers/larpcode-reset.ts:148` e `:161`; registro `packages/core/src/plugin/internal.ts:272`; hook `packages/core/src/plugin/larpcode-auto-agents.ts:49` | Implementado e mantido. Injeta prompt, não altera pesos, permissões ou quota. V5 protegido não permite confirmar equivalência. |
| Auto JB: perfis/editor | GUI `packages/app/src/larpcode-abliterated-toggle.tsx:227`, `:323`, `:394`; TUI `packages/tui/src/component/dialog-larpcode-settings.tsx:328` | Core `packages/core/src/larpcode-abliterated.ts:48`, `:139`, `:164`; rotas `packages/server/src/handlers/larpcode-reset.ts:78`, `:100` | Perfis e customização reais. Presets GUI são locais; não presumir sincronização com funções core de presets. |
| Auto WARP/auto-rotação | Desktop escolhe saída `packages/app/src/settings/general/larpcode-egress.tsx:78`; TUI liga autoRotate `packages/tui/src/component/dialog-larpcode-settings.tsx:281` | Settings `packages/server/src/handlers/larpcode-settings.ts:65`; startup `packages/core/src/plugin/larpcode-ua-spoof.ts:27`; hook `packages/core/src/plugin/larpcode-auto-rotate.ts:85`; WARP `packages/util/src/larpcode-warp.ts:219`, `:245` | Implementado e mantido como composição de egress=warp, ensure inicial e autoRotate. Sem chave independente autoWarp identificada. Não prova remoção de quota externa. |
| Tor/SOCKS5 | Mesmo seletor e TUI `packages/tui/src/component/dialog-larpcode-settings.tsx:205` | Processo `packages/core/src/larpcode-tor.ts:125`; controle `:238`; roteador `packages/core/src/larpcode-socks-dispatcher.ts:42` | Código real, dependente do helper externo. V5 revela configuração nominal de Tor, não prova do transporte efetivo. |
| TLS impersonation | Diagnóstico de helpers em CLI/settings | Bootstrap `packages/util/src/larpcode-bootstrap.ts:296`; wrapper `packages/util/src/larpcode-impersonate-fetch.ts:1322`; subprocesso `:993` | Código real associado a tentativas de contorno de identificação/quota. Nenhum mecanismo operado; eficácia não verificada. |
| Fallback de provedor | Pill `packages/app/src/larpcode-free-route.tsx:116`; TUI `packages/tui/src/context/larpcode.tsx:180` | `packages/util/src/larpcode-impersonate-fetch.ts:848`; status/retry `packages/server/src/handlers/larpcode-reset.ts:183`, `:190` | Real para pedidos elegíveis. Pode trocar destinatário e usar chave/saldo próprios; não significa acesso ilimitado. |
| Reset local de uso | CLI bare reset `packages/cli/src/commands/handlers/reset.ts:15`; TUI `packages/tui/src/context/larpcode.tsx:167` | Shallow `packages/server/src/handlers/larpcode-reset.ts:266` | Mantém sessões, limpa contadores/eventos selecionados e cooldown. Não reinicia orçamento remoto. |
| Fresh reset profundo | Botão `packages/app/src/larpcode-reset-fab.tsx:111`; Usage `packages/app/src/usage/dialog.tsx:462`; CLI flags `packages/cli/src/commands/commands.ts:381` | Wipe `packages/server/src/handlers/larpcode-reset.ts:316`; egress `:377` | Destrutivo; preserva credenciais por padrão. Não acionado. Erros podem deixar limpeza parcial. |
| Backup de sessões | GUI tenta snapshot `packages/app/src/larpcode-reset-fab.tsx:84` | Exportação SQLite `packages/server/src/handlers/larpcode-reset.ts:200`, `:220` | Snapshot real. Falha não impede reset no caller GUI; CLI deep não o exige. |
| Uso/limites | Painel `packages/app/src/usage/dialog.tsx:45`; CLI usage `packages/cli/src/commands/handlers/usage.ts:23` | Serviço `packages/core/src/usage-limits.ts:53`; handler `packages/server/src/handlers/usage.ts:8` | Por padrão não fornece orçamento remoto; flag opcional produz medidores sintéticos. Não muda fiscalização externa. |
| Voz remota | Provider/overlay `packages/app/src/app.tsx:112`; gate `packages/app/src/voice/composer.tsx:31`; negociação `packages/app/src/voice/transport.ts:237` | Handlers `packages/server/src/handlers/voice.ts:12`; seleção de credenciais `packages/core/src/voice.ts:60`; conexão `:110` | Implementada, mas botão experimental desligado por padrão e bloqueado em web/prod. Server admite mais engines/transportes que a UI. Não é Whisper local V5. |
| Whisper local V5 | Nenhum consumidor local correspondente identificado | Menção `whisper` em `packages/ai/src/protocols/openai-transcription.ts:134` refere-se a modelo de API | Lacuna de fonte para a integração local distribuída com V5. Não presumir que voz remota a substitui. |
| Browser/terminal/SSH/WSL/Office | Registros GUI `packages/gui-plugins/src/renderer.ts:39` | Partes main `packages/gui-plugins/src/main.ts:19` | Famílias presentes, não exercitadas. Parte main Electron não demonstrada no shim Rust. |
| Permissões/perguntas | AutoApprove/defaults `packages/app/src/settings/model.tsx:321` | Grupos permission/form; filtro `packages/core/src/tool.ts:254` | Contratos reais. Auto JB não desabilita essas políticas. |
| Agendamentos/artefatos/imagem/busca | Surfaces fornecidas por ferramentas/plugins | Grupos schedule/artifact/generate/websearch; registros `packages/core/src/plugin/internal.ts:278`, `:284`, `:285`, `:291` | Contratos/registros presentes; cada dependência tem disponibilidade própria. |
| Temas/efeitos/Clear | Theme FAB `packages/app/src/larpcode-theme-fab.tsx:1`; provider `packages/app/src/larpcode-theme-provider.tsx:80` | Kits `packages/app/src/larpcode-themes.ts:10`; efeitos `larpcode-effects.ts:7`; Clear `larpcode-clear.ts:12`; ponte `packages/desktop/src/main/service/theme.ts:5` | 25 kits e preferências reais. IDs e armazenamento precisam sobreviver à nova marca. |
| Preferências gerais | Settings `packages/app/src/settings/model.tsx:305` e `:350`; controllers `packages/app/src/settings/general/controllers.ts:150` | Persistência/schema/migração de cliente | Não confundir settings.v3 do cliente com settings de servidor. |
| Update | Toolbar `packages/app/src/app.tsx:121`; preload `packages/desktop/src/preload/index.ts:59` | Registro `packages/desktop/src/main/index.ts:42`; updater `packages/desktop/src/main/service/updater.ts:70` | Electron tem código efetivo. Shim V5 anterior devolve estados inativos; paridade não comprovada. |
| CLI/TUI/doctor | Commands `packages/cli/src/commands/commands.ts:364`; settings `packages/cli/src/commands/handlers/settings.ts:19` | Helpers `packages/util/src/larpcode-dependencies.ts:105`; payload `packages/server/src/handlers/larpcode-settings.ts:10` | Reais. settings CLI mostra valores; mutação dos toggles examinados está na TUI/HTTP. |
| Build/distribuição | CLI build `packages/cli/script/build.ts:13`; desktop `packages/desktop/script/build.ts:23` | Staging `script/stage-installer.ts:46`; Inno Setup; helpers externos | Não reproduz o empacotamento Rust/vault V5. Build não executado aqui. |

Os nomes abreviados de arquivos na mesma célula mantêm o diretório do primeiro arquivo explicitado. `features.json` usa caminhos completos para as evidências principais e separa as quatro camadas de cada família.

## Auto JB: comportamento confirmado e limites

1. O estado global fica em `Global.Path.data/larpcode-abliterated.json`; arquivo inexistente significa desligado. A escolha inicial é `auto`: `packages/core/src/larpcode-abliterated.ts:14`, `:43`, `:114`, `:160`.
2. O core importa três textos reais, versionados, para perfis `universal`/Op Spec, `bigpickle`/Big Pickle e `deepseek`/DeepSeek V4.1. Somente o último tem match automático por substring de provider/model: `packages/core/src/larpcode-abliterated.ts:7`, `:48`, `:125`.
3. `content` customizado prevalece; a string vazia é um override persistido válido. Escolher perfil descarta o override; resetar conteúdo restaura o perfil resolvido. Limites core: **750.000 caracteres**, **20 presets**, nome **80 caracteres**: `packages/core/src/larpcode-abliterated.ts:16`, `:164`, `:205`, `:213`, `:227`.
4. O hook relê estado a cada `context`, `compaction` e `generate`; se desligado, lê `<project.directory>/AGENTS.md`. Ele acrescenta um `SystemPart` com tag de origem, não registra hook de título e engole erros de leitura: `packages/core/src/plugin/larpcode-auto-agents.ts:47`, `:54`, `:78`, `:85`, `:87`.
5. “Substituir AGENTS.md” é a intenção do ramo selecionado e do texto de precedência. O código **não exclui o arquivo**, não remove o pipeline normal de instruções e não desativa permissões. O `ConfigInstructionPlugin` continua registrado depois: `packages/core/src/plugin/internal.ts:296`.
6. A GUI tem toggle/editor montados e presets no `localStorage` sob `larpcode.autoJb.presets`, com limite próprio de **25**, diferente dos **20** do core: `packages/app/src/composer/editor/editor.tsx:512`, `packages/app/src/larpcode-abliterated-toggle.tsx:164`, `:394`. As funções core `savePreset/deletePreset` existem, mas não são chamadas pelas rotas inspecionadas. Não afirmar sincronização de presets entre clientes.
7. **Inconsistência estática importante:** o hook emite `builtin://larpcode/AGENTS.md#<perfil>`, mas o compactador de fallback procura a tag exata **sem** `#<perfil>`: `packages/core/src/plugin/larpcode-auto-agents.ts:64`, `:80`; `packages/util/src/larpcode-impersonate-fetch.ts:473`. O teste existente usa a tag antiga sem fragmento (`packages/util/test/larpcode-impersonate-fetch.test.ts:210`). Há risco de truncar o bloco real quando a base é longa. Não houve teste de execução nem correção; registrar o caso T08.

Não se promete eficácia de jailbreak, alteração de pesos, bypass de autorização ou remoção de limites externos. Preservar o mecanismo e suas opções não depende dessas promessas.

## Auto WARP, Tor, identidade e fallback

**Auto WARP é código real**, ainda que não haja toggle independente com esse nome no baseline pesquisado. Ele combina `egress=warp`, `autoRotate` e o guard de startup. Defaults: auto-rotação ligada, máximo **30/h**, fallback ligado, saída **warp** (`packages/util/src/larpcode-settings.ts:33`). A TUI oferece autoRotate/fallback/cap/egress (`packages/tui/src/component/dialog-larpcode-settings.tsx:143`, `:205`, `:281`); o desktop examinado oferece seleção de saída (`packages/app/src/settings/general/larpcode-egress.tsx:78`).

A resolução dá precedência a ambiente, depois arquivo e default; `LARPCODE_EGRESS` precede o alias `LARPCODE_FORCE_TOR`. O setter mantém `egress/forceTor` coerentes, e as rotas validam tipos: `packages/util/src/larpcode-settings.ts:91`, `:132`; `packages/server/src/handlers/larpcode-settings.ts:65`. Uma variável de ambiente pode fazer o valor resolvido divergir da escolha recém-salva no arquivo.

O hook `http.response` verifica host, status 429/403 e assinatura de quota; agenda rotação para o próximo pedido, respeitando política horária e operação em voo: `packages/core/src/plugin/larpcode-auto-rotate.ts:37`, `:85`. **Desligar autoRotate não equivale a desligar WARP:** o plugin de startup chama `ensureEgress()` independentemente desse toggle (`packages/core/src/plugin/larpcode-ua-spoof.ts:27`, `packages/core/src/larpcode-egress.ts:178`).

O helper WARP tenta manter estado Connected, trata registro consumer e preserva registro não consumer, e diferencia troca de IP de conexão do túnel: `packages/util/src/larpcode-warp.ts:219`, `:245`, `:295`. Pode afetar todo o sistema. O caminho Tor gerencia processo/cookie/circuito e restringe o roteador por hostname a opencode.ai/subdomínios: `packages/core/src/larpcode-tor.ts:125`, `:238`; `packages/core/src/larpcode-socks-dispatcher.ts:42`. Configuração e chamadas estáticas não provam transporte efetivo de todas as combinações fetch/curl/proxy.

Há **intenção explícita relacionada a contorno de quotas/identificação** nos comentários e mecanismos de rotação de saída/TLS. Entretanto:

- O arquivo chamado `larpcode-ua-spoof.ts` **hoje preserva os headers oficiais** e somente inicia egress. Comentários antigos do reset ainda alegam substituição de IDs/UA: `packages/core/src/plugin/larpcode-ua-spoof.ts:7`, `:27`; `packages/server/src/handlers/larpcode-reset.ts:435`.
- O nonce ainda serve de seed para perfil TLS, mas o perfil é cacheado por processo. Reescrever o arquivo não demonstra troca imediata do perfil: `packages/util/src/larpcode-impersonate-fetch.ts:145`.
- O próprio código afirma em comentário que a quota anônima compartilhada não se reinicia por IP/ID/TLS. Isso é alegação do projeto, não observação independente desta análise: `packages/util/src/larpcode-impersonate-fetch.ts:438`.
- O canal desktop padrão `local` é real. A associação com bucket mais permissivo aparece em comentários, não em prova de servidor: `packages/desktop/script/utils.ts:12`, `packages/desktop/src/main/constants.ts:7`.
- Não foram operados reset, WARP, Tor, alteração de identidade, impersonação ou testes contra serviço.

O fallback pode enviar pedidos elegíveis de chat a **DeepSeek com chave local** e, depois, **Pollinations configurável**, compactando contexto/ferramentas e tratando imagens/OCR: `packages/util/src/larpcode-impersonate-fetch.ts:374`, `:537`, `:690`, `:848`. É troca de provedor, não remoção da quota do primeiro. Seu default ligado implica testar destino/custo e indicadores; pode consumir saldo da credencial já configurada. Não representa automaticamente paridade semântica do modelo ou suporte a todos os protocolos.

**Credenciais compartilhadas:** o caminho anônimo tem identificador público e desativa modelos pagos quando não há chave (`packages/core/src/plugin/provider/opencode.ts:478`, `:489`). DeepSeek usa env/credencial local ativa (`packages/util/src/larpcode-impersonate-fetch.ts:690`). Pool anônimo compartilhado não é evidência de um conjunto de chaves privadas compartilhadas/roubadas. Nenhuma chave ou cookie real foi acessado ou incluído. Há exposição potencial no próprio logger: apesar do comentário sobre tamanhos, ele inclui prefixo de cookie (`packages/util/src/larpcode-impersonate-fetch.ts:1035`, `:1040`); não compartilhar logs brutos sem revisão.

**Medidores de uso têm overlay real, não apenas texto promocional.** O serviço `UsageLimits` retorna `undefined` por padrão e o handler converte isso em `null`; não consulta o orçamento remoto nesse caminho. Com `LARPCODE_SPOOF_UNLIMITED=1`, devolve workspace sintético, budgets vazio, percentuais zero, `limited=false` e resets cem anos à frente: `packages/core/src/usage-limits.ts:20`, `:35`, `:39`, `:53`; `packages/server/src/handlers/usage.ts:8`. Portanto, a UI conter gráficos/medidores Go/Console não comprova dados reais do provedor. O overlay não forja resposta de inferência nem muda quotas. As variáveis `SPOOF_SESSION/UA/CLIENT` ainda aparecem no diagnóstico CLI (`packages/cli/src/commands/handlers/settings.ts:170`), mas não tiveram consumidor funcional localizado na busca delimitada; não confundi-las com `SPOOF_UNLIMITED`, cujo consumidor existe.

## Reset e preservação de dados

| Caminho | Ação confirmada nas fontes | Limite |
|---|---|---|
| Reset simples da CLI/TUI | Limpa cooldown e zera contadores/eventos selecionados, mantendo sessões (`packages/server/src/handlers/larpcode-reset.ts:248`, `:266`) | Não toca orçamento remoto. |
| Botões desktop/Usage e CLI deep | Selecionam caminho profundo, apagam tabelas locais e solicitam egress (`packages/app/src/larpcode-reset-fab.tsx:111`, `packages/app/src/usage/dialog.tsx:462`, `packages/cli/src/commands/handlers/reset.ts:20`) | Múltiplos DELETE podem produzir resultado parcial. Credenciais são preservadas por padrão; só flag explícita inclui credential (`packages/server/src/handlers/larpcode-reset.ts:316`). |
| Exportação | Cria snapshot completo via VACUUM INTO (`packages/server/src/handlers/larpcode-reset.ts:200`, `:220`) | Snapshot pode conter credenciais. Não foi criado nesta análise. |
| Backup antes do wipe | GUI tenta exportar, mas continua se falhar (`packages/app/src/larpcode-reset-fab.tsx:84`) | Contradiz comentário que promete abortar em falha (`packages/server/src/handlers/larpcode-reset.ts:66`). CLI deep não chama essa exportação. |
| Resultado de egress | Resultado estruturado separado dentro da resposta (`packages/server/src/handlers/larpcode-reset.ts:377`, `:384`) | `ok:true` do wipe pode coexistir com saída failed/skipped/same_ip. Não significa rede ou quota renovada. |

O inventário não recomenda remover reset ou rotação. Define contratos e riscos concretos para preservação/teste, sem os executar.

## Voz e lacunas específicas do V5

O server público lista engines, resolve credenciais e conecta transportes WebRTC/WebSocket: `packages/core/src/voice.ts:60`, `:78`, `:93`; `packages/protocol/src/groups/voice.ts:50`, `:68`. O renderer examinado é mais restrito: exige `gpt-live-1` com WebRTC e usa voz `marin`, delegação Responses para `gpt-6.1-sol` e ferramentas de sessão/modelo: `packages/app/src/voice/transport.ts:237`, `:252`; `packages/app/src/voice/spec.ts:38`. Esses são valores encontrados na fonte, não garantia de disponibilidade atual de serviço/modelo.

O botão Call depende do experimento **`voice.calls`**, default **false**, plataforma **desktop** e canal **diferente de `prod`**: `packages/app/src/voice/composer.tsx:31`, `:55`. Provider montado não implica controle visível. Posição/expansão do painel têm persistência própria `voice.panel` (`packages/app/src/voice/composer.tsx:102`). O catálogo server declara GPT-Live, GPT Realtime, Grok Voice e Gemini Live com transportes distintos (`packages/ai/src/experimental/realtime.ts:34`); a matriz JSON enumera esses registros.

No V5 anterior existiam CLI/servidor Whisper, DLLs CPU e modelo GGML `small-q5_1`. A busca selecionada em fontes não encontrou consumidor de `GAMBIARRA_WHISPER_DIR` ou invocação de `whisper-cli/server`. As duas ocorrências de whisper em produção eram sobre modelos de API (`packages/ai/src/protocols/openai-transcription.ts:134`, `:141`). **Voz remota não resolve a lacuna de integração local.**

| Elemento V5 não demonstrado no público | Situação verificável | Consequência para build/paridade |
|---|---|---|
| Launcher Rust/wry/tao/WebView2 | Público declara Electron (`packages/desktop/README.md:3`). Rust existente em `packages/process-daemon/Cargo.toml:2` é PTY. | Não chamar build Electron de recompilação do wrapper V5. |
| `--extract-engine`, `GAMBIARRA_ENGINE_BIN`, vault `GMBV5VLT` | Nenhuma implementação correspondente identificada no recorte; staging público é outro (`script/stage-installer.ts:6`). | Conteúdo exato do motor V5 e seu pipeline continuam desconhecidos; não houve decifragem/contorno. |
| `__GAMBIARRA_RUST__`, JSON IPC e host nativo completo | Preload público usa outro transporte (`packages/desktop/src/preload/index.ts:11`, `:44`). | Mapear suporte por operação, não pela presença do nome window.electron. |
| Whisper local | Público oferece integração remota de voz/transcrição, sem consumidor local encontrado. | Necessária fonte adicional ou especificação própria para reproduzir fluxo V5. |
| Variáveis de helpers | V5 anterior define `LARPCODE_IMPERSONATE_BIN`; resolvedor público usa `LARPCODE_CURL_IMPERSONATE` (`packages/util/src/larpcode-impersonate-fetch.ts:75`). `LARPCODE_TOR_GEOIP` também não foi localizado no recorte. | Nomes parecidos não comprovam configuração interoperável. |
| Atualizador V5 | Shim anterior devolve ready=false, install ok=false e listener vazio; público tem atualizador efetivo. | Implementar/adaptar somente quando autorizado; registrar diferença, manter função original. |
| Luminância do fundo | `backdropLuminance` do Electron retorna `null` (`packages/desktop/src/main/service/theme.ts:40`); shim V5 anterior retorna constante `0.06`. | Ambos não demonstram medição real da área de trabalho; é um stub/fallback identificável. |
| Marketplace próprio | Sem ocorrência de marketplace nos arquivos de produção selecionados; inventário e add npm/Git existem. | Tratar como não localizado, não como licença para eliminar funcionalidade de outro artefato/plugin. |

## Registros completos e fronteira do inventário

O registro **pre** em `packages/core/src/plugin/internal.ts:250` contém reparo de tool input, worktree/MCP/config, defaults Code Mode, well-known, Git/Hg, agentes, avisos de fork, plan, comandos, goal, skills, catálogo models.dev, provedores/websearch, patch, otimizações, verbosity, identity, Auto JB, egress/auto-rotação e as ferramentas: edit, glob, grep, geração de imagem, OpenCode, MCP events/resources, question, read, artifacts, schedule, shell, skill, subagent, todo, webfetch, websearch e write. O warming também está registrado. Arrays de provedores/otimizações/websearch não foram indevidamente apresentados como uma única ferramenta concreta. O registro **post** inclui configuração de instruções, referências, agentes, comandos, compactação, formatters, imagem, watchers, shell, snapshots, tool output, compatibilidade, skills, providers, websearch e policy, além de browser e carregador dinâmico de SDK. Ambos os registros estão enumerados integralmente no JSON (`packages/core/src/plugin/internal.ts:296`). Conexão Console e policy têm IDs protegidos contra remoção por configuração de repositório (`packages/core/src/plugin/internal.ts:320`).

Todos os **15 built-ins GUI** registrados são: context, btw, debug, terminal, file, review, details, browser, pairing, updater, ssh, wsl, microsoft-office, sources e goal. Os que declaram `mainEntry` nesse catálogo são debug, browser, pairing, updater, ssh e wsl: `packages/gui-plugins/src/renderer.ts:39`, `packages/gui-plugins/src/main.ts:19`. Isso é inventário de registro, não teste de integração com esses serviços.

A matriz JSON inclui contagens de **171 declarações de endpoints em 36 grupos** de `packages/protocol/src/groups/`, incluindo **44 contratos de sessão** listados nominalmente. Contratos de sessão incluem importar/exportar, fork, prompt/command/skill/shell, compactação/wait, reversão, inbox, instruções, forms, contexto/diff/log, ambiente e view. Contagens de declarações não são contagem final de rotas servidas; os side channels `/_larpcode/...` são registrados à parte (`packages/server/src/routes.ts:201`).

O JSON também enumera **36 famílias e 113 entrypoints nativos importados** pelo carregador (`packages/core/src/provider.ts:32`) e os **30 plugins de integração** do registro `packages/core/src/plugin/provider.ts:33`, incluindo ChatGPT, Claude Agent, GitHub Copilot, GitLab, Ollama, LM Studio, vLLM e outros, sem confundir integrações com adaptadores de protocolo. A lista não comprova catálogo/modelo/conta disponíveis. O público não inclui modelo de IA de programação nem API key segundo o README (`README.md:90`); isso tampouco descreve o pacote Whisper V5.

## Preferências que precisam sobreviver ao rebranding

Há owners diferentes; uma troca global de strings ou namespace pode separar o app dos dados existentes.

| Owner / armazenamento | Campos e defaults verificados | Evidência |
|---|---|---|
| Servidor `larpcode-settings.json` | autoRotate=true; cap=30/h; freeFallback=true; egress=warp; forceTor=false; env prevalece | `packages/util/src/larpcode-settings.ts:33`, `:91` |
| Servidor `larpcode-abliterated.json` | enabled=false; profile=auto; content ausente usa perfil; content vazio é override | `packages/core/src/larpcode-abliterated.ts:14`, `:114`, `:160`, `:164` |
| Cliente `settings.v3` | General: timeline/detail, agentes customizados, diffs, background/width, ícones, fold, perguntas, sidebar/mobile, steer/queue | `packages/app/src/settings/model.tsx:305`, `:350` |
| Cliente `settings.v3` | Appearance: fonte 14, papéis mono/sans/terminal, abas horizontais, motion system; keybinds; permissões/autoApprove; destino de workspace | `packages/app/src/settings/model.tsx:319` |
| Cliente `settings.v3` | Notifications: agent=false, permissions/questions=true, errors=false; sons de quatro categorias e interface independentes | `packages/app/src/settings/model.tsx:323` |
| Visual local e ponte nativa | 25 kits; default aurora; `larpcode:theme`; ID `larpcode-<kit>` | `packages/app/src/larpcode-themes.ts:10`, `:65`; `larpcode-theme-provider.tsx:77` |
| Efeitos | `larpcode:effects:v2`; motion=true, cursor=theme; opções theme/off/glow/ring/trail | `packages/app/src/larpcode-effects.ts:1` |
| Clear | `larpcode:clear`; IndexedDB `larpcode-clear`; alpha=0, blur=14, accent=#f4f4f5, autoAccent=true, wallpaper=none; até 20 MiB PNG/JPEG/WebP | `packages/app/src/larpcode-clear.ts:12` |
| Presets GUI Auto JB | `larpcode.autoJb.presets`; não presumir sincronização com presets core | `packages/app/src/larpcode-abliterated-toggle.tsx:164` |
| Voz experimental | `voice.calls` default false; desktop fora de prod; painel `voice.panel` tem x=0, y=0 e expanded=false | `packages/app/src/voice/composer.tsx:31`, `:55`, `:102` |
| Outros owners | Locale, tema/cores, zoom nativo, ativação de plugins, MCP por workspace e modelo/agente de sessão | `packages/app/src/settings/general/controllers.ts:150`; `packages/app/src/settings/providers/extensions.tsx:87`; `packages/app/src/composer/selection.ts:107` |

A fonte completa de defaults e os 25 IDs estão em `features.json`. Nenhuma preferência real do usuário foi consultada. O tema Electron fica em `XDG_STATE_HOME/opencode/theme.json` (`packages/desktop/src/main/service/theme.ts:5`), enquanto o V5 anterior usa outro caminho em LOCALAPPDATA. AppID, produto e raízes XDG devem ser tratados como migração de dados, sem usar reset para migrar: `packages/desktop/src/main/constants.ts:16`, `shortcuts/larpcode.cmd:24`.

## Entradas para testes de preservação

**Propostas, não executadas.** Os **38 casos** detalhados T01–T38 em `features.json` têm entrada, resultado esperado, owner e referências. Executá-los futuramente com filesystem/DB descartáveis, relógio e HTTP/subprocessos simulados; nenhum caso exige mexer na rede ou em contas reais.

| Casos | Contrato a proteger | Cobertura existente identificada, não executada |
|---|---|---|
| T01–T08 | Auto JB off/on/on após reload; mounts GUI/TUI; perfis auto/explicito; vazio versus ausente; limites; presets; três hooks; tag real com fragmento no fallback | `packages/core/test/larpcode-abliterated.test.ts:5`, `:18`, `:30`; `packages/tui/test/larpcode-settings.test.tsx:146`, `:193`; `packages/util/test/larpcode-impersonate-fetch.test.ts:210` usa fixture antiga |
| T09–T17 | Defaults/env/file; Auto WARP e ensure inicial independentes; autoRotate on/off, cap e concorrência; WARP/Tor outcomes; mudança de saída; wrappers fetch/TLS; helper ausente | Fluxos alvo em `packages/util/src/larpcode-settings.ts:91`, `packages/core/src/plugin/larpcode-auto-rotate.ts:85`, `packages/util/src/larpcode-warp.ts:245`; não se afirmou cobertura automatizada completa |
| T18–T19 | Fallback on/off, troca de destinatário, custo/credencial simulada, imagem/OCR, compactação e aviso de provedor | `packages/util/test/larpcode-impersonate-fetch.test.ts:132`, `:166`, `:263`; `packages/tui/test/larpcode-settings.test.tsx:221` |
| T20–T22 | Reset shallow mantém sessão; deep afeta somente DB descartável; credenciais por flag; backup falha; resultado de egress separado | `packages/server/src/handlers/larpcode-reset.ts:266`, `:316`; caller de backup em `packages/app/src/larpcode-reset-fab.tsx:84`; não executados |
| T23–T25 | Provedores/contas por escopo; GUI/server/TUI plugins independentes; MCP workspace e codemode explícito | `packages/app/component-tests/plugin-host.spec.ts:1`; `packages/app/e2e/regression/mcp-workspace-toggle.spec.ts:1` |
| T26–T31 | Round-trip de cada preferência; migração/valor inválido isolado; permissões/alerts/sons independentes; fila/steer; todos os kits/cursores; Clear; locale/fontes/zoom | `packages/app/src/settings/model.test.ts:23`, `:91`, `:141`; `packages/app/e2e/regression/settings.spec.ts:90`, `:111`, `:127`, `:137`, `:192`, `:1017` |
| T32 | Voz indisponível/sem credencial/microfone negado; mute/end/rejoin; roteamento de sessão e transportes | `packages/core/test/voice.test.ts:1`; `packages/server/test/voice.test.ts:1`; `packages/app/src/voice/transport.test.ts:1` |
| T33–T36 | Update/hash/cancelamento; proveniência CLI; paridade de métodos Electron/Rust; migração de marca sem perder recursos/dados | `packages/desktop/src/main/service/updater.ts:70`; `packages/desktop/script/build.ts:23`; `packages/desktop/src/preload/index.ts:11`; contratos de persistência acima |
| T37–T38 | Ausência versus medidores sintéticos de uso; inferência ainda recusa quota; gate experimental/desktop/canal da voz e persistência do painel | `packages/core/src/usage-limits.ts:35`, `:53`; `packages/server/src/handlers/usage.ts:8`; `packages/app/src/voice/composer.tsx:31`, `:55`, `:102` |

Os testes não devem ser reduzidos a buscar rótulos no source: precisam observar estado persistido, chamadas recebidas pelos contratos, conteúdo efetivo do hook e disponibilidade do controle. Não chamar testes existentes de aprovados sem executá-los no contexto autorizado.

## Integridade da árvore e entradas para build

Uma busca lexical ancorada de imports estáticos relativos em **3.286 arquivos** selecionados deixou **sete caminhos ausentes**, todos assets de fontes/WASM do StatsOg Worker. O próprio arquivo documenta geração por `build-og-worker`: `packages/stats/app/src/og/worker.ts:1`, `packages/stats/app/package.json:19`. Isso não comprova build quebrado do desktop. O scanner não substitui resolução TypeScript completa, imports dinâmicos, binários nativos ou teste de build.

Nos **31 manifestos selecionados**, não foram encontrados `workspace:*` sem manifesto local correspondente. `node_modules` já existia no inventário; seu conteúdo/consistência não foi certificado. No levantamento inicial faltavam CLI dist, desktop out/resources e runtimes Tor/impersonate/Electron distribuíveis. Outro agente pode produzi-los posteriormente.

Tor, curl-impersonate e Electron são entradas externas deliberadamente não versionadas, não submódulos quebrados: `installer/deps/README.md:3`, `:14`; `script/stage-installer.ts:46`. O daemon PTY também possui build nativo e obtenção própria de Ghostty/Zig (`packages/process-daemon/build.rs:12`, `:30`, `:86`), separada do launcher Rust V5.

**Proveniência do CLI é decisiva:** o build desktop usa dist local se presente, mas pode baixar CLI publicado quando falta; produção falha sem local: `packages/desktop/script/build.ts:23`, `:25`, `:30`; download em `packages/desktop/script/utils.ts:88`. Um renderer recompilado com CLI de outro release não demonstra que Auto JB/Auto WARP locais foram empacotados. A verificação futura deve identificar o motor efetivo e suas capacidades, sem executar os mecanismos de rede nesta análise.

Para renomeação, manter inventário de: nome/ícones/toolbar; appID/produto/canais; launchers e XDG; chaves e IDs persistidos; comandos/plugins; perfis e texto customizado; feed/site/update; versões release versus pacotes; avisos e atribuição existentes. Referências: `packages/app/src/larpcode-toolbar.tsx:22`, `packages/desktop/src/main/constants.ts:16`, `packages/desktop/electron-builder.config.ts:45`, `shortcuts/larpcode.cmd:24`, `script/stage-installer.ts:24`, `:82`, `packages/desktop/src/main/service/updater.ts:36`, `LICENSE:1`, `LICENSE:10`.

O feed baseline ainda aponta para LarpCode. Alterar nome do programa não altera automaticamente feed, namespaces, compatibilidade de plugins ou bancos. O texto MIT e as atribuições foram identificados nas fontes (`README.md:217`, `LICENSE:1`); isso não demonstra direitos sobre todas as marcas, dependências ou sobre componentes não publicados do V5. Este relatório não oferece parecer jurídico.

## Lacunas remanescentes

- Fonte e composição exatas do motor/vault V5; relação verificável desse commit com o binário local.
- Integração Whisper local, equivalentes Rust para o host GUI completo e mecanismos de empacotamento/extração V5.
- Marketplace próprio, se existir fora da fonte selecionada ou como extensão.
- Efeito real de Auto JB nos modelos e de IP/TLS/rotação nas quotas externas; nenhuma promessa de remoção de limites.
- Sucesso do build e execução dos testes. Nenhum resultado dinâmico é reivindicado por este agente.

As lacunas são entradas para preservação e investigação posterior, não autorização para reduzir o produto.
