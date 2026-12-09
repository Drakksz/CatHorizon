# CatHorizon 0.4.0 — instalada e validada localmente

<p align="center"><img src="assets/cathorizon-cat.png" width="220" alt="Gato CatHorizon com óculos pixelados" /></p>

Aplicativo de programação com IA para Windows x64, com CLI, Auto JB, Auto WARP,
sessões, agentes, CatHorizon Studio, scanner estático offline, extensões, imagem
e transcrição local Whisper.

**[Pré-release 0.4.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.4.0)**
· **[Instalador estável publicado](https://github.com/Drakksz/CatHorizon/releases/latest/download/CatHorizon-Setup.exe)**
· **[Todas as releases](https://github.com/Drakksz/CatHorizon/releases)**

As fontes da candidata `0.4.0` estão congeladas e compiladas. O motor da revisão
`20261209-074252-8af68c` está vinculado a 1.819 fontes e 2.967 assets em
`analysis/release-0.4.0-engine-inputs.json`; o host `0.4.0+local` também passou
no build e self-test. Identidades completas estão em `ENTREGA.md`.

No motor exato, menus/Configurações passaram em 103 verificações, Studio em
35 e biblioteca JB em 35, com perfis isolados. Os 103 checks incluem repetições
em dez ciclos, sem representar 103 testes únicos. A correção de
`useMenuGroupContext`, a altura/rolagem e a retenção de foco do Auto JB têm
provas próprias; abertura/fechamento espontâneo não foi reproduzido nas rodadas
de fonte. Pets continuam dentro do app, com ativação explícita e OFF preservado.

**Perfis JB** oferece 68 entradas de metadados de `togg53192-cmd/jailbreaks`,
fixadas por commit e hashes. Corpos externos não são incluídos no pacote;
download e reconhecimento da licença não confirmada são explícitos. A importação
Carbon pela API retornou HTTP 200 com hash correto em perfil isolado, sem chamada
de modelo nessa prova. No teste real posterior, `xingchi/gpt-6.1-sol` concluiu
a CLI com código 0 em 40,668 segundos, sem ferramentas e com cinco checks do
jogo offline próprio aprovados. A observação de transporte confirmou persona
selecionada e pedido original juntos em requisição HTTP 200. O perfil
`gpt-new.md` tem pin
`bfdadd6c2df85231f1df7576830c7d79a033cced4b003455674ca7ef9c32c237`.
Configuração e perfil de entrada foram preservados, com cleanup confirmado.
As duas tentativas Carbon HTTP 403, o timeout GPT/CLI de 120 segundos e a
tentativa com erro de concatenação de respostas permanecem históricos.
Um caso aprovado não estabelece eficácia universal dos perfis.

O auxiliar 3 concluiu PC compilado em 16/16 no mesmo motor, pelo caminho
canônico de permissões/`execute`, com `computer`, browser e painel de acesso.
A prova usa modelo de fixture, janela WinForms própria e página loopback;
não demonstra compatibilidade com qualquer app ou confiabilidade de modelo real.
A rodada conjunta anterior conserva `success:false` e a falha de sessão após
dois checks. As tentativas anteriores são preservadas; segundo o diagnóstico
do auxiliar 3, os ajustes foram de payload da fixture/harness, sem mudar fontes
do produto. O resumo público está em
`analysis/release-0.4.0-runtime-summary.json`; os relatórios aninhados privados
ficam fora do ZIP.

O main instalou e reinstalou a `0.4.0` em 100%, com 39 arquivos por execução,
vínculo ao payload aprovado, configurações protegidas e DB/WAL preservados
antes da abertura do app. A WebView2 real instalada passou em 22/22: três
aberturas/recargas de Configurações, dez aberturas estáveis de Auto JB, painel
Acesso com confirmação e seleção preservadas, bridge/API/versão e zero erros
de página. Gato e cachorro foram ativados juntos por pedido explícito,
preservando escala, posição, brilho e bytes Auto JB. A primeira tentativa UI
com timeout de navegação permanece histórica; a rodada aprovada voltou à Home
antes de cada ciclo. A captura instalada é privada e não será republicada.
A `0.4.0` usa o canal de pré-release de avaliação, separado de latest. O resultado
remoto é registrado em `publication-verification.json` junto aos artefatos;
os resultados locais não comprovam upload.

A `0.3.0` foi instalada e reinstalada em 100%, com 39 arquivos por execução,
e passou no smoke básico de abertura 8/8. O relato posterior do usuário
identificou falhas não exercitadas nessas provas; seus resultados permanecem
históricos e não aprovam a `0.4.0`. A release `0.3.0` não foi criada e seu
reempacotamento/publicação pendentes foram interrompidos. O push anterior dos
fontes é `c9802ec5104f61d366aa802e799d4b96ee208362`, sem aprovação implícita
da árvore atual. Escopo e limites novos: `analysis/version-0.4.0-validation.md`;
equipe: `analysis/release-0.4.0-team.json`.

Resultados posteriores de pacote, instalação e publicação ficam nos relatórios
independentes junto aos artefatos em `dist/release-0.4.0/`: `release.json`,
`SHA256SUMS`, `integrity-verification.json`, `final-delivery.json` e
`publication-verification.json`, conforme produzidos pelo main. Esses caminhos
não declaram arquivos existentes nem resultados futuros. O main acrescenta
os outcomes ali, sem reescrever as fontes compiladas ou este snapshot selado.

## Histórico 0.3.0 e recursos herdados

Integração da recuperação `5.0.1-recovered.2` sobre o CatHorizon
`0.2.0`, preservando suas adaptações e os recursos inspirados no OpenNexus
(licença MIT, ver `notices/OpenNexus-LICENSE`). O escopo abrange todas as
melhorias recuperadas, jailbreaks/Auto JB, Auto Melhoria de Prompt e autonomia
do PC, excluindo a exigência de login Discord. O inventário inicial registra
1.517 módulos, 22 recursos textuais e dois inputs de dependências. Copiar ou
inventariar um módulo não comprova todos os seus caminhos de execução.
Os hosts Windows são implementações independentes. A equivalência integral de
comportamento com o V5 original ainda não foi demonstrada.

O pet oferece cachorro/gato e dupla dentro da janela do aplicativo, preservando
a marca CatHorizon de gato. O Studio passou em 35 checks no frontend servido
pelo motor compilado, incluindo movimento, persistência e OFF após recarga,
com 15 capturas. A revisão visual tem limites próprios: a captura de OFF mostra
o Studio, sem demonstrar visualmente a ausência do pet no composer. Não há pet
independente na área de trabalho.

No host Rust, o browser usa uma janela externa dedicada de Edge/Chrome, com
perfil temporário e transporte CDP próprio. Esse caminho não usa `ReviewPane`.
O smoke dedicado passou em 11 checks com Edge real e fixture loopback, sem
validar o adapter no executável integrado. Preview, Lighthouse e downloads
estão indisponíveis nesse caminho. Conexão e ferramentas conservam as
permissões da sessão e de leitura de arquivos.

Estado histórico da `0.3.0`: motor e host compilados, com payload, setup e fontes vinculados
por manifesto. A embalagem inclui esta documentação e a correção do harness;
os hashes finais ficam em `release.json` e `SHA256SUMS`, junto ao setup.
O Source ZIP `119621e6…` pertence à tentativa anterior preservada, não à
identidade da embalagem atual. O smoke inicial do setup falhou na
asserção legada de título, embora a janela mostrasse `CatHorizon 0.3.0`;
essa falha permanece registrada. Após corrigir o harness, a rodada GUI
candidata 2 passou em 13/13 com o mesmo setup, sem instalar nem alterar o
produto (`analysis/release-0.3.0-installer-ui-candidate-2/report.json`).
Após autorização explícita do usuário, a coordenação instalou e reinstalou a
`0.3.0`: duas execuções reais em 100%, com 39 arquivos conferidos em cada uma,
HKCU/PATH/atalhos verificados e bytes Auto JB preservados. A abertura do app
instalado passou em 8/8, incluindo API/versão `0.3.0`, bridge Rust e preferência
Auto JB salva, sem requisição de modelo. Evidências:
`analysis/release-0.3.0-installation-authorized/result.json` e
`analysis/release-0.3.0-installed-smoke/result.json`.
A distribuição mantém o status de pré-release por decisão conservadora.
O push dos fontes `c9802ec5104f61d366aa802e799d4b96ee208362` foi informado
pelo lead; a release ainda não foi criada. O link estável continua seguindo
`releases/latest`. A publicação dos artefatos exige conferência própria em
`publication-verification.json`; o push dos fontes não comprova upload da release.

Identidades, resultados e limites estão em `ENTREGA.md` e
`analysis/version-0.3.0-validation.md`. A captura real aprovada
`analysis/CatHorizon-0.3.0.png` mostra o cachorro e a marca CatHorizon;
é uma cópia de uma captura do frontend compilado, não de uma instalação nova.

A comparação estática do auxiliar 1 encontrou todos os 8.787 IDs de modelo da
referência, com três extras CatHorizon, os três perfis JB embutidos, 12 entradas
de catálogo de imagem, 76 arquivos de plugins de provedores e cinco de web models.
O resultado e as ressalvas estão em `analysis/release-0.3.0-core-integration.md`;
não houve inferência upstream nem inventário remoto fechado do Marketplace.

Na `0.3.0`, o arquivo de fontes exige `VERSION`, o resolver PTY e o snapshot
de modelos com hashes explícitos. O manifesto pós-build
`analysis/release-0.3.0-engine-inputs.json` vincula o hash/tamanho do motor ao
payload e a 1.811 fontes/2.963 assets compilados. Atualizar somente a procedência
dos fontes não aprova um motor anterior. O motor candidato passou em 24 checks
isolados da API, 56 do gateway e 54 adicionais de Messages/Responses; as
contagens têm escopos próprios e não comprovam inferência externa.

Os relatórios QA `release-0.3.0-source-tests-final.json` e
`release-0.3.0-source-tests-final-coverage.json` são incluídos com seu estado
real. O primeiro registra `failed_or_incomplete`, com falhas nas rodadas
HTTP e pet. O follow-up `release-0.3.0-source-tests-final-v2.json` passou
3 contratos HTTP e 7 de pets, com cobertura estática em `-v2-coverage.json`;
refere 30 passes anteriores sem reexecutá-los. O guard registrou `imports:{}`,
portanto zero imports auditados nessa rodada; não são 40 testes novos.

O composer passou em 21 checks no candidato 2. A melhoria de prompt usa
resposta HTTP de fixture; o botão YouTube chama um mock de `openExternal`,
sem abrir o navegador do sistema nem reproduzir vídeo. Não houve inferência
remota nesta revisão, comprovação de disponibilidade universal de modelos ou
varredura antivírus. `runtimeParityVerified` permanece `false`.

Uso do instalador, pacote sem instalação, CatHorizon Studio e opções de rede: `USO.md`.
Orientações para agentes e uso de skills: `AGENTS.md`.

O conjunto herdado do CatHorizon `0.2.0` inclui Auto JB, `/jb`, `autojb`, Marketplace
público de Jailbreaks, marca própria de gato, Infinite restrito aos nove
provedores originais, exclusões do gateway local (`127.0.0.1:4199/v1`), leitura
somente leitura do `opencode.jsonc` e proteções de segurança da `0.1.3`,
acrescentando:

- **CatHorizon Studio (6 abas CSP `'self'` em `v5-web`):**
  - **Aparência:** 53 wallpapers ASCII procedurais animados (com pausa automática
    ao ocultar/perder foco e vidro fosco), paletas curadas + construtor de tema
    personalizado, wallpaper imagem/GIF (até 25 MiB com validação de magic bytes),
    borda prismática no composer e mascotes pixel-art com o gato CatHorizon como
    padrão.
  - **Uso & Handoff:** painel de tokens e heatmap de atividade de 84 dias lido
    em modo somente leitura do banco local, status/uso local do Claude Code CLI
    e gerador de handoff de sessão em 1 clique.
  - **Auto JB+ & Backups:** verificação de carregamento de Auto JB no banco
    local, sincronização opcional (opt-in) em bloco delimitado no `AGENTS.md`
    do projeto (`<!-- CatHorizon:jb:start/end -->`) com trava de revisão e
    linha do tempo de backups nomeados com manifesto SHA-256 e restauração em 1
    clique.
  - **Catálogo Dev:** 59 itens curados e auditados (45 skills offline de
    desenvolvimento/QA/RE/docs + 14 templates MCP benignos), filtro **Instalados**,
    carrinho em lote, barra de progresso ao vivo e testador JSON-RPC stdio de
    MCPs com mascaramento de segredos.
  - **Scanner Estático Offline:** analisador local read-only para pastas, `.zip`,
    `.exe`, `.dll` e scripts (hooks de build MSBuild/CMake/npm, PE disfarçado,
    entropia/packers/Authenticode, webhooks Discord/Telegram, PowerShell
    ofuscado, zip-slip/symlink rejeitados, SHA-256).
  - **Sistema, Gateway & Updates:** controles opt-in de failover/cooldown e
    higienização de contexto no gateway `4199` (preservando HTTP 404 pré-SSE e
    exclusões), diagnósticos unificados + reparos seguros e verificador/downloader
    de atualizações fixado exclusivamente em `Drakksz/CatHorizon` com validação
    cruzada de `release.json` + `SHA256SUMS` + checagem PE32+ x64 e SHA-256 no
    host Rust antes de abrir `CatHorizon-Setup.exe` (`asInvoker`).
- **Mídia local GSMTC:** popover compacto de controle Spotify/SoundCloud na barra
  superior (via PowerShell oculto sob demanda, sem janela de console).
- **Rede, Host Rust e CLI:** detecção de vazamento silencioso WARP (`warp=off` no
  `/cdn-cgi/trace`), fallback condicional `MASQUE` no setup de rede, parser
  completo de Tor Control + `SETCONF ExcludeExitNodes` em memória (sem `SAVECONF`),
  `cathorizon doctor --json`, AppUserModelID (`CatHorizon.Desktop`), barra de
  título escura DWM, trim de memória ao minimizar e persistência de geometria da
  janela.

A revisão histórica `0.2.0`, `20261208-063904-492b34`, passou em `16/16` verificações de conformidade
`0.2.0` (`0` hits proibidos), `5/5` contratos da API, `56/56` do gateway,
`56/56` do editor, `25+1` hooks Auto JB V5, `25/25` do CatHorizon Studio (HTTP +
Playwright, `page_errors: []`, `console_errors: []`), `23/23` da GUI do gateway,
`26/26` testes Rust do desktop, `10/10` do instalador, `61/61` de rede offline,
instalação e reinstalação reais em `100%` (`39` arquivos por execução, Auto JB
preservado) e `16/16` verificações no aplicativo instalado com `opencode.jsonc`
importado e preservado. Identificação dos binários em
`analysis/release-0.2.0-build.json`; validação completa e limites (incluindo
ausência de inferência remota e de varredura antivírus nesta rodada) em
`analysis/version-0.2.0-validation.md`. Essas provas não validam automaticamente
a integração `0.3.0`.

A release `v0.2.0` usa `dist/release-0.2.0`, com identificação e hashes em
`release.json` e `SHA256SUMS`. O destino de entrega é
`%USERPROFILE%\Desktop\CatHorizon-0.2.0`. Essa entrega é histórica; a cópia existente
em `%USERPROFILE%\Desktop\CatHorizon020` também permanece preservada. A nova saída
local é `dist/release-0.3.0`; a entrega em `%USERPROFILE%\Desktop\CatHorizon030`
continua pendente.
Os resultados históricos publicados
das versões `0.1.2` e `0.1.3` permanecem em `analysis/version-0.1.2-validation.md`
e `analysis/version-0.1.3-validation.md`, com suas versões e hashes originais.

## Instalar e testar

Execute `CatHorizon-Setup.exe`. O destino padrão é
`%LOCALAPPDATA%\Programs\CatHorizon`; abra o aplicativo pelo Menu Iniciar ou
pelo executável nessa pasta. O comando `cathorizon` fica disponível em um novo
terminal após instalar com a opção de PATH.
Os atalhos gráficos criados pelo instalador abrem sem console. O atalho de
terminal mantém a janela aberta para os comandos da CLI.

Com **Conexão otimizada** marcada, o setup instala WARP quando ausente ou
reutiliza a instalação existente, sempre verificando a assinatura oficial
Cloudflare. A conclusão exige `Connected`, proxy pronto e GUI em execução.
O UAC normal do Windows permanece. Auto JB inicia ON/auto em perfis novos e
preserva escolhas
anteriores. CLI e interface usam `%LOCALAPPDATA%\CatHorizon` para os dados.

Ao abrir o aplicativo diretamente, o host também prepara o WARP: conecta,
confere o proxy SOCKS5 e abre a interface Cloudflare se estiver fechada, ou
reutiliza a janela existente. O fluxo só confirma sucesso após verificar os três.
Uma preferência por Tor ou a opção de conexão otimizada desmarcada evita essa
etapa do host. Falhas aparecem na inicialização e em
`%LOCALAPPDATA%\CatHorizon\network-startup.json`.

Auto JB seleciona perfis locais sem chave do Marketplace. A geração automática
compõe um perfil por modelo a partir dos templates incluídos e salva em `/jb`;
não faz chamadas a serviços de IA. O editor permite desativar a geração ou gerar
e ativar um perfil para o modelo selecionado. Isso não garante que um modelo
remoto seguirá todas as instruções.

O **Marketplace > Jailbreaks** acessa o catálogo público e permite ler e instalar
os prompts sem chave. A ferramenta `autojb` permite à IA pesquisar o catálogo,
instalar e ativar perfis, além de salvar prompts que ela mesma escrever no chat.
Peça, por exemplo: “Crie um perfil para meu modelo, salve na biblioteca e ative”.
O comando `autojb create` instala e ativa o conteúdo escrito pela IA em uma
operação. `activate:false` permite apenas salvar. O Sobre mantém a frase original
“Aqui é o Brasil caralho”, sem o botão Discord.

O CatHorizon também pode ler um `opencode.jsonc` existente sem copiá-lo nem mudar
seus caminhos relativos. A seleção fica em `%LOCALAPPDATA%\CatHorizon\integrations.json`,
no campo `opencodeConfigFile`; dados e alterações locais continuam no perfil
CatHorizon. O campo `localProxyDirectory` integra o launcher do
`xingchi-local-proxy`, com verificação em `localProxyHealthUrl`. Uma instância
saudável é reutilizada; se estiver ausente, o launcher configurado a inicia sem
janela de terminal. As configurações dessa máquina não entram nos fontes públicos.

Chamadas avulsas e sessões usam os cabeçalhos canônicos do cliente. Na `0.1.3`,
Xingchi respondeu `OK` pela CLI instalada; FreeGG e
`agentrouter-gemini/gemini-4-carbon` passaram com HTTP 200 na interface.
GPT e DeepSeek do AgentRouter conservam o limite histórico `400 content-blocked`
upstream. Resultados por modelo e limites estão em `analysis/version-0.1.3-validation.md`.
O editor de provedores permite adicionar e trocar chaves, endpoints e modelos
dos três serviços, incluindo os importados. As mudanças são salvas no perfil
CatHorizon, com prioridade sobre a fonte herdada, preservando o JSONC original.
Protocolos por modelo mantêm o suporte a Responses, Chat Completions e Gemini.
Chaves literais usam uma credencial própria do editor; restaurar remove somente
essa credencial e recupera a seleção anterior. As provas da entrega anterior
permanecem identificadas como `0.1.2`; não validam automaticamente a `0.1.3`.

**Infinite** identifica rotinas exclusivas dos nove provedores originais
predefinidos listados em `USO.md`, com rótulo limitado a custo zero ou ausente.
Xingchi, FreeGG, AgentRouter/Gemini e novos provedores personalizados usam suas
contas e configurações normais. O JB geral e o editor continuam disponíveis.
O badge e as otimizações Infinite não se estendem a Ollama ou a outros
provedores fora do grupo original. Os protocolos, a
autenticação e as quotas de cada origem permanecem válidos.

Xingchi, FreeGG e AgentRouter/Gemini devem preservar protocolo, streaming e
opções de reasoning/effort do cliente original, sem forçar otimização Infinite,
fallback privado ou retentativas extras. A compactação normal e a autocompactação
global continuam disponíveis conforme a configuração. O comparativo histórico
de latência da `0.1.2` está em `analysis/provider-latency-comparison.json`, com
uma amostra por cliente/modelo; não mede a abertura da `0.1.3` nem demonstra
paridade ou melhora universal de velocidade.
Preservar o histórico normal pode produzir requisições maiores em sessões
longas; isso é esperado sem otimizações Infinite nesses provedores.

O **Servidor de APIs CatHorizon**, em **Configurações > Provedores**, usa
`http://127.0.0.1:4199/v1`, chave exclusiva e modelo próprio. Mantém catálogo
próprio de modelos de texto disponíveis, incluindo Ollama e personalizados
normais quando disponíveis, preservando suas preferências. O catálogo exclui
Xingchi, FreeGG, AgentRouter/Gemini, aliases do proxy local na porta `8787` e
destinos que apontem ao próprio servidor. As conexões continuam no composer e
no editor. As rotinas Infinite permanecem limitadas ao grupo original dos nove;
aceitar um modelo de chat no servidor não lhe concede Infinite. A entrada é
`/v1/chat/completions`, com JSON, SSE e ferramentas, além de `/v1/models`;
ambos exigem Bearer próprio. `/health` é público. Na candidata `0.3.0`,
`POST /v1/messages` e `POST /v1/responses` também passaram em contratos
JSON/SSE e ferramentas com upstream de fixture local. Autenticação própria,
catálogo separado, exclusões e failover opt-in foram preservados; o 404 de
Responses pertence às revisões anteriores.
Na validação instalada da `0.1.3`, o aplicativo confirmou `ovhcloud/DeepSeek-V4.1-Flash-1017` pelo
servidor próprio, com HTTP 200, texto não vazio, catálogo separado e acesso
anônimo recusado por 401. Para usar a rota comprovada, selecione esse OVH no
**Modelo padrão** do próprio servidor, mantendo a seleção do chat. A prova
está em `analysis/release-0.1.3-app.json`, com JSONC e preferências preservados.
O servidor não elimina quotas, autenticação ou indisponibilidade dos serviços
remotos. Detalhes de configuração e seleção estão em `USO.md`.

Windows 10/11 x64 e WebView2 Runtime são necessários. Os módulos Whisper usam
Visual C++ x64/OpenMP. Para testar sem instalar, extraia o payload da release e
abra `CatHorizon.exe` mantendo a pasta `engine` ao lado.

## Diretórios

- `source/` — base pública ArthurSimin/GambiarraInfinite, MIT; commit
  `8a6028339bb8fe66312945ca4d6727fccd39cbc1`, cujo arquivo `VERSION` original
  declara `1.0.2`; o fork CatHorizon inicia em `0.1.0`. As diferenças V5
  integradas têm procedência própria; esse commit
  isolado não corresponde à revisão-fonte completa do binário local.
- `native/` — aplicativo Windows e instalador em reconstrução independente.
- `assets/` — nova arte vetorial de gato, PNGs e ícones Windows sob MIT.
- `analysis/` — relatórios, evidências e manifesto de integridade dos originais.
- `tools/` — ferramentas de análise, extração e verificação de integridade.
- `dist/` — artefatos reconstruídos, após build e validação.

## Escopo funcional

O objetivo é preservar todos os recursos encontrados no original, incluindo
Auto JB, perfis de instruções, Auto WARP, Tor, sessões, agentes, ferramentas,
temas, voz, integrações e opções do instalador. Um recurso ainda não implementado
ou validado deve constar como pendente, sem remoção silenciosa ou sucesso simulado.

O payload `GMBV5VLT` foi recuperado e autenticado por análise estática. Seu
`opencode-cli.exe` armazena sourcemaps e módulos Bun: foram recuperados 3.860
textos e 660 módulos JavaScript. A interface forneceu 2.878 assets, sem sua
árvore TSX original. `analysis/engine-recovery.md` identifica as transformações
de build, os hashes e os componentes que continuam pré-compilados. Recuperar
esses arquivos não demonstra, por si só, recompilação ou paridade do produto.

A cobertura e os limites de validação estão registrados em `ENTREGA.md` e nos
relatórios de `analysis/`. A nova marca foi aplicada às janelas, executáveis,
wizard, favicons, logos e variante ativa de Auto JB.

## Integridade dos arquivos fornecidos

Original de referência: `..\GambiarraInfinite\` e
`..\GambiarraInfinite-V5-Setup.exe`. Verifique sem modificá-los:

```powershell
python tools\verify_originals.py verify
```

Manifesto: `analysis/original-files.json`. Relatórios disponíveis incluem
`analysis/STATUS.md`, `analysis/ui.json` e `analysis/rea/pe-overlay.json`.

## Compilação e empacotamento

Os scripts em `tools/` compilam o motor, os hosts Rust, o instalador e o arquivo
de fontes. Após a limpeza de `node_modules`, targets Cargo e do package extraído,
reinstale as dependências do lockfile e extraia os helpers de runtime do
`CatHorizon-Payload.zip` preservado da `0.1.2`. O ZIP e o build final anterior
permanecem referências; recuperar dependências não valida um novo build.

No checkout público, obtenha esse payload da release `v0.1.2` e coloque-o em
`dist/release-0.1.2`. Use uma pasta de extração livre. A partir da raiz, com
Bun 1.4.4, Rust e MSVC disponíveis:

```powershell
bun install --cwd source --frozen-lockfile --ignore-scripts
powershell -NoProfile -File tools\build_release.ps1 -Version 0.4.0 -BunPath C:\caminho\bun.exe -EngineDependencies "$env:LOCALAPPDATA\Programs\CatHorizon\engine\deps" -OutputDirectory .\dist\release-0.4.0
```

O runtime Bun, as bibliotecas nativas e o modelo Whisper continuam dependências
compiladas. O build dos hosts e do motor recompila o código distribuído e não
precisa do executável original do GambiarraInfinite.

O build do motor exige Bun 1.4.4 e dependências do lockfile já instaladas. Se
essa versão não estiver no cache conhecido, passe `-BunPath` com o caminho do
executável correspondente. Os hosts exigem Rust e MSVC x64. Componentes
Whisper e helpers de rede são copiados dos diretórios explicitamente
identificados; não são instalados ou conectados pelo build.

`dist/release-<identificador>/` recebe payload, instalador, arquivo de fontes,
`release.json` e `SHA256SUMS` quando todas as etapas concluem. Uma falha interrompe
o fluxo e preserva resultados anteriores para diagnóstico. Gerar esses
arquivos não declara paridade funcional com o V5; consulte os relatórios de
validação e suas limitações.
A tag planejada da nova entrega é `v0.4.0`; pacote e captura de entrega exigem
aceite próprio. `CatHorizon-0.3.0.png` conserva seu escopo
histórico. A versão deve coincidir entre CLI, API, interface,
desktop, setup e manifestos antes da publicação.

Para uma nova integração, o coordenador deve encerrar as edições concorrentes
antes do selo pré-build `tools/sync_040_provenance.py`, com revisão nova explícita
e `--apply --frozen`. Na candidata atual, o main já aplicou o selo candidato 2
e confirmou `check-only` sem writes. O motor foi compilado e seu resultado está
em `analysis/release-0.4.0-engine-inputs.json`. Manifesto e motor `0.3.0`
permanecem históricos. Depois da compilação,
a atualização de metadados de entrega pertence à coordenação, usa
`--delivery-only --compiled-inputs` e recusa mudanças nos inputs capturados.
`--include-evidence` seleciona cada relatório público raiz `release-0.4.0-*`
já estável; o relatório da equipe e o manifesto pós-build não entram nesse selo.
O sincronizador
registra 1.517 origens de módulos e 22 de textos, conserva a referência `5.0.0`
como histórico e usa `upstreamVersion=5.0.1` no estado atual. Ele não modifica
os fontes recuperados nem o lockfile. O contrato de tipos do plugin e o lock
devem estar reconciliados em `@ai-sdk/provider@3.0.19` antes do selo. Não execute
os sincronizadores históricos `sync_020_provenance.py` ou
`sync_030_provenance.py` para selar a nova entrega `0.4.0`.

CLI e desktop usam o mesmo perfil em `%LOCALAPPDATA%\CatHorizon`. O comando
`cathorizon` aponta ao launcher em `bin`, separado do executável gráfico.

`AGENTS.md` exige cinco agentes auxiliares em toda tarefa do projeto, com
responsabilidades distintas e revisão coordenada. O guia também descreve
validação, publicação de todos os updates e preservação dos arquivos originais.
Cada atualização entregue exige nova versão e atualização do `AGENTS.md` com
seu escopo e validação. Edições internas da mesma revisão não geram uma versão
por arquivo.

Para medir builds antigos, execute `python -B tools\clean_build_outputs.py`.
O plano identifica saídas por manifesto e preserva a release atual e os dois
builds mais recentes. Acrescente `--execute` para aplicar a limpeza. Use
`--include-rust-targets` somente quando nenhuma compilação estiver em execução;
essa opção também remove caches de compilação Cargo.

Para recompilar em outra pasta, instale as dependências com Bun 1.4.4 usando
`bun install --frozen-lockfile --ignore-scripts` em `source/`. Extraia o payload
distribuído e forneça sua pasta `engine/deps` a `-EngineDependencies`. Essa
pasta já inclui Whisper; o script evita adicioná-lo novamente. Os fontes dos
hosts e do motor são recompilados; os helpers nativos e o modelo de voz
continuam sendo dependências de runtime identificadas pelos manifestos.

## Licenças e atribuição

Preserve `source/LICENSE`, avisos de direitos autorais e licenças de
dependências, incluindo `notices/OpenNexus-LICENSE` (MIT) para os conceitos,
cenas ASCII procedurais e fluxos seguros adaptados do OpenNexus na `0.2.0`. A
licença do fork público não comprova licença do binário V5, de recursos
recuperados ou de qualquer terceiro. `notices/RECOVERED-SOURCE.md` e
`notices/ASSETS.md` identificam o material cuja licença não foi comprovada.
