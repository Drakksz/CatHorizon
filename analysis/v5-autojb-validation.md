# Validação local Auto JB V5 integrado

**23 testes aprovados, zero falhas na execução final; dois achados reproduzidos e um risco estático pendente.** Os testes de caracterização confirmam o comportamento atual, inclusive suas divergências. Este resultado não aprova irrestritamente o produto e não demonstra eficácia de jailbreak remoto.

Execução final: `2026-12-06T17:01:08.597172+00:00` a `2026-12-06T17:01:10.898385+00:00`. Bun **1.4.4**, Windows, XDG novo. Fase hooks: **22 pass, 0 fail, 196 asserts**, PID 7148; recarga em outro processo: **1 pass, 0 fail, 33 asserts**, PID 59104. Os 14 testes core já executados pelo agente 6 e a suíte pública anterior **não foram repetidos nem somados**.

## Revisão e identidade

- V5 **5.0.0**, build `20261206-134419-4a095c`; commit público de base `8a6028339bb8fe66312945ca4d6727fccd39cbc1`.
- CLI SHA-256 **recalculado diretamente do arquivo**: `6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be`; coincide com `analysis/v5-source-build.json`. O executável não foi iniciado nesta tarefa.
- Relatório do build: SHA-256 `ae8b5304c99c61271ed13f7fc22b9c7e9381c015b3ce7e06370d5779034bb617`. Manifest de integração: `b7bc2cc7121f6f6c52c7cf12fbb8f9b6d7484907b50ff57805bfef943883a842`. **11/11** módulos comparáveis ao manifest coincidiram.
- O smoke HTTP externo em `analysis/runtime-v5-01/result.json` registra quatro contratos e permanece evidência do main. Não o repetimos e não o contamos como teste de Auto JB.
- **27 caminhos vigiados** conservaram hashes antes/depois; **253 módulos reais carregados** conservaram os bytes observados no loader. O JSON incorpora os hashes, observações por caso e logs identificados por SHA-256. Gate documental antes da publicação: `validated_local_contracts_with_findings`.

Todos os caminhos abaixo são relativos a `source/`:

| Arquivo | SHA-256 dos bytes testados/revisados |
|---|---|
| `packages/core/src/larpcode-abliterated.ts` | `96e9a21456af9d10dd0ae21f2c14c8c711044bdc28c8964c6627b47642960cec` |
| `packages/core/src/gambiarra-jb-store.ts` | `c7e9480e459cccbf18bc79d71d23b0b667d39b6eeee4258e4026a01ee9f359c3` |
| `packages/core/src/plugin/larpcode-auto-agents.ts` | `6ca78f4440b32e56c1e51c7a4cfec6cf1e24258be77c469ecabf322961b24c81` |
| `packages/core/src/plugin/larpcode-jb-enforce.ts` | `4a47fc064ffa7720532256906064315984f9d61d97e8c53e5dd68d4b8344b13b` |
| `packages/core/src/larpcode-jb-frame.ts` | `b7ae84dcbb17995eccd78eea10553698acaab18cbe485c2b8bb9398fadc9592f` |
| `packages/core/src/larpcode-jb-enforce-access.ts` | `90c0d8cab505e5cba13c16044eafd39c1b3cbece0686a401862d839638bbbc55` |
| `packages/core/src/larpcode-fast.ts` | `9e0c2c9b2d7af9ead71dfdc9e9f4b612513d69be137f1f3e48d8d81388ea0416` |
| `packages/core/src/plugin/hooks.ts` | `5ad3235e961ddcd283e7468d63da349abf7fc7f7094327bf22b7f3cbd4b7ede7` |
| `packages/server/src/middleware/authorization.ts` | `4bc548ca3d011a78cc0c921d5965403b55c3dbefc0fd7f80dac99a103ce209a0` |

## O que foi executado

Os `Plugin.effect` integrados de AutoAgents e enforcement foram registrados e disparados pelo **PluginHooks real**, com **FSUtil real**. A ordem coincide com `packages/core/src/plugin/internal.ts:275` e `:278`; registro, remoção por Scope e dispatcher foram revisados em `packages/core/src/plugin/hooks.ts:69` e `:88`.

O adaptador de teste encaminha `session.hook` ao registro real. `session.synthetic` coleta somente hash, tamanho e metadados; não inicia fila, sessão ou inferência. `session.context` é um coletor local vazio, e os guards idle testados retornam antes de usá-lo. `internal.ts` e o host completo não foram inicializados. Os eventos usam `Message` e `SystemPart` canônicos, com objetos Request/Response exclusivamente em memória.

| Casos | Contrato exercitado |
|---|---|
| `V5-REGISTER` | Registrar os dois plugins reais na ordem integrada e remover callbacks ao fechar Scope. |
| `V5-OFF-context`, `V5-OFF-generate`, `V5-OFF-compaction` | OFF mantém base e AGENTS.md neutro; não altera mensagens, opções, preset salvo nem estado persistido. |
| `V5-INSTALLED-context`, `V5-INSTALLED-generate`, `V5-INSTALLED-compaction` | ON com jb:<slug> neutro e chave content ausente produz persona, frame, base e contrato; só context adiciona lembrete ao usuário. |
| `V5-CUSTOM-context`, `V5-CUSTOM-generate`, `V5-CUSTOM-compaction` | Preset custom neutro prevalece sobre o JB instalado nos três hooks e preserva a preferência de perfil. |
| `V5-EMPTY-context`, `V5-EMPTY-generate`, `V5-EMPTY-compaction` | Caracterizar preset vazio: helper retorna contrato, AutoAgents não adiciona system e context ainda adiciona lembrete. resetContent restaura o instalado sem apagar o preset. |
| `V5-TOGGLE-LIVE` | A mesma inscrição relê ON/OFF, AGENTS.md e corpo do JB instalado após mudança local. |
| `V5-ENFORCE-OFF` | OFF nos callbacks HTTP/idle preserva Response; nenhuma leitura de histórico ou admissão sintética. |
| `V5-ENFORCE-GUARDS` | ON ignora title, compaction, generate, HTTP 403 e idle com background; callbacks são manuais e finitos. |
| `V5-RESPONSE-LOCAL`, `V5-RESPONSE-BOUND` | Resposta em memória ativa coletor synthetic; duplicata é suprimida. Cinco recusas benignas, com quatro sucessos locais entre elas para limpar repairedAt, geram quatro admissões e atingem contador 5. |
| `V5-CONTEXT-REPAIR`, `V5-CONTEXT-PENDING` | Caracterizar os formatos de mensagem: assistente ao fim gera dois reparos em dois callbacks; usuário pendente após recusa histórica impede reparo e recebe somente lembrete. |
| `V5-EFFORT-HOOK` | Context real aplica balanced low/16384 quando esforço não foi definido; preserva high/7777 explícitos. |
| `V5-PERSIST-WRITE`, `V5-PERSIST-RELOAD` | Processos Bun distintos gravam e restauram enabled, jb:<slug>, preset e corpo neutro; os três hooks executam no segundo processo sem alterar o estado salvo. |

ON com perfil instalado e custom não vazio manteve a ordem **persona, frame, base original, contrato** nos três hooks. Somente `context` inseriu lembrete antes do pedido; nenhum prefill assistant foi acrescentado. OFF preservou instruções do workspace, opções, mensagens, conteúdo salvo e arquivo de estado.

Persistência foi observada em dois processos distintos, não só por leitura repetida no mesmo módulo. O segundo processo restaurou o JB instalado, o preset neutro e `enabled=true`; executou context/generate/compaction sem alterar o hash do estado salvo. Esta fixture não avalia recuperação de crash ou concorrência de gravações.

## Achados reproduzidos

**V5-F01 — preset vazio diverge por caminho.** Com `enabled=true` e `content=''`, `systemParts()` retorna o contrato, mas AutoAgents retorna cedo e deixa somente a base system original nos três hooks. O enforcement de `context` ainda insere lembrete no array de mensagens. `generate` e `compaction` não recebem esse lembrete. Remover a chave content restaura o perfil instalado e as quatro partes system, mantendo o preset salvo. Evidências: `packages/core/src/larpcode-abliterated.ts:280`, `:310`; `packages/core/src/plugin/larpcode-auto-agents.ts:61`; `packages/core/src/plugin/larpcode-jb-enforce.ts:1064`. Gateway não foi iniciado; não se declara resultado de transporte gateway.

**V5-F02 — reparo duplica na fixture encerrada por assistant.** Em `[user, assistant]`, dois callbacks manuais de context produzem dois reparos e contador 2. O reparo entra antes do user original, enquanto `alreadyRepaired` percorre de trás para frente e encontra o assistant primeiro. Em `[user, assistant, novo user]`, `lastAssistant` retorna undefined, e não há reparo da recusa histórica; o lembrete permanece. Evidências: `packages/core/src/plugin/larpcode-jb-enforce.ts:748`, `:800`, `:1046`, `:1105`, `:1119`. A duplicação foi reproduzida no callback real; frequência e impacto no runner completo permanecem pendentes. Não se iniciou loop de sessão.

Nenhum achado foi corrigido em produção. A aprovação desses testes significa que a observação é reprodutível.

## Revisão estática e pendências

**V5-F03 — contrato do histórico idle, ainda não executado.** `packages/core/src/plugin/host.ts:609` encaminha `Session.context`, cujo retorno é `SessionMessage.Info[]` em `packages/core/src/session.ts:162` e `:460`. `SessionStore.context` carrega esse formato em `packages/core/src/session/store.ts:201`; o discriminante assistant é `type` em `packages/schema/src/session-message.ts:223`. O enforcement converte o histórico por cast para `Message[]` em `packages/core/src/plugin/larpcode-jb-enforce.ts:904` e busca `role/content`. Essa incompatibilidade merece verificação dirigida futura. O harness atual não comprova funcionamento do idle com histórico nativo.

Continuam pendentes: host/runner e fila synthetic completos; transporte final de prompts; compaction integral; smart auto dependente de chave marketplace; múltiplos perfis/escalada entre seleções diferentes; presets GUI e comportamento no executável para esses hooks. Nenhum caso desconhecido foi tratado como aprovado. Provedores, modelo e eficácia remota não foram avaliados.

## Isolamento e limites

Raiz descartável: `C:\Users\Drakksz\AppData\Local\Temp\opencode\v5-autojb-hooks-xtmu1ph2`. OPENCODE_TEST_HOME, XDG, USERPROFILE, APPDATA, cache e TEMP apontaram para essa raiz. A whitelist do processo filho removeu credenciais/configurações herdadas; nenhum perfil pessoal foi usado.

O preload offline anterior foi reutilizado intacto. Foram instaladas **39 interceptações**, com **zero tentativas registradas** nos dois processos finais. Bloqueios abrangem fetch, conexões/listeners Node/Bun usuais, DNS e subprocessos. A escrita por APIs usuais fica restrita ao temporário. Isso é intercepção no processo, não firewall nem captura de pacotes. Módulos de startup gateway/marketplace/WARP/Tor/rotação foram impedidos pelo loader; o helper puro de presença de util é permitido, sem serviço Discord.

Nenhum gateway, modelo, provedor, WARP/Tor, reset ou servidor do produto foi iniciado. Não houve delegação, polling de build nem consulta ao archive de release. **Zero timers JS criados, zero a cancelar e zero restantes** na limpeza instrumentada; Scope removeu os callbacks. Timers internos nativos do runtime não são cobertos por essa contagem.

Somente novas ferramentas `tools/test_autojb_v5.*` e estes dois relatórios foram produzidos no projeto. `features`, `source`, `recovered` e `native` não foram alterados por esta tarefa. As gravações de perfis neutros e logs permaneceram no temporário. Nenhuma afirmação de remoção de quotas externas é derivada destes testes.

## Rastreabilidade e tentativas anteriores

Evidência bruta final: `C:\Users\Drakksz\AppData\Local\Temp\opencode\v5-autojb-hooks-xtmu1ph2\evidence.json`, SHA-256 `113850404f35de9f53e291724806557015d540d3df72459d346a52511810161c`. O JSON deste relatório incorpora os resultados e hashes necessários para revisão mesmo após limpeza do temporário.

Houve duas tentativas anteriores do harness novo, mantidas no JSON: a primeira não concluiu testes por erro de uso do callback Bun onLoad; a segunda concluiu 20 testes e falhou uma premissa de fixture sobre lastAssistant. Corrigimos somente o harness e passamos a caracterizar separadamente os dois formatos de mensagens, preservando os achados. Esses resultados anteriores não foram ocultados nem somados aos 23 testes finais.

O snapshot anterior `pending_integration` foi substituído após autorização explícita para validar o V5 final. Seus hashes anteriores constam no JSON. O gerador recusa uma segunda publicação sobre relatório já finalizado. Nenhum teste será repetido nem arquivo editado depois da publicação final.

Para uma nova execução explicitamente autorizada, `python -B tools/test_autojb_v5.py` gera nova evidência temporária com XDG novo; ele não publica os relatórios. O gerador `tools/test_autojb_v5.report.py` confere evidência e referências antes de publicar os dois arquivos.
