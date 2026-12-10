# CatHorizon 0.5.0 — validação final do produto

## Estado

`0.5.0` é a evolução minor compatível posterior à pré-release `0.4.0`. O main
aprovou o produto final após instalação/reinstalação, UI instalada, runtime,
inferência remota e rotação real. Promoção stable/latest autorizada pelo usuário.
Publicação ainda será concluída e conferida separadamente, após este freeze.

Motor final V5 `20261210-131131-9ef338`; fontes 76 testes/535 chamadas `expect`,
UI fonte 56/56, runtime 15/15, rotação automática real 10/10, instalação e
reinstalação 100%/39 arquivos cada, WebView2 instalada 11/11, inferência real
`ovhcloud/gpt-oss-20b` 6/6. Os ensaios têm escopos distintos e não são somados.

Destino: `dist/release-0.5.0/`; tag prevista `v0.5.0`; Desktop previsto
`%USERPROFILE%\Desktop\CatHorizon-0.5.0`. O estado remoto pertence ao relatório
externo `dist/release-0.5.0/publication-verification.json`, sem antecipar upload.

## Escopo solicitado

- pets reconhecíveis dentro da janela do aplicativo;
- **Perfis JB** dentro de **Auto JB**;
- **Acesso** ao lado do enhancer;
- exame de **ComboStore**;
- melhorias compatíveis inspiradas em Kore/OpenNexus;
- indicadores de tokens.

As verificações com fixtures mantêm seus escopos. Build, ligação dos inputs,
instalação e runtime têm provas independentes abaixo.
Recursos anteriores, preferências, marca CatHorizon, Studio, Auto JB, permissões,
Infinite restrito e exclusões do gateway devem permanecer preservados.

## Alterações de versão observadas antes desta retomada

| Caminho | Estado observado |
| --- | --- |
| `source/VERSION` | `0.5.0` |
| `native/desktop/Cargo.toml` | pacote `cathorizon-desktop` em `0.5.0` |
| `native/desktop/Cargo.lock` | entrada do pacote `cathorizon-desktop` em `0.5.0` |
| `native/installer/Cargo.toml` | pacote `cathorizon-installer` em `0.5.0` |
| `native/installer/Cargo.lock` | entrada do pacote `cathorizon-installer` em `0.5.0` |
| `source/packages/cli/script/v5-web-assets.ts` | fallback de `OPENCODE_VERSION` em `0.5.0` |

O fallback continua subordinado a `OPENCODE_VERSION` e preserva a verificação do
produto, da versão efetiva, da lista de arquivos, dos caminhos, dos symlinks,
dos bytes e dos SHA-256. A alteração do fallback não é prova de build.

## Referência CodeNexus e contador de tokens

O README de OpenNexus vincula CodeNexus; essa é a referência assumida para a
adaptação visual/funcional. Não foi localizado software independente que permita
provar equivalência com CodeNexus. A implementação CatHorizon deve ser descrita
como adaptação própria, sem alegar paridade.

O uso de tokens tem dois níveis:

1. **Uso da sessão, inline no composer:** o botão abre o painel da sessão atual.
   O contador lê `/api/session/{sessionID}`, `/context`, `/api/model` e
   `/api/model/default`. Exibe entrada, saída, raciocínio, cache de leitura,
   cache de escrita, total, custo, modelo, mensagens, janela e contexto estimado.
2. **Uso & Atividade, no Studio:** o painel consulta
   `/_larpcode/usage/analytics`. Exibe total, tokens de hoje, sessões,
   mensagens, média TPS, cache hit, TTFT, streak, heatmap de 84 dias e tokens
   por modelo. HUD e cartão da Home são compactos; o painel mostra detalhes.

O contexto sem contador do provedor é estimado localmente por caracteres; isso não
é contagem upstream. Atualizar refaz a leitura. Copiar snapshot exporta somente
os valores visíveis. Compactar contexto envia `POST /api/session/{sessionID}/compact`
com `delivery: "steer"`; não é executado automaticamente pelo contador. Polling
ocorre a cada 5 segundos enquanto o painel está aberto e a página visível.

## Build do host

O main compilou `dist/native/CatHorizon.exe` (`0.5.0+local`): 8 testes Rust
unitários, 20 de integração, 8 checks bridge e self-test aprovado. O self-test
reporta `engine_started:false` e `profile_modified:false`; isto valida o host,
não o motor nem o produto integrado.

| Arquivo | Bytes | SHA-256 |
| --- | ---: | --- |
| `dist/native/CatHorizon.exe` | 2.108.416 | `d4921abef50449a737fa3f38839e6b15e9114e13ec6112ad4b64c5e395173f3f` |

Resultado anterior: `analysis/release-0.5.0-native-build.json`. O log local é
`%LOCALAPPDATA%\Temp\opencode\cathorizon-050-native-build.log`.
Esse registro identifica somente o host testado; não declara build novo.

## Build V5 e inputs compilados

`analysis/release-0.5.0-engine-build.json`, sanitizado, registra build V5
`20261210-131131-9ef338` em Bun `1.4.4`, com `success:true` e `exitCode:0`.

| Identidade | Bytes | SHA-256 |
| --- | ---: | --- |
| Motor `cathorizon.exe` da revisão `20261210-131131-9ef338` | 309.289.472 | `aeea40249db788a1e9d2cfda689d0e12874a53eaa61bc2233d7e20b044f02fee` |
| `analysis/release-0.5.0-engine-inputs.json` | 888.330 | `da4becccd1f3674e3c4e54c47294c750d4f9cd6829d82ea32885af95271e726b` |
| `CatHorizon-Setup.exe` | 352.138.752 | `6a60776ab268d44563c8c9a7f3ea67b921d5a46dcbf7456a5ec854d3ac2b5444` |
| `CatHorizon-Payload.zip` | 350.339.717 | `fbf6eb7b9f1ffaf48728e05a197e8c09bd1443fd58c577843083d9ed90c47c3f` |

O executável fica em
`source/.cathorizon-build/20261210-131131-9ef338/cli/cli-windows-x64/bin/cathorizon.exe`;
o relatório identifica também `opencode.exe` com os mesmos bytes e SHA-256.
O auxiliar 5 conferiu somente em leitura o hash e tamanho do motor e do manifesto,
sem executar o binário. O manifesto contém **1.819 fontes e 2.971 assets**;
o relatório do main confirma a verificação contra motor e árvore fonte.

No escopo do build, `testsRun:false`, `productStarted:false` e
`dependenciesInstalled:false`. A compilação não demonstra instalação ou inferência.
Runtime, instalação e inferência finais foram executados separadamente.
`runtime_parity_verified` permanece `false` no manifesto; não é paridade integral.

## Procedência e migração

O main criou `tools/sync_050_provenance.py`, reutilizando as bases históricas
`sync_040_provenance.py` e `sync_030_provenance.py` sem alterá-las. O main aplicou
o selo final **`050-stable-candidate-5`** e informou `check-only` aprovado com `[]`,
sem writes. O manifesto pós-build `analysis/release-0.5.0-engine-inputs.json`
foi criado. O baseline `analysis/release-0.4.0-engine-inputs.json` continua com
SHA-256 `631daff84d75791d33f928fe9eebbf7dd40e8a580236e772c33002da2e739630`,
conferido em leitura pelo auxiliar 5.

Comandos de referência da revisão selada, não executados por este auxiliar:

```powershell
python -B tools\sync_050_provenance.py --dry-run --version 0.5.0 --build-revision 050-stable-candidate-5
python -B tools\sync_050_provenance.py --check-only --version 0.5.0 --build-revision 050-stable-candidate-5
```

O main adicionou ao inventário de ferramentas QA os harnesses
`check_050_infinite.py`, `check_050_installed_ui.py` e `check_050_compiled_ui.py`,
além das entradas opcionais `check_050_session_runtime.py` e
`run_050_installed_ui.py`, em `tools/`. A inclusão dos arquivos não demonstra
execução de produto ou instalação.

A migração passou novamente 12/12, zero falhas/erros, em
`2026-12-10T13:42:25.151695+00:00`, com sync SHA-256
`9b5f929bbc552b8acf408d336f92efb83ac40cd76b32c6936c8a603729ebd6b5`.
Evidência pública lida, sem reexecutar a suíte:
`analysis/release-0.5.0-provenance-qa-tools-tests.json`, correspondente à execução
local `cathorizon-050-provenance-e574637276f247f2a907dc58c63400ff.json`.
Seu escopo é somente árvores e arquivos sintéticos, sem produto, modelo,
build ou instalação.

`analysis/release-0.5.0-provenance-delivery-tests.json` preserva a rodada
anterior 12/12, que identifica sync `2f1e3c3979a6686bd44370ead390e36b0620ad8da45e37aa65bfde16211cbe9c`.
Não atribuir o hash novo a esse relatório histórico. A migração sintética
precede os selos compilados; migração e build têm escopos
distintos. Não executar sincronizadores históricos diretamente para `0.5.0`.

### Guard de versão

O guard `0.5.0` valida diretamente `source/VERSION`, os dois crates Cargo,
defaults dos builders e a exigência de `OPENCODE_VERSION`. A suíte sintética
de delivery confirmou esse contrato e preservação de delivery inputs. O selo
real e o `check-only` sem writes foram informados posteriormente pelo main.

## Testes finais de fonte e histórico das correções

`analysis/release-0.5.0-source-preinstall-tests.json` passou 76 testes e
535 chamadas `expect`: contexto/analytics 27/198, util/rede 30/154 e core/rede
19/183, três saídas 0 e XDG isolado. Fixtures/mocks não comprovam inferência
ou rotação reais; `expect` não inclui `node:assert` nos filhos. Não somar as
rodadas anteriores como se fossem testes distintos adicionais.

`analysis/release-0.5.0-usage-empty-range.json` passou 56/56 (`27+25+4`). Sessões
com criação/atualização iguais não consultam estatísticas com intervalo vazio;
tokens, custo, modelo e analytics são preservados. Inclui 11 capturas de fixture,
sem rede externa ou erros inesperados; a recuperação injeta HTTP 503 esperado.

O main informou as seguintes correções em
`source/packages/core/src/`:

| Arquivo | Correção reportada |
| --- | --- |
| `gambiarra-jb-catalog.ts` | Tratamento de `rating` nulo |
| `config/plugin/compatibility.ts` | Remoção de helper sem uso |
| `session/gambiarra-backend-context.ts` | Conteúdo de ferramenta não vazio e contratos de estado |
| `session/gambiarra-vision-bridge.ts` | Estreitamento dos tipos de mídia e texto |
| `session/runner/llm.ts` | Tratamento de texto nullable |

Na rodada anterior, as suítes `cathorizon-infinite-transcript`, `cathorizon-infinite-compaction`
e `tool-autojb` passaram em **24/24 testes, 171 asserções**, com isolamento e
sem rede. Resultado informado pelo coordenador, não reexecutado pelo auxiliar 5.
Não é inferência remota, build do motor ou aprovação global de tipos.

Rodada anterior preservada, `analysis/release-0.5.0-source-final-tests.json`:
core/contexto **25/25, 182 asserções**; rede util **20/20, 123**; regressões de
rede core **13/13, 171**. Total: **58 testes distintos, 476 asserções**. Os
testes usam isolamento e dependências simuladas; não iniciam produto nem chamam
modelo ou rede reais.
As 33 provas de rede e suas 294 asserções já integram esse total; não somá-las
novamente. A execução de contexto 25/182 também está registrada separadamente em
`analysis/release-0.5.0-context-source-tests.json`, com seus próprios hashes.

Auxiliar 4 congelou `web-models/adapters.ts` e `web-models/manager.ts` no mesmo
componente. O check de escopo terminou sem erros; fixtures **WEB02–WEB05:
4/4, 30 asserções**, conforme reporte do coordenador. Não comprovam serviços web
remotos ou o produto instalado. A origem dos demais diagnósticos de tipos não
foi comprovada; não classificá-los como preexistentes sem comparação específica.

Na rodada anterior de rede, typecheck direcionado alcançou 1.089 arquivos de
core e 13 de util, sem erros. A candidata 2 posterior alcançou **core 1.090 e
util 13**, também sem erros. São entradas e imports selecionados, não typecheck
global. `analysis/release-0.5.0-dependency-resolution.json` passou nas verificações
somente leitura de resolução e identidade das dependências; aquela checagem não
instalou pacotes nem iniciou código do produto.

### Rede candidate-2 e discrepância de horário

`analysis/release-0.5.0-network-source-tests-candidate-2.json` registra
**46 testes distintos, 325 chamadas `expect`, zero falhas**: util 27/142 e
core 19/183. Funções de produção são exercitadas com dependências simuladas,
sem comandos reais WARP/Tor, rede externa ou modelo remoto. A candidata cobre
os gates de `freeFallback` e a exigência de trace Cloudflare na rota WarpProxy,
preservando os guards anteriores. Não somar esses 46 aos 33/294 anteriores ou
ao agregado anterior 58/476 como se fossem novos testes distintos.

O auxiliar 3 confirmou **freeze 15/15 em 2026-12-10 às 15:29:43 UTC**, anterior
ao selo informado às **15:40 UTC**. O campo `recorded_at_utc` do JSON contém
`2026-12-10T00:00:00.0000000Z`, horário incorreto. A conferência efetiva foi
informada pela coordenação às **15:43:52 UTC**. O JSON e seu horário original
foram preservados; `00:00` não deve ser usado para ordenar freeze, selo e build.
As confirmações de horário vêm do reporte da equipe, sem reexecução pelo auxiliar 5.

### Candidato anterior e eventos diagnósticos

O selo candidate4 e o motor `20261210-124234-8e5bc2`, SHA-256
`a2574943d7e75905e7cf193cb3ab7b2dd16625039cb1fea737e542f07b8605a6`, permanecem
anteriores. Seu manifesto, SHA-256
`9884fac6e5c692575791025f376bbeb0f33241fec1ee4c52fdbdf8476f42b40d`, está
identificado em `analysis/release-0.5.0-engine-inputs-candidate-1.json` e no
arquivo `analysis/build-output-history/engine-0.5.0-candidate-1/`.
O relatório de build correspondente é `analysis/release-0.5.0-engine-build-candidate-1.json`.

Após o selo anterior, o sink de eventos seguros em `larpcode-impersonate-fetch`
e o parser JSON do harness foram corrigidos. A revisão de fonte candidate3
requereu novo build; seus resultados não eram rotação física. O motor final e
selo candidate5 incorporam esses bytes e a correção do intervalo vazio de uso.

## Instalação, runtime e testes reais finais

| Relatório em `analysis/` | Resultado | Escopo e limite |
| --- | --- | --- |
| `release-0.5.0-package-preinstall.json` | PASS | Setup/payload exatos, 39 arquivos, inventário/motor e payload embutido verificados; não inclui Source ZIP |
| `release-0.5.0-installation-final.json` | Instalação e reinstalação 100%, 39 arquivos cada | WebView2 real, registro/PATH/atalhos/launchers; 21 arquivos protegidos e DB/WAL intactos antes de abrir o app |
| `release-0.5.0-installed-ui-final.json` | 11/11 | Host/motor/assets exatos, dupla gato/cachorro desenhada, três ciclos Auto JB, Acesso, contador/foco, configurações e sessões preservadas |
| `release-0.5.0-session-runtime-final.json` | 15/15 | SSE local, persistência real e duas sessões distintas; analytics/API/UI com 4.950 tokens após 2,020 s, TTL 15 s, sem force |
| `release-0.5.0-inference-final.json` | 6/6 | `ovhcloud/gpt-oss-20b` explicitamente escolhido no motor final instalado; HTTPS/TLS via WarpProxy, texto igual ao da sessão, 43 bytes em 2,625 s, sem fallback ou ferramenta |
| `release-0.5.0-rotation-final.json` | 10/10 | Rotação automática física, IP e `/64` diferentes, mesmo endpoint/família, WARP `on`, saúde e MASQUE |

A rotação foi acionada por 429 IP-wide de fixture local. A primeira falha foi
preservada e o segundo prompt foi explícito após a rotação verificada. Não é
replay automático nem prova de renovação de quota externa. A resposta desse
ensaio veio da fixture; a inferência remota tem relatório separado.

A inferência real é uma amostra de GPT-OSS 20B, sem garantir latência ou todos os
provedores. Rescue hooks estavam desativados no ensaio; não certifica o fluxo
padrão de resgate. Nenhuma eficácia universal de JB/Infinite é declarada.

Capturas da instalação e evidência completa do perfil pessoal são privadas,
sem exportação. A comparação DB/WAL da instalação ocorre antes da abertura;
atualizações normais de metadados de worktrees podem escrever no banco depois.
Warmup local Whisper não enviou áudio nem valida transcrição. Whisper e
antivírus não foram testados nesta rodada. Não houve prova de novo MSI WARP.

`analysis/release-0.5.0-compiled-visual-review.json` examinou seis capturas do
motor final com fixture local, sem blocker. Persistem achados menores: sufixo
de cache truncado e controles fora do trecho visível da faixa horizontal rolável.
A revisão antiga de dez capturas não fotografava Auto JB; a WebView2 instalada
agora tem prova própria de três ciclos. Não aprova todas as telas ou layouts.

### Falhas e tentativas preservadas

- `release-0.5.0-packaging-attempt-1.json`: `success:false`, setup `cd57…`
  gerado com motor `a257…`, Source ZIP recusado por mudança de
  `analysis/release-0.5.0-release-notes.md` após o selo. Não é setup final.
- `release-0.5.0-session-runtime-initial-attempts.json`: catálogo/identidade,
  cache do navegador e clique/onboarding falharam no harness, sem modelo remoto.
- `release-0.5.0-session-runtime-candidate-6.json`: 14/15 no motor anterior;
  4.950 tokens após 3,061 s não é a medição final de 2,020 s.
- `release-0.5.0-final-initial-attempts.json` e
  `release-0.5.0-inference-final-attempt-1.json`: duas recusas DeepSeek 429 no
  motor final, sem resposta de modelo validada; tentativa UI inicial falhou por
  expressão incompatível com CSP. Permanecem falhas, sem dupla contagem.
- `release-0.5.0-inference-candidate-1.json`: PASS anterior no motor `a257…`;
  não aprova a inferência no motor final. O sucesso final usa o modelo GPT-OSS
  escolhido explicitamente, sem fallback silencioso.

## Preservação das referências

`analysis/release-0.5.0-reference-preservation.json` registra 19 arquivos
conferidos, 18 iguais, nenhum ausente/adicionado e **exit 1**. O verificador
global de originais não passou.

| Referência divergente | Bytes observados | SHA-256 observado |
| --- | ---: | --- |
| `GambiarraInfinite/GambiarraInfinite.exe` | 187.947.462 | `fd5505404a3cd86318c6baecb0c94d008c8bcd24b2f5358e93cfae830bb5c7d7` |

O mesmo hash já aparece em `analysis/release-0.2.0-build.json`, na divergência
externa dessa referência. Isso identifica continuidade da divergência; não
transforma o resultado atual em PASS. A comparação foi somente leitura.

## Baseline preservado

`0.4.0` foi publicada como pré-release e verificada em
`dist/release-0.4.0/publication-verification.json`:

- tag: `v0.4.0`;
- commit: `650bb59d73d71e3ec97f5940689270ef3ac594d8`;
- assets verificados: `21`;
- `release.json` e `SHA256SUMS` remotos comparados byte a byte;
- latest estável na conferência: `v0.2.0`.

Esses resultados são do baseline e não substituem as provas finais da `0.5.0`. Relatórios,
manifestos, hashes, instalação e capturas de `0.4.0` permanecem históricos.

## Fechamento da distribuição pela coordenação

O produto foi aprovado pelo main; setup/payload, instalação e testes têm provas
acima. Depois deste freeze, main finaliza somente a entrega: sincronização de
documentos/evidências com `--delivery-only --compiled-inputs`, Source ZIP,
integridade completa, snapshot, commit/push, tag/upload e conferência remota.
O auxiliar 5 não executa essas operações nem solicita nova autorização.
Os comandos de reconstrução permanecem em `README.md`; não é necessário
recompilar o motor para incorporar apenas estes documentos.

## Equipe e responsabilidades

Os IDs reais da rodada estão em `analysis/release-0.5.0-team.json`. O auxiliar 5
atua nesta área de versão e documentação. O main mantém ferramentas,
integração, testes sintéticos de migração e decisões seriais de build, instalação
e entrega. Cada resultado deve ser registrado somente após ocorrer.

Os cinco auxiliares foram retomados nas mesmas sessões, conforme informado pelo
coordenador. Escopos atuais:

| Auxiliar | Sessão | Escopo |
| --- | --- | --- |
| 1 | `ses_da31068acfferfJg5SEIzBl9o3` | Harness Infinite |
| 2 | `ses_da3104d70ffeXxE43fY7EZykax` | Frontend e revalidação do novo freeze |
| 3 | `ses_da3102fc0ffeUWDObwGa9VdugD` | Rede |
| 4 | `ses_da31015b4ffeI5peuiVK04yc1g` | QA instalada |
| 5 | `ses_da30ff5acffezKuEZdxYklT5Z0` | Documentação e notes atribuídas |

Auxiliar 5 altera somente os documentos atribuídos. Horários de retomada e
duração contínua de trabalho não são inferidos dos IDs. Não há subdelegação.

## Evidências anteriores de escopo preservado

- Migração sintética atual: **12/12**, no hash de sync `9b5f929b…`, conforme
  identidade completa e evidência local acima. O relatório público 12/12 anterior
  e a rodada 11/11 permanecem históricos. As contagens do dry-run anterior
  (4 assets novos, 2.971 entradas web, 1.517 módulos e 22 textos) não representam
  novo inventário após as alterações recentes.
- Rodada anterior de testes isolados: **58 distintos, 476 asserções**; inclui contexto
  25/25/182 e redes 20/20/123 + 13/13/171. Não são testes runtime.
- Web-models do auxiliar 4: check de escopo sem erros; **WEB02–WEB05 4/4,
  30 asserções**; adapters/manager congelados, sem modelo real.
- Frontend anterior: `analysis/release-0.5.0-usage-frontend-canonical.json`, **27/27
  + 25/25**, dez screenshots; sem erros de página/console ou requisições
  externas. Fixture sobre UI fonte e serviços locais, não motor, runtime ou app
  instalado. Relatório privado confirmado por SHA-256; identidade completa abaixo.
- Relatório histórico da UI e rerun misto anterior permanecem preservados; a
  prova atual 56/56 está em `release-0.5.0-usage-empty-range.json`.
- Acesso: 13/13 em fixture API local; não é teste instalado.
- Pets: 7/7 no harness visual do auxiliar 1; não é teste do motor instalado.
- Node syntax check dos bundles: PASS, conforme resultado reportado pelo main.
- ComboStore: leitura somente, commit `086a2b1d31694c4d954d5ac073f549c4083a99a6`;
  corpos comunitários não copiados; autoria/licença não confirmadas.
- Host nativo `0.5.0+local`: 8 unitários, 20 integração, 8 bridge e self-test;
  identidade em `analysis/release-0.5.0-native-build.json`; aquele self-test não
  iniciou motor.
- `0.4.0` idempotência 21/21 é evidência histórica, não aprovação `0.5.0`.
- Referências: **18/19 iguais, exit 1**, divergência externa com hash já
  registrado na `0.2.0`; comparação global sem aprovação.
- Rede anterior: `analysis/release-0.5.0-network-source-tests-candidate-2.json`,
  **46 testes / 325 chamadas `expect`**, util 13/core 1.090 sem erros no typecheck
  direcionado. Freeze 15/15 anterior ao selo; discrepância de horário explicada acima.
- Motor V5 anterior: build `20261210-124234-8e5bc2` e inputs 1.819/2.971;
  não aprova o motor final ou sua instalação.
- Revisão visual anterior informada pelo main: dez capturas, nenhum blocker; menu Auto JB
  não fotografado e texto truncado em 390 px classificado como minor.
- Harness Infinite: self-test/preflight e parser JSON corrigidos; seus ensaios
  finais estão discriminados acima.

## Autorização e estado de entrega

O usuário autorizou a promoção stable/latest e o main aprovou o produto final.
Instalação, runtime, inferência e rotação não estão mais pendentes; conservam os
limites de seus relatórios. Infinite permanece nos nove provedores documentados,
custo elegível, teto de 30/h, cooldown, singleflight e preferências preservadas.
Não publicar IPs, credenciais, capturas privadas ou corpos de sessões.

Ainda faltam resultados da distribuição completa e da publicação: Source ZIP,
integridade final, snapshot, commit/push, tag/upload e hashes remotos. Serão
registrados pelo main em relatórios externos; a publicação depende de
`dist/release-0.5.0/publication-verification.json`. Não há upload confirmado aqui.
O link `https://github.com/Drakksz/CatHorizon/releases/tag/v0.5.0` é preparado,
e a cópia Desktop prevista é `%USERPROFILE%\Desktop\CatHorizon-0.5.0`.
`v0.2.0` era latest na conferência histórica anterior à promoção planejada;
o estado posterior depende de nova conferência.

Notas finais: `analysis/release-0.5.0-release-notes.md`.

## Identidade das evidências atuais

Arquivos somente lidos pelo auxiliar 5. SHA-256 dos bytes locais observados;
o sanitizador pode gerar bytes públicos diferentes.

| Caminho | SHA-256 |
| --- | --- |
| `analysis/release-0.5.0-engine-build.json` | `e4625ed8b44a1d15f0aea6732abcb9b3710902682d8edfefa26e382cc75fe914` |
| `analysis/release-0.5.0-engine-inputs.json` | `da4becccd1f3674e3c4e54c47294c750d4f9cd6829d82ea32885af95271e726b` |
| `analysis/release-0.5.0-source-preinstall-tests.json` | `a67b8e0b401449563db35dafc06fbb08eb42474a85ba8e187e55b36417a3e62c` |
| `analysis/release-0.5.0-usage-empty-range.json` | `5e909b76c7b25c8d795441acb598b2096abfc69c59289cce956e2b1ac1dd37f4` |
| `analysis/release-0.5.0-session-runtime-final.json` | `54b400515f9a340b025687a9297e7b3508b3083d29afb175c8ab89b3d549994f` |
| `analysis/release-0.5.0-rotation-final.json` | `5d850cf478d5f533f10b9e9cdedbd49a7973ec81a38568601101add67696a4a3` |
| `analysis/release-0.5.0-installation-final.json` | `2f0c8847cd3544e05adaa455934076aff18e5764b329aa14b0a7eab0fd1d0115` |
| `analysis/release-0.5.0-installed-ui-final.json` | `9f6e5174daf49f8d80233cce84dda4b1e7ee4fe5f1aba3f465a90bd924ae0aa4` |
| `analysis/release-0.5.0-inference-final.json` | `1dcf2c4e7eeac34edf9f3d568c64b64bc2488d428b7f4f196a4025b73a0944a0` |
| `analysis/release-0.5.0-package-preinstall.json` | `acca4601064e14fc0ec1155fb4eb97695c80653d61caf0ef983ef7228358a67b` |
| `analysis/release-0.5.0-network-source-tests-candidate-2.json` | `5e1ea0f048a044bbebc312e09db1c8ae7a73169b62513632a937318e20d5bc36` |
| `analysis/release-0.5.0-usage-frontend-canonical.json` | `b98e3da848ef9cf0fc9dc61c68e65129ff147281e6d574cfc28e38d72d424da6` |
| `analysis/release-0.5.0-network-source-tests.json` | `b79ea28a58ac51534932d1c8985a386ee8407682f73f3397011bcf4e463b3314` |
| `analysis/release-0.5.0-source-final-tests.json` | `2e68b1749d02aa3831e5987907772d2d395a64ec8fb74585ddbcfc10f1716227` |
| `analysis/release-0.5.0-context-source-tests.json` | `c0c05272207d1741b1001e7ee2cad1c683026cce40af3168abeb20ea72278c19` |
| `analysis/release-0.5.0-dependency-resolution.json` | `b36dfcf37bbcf3ea687890b5e39bb0bc2cb5e36edae874dcad67b651af17fbad` |
| `analysis/release-0.5.0-provenance-qa-tools-tests.json` | `a1478615247772f35130c3e13616fe7f6117703c52bef57eec5af0fbbaac10f5` |

O relatório privado anterior de confirmação da UI tem 34.714 bytes e SHA-256
`bc8e3e8c66258e6925601b28cd3a8d9829bc21b82ffc7261bd62598d1e5a9e0e`.
Seu hash identifica o relatório privado; não é o hash da cópia canônica pública.
Nenhum conteúdo privado foi copiado para estes documentos.

## Freeze documental

Freeze somente documental: `AGENTS.md`, `README.md`, `USO.md`, `ENTREGA.md`,
`analysis/version-0.5.0-validation.md`, `analysis/release-0.5.0-team.json` e
`analysis/release-0.5.0-release-notes.md`. Os resultados de fonte acima têm seus
escopos próprios; este freeze encerra a edição documental do auxiliar 5 com o
produto aprovado pelo main após as provas finais. Source ZIP, integridade completa
e publicação serão finalizados pela coordenação. Nenhum hash do Source ZIP final
é incluído nos documentos que compõem o ZIP. Capturas privadas não são exportadas.

O `check-only` aprovado refere-se ao estado observado pelo main antes desta
atualização documental; não foi reexecutado aqui. Para incorporar estes documentos
depois do build, main usa `--delivery-only --compiled-inputs`, preservando motor,
manifesto e inputs compilados. O auxiliar 5 não reaplica selo nem gera Source ZIP.

## Limites

Presença de código, mudança de versão, catálogo, fixture, health check ou
manifesto não comprova execução funcional, inferência remota, equivalência com
V5, instalação, eficácia de JB ou disponibilidade universal. Não reutilizar
provas de `0.4.0` como aprovação de `0.5.0`.
