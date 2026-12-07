# CatHorizon 0.1.3 — entrega

A entrega Windows x64 `0.1.3` corrige a abertura pelos atalhos gráficos sem
console, preservando o terminal da CLI e o ciclo de vida do Tor. O desinstalador
reconhece os atalhos antigos e os novos. A inicialização corrige o reconhecimento
do estado WARP, evita uma consulta de status duplicada e espera somente o
launcher do proxy, sem aguardar seu serviço persistente.
A seleção WARP evita o bootstrap de Tor habilitado apenas pelo instalador.
O host prepara a rede em paralelo à verificação integral de integridade,
concluindo ambas antes de iniciar o motor.

Os três achados da auditoria de fonte foram corrigidos e fechados: repetição
direta após falha Tor, dados sensíveis em diagnósticos e remoção arbitrária de
skills. Não há P1 aberto nessa auditoria delimitada. O modo DEFAULT também
preserva o `maxTokens` recebido, mantendo as escolhas explícitas de esforço.

Os binários finais usam a revisão `20261207-072223-8bf0ed`, identificada em
`analysis/release-0.1.3-build.json`. Instalação e reinstalação passaram em 100%,
com 38 arquivos por execução, atalhos gráficos sem console, CLI interativa e
bytes das preferências Auto JB preservados. Nesse motor passaram cinco
contratos da API, 56 do gateway e 56 do editor, com geração por fixtures locais.
A procedência conferiu 3.009 entradas e 3.014 inputs requeridos, sem divergências.
As provas de fonte incluem rede, segurança e esforço; os 18 testes dos guards
Infinite integram a suíte de 21, sem soma como testes únicos.
O app instalado passou em 18 verificações, sem erros JavaScript, com FreeGG e
Gemini Carbon HTTP 200 na interface e gateway próprio OVH HTTP 200, catálogo
separado e recusa anônima 401. Xingchi tem prova independente pela CLI instalada;
a GUI do gateway passou em 23 verificações.
Os comparativos da instalação final registraram abertura menor nesta amostra,
sem Tor indevido, CMD novo ou console visível, e confirmaram o limite de saída
corrigido no Xingchi. São medições n=1, com cache e condições de execução
distintos do baseline; não demonstram paridade nem isolam a causa da variação.
A auditoria dos artefatos conferiu os 38 arquivos do payload, versões PE e
bytes incorporados no setup. Kaspersky concluiu a varredura final sem detecções
nos objetos processados, com os limites de cache e arquivos compactados
descritos na validação técnica. O baseline anterior permanece separado.
Resultados, medições, escopos e limites ficam em
`analysis/version-0.1.3-validation.md`.

A release `v0.1.3` usa os artefatos de `dist/release-0.1.3`, com hashes em
`release.json` e `SHA256SUMS`. O destino de entrega é
`%USERPROFILE%\Desktop\CatHorizon-0.1.3`.

`0.1.2` é uma entrega publicada, com provas próprias em
`analysis/version-0.1.2-validation.md`. Seus hashes e resultados permanecem
históricos, sem renomeação ou atribuição automática à `0.1.3`.
Os arquivos originais permanecem como referências de análise.

`0.1.0` inicia a numeração própria do CatHorizon. `5.0.0` permanece como versão
da referência de origem e nos relatórios históricos; as licenças e atribuições
existentes continuam preservadas.
A versão `0.1.3` identifica as correções compatíveis posteriores à `0.1.2`.
Os resultados anteriores conservam seus nomes, versões e hashes históricos.
Cada nova entrega exige incremento de versão e atualização do `AGENTS.md`.

A marca atual usa um gato próprio de óculos pixelados, preservando a composição
monocromática e o losango. A troca cobre ícones PE/Tao, splash, wizard, logos,
favicons e a variante vermelha do Auto JB. Arte vetorial e derivados estão em
`assets/`, sob licença MIT; referências antigas permanecem somente na análise
local. Os hashes de cada revisão ficam em `release.json` e `SHA256SUMS`.

## Arquivos

- `CatHorizon-Setup.exe`: instalador com o payload real embutido;
- `CatHorizon-Payload.zip`: aplicativo, CLI, modelo Whisper e helpers;
- `CatHorizon-Source.zip`: base pública modificada, textos V5 integrados,
  interface em JavaScript, hosts Rust e ferramentas de reprodução;
- `release.json`, `SHA256SUMS` e `integrity-verification.json`: identificação
  e conferência de integridade dos artefatos.
- `CatHorizon-0.1.3.png`: captura da release `v0.1.3`.

O guia `USO.md` explica instalação, execução sem instalação, opções de rede,
perfil compartilhado e pré-requisitos.

Ao instalar, Auto JB inicia em ON/auto somente em perfis novos; configurações
existentes são preservadas. A opção de rede marcada instala WARP quando
ausente usando o componente oficial assinado, ou reutiliza a instalação existente.
O fluxo abre a GUI Cloudflare se estiver fechada e só confirma sucesso após
verificar `Connected`, proxy pronto e GUI em execução. A abertura direta do
aplicativo também assegura a GUI no fluxo WARP selecionado, antes de iniciar o
motor. As opções salvas, Tor e controles de inicialização automática permanecem
respeitados. O UAC normal do Windows é mantido.

## Reconstrução e recursos

Na reconstrução que originou a `0.1.2`, foram integrados 76 módulos e 2.878 assets da interface V5. Auto JB,
perfis, presets, Auto WARP/Tor, imagem, Whisper, marketplace, gateway local,
exportação, extensões e os demais módulos recuperados foram preservados.
O inventário em `analysis/v5-features.json` vincula cada família às fontes e
aos consumidores observados; presença de código não equivale a teste de
todos os caminhos ou de serviços externos.

O splash e a interface do instalador derivam dos templates recuperados,
preservando layout, estilos, animações e ícones. A janela do instalador usa
880 × 610 unidades lógicas. Os hosts Windows são implementações independentes
em Rust/Tao/Wry/WebView2. Na validação histórica da `0.1.2`, o host confirmou
versão e self-test; GUI e setup confirmaram aquela mesma versão. O título e a
marca do instalador acompanham a versão do payload por `%PACKAGE_VERSION%`.

A base pública isolada não correspondia ao V5: faltavam módulos de voz local,
imagem, Auto JB e outras integrações. A versão final usa as diferenças
recuperadas dos sourcemaps e os assets web V5, com hashes de procedência.
A árvore TSX original da interface não foi recuperada; o JavaScript gerado
foi preservado em formato legível e integrado ao build reproduzível.

## Contratos preservados do servidor de APIs

O **Servidor de APIs CatHorizon** tem controle em **Configurações >
Provedores**, endereço padrão `http://127.0.0.1:4199/v1`, chave exclusiva gerada
com prefixo `cathorizon-` e modelo independente do composer. Infinite preserva
exatamente os nove provedores originais listados em `USO.md`; o rótulo exige
custo zero ou ausente. O grupo não se estende a Ollama ou outros pagos.
Xingchi, FreeGG, AgentRouter/Gemini e novos personalizados usam contas e
configurações normais, sem rotinas ou rótulos Infinite. O servidor mantém
catálogo próprio de modelos de texto disponíveis, incluindo Ollama e novos
personalizados normais quando disponíveis, preservando preferências e contas.
O catálogo exclui Xingchi, FreeGG, AgentRouter/Gemini, aliases do proxy local na
porta `8787` e destinos que apontem ao próprio servidor. A aceitação de chat
não atribui Infinite. Os provedores existentes, o editor e o JB geral permanecem disponíveis.

Para Xingchi, FreeGG e AgentRouter/Gemini, a validação inclui latência até o
primeiro texto e tempo total, preservando protocolo, streaming e opções de
reasoning/effort. O requisito é não forçar otimização Infinite, fallback privado
ou retentativas extras, nem reduzir esforço para aparentar velocidade.
Compactação normal e autocompactação global são preservadas conforme a configuração.
Os testes dos guards de contexto e os limites de tipagem da `0.1.2` continuam
registrados em `analysis/version-0.1.2-validation.md`, com seus próprios fontes
e hashes. Eles não validam automaticamente as alterações da `0.1.3`.
Histórico normal preservado pode produzir requisições maiores em sessões
longas; esse efeito é esperado fora das otimizações Infinite.
O comparativo histórico da `0.1.2` está em
`analysis/provider-latency-comparison.json`, com n=1 por cliente/modelo. Não
mede a abertura da `0.1.3` nem garante paridade de velocidade.

O contrato de entrada inclui `/v1/models` e `/v1/chat/completions` com JSON, SSE
e ferramentas, autenticados por Bearer próprio; `/health` é público. Modelos
excluídos ou desconhecidos retornam 404 antes de SSE. `/v1/responses` não é uma
entrada suportada e retorna 404. Protocolos nativos, hooks HTTP canônicos,
permissões e configurações privadas dos provedores continuam preservados.

No histórico da `0.1.2`, revisão `20261206-205141-6a5793`, o gateway passou na chamada real:
`ovhcloud/DeepSeek-V4.1-Flash-1017` retornou HTTP 200 e `OK` exato, com catálogo
separado e JSONC original preservado, sem chamadas a Xingchi, FreeGG ou
AgentRouter. Evidência: `analysis/final-0.1.2-gateway-live/result.json`.
Esse OVH é a escolha recomendada no **Modelo padrão** do servidor,
preservando a seleção do chat.

Os testes históricos da `0.1.2` registram 20 casos únicos de separação, oito settings e uma
regressão de espaços em branco, acumulados por revisão, conforme
`analysis/gateway-model-separation-tests.json` e
`analysis/gateway-settings-tests.json`. Não houve reexecução completa dos 20
casos na última revisão daquela fase. Essa evidência e a paridade do TSX
alternativo com a UI incorporada pertencem à `0.1.2`.
A prova OVH não garante disponibilidade das outras origens do catálogo, uso
remoto ilimitado ou ausência de falhas upstream.

## Histórico: entrega publicada 0.1.2

Os resultados abaixo identificam a `0.1.2`, revisão `20261206-211549-0e54ea`,
motor SHA-256 `21ee4539c30a141936c7793d59984a9b27ff80e093e40ca86ffc97e1819b75a0`.

`analysis/release-0.1.2-app.json` registra 18 checks aprovados, sem composição
de execuções: três chamadas reais Xingchi/FreeGG/Gemini Carbon HTTP 200 e uma
do gateway próprio OVH HTTP 200, com chave exclusiva, catálogo separado e
recusa anônima 401. Auto JB, configurações e JSONC original foram preservados.
O relatório anterior à abertura registra nenhuma GUI WARP; o app iniciou uma
nova GUI, PID `42476`, `reused:false`, `running:true`, com conexão/proxy prontos.

No mesmo SHA, `release-0.1.2-contracts.json` passou em sete contratos gerais,
`release-0.1.2-session.json` em seis da sessão Auto JB,
`release-0.1.2-gateway.json` em 56 do servidor e
`release-0.1.2-gateway-ui.json` em 23 verificações da GUI. O editor confirmou
seis trocas em `release-0.1.2-editor.json`. Essas provas usam fixtures locais;
os três chats reais e o comparativo têm seus próprios relatórios.

`analysis/release-0.1.2-installation.json` confirma as duas execuções em 100%,
com 38 arquivos conferidos e o mesmo SHA-256 do setup final. A procedência
daquela entrega registra 3.008 entradas conferidas e 3.013 inputs requeridos,
sem divergências. Resultados e hashes completos ficam em
`analysis/version-0.1.2-validation.md`.

## Histórico: snapshot intermediário 0.1.2 com gateway

`analysis/final-0.1.2-chat-gateway.json` confirma três respostas `OK` exatas
em Xingchi, FreeGG e Gemini Carbon. `analysis/final-0.1.2-contracts-gateway.json`
confirma sete contratos gerais da API; ambos identificam o motor anterior e o
JSONC original preservado. O smoke geral não fez inferência remota.

`analysis/final-0.1.2-provenance-gateway.json` conferiu 3.007 entradas
inventariadas sem divergências e registra 3.012 inputs requeridos. O relatório
canônico `analysis/final-0.1.2-build-gateway.json` identifica motor, host,
setup e payload aprovados. As duas instalações reais passaram com esse mesmo
setup em 100%, conferindo 38 arquivos em cada execução, título e marca
`CatHorizon 0.1.2` e cabeçalho `Instalar.`, conforme
`analysis/final-0.1.2-installation-gateway.json`.

`analysis/final-0.1.2-gateway.json` confirma 56 contratos HTTP do servidor,
incluindo JSON/SSE, ferramentas, autenticação, reset da chave e erros 404 antes
de SSE. A GUI passou em 23 verificações em
`analysis/final-0.1.2-gateway-ui.json`; o editor passou em cinco verificações
e seis trocas de chave/modelo em `analysis/final-0.1.2-editor-gateway.json`.
Essas provas usam fixtures locais, sem inferência remota.

`analysis/final-0.1.2-installed-gateway-02/result.json` confirma 14 verificações
aprovadas no motor identificado, com gateway em execução, catálogo separado,
chave própria configurada, recusa anônima 401 e OVH HTTP 200 com texto não vazio.
Importação, JSONC original e WARP foram preservados nessa prova.

O agregado aprovado `analysis/final-0.1.2-app-gateway.json` usa duas execuções
com os mesmos host e motor. `analysis/final-0.1.2-app-gateway-02/result.json` mantém status geral de falha
por HTTP 500 no gateway, embora registre 16 checks e três chamadas de provedor
HTTP 200 aprovados. O reteste dirigido posterior não reescreve esse resultado.
O agregado reúne os resultados sem apresentar uma execução única integralmente
aprovada. Essa aprovação identifica somente o snapshot intermediário; a
entrega publicada `0.1.2` teve a execução própria descrita acima, mantendo
os limites upstream registrados.

## Histórico: revisão 0.1.2 anterior ao gateway

O motor `0.1.2`, revisão `20261206-202157-536d38`, passou em três chats reais
com `OK` exato: `xingchi/gpt-6.1-sol`, `freegg/gpt-6.1-sol` e
`agentrouter-gemini/gemini-4-carbon`, conforme `analysis/final-0.1.2-chat.json`.
GPT e DeepSeek do AgentRouter mantêm o resultado upstream `400 content-blocked`;
isso não foi convertido em sucesso ou garantia de compatibilidade universal.

O backend `0.1.2` passou em 56 contratos HTTP do editor, com seis trocas de
chave/modelo, credenciais efetivas, protocolos, recarga e restauração de quatro
contas existentes, conforme `analysis/final-0.1.2-editor-contracts.json`. Os sete
contratos gerais da API também passaram em `analysis/final-0.1.2-contracts.json`.
Esses testes usaram fixtures/templates locais e não fizeram inferência remota.
O host confirmou versão `0.1.2` e self-test. Rede passou em 58 casos offline e
seis fixtures adicionais, conforme `analysis/version-0.1.2-network.json`.

A GUI `0.1.2` passou em cinco verificações e seis trocas de chave/modelo com
chamadas SSE locais, conforme `analysis/final-0.1.2-editor-ui.json`. O app
instalado passou em 17 verificações e três chamadas reais HTTP 200 para Xingchi,
FreeGG e Gemini Carbon, preservando o JSONC original, conforme
`analysis/final-0.1.2-app/result.json`.

Instalação e reinstalação chegaram a 100%, com 38 arquivos, registro, PATH e
atalhos conferidos nas duas execuções. As preferências existentes foram
preservadas, conforme `analysis/final-0.1.2-installation.json`.

O editor salva overrides no perfil CatHorizon com precedência sobre a importação
automática e sincroniza chaves literais com uma credencial própria. Restaurar
remove somente essa credencial e recupera a seleção anterior. O JSONC original,
suas referências relativas, APIs por modelo, timeouts, cabeçalhos, reasoning e
permissões devem permanecer preservados.

Antes de abrir diretamente o app, não havia GUI WARP em execução, conforme
`analysis/version-0.1.2-warp-before.json`. O relatório do app confirmou uma nova
GUI, PID `35648`, `reused:false`, `running:true`, conexão e proxy prontos. WARP
já estava instalado; não foi executado um MSI novo. Os casos de instalação
ausente continuam cobertos pelos testes offline.

Essas evidências anteriores permanecem históricas.

## Verificações históricas preservadas

Os resultados da versão anterior `0.1.1` estão em
`analysis/version-0.1.1-validation.md`. A abertura direta do aplicativo partiu
do WARP desconectado e confirmou reconexão, proxy SOCKS5 e início do cliente
Cloudflare. O editor gerou e ativou um perfil local por clique, salvou a opção
de geração e voltou ao modo Auto. Esses testes da geração local não enviaram
prompts a modelos remotos. Testes separados de conexão confirmaram texto real
em Xingchi e FreeGG. A geração local usa templates e não implica eficácia de 100%.

Os resultados anteriores da versão `0.1.0` estão em
`analysis/version-0.1.0-validation.md`. Incluem a versão da CLI e da API, remoção
dos dois botões do rodapé, instalação e abertura reais. O instalador tem 11
regressões aprovadas e clippy sem avisos, incluindo pasta aberta e restauração
após falha por arquivo bloqueado. O `AGENTS.md` acompanha o repositório e o ZIP
de fontes. Os resultados V5 abaixo são históricos e mantêm suas revisões.

- Motor integrado: 120 testes aprovados e dois ignorados nas suítes
  selecionadas; CLI final com `--version` e `--help` aprovados.
- API do motor final: PID/versão corretos, autenticação, recusa anônima,
  módulos JavaScript e pareamento com cookie novo aprovados em processo
  isolado; árvore de processo encerrada.
- Pacote real: 37 arquivos declarados; host verificou os 23 arquivos do
  motor e o launcher `cathorizon` retornou `v5.0.0` na revisão anterior.
- Integridade: hashes dos três artefatos, inventários dos ZIPs e bytes exatos
  do payload embutidos no setup conferidos.
- Whisper: transcrição de fala SAPI sintética em português aprovada, em
  3,908 segundos, com as 16 dependências/modelo conferidos; sem microfone.
- STT integrado: a rota real do motor retornou HTTP 200 e a frase esperada
  em 0,468 segundos, após warmup de 1,772 segundos. Os processos e listeners
  criados pelo teste foram encerrados.
- Janela real do aplicativo: Home, composer com Auto JB, Preferências,
  Image Studio e Extensões renderizados na WebView2, com API/PID/versão
  conferidos e sem assets ausentes na tentativa aprovada. Capturas e limites
  estão em `analysis/native-ui-validation.md`.
- Fechamento normal: `WM_CLOSE` na janela Tao correta encerrou o app com
  exit 0 em aproximadamente 68 ms; filhos e listeners terminaram em 0,48 s,
  sem terminar o job à força. A seleção da janela no harness foi corrigida.
- Instalador automático: 42 testes WARP offline, nove testes Rust e clippy
  aprovados. Casos incluem instalação existente, MSI ausente, falhas,
  preservação de registro e inicialização exclusiva do Auto JB em perfil novo.
  As dependências externas desses testes foram simuladas.
- Compatibilidade com WARP 2026.1: o parser aceita o prefixo real `(user set)`
  das configurações. As 45 regressões offline atualizadas passaram.
- Revisão com gato: instalação e reinstalação reais chegaram a 100%; arquivos,
  atalhos, PATH e registro conferidos. Auto JB iniciou ON/auto no perfil novo e
  permaneceu intacto na reinstalação. WARP existente reutilizado e conectado.
- Wizard real corrigido: 12 verificações aprovadas; documento e PNG 880×610,
  três opções ON, logos e mensagens conferidos sem executar instalação.
- WARP real: a instalação existente foi conectada em modo proxy na porta
  40000. Status `Connected`, HTTP 200 e `warp=on` confirmados no trace oficial.
  O cliente permaneceu conectado; o registro existente foi preservado.
- Auto JB V5: 23 testes locais aprovados nos hooks reais de contexto,
  geração e compactação, ON/OFF, presets e persistência entre processos.
  O relatório distingue esses testes de qualquer eficácia sobre modelos remotos.
- Toggle Auto JB na WebView2 real: OFF inicial, clique ON, ON restaurado após
  reiniciar o processo e clique OFF persistido. HTTP, arquivo e estado do
  controle conferidos. Capturas em `analysis/visual/autojb`.
- Ferramentas de entrega: 25 testes do empacotador, 17 do arquivador de
  fontes e oito do harness HTTP aprovados nas revisões registradas.
- Verificador final: cinco regressões aprovadas; exige desktop, manifesto
  interno do engine consistente e inputs V5 compatíveis com a procedência.

Relatórios de testes identificam as revisões e o alcance de cada resultado.
O Auto JB da base pública teve 26 verificações próprias; os módulos V5
finais foram exercitados separadamente nos 23 testes registrados em
`analysis/v5-autojb-validation.md`.

## Limites e alcance das evidências

Não foi demonstrada equivalência integral de todos os comportamentos com
uma execução do original. O reconhecimento dos atalhos pelo desinstalador foi
revisto em fonte; não houve desinstalação real nesta etapa. As fixtures e os
testes existentes são identificados por seu alcance no relatório técnico,
sem remover a instalação do usuário. Serviços externos de imagem e integração
Discord conservam seus limites históricos. O catálogo
público do Marketplace e as chamadas de IA discriminadas no histórico possuem
testes próprios. Nas provas reais anteriores, WARP já estava instalado e não
foi executado um MSI novo. As verificações gráficas estão em relatórios
separados. O STT integrado histórico foi validado com
áudio sintético; captura de microfone e seu fluxo de UI não foram testados.

O motor mantém as rotinas V5 de rede e seus controles. O instalador executa
as operações de WARP escolhidas pela opção marcada, sem um segundo diálogo. Um
checkbox desmarcado no wizard não é um bloqueio global do comportamento de
startup do motor, conforme `analysis/installer-build.md`.

Uma diferença intencional corrige a autorização nativa: o nome do host e
`GAMBIARRA_NATIVE_RUST=1` não concedem acesso sem credenciais. Basic, pairing
e cookies continuam disponíveis. Empacotamento e verificação de assinatura
do MSI também usam os controles descritos nos relatórios de implementação.

A entrega não possui assinatura Authenticode própria. Feeds de atualização e
endereços de serviços herdados continuam apontando aos seus destinos reais;
não foi criado um serviço de atualização CatHorizon.

## Origem e licenças

A base pública preserva a licença MIT, e as ferramentas/hosts próprios têm
licença MIT. Os avisos das dependências acompanham o pacote. A licença dos
textos V5 exclusivos sem aviso identificado permanece `NOASSERTION`; recuperar
bytes não atribui uma licença aberta a esse material. O novo ícone de gato é MIT.
Consulte `notices/RECOVERED-SOURCE.md` e `notices/ASSETS.md`.
