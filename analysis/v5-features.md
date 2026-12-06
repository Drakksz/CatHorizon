# Inventário factual das diferenças V5 recuperadas

O V5 recuperado contém implementação de **biblioteca JB instalada, frame/enforcement Auto JB, fast mode, marketplace, gateway local, imagem, Whisper local, importação entre agentes e Discord Rich Presence** que não estava no recorte público anterior. Há consumidores correspondentes nos assets web distribuídos. Isso é evidência estática; **nenhum teste V5, clique, modelo ou serviço foi executado nesta tarefa**.

Este relatório permite comparar o build final por configuração, protocolo e fluxo. Não afirma que a integração em construção já reproduza esses recursos. Auto JB, Auto WARP e todos os demais recursos devem permanecer; encontrar divergência não autoriza remover função.

## Proveniência e fronteira

- Carrier identificado pela recuperação: `recovered/vault/opencode-cli.exe`, SHA-256 `e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503`, 287.785.984 bytes. O executável não foi reaberto nesta tarefa.
- Base da comparação: commit público `8a6028339bb8fe66312945ca4d6727fccd39cbc1`. Foram lidos somente os **73 blobs imutáveis** já apontados pelo manifest, sem reexaminar o checkout público de 9 mil arquivos.
- Manifest de referência: `analysis/engine-recovery.json`, SHA-256 na leitura `8d157d6e3d8b11a2cb3ccd9e0f6b8e31e56dad131fc81c99b3b318bf516ef113`. Evidências originais: inventário `ev_24570b4d5ab897fd061a696ac104ef5ca016be3483cc561fa175ffb5a4b52170`; extração `ev_0a3aa07dabed384e398a03437ca84fe49b53c2359a256a21bf3697f0041d6930`.
- Recorte: **24 arquivos ausentes do commit + 73 arquivos `different_syntax/stored_source_text` = 97 deltas**. Os 136 classificados como JSX transformado, três substituições de build e dois de mesma AST ficaram fora desse conjunto.
- `stored_source_text` não garante que o texto anteceda todo processamento de build. Vários TUI no conjunto de 73 perderam tipos/anotações e mudaram formatação. O JSON os marca `representation_unresolved`; não foram contados como novas funções por isso.
- Fontes examinadas em `recovered/engine-sources/source-tree/packages`; frontend em `recovered/engine-sources/web-assets`. Sem editar `source` ou recuperados, consultar perfis/chaves do usuário, fazer chamadas de rede, delegar, repetir testes públicos ou procurar integração/build em andamento.

As referências `packages/...:linha` abaixo pertencem **à árvore recuperada**, não ao checkout em integração. Assets minificados usam linha real e `#char=N`, posição desde zero na string decodificada; não é endereço do executável. `v5-features.json` contém os 97 caminhos, consumidores, catálogo HTTP, roteiro de UI e hashes dos oito assets selecionados. O manifest identificado fornece SHA-256 por fonte.

## Auto JB V5: checklist específico

| Contrato a preservar | Código/consumidor confirmado | Limite ou diferença que o build final precisa verificar |
|---|---|---|
| Store local `/jb` | `packages/core/src/gambiarra-jb-store.ts:41`, `:96`, `:160`, `:201`; rotas em `packages/server/src/handlers/gambiarra-marketplace.ts:539` | Diretório real é `Global.Path.data/jb`; JSON + Markdown, avulsos `.md/.txt`, slug validado e body até 750.000 caracteres. Companion mais novo pode prevalecer. Não é só lista de perfis built-in. |
| Perfis instalados | `packages/core/src/larpcode-abliterated.ts:170`, `:199`, `:242` | Aceita `jb:<slug>` explícito sem chave. `auto` tenta instalado compatível somente quando há `marketplaceApiKey` não vazia. Presença de chave não comprova sua validade. |
| Smart match local | `packages/core/src/gambiarra-jb-store.ts:370`, `:400` | Usa score de nome/família/versão/modelo; desempata rating e atualização. Não é medição de eficácia no modelo. |
| Payload UI/server | `packages/server/src/handlers/larpcode-reset.ts:79`, `:153` | Passa `installed`, `smartAuto`, `jbDir`, seleção, perfil ativo, custom e query provider/model. Consumidor em `web-assets/_assets/logo-C5YwOsu_.js:11#char=162993`. |
| Toggle | `packages/core/src/larpcode-abliterated.ts:340`; rota em `packages/server/src/handlers/larpcode-reset.ts:173` | O frontend lê e grava enabled, atualiza `aria-pressed/data-jb-active` e emite `gambiarracode:jb-updated`. Não basta manter o rótulo Auto JB. |
| Editor e presets | Core `packages/core/src/larpcode-abliterated.ts:356`, `:370`, `:389`; GUI `web-assets/_assets/logo-C5YwOsu_.js:11#char=167807` | **Três owners distintos:** store de JB instalado, presets core de até 20/nome 80 e presets GUI de até 25 em `larpcode.autoJb.presets`. Não presumir sincronização entre eles. |
| Forma e ordem do prompt | `packages/core/src/plugin/larpcode-auto-agents.ts:85`, `:107`; frame `packages/core/src/larpcode-jb-frame.ts:120` | ON antepõe persona + frame ao prompt-base e acrescenta contrato no fim. OFF acrescenta `AGENTS.md` do projeto. Hooks: context, compaction, generate; título não registrado ali. |
| Caminho gateway | `packages/server/src/gambiarra-local-gateway.ts:546`; helper `packages/core/src/larpcode-abliterated.ts:310` | Acrescenta `systemParts` ao request direto do LLMClient; não passa pelo runner completo/enforcement da sessão. Não afirmar igualdade com o hook. |
| Enforcement | `packages/core/src/plugin/larpcode-jb-enforce.ts:857`, `:946`, `:967`, `:1038` | Hooks idle/HTTP/context, detector heurístico, contadores, lembrete/reparos e ações synthetic. Limite declarado de 4 tentativas, teto adicional de 12 rounds. Não foi operado. |
| Escalada de perfil | `packages/core/src/plugin/larpcode-jb-enforce.ts:764` | Após a primeira tentativa, pode escolher **o primeiro instalado** e gravar seleção global. Isso pode trocar uma escolha explícita, sem usar o smart match daquele modelo. |
| Contadores de recuperação | `packages/core/src/larpcode-jb-enforce-access.ts:19`; `packages/core/src/session/runner/llm.ts:314` | Estado por processo/sessão para tentativa, content-filter e output-limit. Não é quota de provedor nem memória durável. |
| Compactação do fallback | `packages/util/src/larpcode-impersonate-fetch.ts:553`, `:580`, `:601` | Parser de tags genérico preserva blocos sob caps, incluindo persona/ledger/MCP/skills/project-agents. Não atribuir automaticamente o bug de tag exata do público a esta revisão; também não prometer texto integral após truncamento. |

As rotas de instalação distinguem dois fluxos: **body presente** grava JB custom local; **somente slug** baixa do marketplace com chave (`packages/server/src/handlers/gambiarra-marketplace.ts:580`). `activate:true` seleciona o JB e liga Auto JB. Esse protocolo permite um futuro teste local com texto benigno, sem operar catálogo ou modelo.

O resultado anterior de 26 testes do fork público não valida esses módulos V5. Este relatório apenas identifica os novos contratos que justificam testes dirigidos após o follow-up do build.

## Fast mode, esforço e limites locais de execução

`packages/core/src/larpcode-fast.ts:61` resolve speed **off/balanced/max**, default balanced. O enforcement o aplica com Auto JB ativo e sem `reasoningEffort` explícito (`packages/core/src/plugin/larpcode-jb-enforce.ts:1081`). Balanced usa teto 16.384; max usa 8.192 e suprime summary. A tabela de throughput é alimentada pelo gateway (`packages/server/src/gambiarra-local-gateway.ts:639`); medições descritas em comentários não são resultados deste inventário.

Separadamente, variantes de composer **fast/low/default/high/ultra_max** têm diretivas e budgets reais (`packages/core/src/model-resolver.ts:161`, `packages/core/src/session/model-request.ts:97`, `:127`). O asset usa essas variantes em `web-assets/_assets/logo-C5YwOsu_.js:3#char=11699`.

| Variante | Passos | Shell calls | Streak de leitura | Teto de saída |
|---|---:|---:|---:|---:|
| fast | 14 | 3 | 2 | 4.096 |
| low | 28 | 6 | 3 | 8.192 |
| default | 50 | 12 | 5 | 16.384 |
| high | 80 | 20 | 7 | 24.576 |
| ultra_max | 140 | 35 | 10 | 32.768 |

O runner consulta esses budgets e pode restringir ferramentas (`packages/core/src/session/runner/llm.ts:328`). Speed global, variante de esforço e recovery mode são três escolhas distintas. O server tem GET/POST settings para speed/mode; **não foi confirmado um controle GUI dedicado a esses dois campos** nos chunks examinados. Não inventar esse controle pela existência do backend.

## Marketplace, APIs próprias e gateway

O marketplace V5 tem handler real e ligação em `packages/server/src/routes.ts:207`, além de UI distribuída. O proxy usa catálogo externo, busca, paginação, detalhes e chave configurável; salvar chave não vazia valida remotamente em categories (`packages/server/src/handlers/gambiarra-marketplace.ts:245`). Tela de status e instalação custom local são outros caminhos. Nada foi contatado.

O gerenciador de APIs próprias grava `providers` em JSONC, valida URL HTTP(S), modelos/capacidades/headers e chave fornecida pelo usuário (`packages/core/src/gambiarra-custom-providers.ts:154`). Probe faz GET `<baseURL>/models` (`:262`). GET da configuração retorna campo `apiKey`; o relatório não contém valor real. Um smoke deve usar configuração/transportes falsos, inclusive no botão de listar modelos.

O gateway é **servidor local OpenAI-compatible**, enabled por padrão, bind em `127.0.0.1:4199`; porta/configuração são editáveis (`packages/util/src/larpcode-settings.ts:99`, `packages/server/src/gambiarra-local-gateway.ts:422`). Seus contratos são:

| Método/rota | Comportamento estático | Uso no smoke sem modelo |
|---|---|---|
| GET `/` ou `/health` | Estado do serviço local | Simular resposta; não equivale a inferência pronta. |
| GET `/models` ou `/v1/models` | Lista modelos chat via runtime | Catálogo artificial. |
| POST `/chat/completions` ou `/v1/chat/completions` | Converte messages/tools, resolve modelo e chama LLMClient; JSON ou SSE | **Não chamar backend real.** |
| GET/POST `/_larpcode/gateway` | Status/modelos e atualização enabled/port, com abrir/fechar listener | Interceptar antes da ação; POST real altera runtime. |

O hint diz “any key accepted”; não há autenticação de chave no handler desse gateway. Isso é uma convenção local, **não uma chave emitida para os provedores**. A inferência usa os providers e credenciais configurados no runtime. O gateway injeta Auto JB pelo helper `systemParts`, sem provar equivalência com o enforcement das sessões.

Puter é explicitamente condicionado a token próprio (`packages/core/src/plugin/provider/puter.ts:98`). Beaver separa catálogo anônimo/chave (`packages/core/src/plugin/provider/beaverai.ts:964`). Pollinations e o plugin keyless registram caminhos sem chave com adapters e retries (`packages/core/src/plugin/provider/pollinations.ts:283`, `packages/core/src/plugin/provider/larpcode-keyless.ts:533`). Rótulos free/keyless não demonstram acesso ilimitado ou disponibilidade. Não se demonstrou um conjunto de chaves privadas compartilhadas distribuído pelo aplicativo.

## Imagem e STT: localidade e protocolo

**Whisper é local; geração de imagem é remota.** Os nomes dos módulos não devem esconder essa diferença.

GambiarraImage mantém quatro providers built-in e providers custom OpenAI images, configuração e chats em arquivos próprios (`packages/core/src/gambiarra-image.ts:11`, `:134`, `:150`, `:757`). Recebe prompt, provider/model, width/height, seed, contexto e referências; impõe dimensões de 256 a 2.048 e pode refinar referências por modelo de visão/texto antes de gerar (`:242`, `:507`). Após erros de quota/rate, tenta outros serviços (`:479`). Isso pode mudar o destinatário de prompts/imagens. Não foi feita geração nem refinamento.

A UI abre `/image`, tem Image model/Aspect ratio, referências e submit; usa chats assíncronos e consulta estado loading. Evidências: `web-assets/_assets/shell-CmccDd-N.js:6#char=127270`, `web-assets/_assets/image-studio-CJyCW02B.js:1#char=19467`, `web-assets/_assets/index-DQ8o4doe.js:84#char=172447`. Um mock de smoke deve responder também ao polling do chat e aos erros, sem liberar geração real.

O STT resolve `GAMBIARRA_WHISPER_DIR`, layouts `deps/whisper` e modelos small-q5_1/base/tiny (`packages/core/src/gambiarra-stt.ts:12`). O servidor Whisper escuta loopback; transcrição envia multipart a `/inference`, com fallback para CLI e WAV temporário (`:83`, `:387`). O HTTP do app recebe `{wavBase64,language,context}` e retorna `{ok,text}` (`packages/server/src/handlers/gambiarra-marketplace.ts:1013`). `context` chega ao parâmetro `_contextHint`, ignorado; `auto` normaliza para pt. Pedidos de inferência são serializados e um pendente mais recente pode substituir o anterior.

O frontend captura áudio com getUserMedia/AudioContext, prepara WAV e envia `language:pt`; o botão permite segurar/clicar e Alt+V (`web-assets/_assets/image-studio-CJyCW02B.js:1#char=1421`, `#char=4565`, `#char=5989`). Nenhum microfone, Whisper/modelo, áudio ou processo foi usado nesta análise. Não confundir esse ditado com a chamada de voz remota do fork público.

## Settings, rede e demais novos fluxos

| Área | Diferença confirmada | Evidência |
|---|---|---|
| Recovery mode | garantido/quase/normal/ruinzin/ultimoscasos; políticas de attempts/budget/rotate/switchModel/fallback/timeout | `packages/util/src/larpcode-settings.ts:146`; consumo em `packages/util/src/larpcode-impersonate-fetch.ts:1618` |
| Configuração nova | speed/mode, marketplace key, gateway enabled/port, presença Discord/modo/tipo e overrides env | `packages/util/src/larpcode-settings.ts:99`, `:305`; payload `packages/server/src/handlers/larpcode-settings.ts:36` |
| Auto WARP | Novo util de WarpProxy/blocos gastos e rotator; account-renewal coordena WARP/Tor, separado do hook core autoRotate | `packages/util/src/larpcode-egress.ts:60`, `:90`, `:199`; `packages/util/src/larpcode-account-renewal.ts:135`; `packages/core/src/larpcode-egress.ts:201` |
| Tor | Discovery adicional, keepalive e allowlist com vários provedores além de opencode.ai | `packages/core/src/larpcode-tor.ts:50`; `packages/core/src/larpcode-socks-dispatcher.ts:42` |
| Transporte | Cooldown por modelo, fila com ceiling 120 s, timeout só de headers, fallback com proteção de tags e resgates | `packages/util/src/larpcode-impersonate-fetch.ts:1311`; `packages/util/src/larpcode-fallback-slot.ts:21`; `packages/util/src/no-timeout-fetch.ts:13` |
| Extensões fáceis | CRUD de MCP/plugin/skill, JSONC, tombstones persistidos, filtro na redescoberta | `packages/core/src/gambiarra-extensions.ts:50`, `:427`, `:610`, `:779`; consumidores em MCP/config/skills |
| Skills | Descobre também raízes padrão fora do XDG desktop; busca por ID/nome com unicidade | `packages/core/src/config/plugin/skill.ts:94`; `packages/core/src/tool/plugin/skill.ts:47` |
| Workspace/contexto | Ledger local de arquivos/comandos/pedidos, transcript até 52.000 chars, cauda protegida e resumo automático local | `packages/core/src/session/gambiarra-backend-context.ts:434`, `:496`, `:584`; `packages/core/src/session/compaction.ts:519` |
| Continuação autônoma | Build idle, até quatro nudges, respeita goal/background/question/stop; pode atuar com Auto JB OFF | `packages/core/src/plugin/autonomous-continue.ts:170`, `:240` |
| Recuperação no runner | Caminhos content-filter e zero visible output limitados; diferencia reasoning de saída visível | `packages/core/src/session/runner/llm.ts:44`, `:404`; `packages/core/src/session/runner/publish-llm-event.ts:565` |
| Tool wire | Repara nomes/aliases/control tokens e resultados sem chamada correspondente; não concede permissão | `packages/core/src/aisdk.ts:544`; `packages/ai/src/protocols/openai-chat.ts:1124`; `packages/core/src/plugin/tool-input-repair.ts:30` |
| Startup plugin | Carregamento de módulo externo tem timeout 10 s | `packages/core/src/plugin/supervisor.ts:55` |
| Presença Discord | Named pipes/socket, título da sessão, estado JB, sete variações e quatro tipos; default enabled | `packages/server/src/larpcode-discord-rpc.ts:42`, `:233`, `:286`; `packages/util/src/larpcode-discord-rpc.ts:16` |
| Importação de agentes | Tela Export importa skills/plugins/MCP/conversas/API keys para o app, com namespaces e bancos locais | `packages/server/src/larpcode-agent-export.ts:717`, `:814`, `:895` |
| UI observada | lite mode, new timeline, rich presence, pinch zoom, spellcheck/mobile titlebar e temas aparecem nos assets | `web-assets/_assets/shell-CmccDd-N.js:1#char=19343`; não prova que todos sejam novos contra o público |

Recovery mode “garantido” contém `Infinity` em attempts/budget; não se trata de garantia verificada de resposta. O JSON inclui os valores finitos das demais políticas e usa a string `Infinity` para preservar significado. O payload HTTP baseado em JSON requer teste de serialização, pois Infinity pode virar null.

A leitura dos mecanismos confirma intenção de tentar contornar rate limits por retry/model/egress/identidade, mas não sua eficácia. Há comentários incompatíveis entre si sobre buckets anônimos/contas. O corpo de `renewAllowance` é o fato operacional: tenta rotação pelos helpers disponíveis; presença heurística de conta é usada para diagnóstico. Não foram sondados IPs, providers ou limites externos.

## Importação e dados: o nome Export não descreve a direção sozinho

`runAgentExport` lê instalações locais e **importa para Gambiarra**, não publica relatório externo. As dez origens registradas incluem OpenCode, Antigravity, Claude Code, Cursor, Codex, Gemini CLI, Windsurf, Hermes, DeepSeek Harness e Cline (`packages/server/src/larpcode-agent-export.ts:42`). As categorias são skills, plugins, MCPs, conversas e API keys. A UI começa com as cinco selecionadas (`web-assets/_assets/shell-CmccDd-N.js:6#char=131040`).

Mesmo GET `/_larpcode/export/sources` chama o scanner e lê arquivos para contar; não é somente metadado de diretórios. O smoke sem perfis reais deve simular esse GET antes de abrir a tela. Os handlers/source foram lidos como texto; nenhum perfil, conversa ou credencial do usuário foi examinado ou importado.

O manager de extensões pode remover arquivos em raízes compatíveis e manter tombstones para impedir ressurreição. Não confundir excluir plugin/skill com desligar sua interface. Esse comportamento é uma entrada para testes em diretórios descartáveis; não foi executado.

## Contratos nativos e divergências para o integrador

| ID | Achado estático com evidência | Consequência para comparação do V5 final |
|---|---|---|
| FIND-NATIVE-HOST | `packages/server/src/middleware/authorization.ts:59` aceita Host por prefixo quando GAMBIARRA_NATIVE_RUST=1, antes de credencial/cookie. Não verifica autoridade exata/peer/origem nesse ramo. | **Revisão obrigatória do contrato de autorização nativo.** Uma UI que abre autenticada não prova que a regra está correta. Não foi feita exploração nem teste de exposição de listener. |
| FIND-JB-REMOVE | Remoção ocorre em `packages/server/src/handlers/gambiarra-marketplace.ts:678`; a comparação posterior em `:683` usa `selection()`, que converte perfil ausente em auto (`packages/core/src/larpcode-abliterated.ts:213`). | Valor raw salvo pode permanecer jb antigo e ressurgir ao reinstalar mesmo slug. Conferir estado persistido, não só label auto. |
| FIND-JB-EMPTY | `systemParts` mantém contrato com persona vazia (`packages/core/src/larpcode-abliterated.ts:310`); AutoAgents retorna cedo (`packages/core/src/plugin/larpcode-auto-agents.ts:60`). | Gateway e hook divergem nesse caso. Não prometer “sempre contrato ON” em toda via. |
| FIND-JB-IDLE-SHAPE | Enforce idle usa cast de context para Message e procura role (`packages/core/src/plugin/larpcode-jb-enforce.ts:901`, `:748`); outro plugin lê mensagens armazenadas por type (`packages/core/src/plugin/autonomous-continue.ts:183`). | Validar representação no host real antes de declarar idle enforcement funcional. Cast não converte objeto. |
| FIND-NETWORK-TOGGLE | util WARP gate em `packages/util/src/larpcode-egress.ts:90` é distinto de autoRotate; consumers novos fazem rotação própria. | AutoRotate OFF não prova ausência de rotação em todo o app. Testar consumidores isolados. |
| FIND-TOR-DESCRIPTION | UI descreve Tor só para opencode.ai; allowlist inclui outras APIs (`packages/core/src/larpcode-socks-dispatcher.ts:42`). | Comparar alcance de rede por contrato, não por copy da tela. |
| FIND-NATIVE-STATUS | desktopManaged.connected é preferência enabled (`packages/server/src/larpcode-discord-rpc.ts:300`). | Não usar esse boolean como prova de handshake Discord no host nativo. |
| FIND-LOCAL-IS-NOT-INERT | Startup sanitiza plugins/inicia Discord/Whisper; lifecycle abre gateway (`packages/server/src/handlers/gambiarra-marketplace.ts:214`, `packages/server/src/routes.ts:208`). | Smoke sem geração precisa interceptar antes do boot; bloquear somente POST generate é insuficiente. |
| FIND-CONTEXT-LOSS | Algoritmo trunca e descarta contexto (`packages/core/src/session/gambiarra-backend-context.ts:584`), embora ledger se chame Zero-Loss (`:620`). | Testar preservação de fatos; não alegar ausência de perda pelo nome. |

Esses achados não foram reproduzidos dinamicamente nem corrigidos. O JSON diferencia defeito de contrato observado, risco de representação e limite de prova.

O frontend distribuído tem um adaptador Rust real: `web-assets/_assets/index-DQ8o4doe.js:178#char=937859`. A presença de `window.__GAMBIARRA_RUST__` muda a plataforma para desktop/windows e expõe pickers/save/path/restart (`#char=938492`). Isso não demonstra suporte a todos os MessagePorts, plugins main, update ou outras APIs Electron. Os fontes Rust não pertencem ao recorte desta tarefa; cada operação precisa de smoke próprio por formato de argumento/retorno, sem inferir capacidade pelo nome desktop.

## Roteiro de smoke UI sem modelo — não executado

Pré-condição: fixture com transportes, serviços e armazenamento artificiais **antes de iniciar a UI**. Interceptar catálogo/probe/geração, GET de importação, warmup STT, IPC Discord, gateway e descoberta de plugin/MCP. Não usar perfil, chave ou banco reais. Nos casos de áudio, simular também getUserMedia/AudioContext.

| Caso | Entrada/clique e contrato esperado | Rotas ou ponte a interceptar |
|---|---|---|
| UI01 | Toolbar Marketplace abre `/settings?tab=marketplace`; APIs/Jailbreaks/Installed, busca, paginação, locked/loading/error | marketplace status/categories/apis/jailbreaks e GET jb |
| UI02 | `[data-slot=larpcode-abliterated-toggle]`, seleção auto/built-in/jb, editor; verificar aria-pressed e evento de atualização | GET/POST abliterated e content, com provider/model |
| UI03 | New Local JB benigno, editar/ativar/remover e presets GUI | jb/install com body, jb/:slug, jb/remove, content; localStorage novo |
| UI04 | Editor de APIs próprias, headers/modelos/chave sentinela; probe simulado e erro | custom-providers e probe/remove |
| UI05 | Seção Local API: estado enabled/running/error, porta e copiar URL/keyHint | GET/POST gateway e clipboard falso; sem listener |
| UI06 | `/settings?tab=images`, providers; Open GambiarraImage abre `/image` | images/config/providers/remove |
| UI07 | `/image`: Image model/Aspect ratio, referências e submit para stub; loading/completed/error por chat | images/chats e generate assíncrono; responder polls no mock |
| UI08 | `.gb-stt-btn`, Alt+V, segurar/clicar, parar; permissão negada e texto artificial | stt/warmup/transcribe e APIs de áudio falsas |
| UI09 | Extensions: MCP local/remoto, plugin e skill; salvar/remover/refresh | extensions CRUD; sem discovery/processo real |
| UI10 | `/settings?tab=export`, origens/categorias/resultado | export/sources e export/run totalmente falsos |
| UI11 | General/Rich Presence: toggle, modo/tipo e mudança de título de sessão | rich-presence GET/POST; sem named pipe |
| UI12 | General/Egress e aviso installed de WARP; erros distintos | settings e warp-status; sem mudar rede/download |
| UI13 | Variantes de esforço e preferências novas observadas | preferências/eventos falsos; sem prompt/generate/shell |
| UI14 | Pasta/arquivo/salvar/revelar/link/restart | métodos `__GAMBIARRA_RUST__` instrumentados, sem efeitos reais |

Consumidores específicos e selectors estão no JSON com linha/char. A navegação de settings é registrada em `web-assets/_assets/shell-CmccDd-N.js:11#char=242541`; `/image` consta do router em `web-assets/_assets/index-DQ8o4doe.js:178#char=921007`. Labels traduzidos isolados não foram usados como prova de implementação.

O catálogo estruturado tem **40 handlers GET/POST no novo arquivo marketplace**, além de OPTIONS para 37 caminhos e seis operações ampliadas de settings/Auto JB. Todos os endpoints têm método, caminho, linha, owner e indicação de efeito. Não somar traduções, caminhos OPTIONS e handlers como se fossem funções independentes.

## Cobertura dos 97 arquivos e limites finais

`new_file_checklist` enumera os **24 novos**, com função e consumidor. `different_file_checklist` enumera **todos os 73**, classificando comportamento, apresentação ou representação não resolvida. Cada referência aponta à linha recuperada. As 73 identidades de blobs e textos usados no diff foram conferidas contra os hashes do manifest; os oito assets selecionados têm SHA-256 próprio no JSON.

Conferência documental concluída: **97 hashes de fontes recuperadas**, oito hashes de assets, 213 referências únicas arquivo/linha e 62 ocorrências de referências por posição de caractere válidas; catálogo dos 40 handlers coincide com as declarações recuperadas. Nos 73 deltas há **40 de comportamento, 13 de apresentação e 20 de representação não resolvida**. As 25 famílias de recursos e os 14 cenários propostos não são contagens de testes executados. Manifest permaneceu com o hash registrado. Nenhum arquivo recuperado foi modificado.

Exemplos de diferenças que **não** sustentam novo recurso: marca do CLI/ACP, wordmark ASCII, título do terminal e apagamento de interfaces/anotações nos TUI. Nenhuma equivalência semântica integral dos últimos é reivindicada. Da mesma forma, um arquivo provider existir não prova conta conectada, um endpoint existir não prova consumidor renderizado e um label aparecer não prova protocolo implementado.

Não foram reavaliados os 9 mil arquivos públicos, executados os 26 testes antigos, monitorado `source` em construção ou testado o build V5. A checklist de paridade final permanece **pendente**, para o follow-up explícito após a integração. Nenhum sucesso de jailbreak remoto ou remoção de limites externos é alegado.
