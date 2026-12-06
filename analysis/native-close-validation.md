# Fechamento da janela nativa CatHorizon V5

O diagnóstico limitado passou em uma execução: a janela Tao principal recebeu `WM_CLOSE`, o host saiu com código 0 aproximadamente 68 ms depois da mensagem e todos os filhos e listeners encerraram em menos de 0,5 segundo. Não foi necessário chamar `TerminateJobObject`. Foi corrigida somente a ferramenta; o host e o engine mantêm os mesmos hashes da release aprovada. Nenhuma operação de WARP, VPN, Tor ou provedor foi realizada.

## Problema na seleção anterior

O harness anterior enumerava todas as janelas de primeiro nível pertencentes ao PID do host e enviava `WM_CLOSE` a cada uma, independentemente da classe, título, visibilidade ou owner. Portanto, a seleção não era exclusiva da janela Tao do aplicativo. A enumeração detalhada desta execução encontrou quatro janelas no mesmo PID/thread:

| Classe | Título | Tratamento corrigido |
| --- | --- | --- |
| `Window Class` | `CatHorizon` | Única destinatária de `WM_CLOSE`; visível, sem owner, root igual ao próprio HWND, sem estilo `WS_CHILD`. |
| `Tao Thread Event Target` | Vazio | Dispatcher auxiliar do Tao; excluído mesmo que a API o classifique como visível. |
| `IME` | `Default IME` | Janela auxiliar com owner; excluída. |
| `MSCTFIME UI` | `MSCTFIME UI` | Janela auxiliar com owner; excluída. |

O envio antigo abrangia o dispatcher do loop e as auxiliares, além da janela principal. Não era uma seleção de filho WebView pelo CDP. Os resultados anteriores não registraram HWND/classes nem o retorno de cada `PostMessageW`, portanto não permitem reconstruir a ordem e o efeito de cada mensagem naquela execução. O erro comprovado é o envio sem filtro do harness; o mecanismo exato que impediu a saída naquela tentativa não foi instrumentado nem reexecutado. O caso correto encerrou normalmente, sem alteração no Rust.

O Tao `0.31.1` define a classe padrão como `Window Class` em `platform_impl/windows/mod.rs:57`; seu tratamento de `WM_CLOSE` em `event_loop.rs:1073` emite `WindowEvent::CloseRequested`. O host recebe esse evento em `native/desktop/src/desktop.rs:124`, sinaliza parada e sai do loop. Após isso aguarda o supervisor, cujo `Drop` encerra o Job Object do engine e recolhe o filho. A execução observada percorreu essa saída com a UI pronta; não reproduziu bloqueio de 90 segundos no supervisor. Fechamento durante a inicialização/readiness não foi exercitado neste diagnóstico.

## Execução e destinatário conferido

Usou-se `tools/smoke_native.py --close-only --timeout 60`, com os mesmos binários e isolamento da execução visual aprovada. O output novo foi `analysis/runtime-native-close-v5-01`. A ferramenta esperou uma única página Home real pronta e capturou [ready-before-wm-close.png](runtime-native-close-v5-01/ready-before-wm-close.png) e seu DOM. Não repetiu as cinco rotas nem abriu rascunho ou sessão.

| Identidade | Valor observado |
| --- | --- |
| Host | PID `42040`, snapshot `CatHorizon.exe` |
| Janela principal | HWND `6426610`, thread `45812` |
| Classe/título | `Window Class` / `CatHorizon` |
| Owner/root/child | Owner `0`, root `6426610`, `WS_CHILD=false` |
| Retorno da mensagem | `PostMessageW=true`, erro Win32 `0` |
| Browser CDP | PID `57952`, `http://127.0.0.1:61760` |
| Engine/API | PID `62100`, versão `5.0.0`, `/api/info` HTTP 200 |
| Origem da UI | `http://127.0.0.1:61764` |

Um timer assíncrono pertencente ao harness enviou a mensagem após 0,106 s. Enquanto o CDP permanecia anexado, o teste aguardou o handle do host em uma thread de espera, mantendo o loop de automação e seu monitor ativos. O host encerrou em 0,174 s a partir do início do timer, diferença aproximada de 0,068 s após o envio. O diagnóstico completo levou 0,480 s, dentro do prazo máximo de 30 segundos. O resultado foi código de saída 0; nenhum processo remanesceu no job e nenhum listener dos processos próprios permaneceu aberto.

O monitor não tratou a saída solicitada como falha inesperada. O `finally` constatou o job já vazio e fechou seus handles sem chamar `TerminateJobObject`. A inspeção posterior também confirmou os nove PIDs encerrados e as portas `61760`/`61764` liberadas. `ERR_CONNECTION_RESET` do stream `/api/event` durante o encerramento foi registrado como consequência do fechamento do engine.

## Isolamento e integridade

Foram mantidos o stage sem Whisper/Tor/curl, o perfil descartável, o arquivo de configuração escrito antes do boot, os gates revisados de catálogo/gateway/Discord/rotação e os argumentos de contenção da WebView usados em `retry-04`. Câmera e microfone permaneceram negados; não houve geração, áudio, probe, reset, importação ou exportação. Uma leitura automática de `/_larpcode/warp-status` foi abortada pelo contexto, sem consultar ou alterar a conexão WARP real do sistema.

O CDP pertenceu à WebView2 do job criado pelo teste; o PID retornado pela API pertenceu à imagem do engine copiado. Não se desabilitou CSP, segurança de origem ou política do Windows. Não foram observados TCP externo ou requisições externas no renderer. A limitação anterior permanece: amostragem TCP e interceptação após attach não são auditoria completa de DNS/UDP ou de todo tráfego anterior ao attach.

Os inputs e as cópias foram reconferidos após o teste:

- Host: `2c103b53c8dece3e394919763e9746fdcb1089b76d37672ab65f62c2348fb19f`.
- Engine: `6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be`.
- Harness desta execução: `600be3f45e6dd5d8bcf4e4efad7b509796b61dd81591f4c253c2bdb33c99b191`.
- Resultado bruto: `e89bd715c9a7b002e44a8f84ec395771f882601061ccd4303470c3fbd66840d5`.

O resultado completo, o HWND escolhido e as janelas excluídas estão em [result.json](runtime-native-close-v5-01/result.json). Os hashes das evidências estão em [native-close-validation.json](native-close-validation.json). A configuração e o snapshot exato da ferramenta estão preservados no output.

Não há novo binário de produto para reempacotar. Main precisa apenas atualizar a ferramenta e os relatórios no source ZIP. O histórico visual anterior permanece preservado com seu próprio snapshot do harness; esta validação retira o fechamento gracioso da lista de limites para o caso de UI pronta com a mensagem dirigida à janela correta.
