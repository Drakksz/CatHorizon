# Smoke isolado do CLI V5 — revisão estática

O baseline público precisa de controles adicionais para o V5. O filtro `plugins` continua funcionando, mas o gateway e o aquecimento Whisper pertencem às camadas do servidor, fora desse filtro. BeaverAI e Puter fazem descoberta de modelos ao ativar, mesmo sem credenciais, sem consultar o gate de models.dev.

Esta etapa apenas leu os arquivos recuperados e escreveu este plano e seu JSON. Não executou CLI, scripts recuperados, testes ou APIs; não editou `source`, `recovered` ou `native`. O build integrado pertence ao agente6 e ainda deve ser verificado contra este plano.

Referências `P/` abaixo significam `recovered/engine-sources/source-tree/packages/`. A origem é o CLI com SHA-256 `e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503`.

## Caminhos de inicialização

| Caminho | Efeito observado no código | Contenção existente para o teste |
| --- | --- | --- |
| Bootstrap do CLI | Importado antes dos handlers; registra diagnóstico, defaults e wrappers de `fetch`. Instala o wrapper impersonate mesmo com curl desativado. Não foi encontrada chamada externa imediata nesses blocos. | Ambiente limpo; `LARPCODE_FORCE_TOR=0`, `LARPCODE_CURL_IMPERSONATE=none`, `LARPCODE_FREE_FALLBACK=0`, `LARPCODE_REQUIRE_PROXY=0`. Isso não bloqueia o `fetch` nativo. |
| `larpcode.spoof.user-agent` | Ao ativar, chama `ensureEgress()` sem aguardar. Pode conectar WARP ou iniciar Tor. | Remoção pelo ID em `OPENCODE_CONFIG_CONTENT`. `LARPCODE_FORCE_TOR=0` sozinho seleciona WARP, não um modo sem rede. |
| `gambiarra.provider.beaverai` | Descoberta imediata de `/models`, com repetição a cada 5 minutos; chave é opcional. | Remoção pelo ID. `OPENCODE_DISABLE_MODELS_FETCH=1` não controla essa rotina. |
| `larpcode.provider.puter` | Não publica modelos sem token, porém busca seu catálogo ao ativar e repete a cada 15 minutos. | Remoção pelo ID; ausência de token não basta. |
| Gateway local | `routes.ts` adquire `GambiarraGatewayLifecycle`; habilitado por padrão, porta 4199, bind `127.0.0.1`. | `GAMBIARRA_GATEWAY_ENABLED=0`. Desliga o listener adicional, não os outros serviços. |
| Discord RPC | Timer de importação de 1.000 ms e chamada no startup da camada marketplace. | `LARPCODE_RICH_PRESENCE=0` impede a conexão IPC. |
| Whisper/STT | A camada marketplace chama `warmup()` incondicionalmente; se encontrar servidor e modelo, cria processo e faz sondagens HTTP de loopback. | Não foi encontrado flag de desligamento. Usar staging isolado onde todos os caminhos de descoberta estejam sem Whisper. |
| Custom providers / imagens | Importações definem funções e caminhos. `probeModels()` e geração de imagem fazem rede quando chamados; não foi encontrada sondagem imediata nesses módulos. | Perfil/config vazios; não chamar probe, geração ou inferência. |
| Frontend | `WebUi.handler()` serve assets locais/embutidos no listener principal; não inicia um processo frontend nesse caminho. | Testar HTML como bytes, sem abrir navegador nem executar seus scripts. |

Evidências: `P/cli/src/index.ts:7,45,54,112`; `P/util/src/larpcode-bootstrap.ts:206,241,296`; `P/util/src/larpcode-impersonate-fetch.ts:100,3404`; `P/core/src/plugin/larpcode-ua-spoof.ts:27`; `P/core/src/larpcode-egress.ts:179`; `P/core/src/plugin/provider/beaverai.ts:1779,1841`; `P/core/src/plugin/provider/puter.ts:119,237`; `P/server/src/routes.ts:203`; `P/server/src/gambiarra-local-gateway.ts:422,444,476,660`; `P/server/src/larpcode-discord-rpc.ts:233,314`; `P/server/src/handlers/gambiarra-marketplace.ts:214`; `P/core/src/gambiarra-stt.ts:12,94,160`; `P/core/src/gambiarra-custom-providers.ts:262`; `P/core/src/gambiarra-image.ts:479`; `P/cli/src/services/web-ui.ts:21`; `P/cli/src/app-assets.ts:12`.

O símbolo exato `ensureGambiarraLocalGateway` não aparece na árvore recuperada examinada. Seu equivalente funcional é `GambiarraGatewayLifecycle` com `syncGateway()`. Se a integração criar outro wrapper, conferir se ele preserva esse controle.

## Configuração exclusiva do smoke

Manter o baseline com as quatro exclusões e acrescentar BeaverAI/Puter:

```json
{
  "plugins": [
    "-larpcode.spoof.user-agent",
    "-opencode.provider.ollama",
    "-opencode.provider.lmstudio",
    "-opencode.provider.vllm",
    "-gambiarra.provider.beaverai",
    "-larpcode.provider.puter"
  ]
}
```

Usar esse JSON como `OPENCODE_CONFIG_CONTENT`. A sintaxe `-ID` existe em `P/core/src/config/plugin/source.ts:117`; a remoção precede a ativação em `P/core/src/plugin/supervisor.ts:34,95` e `P/core/src/plugin.ts:80`. O registro inclui os providers novos em `P/core/src/plugin/provider.ts:37`. Não é necessário alterar a distribuição.

Opcionalmente acrescentar `-larpcode.provider.keyless` e `-larpcode.provider.pollinations` para um teste sem providers externos selecionáveis. Esses dois registram modelos/hooks locais no startup; suas requisições estão dentro dos hooks de sessão. Auto JB (`larpcode.prompt.auto-agents`, `larpcode.prompt.jb-enforce`) pode permanecer: não haverá sessão/inferência neste smoke. `larpcode.auto-rotate` respeita `LARPCODE_AUTO_ROTATE=0` antes de rotacionar (`P/core/src/plugin/larpcode-auto-rotate.ts:88`).

Não tentar remover os plugins protegidos nem mudar a autorização para fazer o teste passar. `PluginInternal.guarded` preserva os IDs de Console/política (`P/core/src/plugin/internal.ts:324`). O Console retorna sem buscar configuração quando não existe conexão ativa (`P/core/src/plugin/provider/opencode.ts:225`).

| Ambiente | Valor no processo de teste | Alcance |
| --- | --- | --- |
| `OPENCODE_DISABLE_MODELS_FETCH` | `1` | Catálogo models.dev e tarefa periódica; não todos os providers. |
| `OPENCODE_DISABLE_AUTOUPDATE` | `1` | Nome completo existente; `AUTOUPDATE=1` não é este controle. |
| `OPENCODE_CONFIG_PROJECT_DISABLE` | `1` | Não carregar config do projeto. |
| `OPENCODE_DISABLE_CLAUDE_CODE` | `1` | Não descobrir skills do perfil Claude. |
| `OPENCODE_DISABLE_FILEWATCHER`, `OPENCODE_DISABLE_FFF` | `1` | Manter baseline sem esses auxiliares. |
| `LARPCODE_AUTO_ROTATE`, `LARPCODE_FREE_FALLBACK`, `LARPCODE_FORCE_TOR` | `0` | Evitar rotacionamento/fallback; não são um bloqueio global de saída. |
| `LARPCODE_CURL_IMPERSONATE` | `none` | Sem subprocesso curl; wrapper global continua instalado. |
| `LARPCODE_REQUIRE_PROXY` | `0` | Evita saída 17 por ausência de proxy; não restringe rede. |
| `GAMBIARRA_GATEWAY_ENABLED` | `0` | Sem listener adicional em 4199. |
| `LARPCODE_RICH_PRESENCE` | `0` | Sem Discord RPC. |
| `NO_PROXY`, `no_proxy` | `127.0.0.1,localhost,::1` | Loopback direto; não é bloqueio de saída. |

Evidências dos controles: `P/cli/src/server-process.ts:145,150,166`; `P/core/src/models-dev.ts:650,701`; `P/cli/src/services/updater.ts:858`; `P/util/src/larpcode-settings.ts:305`. `LARPCODE_EGRESS` aceita somente `warp` ou `tor` (`P/util/src/larpcode-settings.ts:233`); não inventar `none` ou `off`.

Usar processo com allowlist de ambiente, diretório de trabalho vazio e perfil novo: XDG data/config/cache/state, `OPENCODE_TEST_HOME`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `TEMP` e `TMP` no staging. Alinhar `OPENCODE_CONFIG_DIR` a `XDG_CONFIG_HOME/opencode`, pois auxiliares também usam `Global.Path.config`. Não herdar proxies, configuração de serviço, MCP, plugins externos, endpoints OTLP ou credenciais. Manter `DO_NOT_TRACK=1` e `CI=1` do baseline; não tratá-los como firewall. OTLP fica inerte sem endpoint (`P/util/src/observability/otlp.ts:63,74`).

O sanitizer do marketplace atua apenas na chave legada `plugin` de um arquivo; não reescreve a lista plural `plugins` fornecida pelo ambiente (`P/server/src/larpcode-agent-export.ts:270`). O perfil vazio também evita que esse startup edite configuração real.

## Limite importante: STT

`GAMBIARRA_WHISPER_DIR` é o primeiro candidato, não um override exclusivo. Apontá-lo para uma pasta vazia não desliga STT: a descoberta continua pelo cwd, três níveis relativos ao executável e instalações em `LOCALAPPDATA/Programs/{GambiarraCode,GambiarraInfinite,LarpCode}/deps/whisper` (`P/core/src/gambiarra-stt.ts:12`). PATH reduzido também não impede esses caminhos absolutos.

Para o smoke sem subprocessos, colocar uma cópia apenas do CLI reconstruído em uma árvore temporária nova, longe das dependências originais; inspecionar todos os candidatos antes de iniciar. Nenhum candidato deve combinar `whisper-server.exe` com um modelo reconhecido. Não mover/apagar dependências da distribuição. Se o executável do teste permanecer ao lado delas, não prometer ausência de warmup com os controles atuais.

## Sequência proposta — não executada nesta etapa

1. Preparar staging e configuração acima. Aplicar contenção externa que permita somente o loopback exigido pelo teste; os flags da aplicação não constituem isolamento de rede. Não criar listeners, proxies ou chaves fictícias para contornar autenticação.
2. Executar `CLI_V5 --version` e `CLI_V5 --help`. Exigir saída normal e término; esses caminhos usam handlers de comandos carregados sob demanda, mas o bootstrap ainda é importado. A ausência de I/O externo é expectativa estática dentro do escopo examinado, não observação de runtime.
3. Executar `CLI_V5 serve --hostname 127.0.0.1 --port 0` em primeiro plano, sem `--service`. O código existente cria segredo local efêmero se necessário; não fornecer, ler, persistir ou exibir credenciais.
4. Verificar somente o listener principal e ler `/` por HTTP local como texto, sem navegador. Esperar HTML 200 se os assets foram integrados. Não chamar modelos, marketplace remoto, probes, STT, imagem, reset/rotação, exports ou completions. Uma resposta 401 de API sem autenticação é resultado esperado, não motivo para desligar auth.
5. Observar também o intervalo posterior ao timer de 1.000 ms; exigir nenhum listener gateway/Whisper, nenhum filho Tor/WARP/curl/Whisper e nenhum DNS/conexão externa tentada. Não imprimir conteúdo de diagnósticos que possa conter ambiente sensível.
6. Encerrar o processo e confirmar liberação da porta e ausência de filhos. Registrar configuração/hash do CLI reconstruído separadamente. Tudo é configuração do teste; os recursos permanecem distribuídos.

Permanece pendente a execução pelo agente6 e a confirmação do grafo final integrado. A revisão cobre os entrypoints e rotinas citados; não é auditoria de rede de todas as dependências nem prova de paridade funcional.
