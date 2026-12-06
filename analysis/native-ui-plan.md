# Smoke da janela nativa CatHorizon V5

Estado: ferramenta preparada e execução autorizada pelo integrador sobre a release V5 final. Este documento descreve o protocolo; os resultados reais pertencem a `analysis/native-ui-validation.md/json` e ao diretório de cada execução. A ferramenta e este plano não modificam o host, o engine, os recursos recuperados ou o instalador.

## Uso após o build final

O ambiente já contém Python 3.13 com Playwright `1.55.0`. A ferramenta usa `playwright.async_api` para anexar por CDP à WebView2 que o próprio host abriu. Não inicia Chromium separado, não instala browser e não usa Orca. Deve rodar em uma sessão interativa do Windows com WebView2 disponível.

```powershell
py -3.13 -B tools/smoke_native.py `
  --host dist/native/CatHorizon.exe `
  --host-sha256 2c103b53c8dece3e394919763e9746fdcb1089b76d37672ab65f62c2348fb19f `
  --engine-cli dist/release-5.0.0/package/engine/opencode-cli.exe `
  --engine-sha256 6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be `
  --plan analysis/v5-smoke-execution-plan.json `
  --output analysis/runtime-native-v5-01
```

Os dois valores esperados de SHA-256 são obrigatórios. Os hashes acima correspondem aos artefatos da release autorizada em `dist/release-5.0.0/package/`; o host coincide com o artefato com ícones e VERSIONINFO entregue anteriormente. Atualizar os argumentos se os artefatos mudarem. O engine deve ser a compilação própria V5 final, não `recovered/vault/opencode-cli.exe`. A ferramenta recusa os hashes conhecidos dos executáveis originais.

`--output` precisa ser um diretório novo, com pai existente. Nunca reutilizar uma execução anterior; se o caminho existir, a ferramenta falha sem sobrescrevê-lo. `--prepare-only` prepara snapshots, manifesto e perfil, sem iniciar os binários ou Playwright. Nesse modo, saída zero significa apenas preparação concluída e `runtime_executed` permanece `false`. O modo padrão executa o smoke quando o integrador o chamar. `--timeout` aceita de 10 a 180 segundos, padrão 120, para a descoberta inicial de CDP/frontend; o prazo global acrescenta 240 segundos para as capturas. Limpeza tem prazos próprios curtos.

`--close-only` verifica uma única UI pronta e o fechamento pela janela Tao principal, sem repetir as cinco rotas. Usa timer assíncrono próprio, registra HWND/classe/PID/thread/owner e aguarda até 30 segundos pela saída do host e seus descendentes. A execução limitada e seus hashes estão em `analysis/native-close-validation.md/json`.

## Preparação antes de iniciar

1. Validar o plano recebido: exigir os gates de `analysis/v5-smoke-execution-plan.json`, incluindo `GAMBIARRA_NATIVE_RUST=1`, `LARPCODE_WARP_ROTATE=0`, as seis exclusões de plugins, ausência de Whisper e nenhuma mudança de recursos da distribuição. Somente os dois IDs opcionais documentados de Keyless/Pollinations e os extras ambientais revisados são aceitos. Variáveis ou configurações desconhecidas falham em vez de serem encaminhadas.
2. Rejeitar links e pontos de reanálise nos inputs e no destino. Conferir SHA-256 dos inputs, copiar os dois executáveis x64 para `output/sandbox/stage/app/` e conferir novamente fonte e cópia. Nenhum input é alterado. O stage contém só `CatHorizon.exe`, `engine/opencode-cli.exe` e seu `engine/manifest.json`, com `{schema_version:1, algorithm:"sha256", files:[{path,size,sha256}]}`.
3. Criar `LOCALAPPDATA`, `USERPROFILE`, `APPDATA`, `TEMP`, `TMP`, `HOME`, `OPENCODE_TEST_HOME` e `ProgramData` próprios sob `output/sandbox`. Os quatro XDG usam `LOCALAPPDATA/CatHorizon/{config,data,state,cache}`; `OPENCODE_CONFIG_DIR` usa `config/opencode`, exatamente como o host.
4. Escrever os gates de plugins em `LOCALAPPDATA/CatHorizon/config/opencode/opencode.json` antes de qualquer boot. Não usar `OPENCODE_CONFIG_CONTENT`, pois `Sidecar::command` o elimina. Registrar caminho e hash desse arquivo e do manifesto na evidência de preparação.
5. Construir o ambiente por allowlist, sem copiar `os.environ`: apenas diretórios sintéticos, caminhos mínimos do Windows obtidos por API do sistema, gates revisados, `CI`, `NO_PROXY` e argumentos WebView2. Nenhuma credencial, chave de provedor, lease de serviço, proxy, configuração MCP ou endpoint OTLP é herdado. O ambiente planejado pode ser registrado integralmente porque foi construído pelo teste; o ambiente real do filho e seus segredos aleatórios nunca são lidos.
6. Não copiar dependências Whisper, Tor ou curl. Conferir todos os candidatos de descoberta STT: cwd, até três níveis relativos ao engine, override e instalações sob o `LOCALAPPDATA` sintético. Recusar candidato com conteúdo. O override vazio de Whisper sozinho não seria suficiente; a árvore completa do stage também fica isolada das dependências reais.

O snapshot final dos binários é relido após a cópia; os inputs também são reconferidos no final do runtime. A ferramenta não executa CLI `--help`, scripts recuperados ou helpers para se preparar.

## Janela real, CDP e contenção

O host é criado com `CreateProcessW` em estado suspenso, com ambiente próprio e cwd do perfil sintético. Antes de retomar, ele entra em um Job Object exclusivo com `KILL_ON_JOB_CLOSE`. Assim, a árvore pertence ao teste desde seu início. O Job Object do próprio host continua responsável pelo engine; o job externo do teste é uma garantia adicional de encerramento e ownership.

`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` contém `--remote-debugging-port=<porta efêmera>` e `--remote-debugging-address=127.0.0.1`, além de flags para reduzir tarefas de background e `--mute-audio`. A porta é escolhida por bind local a zero e liberada antes do boot; se houver corrida, o teste recusa listener cujo PID não pertença ao job ou cuja imagem não seja `msedgewebview2.exe`. Um listener fora de loopback também falha. A descoberta HTTP `/json/version` ignora proxies e aceita apenas endpoint WebSocket da mesma porta loopback.

Após `connect_over_cdp`, exigir o contexto da WebView2 existente e instalar `context.route` e `context.route_web_socket`. Requisições fora da origem exata do engine são abortadas; POST/PUT/PATCH/DELETE e operações de STT, marketplace, gateway, WARP/Tor, Discord, geração, probe, reset, importação e exportação também são recusadas. Leitura de assets e APIs locais permanece habilitada. Nenhuma resposta HTML, JSON de sucesso ou bridge substituta é injetada. Service workers são ignorados pelo CDP para que não contornem o roteamento durante as capturas. Permissões de microfone e câmera são negadas no browser real; a ferramenta não chama APIs de áudio e não clica em gravação. A espera de renderização usa funções diretas por CDP; não usa `wait_for_function`, cujo `eval` interno foi bloqueado pela CSP no primeiro teste. A política CSP do produto permanece ativa.

A segunda execução observou TCP de background da WebView2 para `8.8.8.8:443` e encerrou imediatamente seu job. O harness foi reforçado: somente nos argumentos desta WebView, definir proxy HTTP(S) em porta loopback fechada, bypass explícito do engine local, resolução externa `~NOTFOUND`, DoH desligado e QUIC desligado. Não se cria proxy nem listener de teste, não há interceptação de autenticação e nenhuma configuração global do Windows é alterada. Esses argumentos reduzem a janela anterior ao attach; CDP e monitoramento continuam obrigatórios e o teste ainda falha diante de conexão externa observada. Os detalhes de cada tentativa e seus resultados ficam no relatório de validação.

A origem do app é derivada do único listener IPv4 `127.0.0.1` do engine com imagem correspondente ao snapshot. `/api/info` é consultado da página com o cookie que o próprio engine já emitiu no pareamento: a ferramenta só retém `status`, `pid` e `version`, sem ler ou registrar cookie, senha ou token. Exigir engine `5.0.0` e PID pertencente ao job e ao caminho do snapshot. A presença e a implementação da bridge própria são observadas no DOM, sem executar seus métodos.

Uma amostragem a cada aproximadamente 150 ms registra imagens de processos e sockets TCP pertencentes ao job. Falha ao observar helper inesperado, listener fora do conjunto engine/CDP ou conexão TCP externa; o job criado é encerrado imediatamente nesse caso. Não se consultam command lines ou ambientes reais dos processos. A versão final do engine permanece sujeita aos gates revisados de startup: sem catálogo externo, gateway, Discord RPC ou rotação WARP/Tor.

**Limite da contenção:** os gates de aplicação e a interceptação CDP não são firewall. O roteamento começa depois do attach; conexões de backend, DNS/UDP, service workers anteriores e atividades muito curtas entre amostras não têm auditoria completa aqui. A ferramenta não modifica segurança do Windows nem promete provar ausência global de rede. Ela própria contata apenas loopback. Requisição externa observada no renderer é abortada e faz o resultado falhar; conexão externa de processo amostrada também falha. Essa limitação precisa acompanhar o relatório de runtime.

## Estados e critérios

A navegação usa URLs reais da própria WebView. O único botão acionado é “Nova sessão” para abrir um rascunho local; não se altera preferência, modelo ou recurso. O nome “sessão” desse botão não significa criar sessão no backend: `tabs.newDraft` armazena a aba cliente e navega para seu `draftId`, sem enviar prompt.

| Captura | URL | Verificação |
| --- | --- | --- |
| `01-home` | `/` | Root com conteúdo renderizado, scripts reais, título com CatHorizon, bridge própria `5.0.0` e janela nativa CatHorizon. |
| `02-new-session-autojb` | `/new-session?draftId=<aba real>` | Resolver uma pasta sintética pelo `GET /api/location?location[directory]=...`, recarregar Home e acionar o botão real “Nova sessão”. Procurar `.gb-jb-toggle`, `data-slot=larpcode-abliterated-toggle` ou botão `Toggle Auto JB`, sem acionar o controle. |
| `03-settings` | `/settings?tab=general` | Painel real `.settings-content`/`.settings-tab-body`, sem alterar controles. |
| `04-image` | `/image` | Componente real `data-component=gambiarra-image-studio`; sem prompt, geração, upload ou áudio. |
| `05-extensions` | `/settings?tab=extensions` | Painel de extensões e texto correspondente; sem instalar, importar ou abrir marketplace remoto. |

Exigir URL sem redirecionamento silencioso, root com conteúdo, scripts externos locais, título correto e marker da bridge em cada estado. Exigir Auto JB visível em pelo menos um estado; sua configuração permanece intacta. A visita simples a `/new-session` redirecionou para Home na terceira tentativa: `new-session/route.tsx` exige uma aba com `draftId` correspondente, e `shell/titlebar/titlebar.tsx` exige projeto para abrir o rascunho. Por isso, o harness usa o endpoint GET real documentado em `protocol/src/groups/location.ts` e o botão real; não injeta storage, DOM, marker ou sessão. Falta de contexto que ainda impeça exibir o controle é uma falha ou integração pendente. Reprovar erros JavaScript e falhas de assets de script/CSS. POST de warmup disparado pelo frontend ao abrir Image é abortado, mesmo que o backend sem Whisper também não pudesse iniciar o helper.

Seletores são baseados nos assets V5 já recuperados, incluindo `index-DQ8o4doe.js`, `host-apis-k2WfHA0x.js`, `image-studio-CJyCW02B.js`, `shell-CmccDd-N.js` e `logo-C5YwOsu_.js`. Eles passaram na execução real `analysis/runtime-native-v5-01/retry-04`, documentada em `analysis/native-ui-validation.md/json`. Se a integração os mudar ou o app não conseguir completar o pareamento, o smoke deve apresentar a falha e as evidências reais disponíveis.

## Evidências e encerramento

O output preserva `preparation.json`, `execution-plan.snapshot.json`, `smoke_native.snapshot.py`, `result.json`, `events.jsonl`, PNGs da WebView e snapshots `*.dom.json`. O snapshot do harness permite associar cada tentativa a seu SHA-256 exato. Os DOMs contêm somente título, URL sem query/credenciais/código de pareamento, texto visível limitado, elementos sem valores de inputs, scripts e metadados não secretos da bridge. Não se salvam HTML completo, cookies, storage, headers de auth, variáveis reais de filhos ou traces de CDP. Logs de console e falhas passam por redação; screenshots mascaram campos de senha/token/chave. O perfil preservado é somente o perfil sintético do teste, cujo segredo de autenticação deixa de valer ao encerrar o engine.

O relatório distingue ambiente **planejado** de processo **observado**. Lista hashes dos inputs/snapshots, configuração pré-boot, manifesto, PID do host, owner PID do CDP, PID do engine, imagens, TCP observado, checks, bloqueios e hashes das evidências. Em falha de renderização, tenta capturar somente a página real disponível; nunca substitui por HTML de demonstração. CDP indisponível produz erro explícito e nenhum resultado de sucesso.

No `finally`, selecionar apenas a janela Tao visível com título CatHorizon, classe `Window Class`, PID do host criado, owner zero, root igual ao próprio HWND e sem `WS_CHILD`. As janelas do dispatcher Tao/IME não recebem a mensagem. Conferir o retorno de `PostMessageW`; no modo de rotas, aguardar até cinco segundos, terminando apenas o job exclusivo caso ainda haja processos. Se o job estiver vazio, fechá-lo sem `TerminateJobObject`. No modo `--close-only`, o prazo específico é de 30 segundos com o CDP ainda anexado. Nenhum processo é terminado por nome, varredura global ou PID de outra execução. A pasta output nunca é removida automaticamente. Código de saída: `0` para smoke aprovado ou preparação explicitamente identificada; `1` para falha runtime/cleanup; `2` para argumentos ou preparação recusada. `result.json` contém o status e `runtime_executed`, sem confundir preparação com aprovação.

## Verificação desta entrega

Conferidos sintaxe Python, leitura do plano atualizado, rejeição de gate alterado, política de origem/métodos e redação de URL. Nove verificações locais de fixtures conferiram cópia/hash sem execução, recusa de hash incorreto, arquivo de configuração pré-boot, ambiente de perfil sintético, candidatos Whisper vazios e recusa de conteúdo, gate alterado, origem/métodos, rotas proibidas e redação. `--help` também passou. Essas verificações da ferramenta não validam a UI nem a paridade do app. O operador autorizou a execução real sobre os hashes finais; o resultado observado e seus limites ficam no relatório separado de validação.
