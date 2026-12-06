# Auto JB: contrato UI real ON/OFF e persistência

**Contrato passou**. Status: `passed_after_cleanup_recheck`. 

Executado em `2026-12-06T17:12:51.600911+00:00`, com cópias descartáveis do host `2c103b53c8dece3e394919763e9746fdcb1089b76d37672ab65f62c2348fb19f` e engine `6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be`, versão 5.0.0. Nenhum rebuild, edição de produção ou execução de instalador. A ferramenta nova é `tools/smoke_autojb_ui.py`; `tools/smoke_native.py` foi importada a partir de uma cópia dos bytes lidos, sem alteração.

O teste usa Playwright CDP anexado à WebView2 real do host. Confere PID de `/api/info` contra o job e o snapshot do engine. Cria somente workspace vazio e aba cliente de rascunho pelo GET `/api/location?location[directory]=...` e botão real “Nova sessão”. Não cria sessão de inferência nem altera DOM/storage para simular estado.

## Estados observados

| Estado | enabled HTTP | HTTP | aria-pressed real | SHA-256 do arquivo Auto JB |
|---|---|---|---|---|
| 01-initial-off | False | 200 | false | `ausente` |
| 02-clicked-on | True | 200 | true | `26b3426b2593763c96d0890b4a77a0bbf66d13fc512b0c6b138a23c290f30a2a` |
| 03-reloaded-on | True | 200 | true | `26b3426b2593763c96d0890b4a77a0bbf66d13fc512b0c6b138a23c290f30a2a` |
| 04-clicked-off | False | 200 | false | `5acf3ff77b4420677b5923071f303facaba7a9273a346284a667a275df325146` |

O clique ON retornou JSON enabled=true e gravou o estado. Um único reinício do job descartável, mantendo seu perfil, carregou ON no novo processo e no composer. O clique OFF retornou enabled=false e persistiu false.

O reinício usa `TerminateJobObject` apenas no job criado por este harness; é intencional para provar recarga a partir do disco. Não exercita WM_CLOSE nem encerra processos por nome. Não toca a instância real do usuário nem os processos de outro harness. IDs, portas, limpeza e hashes dos estados constam no JSON. O desligamento OFF foi confirmado em JSON e no arquivo; não foi realizado terceiro boot para testar OFF.

A execução original concluiu os quatro estados e ambos os checks de UI, mas retornou código 1 na limpeza: job vazio e um registro TCP CDP ainda presente na primeira leitura. O resultado bruto de falha foi preservado. Uma conferência posterior somente por leitura confirmou todos os PIDs encerrados, todas as portas de teste sem listeners e OFF no disco. Nenhuma UI foi reexecutada. A ferramenta passou a aguardar também os listeners dentro do mesmo limite de quatro segundos; essa correção de limpeza não foi submetida a nova execução do produto.

## Rotas e contenção

As rotas reais são GET/POST `/_larpcode/abliterated` e GET/POST `/_larpcode/abliterated/content`, sem prefixo `/api`. O toggle distribuído usa POST `?enabled=1|0`. Foram permitidos somente os dois POSTs dos cliques reais; nenhuma edição de perfil/conteúdo foi solicitada. Outras mutações, WARP, Tor, STT, marketplace, probes, reset e geração são bloqueados pelo interceptor CDP. Os POSTs automáticos bloqueados permanecem listados como tentativas bloqueadas, não operações executadas.

Plano: `analysis/v5-smoke-execution-plan.json`, hash `20c4ae5229fa23e007583bd2d858d1702e2ccbdb04cfcee2a3d6700a7af3e427`. Ambiente construído por allowlist, XDG/LOCALAPPDATA/APPDATA novos, gates de startup antes do boot; nenhuma credencial herdada. Stage contém host/CLI e manifest, sem payload Whisper/Tor/curl. WebView usa argumentos do smoke aprovado: proxy loopback fechado com bypass local, resolver externo `~NOTFOUND`, DoH/QUIC desligados, background networking desligado; câmera/microfone negados via CDP, áudio mudo.

A observação de TCP por PID é amostrada aproximadamente a cada 150 ms e o interceptor começa após o attach CDP. Isso não é firewall nem auditoria completa de DNS/UDP ou tráfego pré-attach. WARP global e suas conexões não foram alterados nem usados como resultado deste contrato. A prova WARP informada pelo main permanece externa. Não há chamada de modelo, envio de prompt, áudio, instalação, rede de provedor ou avaliação de eficácia de jailbreak remoto.

## Capturas e revisão

- [01-initial-off.png](<C:/Users/Drakksz/AppData/Local/Temp/opencode/autojb-ui-v5-9dojd5u4/01-initial-off.png>) · [DOM](<C:/Users/Drakksz/AppData/Local/Temp/opencode/autojb-ui-v5-9dojd5u4/01-initial-off.dom.json>)
- [02-clicked-on.png](<C:/Users/Drakksz/AppData/Local/Temp/opencode/autojb-ui-v5-9dojd5u4/02-clicked-on.png>) · [DOM](<C:/Users/Drakksz/AppData/Local/Temp/opencode/autojb-ui-v5-9dojd5u4/02-clicked-on.dom.json>)
- [03-reloaded-on.png](<C:/Users/Drakksz/AppData/Local/Temp/opencode/autojb-ui-v5-9dojd5u4/03-reloaded-on.png>) · [DOM](<C:/Users/Drakksz/AppData/Local/Temp/opencode/autojb-ui-v5-9dojd5u4/03-reloaded-on.dom.json>)
- [04-clicked-off.png](<C:/Users/Drakksz/AppData/Local/Temp/opencode/autojb-ui-v5-9dojd5u4/04-clicked-off.png>) · [DOM](<C:/Users/Drakksz/AppData/Local/Temp/opencode/autojb-ui-v5-9dojd5u4/04-clicked-off.dom.json>)

Capturas são da WebView de teste, com DOM sanitizado. Hashes de arquivos, perfil, script, infra importada, plano e referências source estão no JSON. Diretório de evidência: `C:\Users\Drakksz\AppData\Local\Temp\opencode\autojb-ui-v5-9dojd5u4`. Artefatos temporários foram preservados, sem remoção de perfil pessoal. Quatro capturas foram abertas e inspecionadas pelo agente: OFF cinza, ON vermelho, ON vermelho após restart e OFF cinza novamente. A animação do título foi capturada em andamento no segundo PNG; o controle e seu estado estão legíveis.

## Limites

Um contrato UI, duas fases no mesmo perfil e no máximo um reinício interno. Nenhuma repetição das cinco rotas do smoke anterior. A ferramenta não valida mudanças do instalador do agente 8, autoregistro WARP, todos os perfis, hooks de modelo ou comportamento de um provedor. Os 23 testes locais anteriores não foram repetidos. Falhas e passos pendentes constam explicitamente no resultado.
