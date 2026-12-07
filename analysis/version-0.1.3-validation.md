# Validação do CatHorizon 0.1.3

## Estado da revisão

`0.1.3` é uma correção compatível posterior à `0.1.2` publicada. A revisão final
`20261207-072223-8bf0ed` tem binários identificados, instalação e reinstalação
aprovadas, aplicativo instalado aprovado e contratos locais no mesmo engine.
As evidências de 2026-12-07 incluem as medições de abertura e Xingchi na instalação final,
distintas dos baselines anteriores, além da auditoria dos artefatos e do
antivírus final. A mesma equipe de cinco auxiliares foi mantida, sem subdelegação.
O aceite consolidado está em `analysis/release-0.1.3-acceptance.json`, com
status `product_validation_passed` e as mesmas identidades dos binários finais.

| Item | Estado desta edição |
| --- | --- |
| Host desktop `0.1.3` | Compilado; oito testes unitários, 14 de integração, bridge e self-test aprovados |
| Instalação e reinstalação | Duas execuções reais em 100%, 38 arquivos por execução e Auto JB preservado |
| Atalhos e seleção de saída | Atalhos gráficos sem console e CLI interativa conferidos na instalação; 22 fixtures de seleção aprovadas |
| Instalador e rede | Dez testes unitários e 58 offline aprovados, nos snapshots identificados |
| Contratos no engine final | API 5, gateway 56 e editor 56 aprovados com fixtures locais |
| Abertura | Dois modos medidos na instalação final, n=1 por versão/modo, sem CMD novo ou console visível |
| Microsoft Defender | Tentativa sem remediação falhou; não há resultado de varredura concluída |
| Kaspersky 21.27 | Varredura final concluída: 86 objetos OK, zero detecções/suspeitas/erros, sem remediação; cache ativo |
| Três achados de segurança em fonte | Fechados em fonte, com revisão e fixtures; zero P1 aberto nessa auditoria |
| DEFAULT e contexto Infinite | 21 testes e 150 asserções aprovados; `maxTokens` recebido preservado em DEFAULT |
| Binários e procedência | Engine, host, setup e payload finais identificados; 3.009 entradas e 3.014 inputs requeridos, sem divergências |
| App/UI final | 18/18 verificações e zero erros JavaScript; FreeGG/Carbon e gateway OVH HTTP 200 |
| Preferência Auto JB após a GUI | Valor `enabled=false` restaurado; igualdade dos demais bytes anteriores não certificada |
| GUI do gateway | 23/23 verificações aprovadas, com fixtures locais |
| Auditoria dos artefatos | 38 arquivos, versões PE `0.1.3` e payload incorporado conferidos |
| Capturas | Seis PNGs revistos, sem defeito visual concreto ou chave legível nos pixels examinados |
| Latência Xingchi | Rodada final instalada concluída, n=1 por cliente; ambos `OK` e limite de saída `128000` confirmado |

As provas de instalação, contratos locais, inferência remota e desempenho
têm evidências e alcances próprios, descritos abaixo.

## Aplicativo instalado e interface

`analysis/release-0.1.3-app.json` registra status `passed`, 18 verificações
aprovadas e `page_errors:[]`, no engine `02113937...` e host `073639b7...`.
FreeGG e `agentrouter-gemini/gemini-4-carbon` retornaram HTTP 200 pela interface.
O gateway próprio confirmou OVH HTTP 200 com texto não vazio, chave exclusiva,
catálogo separado e recusa anônima 401. Xingchi foi validado separadamente na
CLI instalada, conforme `analysis/release-0.1.3-xingchi-postfix.json`; não é
uma terceira chamada de provedor dessa execução da GUI.

Passaram Marketplace público com navegação/prévia/instalação, controles de geração
local Auto JB, editor de provedores, bridge e Sobre com a frase original e
sem Discord. O JSONC original permaneceu intacto. A GUI WARP e o proxy
existentes foram reutilizados e confirmaram saúde, sem novo registro WARP.

O exercício de geração do harness ativou temporariamente Auto JB e alternou
os modos manual/auto. O valor anterior comprovado era OFF
(`saved_autojb_before_launch:false`). Conforme
`analysis/release-0.1.3-preference-restoration.json`, o coordenador restaurou
somente `enabled=false`. Os demais campos, incluindo `profile=auto` e
`autoGenerate=true`, ficaram como observados após o teste: não havia snapshot
anterior dos bytes para restaurá-los ou certificar igualdade exata. O resultado
da GUI não comprova preservação integral do arquivo de preferências durante
esse exercício. As duas instalações e as duas aberturas medidas têm provas
próprias de preservação anteriores ao exercício da GUI.

Para execuções futuras, `tools/check_installed_app.py` mantém cópia privada
pré-teste e restaura seus bytes exatos após encerrar os processos dos Jobs
próprios, recusando sobrescrever uma alteração concorrente. A fixture
controlada confirmou restauração exata, campos personalizados e preservação
da alteração concorrente, sem perfil real ou nova GUI. Essa correção do
harness integra os fontes; não alterou engine/host nem exigiu rebuild.

`analysis/release-0.1.3-gateway-ui.json` confirma 23 verificações aprovadas em
perfil isolado: chave mascarada, duas rotações com chave antiga 401/nova 200,
persistência de modelo/porta e controles OFF/ON. As duas chamadas de fixture
foram locais, sem modelo remoto ou erro JavaScript.

As seis capturas atuais em `dist/release-0.1.3` estão identificadas, com hashes
e origem, em `analysis/release-0.1.3-captures.json`: aplicativo, Sobre,
Marketplace, provedores, gateway e instalador.
`analysis/release-0.1.3-visual-review.json` registra revisão dos seis PNGs sem
defeito visual concreto ou chave legível. A marca de gato e a versão foram
conferidas onde visíveis; o painel do gateway é um recorte de fixture com
cobertura opaca da chave. A revisão se limita aos pixels fornecidos e não
substitui os testes funcionais ou a verificação de outras telas e dimensões.

## Correção dos atalhos

Na implementação em `native/installer/src/windows/mod.rs`, os atalhos gráficos
apontam para `wscript.exe //B //NoLogo` com `installer/launch.vbs`. Esse arquivo
inicia `launch.ps1` pelo PowerShell oculto. A chamada `shell.Run(command, 0, True)`
usa estilo de janela `0`, espera a conclusão e devolve o código de saída.
O PowerShell mantém a responsabilidade pelo ciclo de vida do Tor e pelo
tratamento dos erros. Isso corrige o mecanismo que abria um console nos atalhos
gráficos; a fixture real usa um processo substituto, sem abrir o produto.
O relatório de instalação final também confirma os atalhos gráficos sem
console e a CLI interativa, com os scripts instalados iguais aos fontes.

O atalho CLI continua usando `-NoExit -File ... -Cli`, mantendo o terminal
aberto. `native/installer/src/windows/uninstall.ps1` reconhece `launch.ps1` e
`launch.vbs`, normalizando `/` para `\` antes de comparar os argumentos com
os caminhos desta instalação.

`Get-LaunchEgress` aplica a precedência das variáveis `LARPCODE_EGRESS` e
`LARPCODE_FORCE_TOR`, seguida da seleção `egress` e de `forceTor` nas
preferências; o padrão é WARP. Tor só inicia quando habilitado no instalador
e selecionado como saída. Isso evita o bootstrap Tor indevido observado no
baseline com WARP escolhido. O coordenador informou 22 fixtures aprovadas.
`analysis/release-0.1.3-uninstall-shortcut-tests.json` registra quatro fixtures
aprovadas: atalhos antigos e novos reconhecidos, atalhos alheios preservados
e zero arquivos reais removidos. Não houve desinstalação da aplicação do usuário.

As versões de fonte, Cargo, valores padrão de build e dois literais da UI foram
alinhadas pelo coordenador para `0.1.3`, com atualização de procedência.
Alinhamento de fonte não demonstra versão ou funcionamento de um executável novo.

## Host nativo e rede

`analysis/release-0.1.3-native-validation.json` confirma sucesso do host de
2058752 bytes, SHA-256
`073639b7bfae9538598187e21cf54503a967cb34e8a04bb1647095e1fcfa9ffb`.
Passaram oito testes unitários do desktop, 14 de integração, bridge,
formatação e self-test. O relatório não declara paridade da abertura instalada.

O host sobrepõe a verificação integral dos SHA-256 à preparação da rede;
ambas devem concluir antes de iniciar o motor. A saída do PowerShell usa
arquivos temporários, limitados a 64 KiB por fluxo, evitando bloqueio de pipe
ou espera por EOF de descendentes persistentes. O guard exige saúde do proxy
local configurado; WARP continua exigindo modo, conexão, proxy e GUI prontos.

O utilitário `source/packages/util/src/larpcode-warp.ts` passa a reconhecer
`Connected` sem o prefixo `Status update:`. `registrationMissing` exige falha
na consulta e mensagem explícita de registro ausente, distinguindo esse caso
de outras falhas. `ensureConnected` reutiliza o status inicial em vez de
executar uma segunda consulta antes da conexão.

Em `native/installer/src/windows/network.ps1`, `Start-Process -Wait` esperava
também os descendentes do launcher, incluindo o proxy que permanece ativo.
O fluxo agora espera apenas a saída do launcher por `WaitForExit(15000)` e
verifica o serviço pelo health check. A leitura/escrita da resposta tem
`ReadWriteTimeout=1500` ms. Esses limites não são medições do tempo de abertura
do aplicativo nem encerram o serviço persistente.

Evidências complementares:

- `analysis/release-0.1.3-network-offline.json`: 58 testes aprovados, zero falhas,
  no script SHA-256 `288e1e956cf4c370b383abfe23cad0985fcd283a848abdd51a115c464d1e6f64`.
  A auditoria final dos artefatos confirmou esse script no host e no setup;
  o arquivo do payload corresponde ao fonte com BOM UTF-8 acrescentado.
- Dez testes unitários do instalador aprovados. O log
  `%LOCALAPPDATA%/Temp/opencode/cathorizon-013-installer-unit.log` identifica
  `cathorizon-installer v0.1.3`; o relatório nativo confirma a contagem.
- Fixture real do launcher com `wscript.exe` e PowerShell aprovada, com zero
  janelas de console e caminho contendo espaço, apóstrofo e `&`. Essa prova
  exercita o launcher; não significa que o atalho CLI deva ocultar seu terminal.
  Não houve abertura do produto nessa fixture.

Essas fixtures não demonstram instalação nova do WARP. A abertura real da
instalação final tem prova própria; os testes históricos da `0.1.2` conservam
sua identificação.

## Limite de saída e esforço

O baseline Xingchi mostrou `max_output_tokens=128000` no original e `16384`
no CatHorizon `0.1.2`. `applyEffortDirective` agora devolve o `maxTokens`
recebido no tier DEFAULT, antes de aplicar os orçamentos dos modos explícitos.
Os demais orçamentos, as diretivas de esforço e as opções explícitas de reasoning
continuam preservados; JB, Auto JB e ferramentas não foram retirados.

`analysis/release-0.1.3-effort-and-infinite-tests.json` confirma 21 testes,
150 asserções e zero falhas, em perfil isolado e sem modelos reais. O fonte
testado tem SHA-256 `9f72a69520e18e6a5ef718b5d0066e069944f66dc3b38364b83ad60b1df92056`.
Os 18 testes/133 asserções dos guards Infinite, registrados em
`analysis/release-0.1.3-infinite-final-tests.json`, integram a suíte de 21.
São contagens de execuções com cobertura sobreposta, não 39 testes únicos.
O comportamento também foi confirmado no pedido Xingchi da instalação final
em `analysis/release-0.1.3-xingchi-postfix.json`. A variação de latência não
foi atribuída causalmente à correção.

## Auditoria de segurança

A tentativa do Microsoft Defender com `DisableRemediation` falhou com
`0x80004005`. O estado informado foi `AMServiceEnabled=false`,
`AntivirusEnabled=false` e proteção em tempo real desativada. Isso limita essa
tentativa de análise; não permite concluir que o computador está sem antivírus.

`analysis/release-0.1.3-antivirus-baseline.json` registra a varredura `SCAN`
concluída com Kaspersky `21.27`, também registrado no Windows Security Center.
O baseline cobre a instalação `0.1.2` e o workspace antes do build final da
`0.1.3`, com exit `0` informado pelo coordenador. O relatório foi lido em
`%LOCALAPPDATA%/Temp/opencode/cathorizon-013-kaspersky-baseline.txt`; o console
está em `%LOCALAPPDATA%/Temp/opencode/cathorizon-013-kaspersky-baseline-console.txt`.
O escopo registrado inclui recursivamente `%LOCALAPPDATA%/Programs/CatHorizon`
e a pasta `Nova pasta (6)` da Área de Trabalho.

| Campo do relatório | Resultado |
| --- | --- |
| Objetos processados / OK | 168940 / 168940 |
| Detecções / suspeitas | 0 / 0 |
| Ignorados / erros | 0 / 0 |
| Protegidos por senha / corrompidos | 0 / 0 |
| Ação em detecção | `Report only` |
| Tentar desinfetar / excluir / excluir contêiner | `No` / `No` / `No` |
| Examinar arquivos compactados | `No` |

O relatório registra início em `2026-12-07 06:47:11` e término em
`2026-12-07 06:53:19`. O console informa bases em `2026-12-07 07:36:00 (full)`;
os horários são transcritos sem normalização de fuso ou reconciliação entre
os registros. O console também avisou que a opção de ação `/i0` foi ignorada
no modo não interativo. A conclusão sobre remediação se baseia nas configurações
efetivas do relatório: `Report only` e tentativas de desinfetar/excluir `No`.

Não houve detecções nos objetos processados nessa fotografia. Os ZIPs não
foram examinados por dentro, e o binário final ainda não existia nessa
varredura. O baseline conserva esse alcance, distinto da prova final seguinte.

`analysis/release-0.1.3-antivirus-final.json` registra Kaspersky 21.27 concluído,
exit `0`, nos arquivos instalados `0.1.3`, payload final descompactado e setup.
Foram 86 objetos processados/OK, zero detecções, suspeitas, ignorados,
corrompidos ou erros. Engine, host e setup mantiveram seus hashes finais.
O modo efetivo foi `Report only`, sem remediação, desinfecção ou exclusão.
A opção de ação foi ignorada no modo não interativo; o relatório efetivo
confirma a ausência de remediação.

iChecker e iSwift estavam ativos: não foi uma releitura forçada de cada byte.
Arquivos compactados não foram abertos; o payload descompactado foi incluído
separadamente. Nenhuma das varreduras garante ausência de malware. Esta etapa
documental não executou scanners nem alterou as configurações de proteção.

`analysis/release-0.1.3-source-security-review.json` registra as correções
revistas e suas evidências. Os três achados estão fechados em fonte, com
zero P1 aberto nessa auditoria delimitada. O fechamento de `SRC-SEC-003`
inclui o congelamento confirmado pelo coordenador.

| ID / prioridade original | Correção revista | Evidência aprovada |
| --- | --- | --- |
| `SRC-SEC-001` / P1 | Falhas Tor propagadas, sem repetição direta nos três caminhos identificados; rotas fora da seleção preservadas | 34 casos Tor |
| `SRC-SEC-002` / P2 | Diagnósticos de proxy/SOCKS/curl limitados a metadados, sem valores sensíveis de cabeçalhos ou corpos | 35 casos de logs; nove testes curl e 203 asserções |
| `SRC-SEC-003` / P2 | Remoção restrita à entrada do inventário, com limites de caminho, recusa de links/junctions e retorno real de sucesso/falha | 16 testes e 138 asserções |

As contagens e hashes constam em
`analysis/release-0.1.3-transport-source-tests.json` e
`analysis/release-0.1.3-security-source-tests.json`. As fixtures não usaram rede
ou perfis reais. A correção dos logs preserva URL, cabeçalhos, corpo e streaming
no transporte; restringe somente os diagnósticos revistos. Skills externas
legítimas continuam suportadas, com uma entrada removida por operação.
O fechamento não mede IP de saída, não elimina comprovadamente toda corrida
de filesystem e não certifica dependências, binários ou ausência de malware.

## Abertura e desempenho

`analysis/release-0.1.3-startup-comparison.json` compara duas aberturas
sequenciais da instalação final com o baseline da `0.1.2`, em
`analysis/release-0.1.3-startup-baseline.json`. O host `073639b7...` e o engine
`02113937...` conferem nos dois modos finais:

| Versão | Caminho | Janela visível, incluindo splash (s) | API pronta observada (s) | Primeiro root da interface (s) |
| --- | --- | ---: | ---: | ---: |
| `0.1.2` | Executável direto | 0,2462 | 8,4857 | 9,2057 |
| `0.1.3` | Executável direto | 0,2878 | 5,2177 | 5,8304 |
| `0.1.2` | Wrapper do atalho gráfico | 8,1322 | 14,4116 | 15,1418 |
| `0.1.3` | Wrapper do atalho gráfico | 0,6812 | 5,1102 | 5,0720 |

Nesta amostra, API e primeiro root foram observados antes na `0.1.3` nos dois
modos. A janela direta teve pequena diferença para mais. API e root são
observações independentes, amostradas em intervalos nominais de 200 ms; o root
antes da observação de API no atalho não estabelece a ordem real dos eventos.
Root não vazio não comprova interatividade nem comparação visual de pixels.

Com WARP selecionado, a rodada final não iniciou Tor. Foram observados zero
CMD novos e zero consoles visíveis; no wrapper, apareceu apenas uma
`ConsoleWindowClass` invisível do PowerShell. Os quatro CMD anteriores, o
proxy e o WARP permaneceram preservados, assim como JSONC, preferências e
variáveis nomeadas. Ausência significa ausência nas amostras: eventos muito
breves podem escapar. O wrapper usou os dados efetivos do atalho, sem clique
pelo Explorer.

É n=1 por versão/modo, com perfil e caches existentes, sem medir primeiro boot
ou disco frio. O baseline teve scanner paralelo; seu custo não foi isolado.
Na rodada final, processos residentes do antivírus continuaram presentes.
As diferenças observadas não garantem desempenho futuro nem isolam cada
correção. Os tempos de abertura não são TTFT ou inferência.

`analysis/release-0.1.3-xingchi-postfix.json` mede `xingchi/gpt-6.1-sol` na
CLI final instalada, engine `02113937...`, contra o original `2.4.5`.
O baseline anterior permanece em `analysis/release-0.1.3-xingchi-baseline.json`.
Valores abaixo arredondados a três casas:

| Rodada | Cliente | Total CLI (s) | Envio ao observador local até primeiro delta SSE de texto (s) |
| --- | --- | ---: | ---: |
| Baseline | Original `2.4.5` | 4,422 | 2,201 |
| Baseline | CatHorizon `0.1.2` | 9,857 | 8,107 |
| Final | Original `2.4.5` | 2,630 | 1,484 |
| Final | CatHorizon `0.1.3` | 3,169 | 2,048 |

Uma inferência por cliente em cada rodada, ambas HTTP 200, exit `0` e `OK`
exato na rodada final. O pedido instalado confirmou `max_output_tokens=128000`
nos dois clientes; a `0.1.2` enviava `16384`. Modelo, prompt, protocolo
Responses, streaming e configuração de reasoning foram preservados.
Instruções, ferramentas, alguns cabeçalhos e identidades de sessão diferem;
JB, Auto JB e ferramentas continuam disponíveis.

O original foi mais rápido que o CatHorizon na rodada final. Ambos retornaram
cache positivo, enquanto o baseline retornou zero; também houve variação nos
tokens de reasoning gerados, apesar da configuração igual. Com n=1 sequencial,
as diferenças não demonstram paridade nem provam causalidade do ajuste do
limite. Os quase 20 segundos relatados não foram reproduzidos. O delta SSE
foi observado na saída do proxy `8787`: não é TTFT upstream; buffering,
retentativas e roteamento internos não foram medidos. O evento de texto da
CLI continua representando texto concluído.

`analysis/provider-latency-comparison.json` pertence à `0.1.2`: uma amostra por
cliente/modelo, incluindo startup da CLI e perfil frio. Não mede a abertura
gráfica da `0.1.3`; seu primeiro evento de texto também não mede TTFT real do
provedor. Nenhum dado desse comparativo foi usado como aprovação de desempenho
da nova entrega.

## Artefatos finais e instalação

Referências da entrega: `dist/release-0.1.3`, release `v0.1.3`, captura
`CatHorizon-0.1.3.png` e destino `%USERPROFILE%\Desktop\CatHorizon-0.1.3`.
Referência canônica: `analysis/release-0.1.3-build.json`, versão `0.1.3`, revisão
`20261207-072223-8bf0ed`.

| Artefato | Bytes | SHA-256 |
| --- | ---: | --- |
| Engine `opencode.exe` | 288380416 | `02113937eb7b5033782a27354ae8a4807504c535d8e64a5d7b515800cb625cbc` |
| Host `dist/native/CatHorizon.exe` | 2058752 | `073639b7bfae9538598187e21cf54503a967cb34e8a04bb1647095e1fcfa9ffb` |
| `dist/release-0.1.3/CatHorizon-Setup.exe` | 347003392 | `e61baff583818e9aa35910c815bac76f4218981b048b6d9297ecfd27227222b3` |
| `dist/release-0.1.3/CatHorizon-Payload.zip` | 345205060 | `8863d93f88c0373fe6f2b1fe7c92ebb1610fea8d6d15c548546e5d6773e4a2a8` |

O engine fica em
`source/.cathorizon-build/20261207-072223-8bf0ed/cli/cli-windows-x64/bin/`.
`analysis/release-0.1.3-provenance.json` conferiu 3.009 entradas inventariadas e
registra 3.014 inputs requeridos, sem divergências, no mesmo SHA-256 do engine.
`release.json` e `SHA256SUMS` identificam os artefatos da entrega.
`analysis/release-0.1.3-artifact-review.json` aprovou a auditoria estática:
tamanhos/hashes finais, 38 arquivos do payload e da árvore descompactada,
manifesto do engine, versões PE `0.1.3.0`, correspondência dos scripts e bytes
exatos do payload incorporados no setup. Esse relatório não executou produto
ou instalação e não inclui verificação do ZIP de fontes.
O candidato CLI anterior à correção de DEFAULT não identifica a entrega final
e não foi usado como prova de desempenho após o patch.

`analysis/release-0.1.3-installation.json` confirma instalação e reinstalação
reais com o setup identificado acima, ambas em 100%, com 38 arquivos conferidos
em cada execução. Registro de desinstalação, PATH e atalhos passaram; os
atalhos gráficos sem console e a CLI interativa foram conferidos. Os scripts
PowerShell/VBS instalados correspondem aos fontes. Os bytes das preferências
Auto JB foram preservados na instalação e na reinstalação, antes do exercício
da GUI. Título e marca:
`CatHorizon 0.1.3`; cabeçalho: `Instalar.`. Esse teste não fez pedidos a modelos.

As dependências de runtime vieram do payload verificado da `0.1.2`, preservado
após a limpeza de caches e do package extraído. O engine e os hosts da nova
entrega têm identificação própria; a origem dos helpers não renomeia provas
ou binários anteriores como `0.1.3`.

## Contratos locais no engine final

Os três relatórios identificam o engine `02113937...` da revisão final:

- `analysis/release-0.1.3-contracts.json`: cinco contratos da API, com readiness
  autenticado/PID próprio, recusa anônima, assets compilados, geração local Auto
  JB com persistência/validação e autorização por cookie de pareamento.
- `analysis/release-0.1.3-gateway.json`: 56 contratos do servidor próprio,
  incluindo autenticação, catálogo separado, JSON/SSE, ferramentas, troca de
  chave e erros 404 anteriores ao streaming, com dez chamadas de fixture.
- `analysis/release-0.1.3-editor-contracts.json`: 56 contratos e seis rodadas de
  edição com geração local. Chaves, modelos e opções foram conferidos;
  restauração preservou as quatro contas anteriores e o JSONC original.

Essas verificações usaram perfis isolados e fixtures locais, sem credenciais
reais ou chamadas a provedores externos. Não são testes da GUI nem medições
de desempenho. A abertura e o Xingchi instalado têm relatórios próprios
descritos acima, assim como a GUI e as chamadas reais FreeGG/Carbon/OVH.

## Participação dos cinco auxiliares

| Papel na entrega | Resultado registrado |
| --- | --- |
| Auditoria de fonte, skills e evidências | Três achados encerrados; 16 testes/138 asserções de skills, auditoria dos artefatos e revisão de seis PNGs |
| Host, instalador e diagnóstico curl | Host validado, atalhos gráficos/CLI preservados e nove testes/203 asserções dos diagnósticos curl |
| Transporte, rede e contexto | Fixtures Tor/logs/seleção aprovadas; guards Infinite e DEFAULT na suíte de 21 testes/150 asserções |
| Diagnóstico instalado | Duas aberturas e um par Xingchi medidos no pacote final, com n=1 e processos anteriores preservados |
| Documentação da entrega | Seis documentos alinhados às evidências `0.1.3`, mantendo o histórico `0.1.2` |

Os testes e medições são atribuídos aos responsáveis nos relatórios; não
houve subdelegação. Os resultados da instalação, app e scanners executados
pelo coordenador têm as evidências próprias citadas nesta validação.

Compilações e testes focados passaram nos escopos registrados. A checagem
global de tipos não foi executada nesta entrega; não há uma nova conclusão
sobre a contagem de erros de dependências da `0.1.2`.

## Histórico e limites

`analysis/version-0.1.2-validation.md` permanece intacto. A entrega publicada
`0.1.2` usa a revisão `20261206-211549-0e54ea` e o motor SHA-256
`21ee4539c30a141936c7793d59984a9b27ff80e093e40ca86ffc97e1819b75a0`.
Seus 18 checks do aplicativo, instalação/reinstalação e demais aprovações
continuam vinculados àquela versão. O limite histórico de GPT/DeepSeek do
AgentRouter é `400 content-blocked` upstream, não uma nova medição da `0.1.3`.

Esta etapa alterou somente os seis documentos do escopo. Não executou testes,
builds, instalação, inferência ou upload. Protocolos, streaming, reasoning/effort,
contas, preferências, JSONC original e compactação normal/autocompactação global
continuam sendo contratos de preservação. Cada aprovação tem o alcance
específico descrito em seu relatório.
