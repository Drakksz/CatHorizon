# Validação da janela nativa CatHorizon V5

O smoke da janela real passou na quarta tentativa, em `analysis/runtime-native-v5-01/retry-04`. Foram capturados Home, composer com Auto JB, Preferências, Image Studio e Extensões na WebView2 aberta pelo host final. A execução usou cópias verificadas da release autorizada, perfil descartável, gates escritos antes do boot e autenticação normal do engine. O host e o engine da distribuição não foram modificados nem recompilados nesta etapa.

Esse resultado comprova renderização e integração de navegação com a bridge própria. Não comprova paridade completa com o original, funcionamento de provedores, geração, transcrição, persistência dos toggles ou comportamento de VPN.

## Artefatos e identidade observada

| Entrada | SHA-256 |
| --- | --- |
| `dist/release-5.0.0/package/CatHorizon.exe` | `2c103b53c8dece3e394919763e9746fdcb1089b76d37672ab65f62c2348fb19f` |
| `dist/release-5.0.0/package/engine/opencode-cli.exe` | `6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be` |
| Snapshot do harness usado no smoke visual aprovado | `5edf7af3287d7a20bfee5134814d596c96d35978cea7c134b1467b040b92be9a` |
| Plano de execução usado | `20c4ae5229fa23e007583bd2d858d1702e2ccbdb04cfcee2a3d6700a7af3e427` |

O host observado tinha PID `51172`; o browser WebView2 com CDP tinha PID `44968`, porta `50582`, imagem instalada em `Microsoft/EdgeWebView/Application/158.0.4370.61/msedgewebview2.exe`. A origem do aplicativo era `http://127.0.0.1:50586`. A chamada real autenticada `GET /api/info` devolveu HTTP 200, PID `29716` e versão `5.0.0`; o PID pertencia ao job desta execução e apontava para o snapshot `engine/opencode-cli.exe`. A janela nativa tinha título `CatHorizon` e os cinco documentos capturados também.

A bridge observada informou `independent-cathorizon-host` e `5.0.0+local`. O marker `__GAMBIARRA_RUST__` existia no documento real. Não foi criada uma página substituta, simulado um engine ou injetado um marker para satisfazer o teste. O CDP foi anexado ao processo correto, sem abrir um navegador separado.

## Capturas finais

As imagens são PNGs de 1280×800 da área da WebView2, não capturas do desktop inteiro. Cada estado também tem `*.dom.json` com texto e elementos reais, sem valores de campos, cookies ou tokens. Os cinco screenshots foram abertos e inspecionados nesta sessão.

| Estado | Evidência | Resultado |
| --- | --- | --- |
| Home | [01-home.png](runtime-native-v5-01/retry-04/01-home.png) | Página inicial renderizada, marca CatHorizon e versão do host visíveis. |
| Composer/Auto JB | [02-new-session-autojb.png](runtime-native-v5-01/retry-04/02-new-session-autojb.png) | Controle Auto JB visível no composer de um rascunho real. Nenhum toggle ou envio foi acionado. |
| Preferências | [03-settings.png](runtime-native-v5-01/retry-04/03-settings.png) | Painel de preferências com controles reais, idioma, layout e permissões. Nenhuma preferência foi alterada. |
| Image Studio | [04-image.png](runtime-native-v5-01/retry-04/04-image.png) | Interface de imagem e composer renderizados; sem geração, upload ou áudio. |
| Extensões | [05-extensions.png](runtime-native-v5-01/retry-04/05-extensions.png) | Painel MCP/Plugins/Habilidades renderizado; nenhuma instalação ou importação. |

Não houve erros JavaScript nem falhas de scripts/CSS observados no smoke aprovado. O log registrou 1.066 respostas: 1.065 com HTTP 200 e uma 302, além de bloqueios intencionais. As rotas Settings e Image foram verificadas com componentes reais; o teste não se limitou a conferir retorno de HTML.

O caminho `/new-session` sem contexto redirecionava para Home. A investigação confirmou a pré-condição em `source/packages/app/src/new-session/route.tsx:25`: é necessária uma aba de rascunho correspondente ao `draftId`. O harness passou a criar somente uma pasta vazia sob seu próprio sandbox, resolvê-la pelo endpoint GET real `/api/location` e clicar no botão real “Nova sessão”. `source/packages/app/src/shell/tabs/tabs.tsx:510` confirma que esse botão abre uma aba cliente; não cria uma sessão de inferência. O composer resultante exibiu Auto JB. Nenhum storage ou DOM foi forjado. O modelo que aparece no screenshot foi o default escolhido pelo próprio app; o harness não selecionou nem chamou provedor.

## Isolamento aplicado e limites de rede

Cada tentativa criou um stage próprio apenas com os executáveis e o manifesto do engine. Os perfis `USERPROFILE`, `LOCALAPPDATA`, `APPDATA`, `ProgramData`, `TEMP`, `HOME` e XDG ficaram sob o sandbox. A configuração com seis exclusões de plugins foi escrita em `CatHorizon/config/opencode/opencode.json` antes do boot; hash `c79290791f0bef08613140a685981cfbaf93f26cd42248a82a96860295263485`. O manifesto do engine tinha hash `14b3c83fb65bfbddb66471e6def96908e09a69e11749aedf0e1a17d3b6c1c488`. O ambiente foi criado por allowlist e incluiu os gates `GAMBIARRA_NATIVE_RUST=1`, `LARPCODE_WARP_ROTATE=0`, gateway/Discord desligados e catálogo/rotação/fallback bloqueados conforme o plano. Não se leu nem persistiu ambiente real com credenciais de filhos.

Não foram copiados Whisper, Tor ou curl; todos os candidatos conhecidos de descoberta Whisper estavam vazios ou ausentes antes do boot. As imagens de processos observadas foram somente os snapshots do host/engine, WebView2 e `conhost.exe`. Não apareceu filho WARP, Tor, curl ou Whisper. Permissões de câmera/microfone foram negadas e áudio foi silenciado no contexto de teste. Os processos do app e os recursos distribuídos permaneceram intactos.

O CDP abortou requisições fora da origem do engine e mutações do renderer. No smoke aprovado foram recusados seis GETs de `/_larpcode/warp-status`, um GET de `/_larpcode/rich-presence`, dois POSTs de `/_larpcode/stt/warmup` e um POST automático de `/api/worktree/refresh`. Os erros de console correspondentes a `ERR_BLOCKED_BY_CLIENT` eram esperados e constam nos logs; não foram classificados como falhas de assets. O harness não enviou prompt, não gerou imagem, não chamou probe/reset/import/export e não gravou áudio.

**Uma tentativa anterior observou rede externa.** `retry-02` registrou conexão TCP em estado 5, atribuída ao processo WebView2, para `8.8.8.8:443`; o job dessa tentativa foi encerrado imediatamente. A amostragem não identifica a operação interna que originou a conexão; atividade de background da WebView é uma interpretação, não uma requisição de provedor comprovada. O harness foi então reforçado com proxy HTTP(S) em porta loopback fechada, bypass local, resolução externa `~NOTFOUND`, DoH desligado e QUIC desligado, somente nos argumentos da WebView deste teste. Nenhuma política global, VPN, firewall, CSP ou segurança de origem do Windows/WebView foi desativada. Não se criou proxy ou listener auxiliar.

Depois desse reforço, `retry-03` e `retry-04` não observaram conexão TCP externa nem requisição externa no renderer. Essa afirmação é limitada às observações: CDP começa depois do attach e a amostragem TCP é de aproximadamente 150 ms. Não é auditoria completa de DNS, UDP, processos muito curtos ou tráfego anterior ao attach. O relatório não afirma que todas as quatro tentativas ficaram sem rede externa.

## Histórico preservado

| Tentativa | Resultado | Causa e correção |
| --- | --- | --- |
| Diretório inicial `runtime-native-v5-01` | Falhou | O `eval` interno de `wait_for_function` do harness foi bloqueado pela CSP. A captura real de falha foi preservada. Troca por funções diretas via CDP, mantendo a CSP do produto. |
| `retry-02` | Falhou | Conexão TCP externa da WebView2 detectada; árvore criada encerrada e argumentos de contenção reforçados. |
| `retry-03` | Parcial, status de falha | Home/Settings/Image/Extensões passaram; `/new-session` sem aba redirecionou para Home e Auto JB não apareceu. Foi corrigido o contexto de navegação no harness. |
| `retry-04` | Passou, código de saída 0 | Cinco estados reais, Auto JB, API/PID/versões, assets e ausência de erros JS passaram. |

Cada tentativa preserva `result.json`, preparação, plano, snapshot exato do harness e logs disponíveis. Não houve rebuild ou alteração do host para contornar essas falhas do harness. A hipótese informada sobre tela preta do instalador não se reproduziu no percurso do host: sua WebView chegou ao frontend V5 e aos controles; isso não diagnostica nem aprova o instalador separado.

## Encerramento e integridade

Todas as quatro tentativas terminaram sem PIDs remanescentes nos seus jobs. Na tentativa final, `WM_CLOSE` não encerrou o host dentro de cinco segundos, portanto foi usado `TerminateJobObject` exclusivamente no job criado pelo harness. A inspeção posterior confirmou os nove PIDs observados encerrados e as portas CDP/engine fechadas. Isso comprova a limpeza do harness; não aprova como fechamento gracioso o caminho de saída do host.

Validação posterior: [native-close-validation.md](native-close-validation.md) confirmou que o harness enviava a mensagem também ao dispatcher Tao e às auxiliares IME. Corrigida somente a seleção da ferramenta, uma execução com UI pronta encerrou o mesmo host com código 0 cerca de 68 ms após `WM_CLOSE`, sem `TerminateJobObject`; filhos e listeners desapareceram em menos de 0,5 s. O hash atual de `tools/smoke_native.py` é `600be3f45e6dd5d8bcf4e4efad7b509796b61dd81591f4c253c2bdb33c99b191`. Os resultados acima continuam descrevendo o smoke visual original e não foram sobrescritos.

`post-run-checks.json` reconferiu os 14 artefatos inicialmente indexados, os snapshots e ambos os inputs da release. Os hashes dos binários permaneceram idênticos em todas as tentativas. O output e seu perfil sintético foram preservados; nenhuma pasta real do usuário foi removida.

Os hashes completos das imagens, DOMs, logs e resultados estão em [native-ui-validation.json](native-ui-validation.json). O resultado bruto aprovado é [retry-04/result.json](runtime-native-v5-01/retry-04/result.json), SHA-256 `165f461f769397ff854dc06cbf7e464d8135e96c794076041d49bcac45a8be63`. A versão exata do harness usado está preservada no snapshot dessa execução, hash `5edf7af3287d7a20bfee5134814d596c96d35978cea7c134b1467b040b92be9a`; a ferramenta atual inclui a correção posterior de fechamento descrita acima.

Main pode anexar estes relatórios e os screenshots/DOMs/logs sanitizados à entrega e atualizar o source ZIP com a ferramenta e seu plano. Não há novo hash de produto para reempacotar: a release testada continua com os hashes listados acima. O sandbox preservado contém cópias de binários e um perfil descartável; ele não é um componente da distribuição.
