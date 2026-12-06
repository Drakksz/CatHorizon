# CatHorizon — estado da reconstrução

Data de início: 6 de dezembro de 2026.

## Objetivo solicitado

Recuperar e reconstruir o aplicativo GambiarraInfinite 5.0.0 e seu instalador,
com o nome CatHorizon, preservando a interface e os comportamentos verificáveis.
Paridade completa exige evidências do motor, das telas e do instalador; não é
uma conclusão obtida apenas pela alteração de nomes no executável.

## Alvo confirmado

O caminho informado como `New Folder (6)` não existe neste ambiente. O material
correspondente está em `C:\Users\Drakksz\Desktop\Nova pasta (6)`:

- `GambiarraInfinite\GambiarraInfinite.exe`;
- `GambiarraInfinite\gambiarra.cmd`;
- `GambiarraInfinite\deps\whisper\`;
- `GambiarraInfinite-V5-Setup.exe`.

Os originais são entradas de análise. Resultados e ferramentas ficam nesta
pasta `CatHorizon`, sem modificar os arquivos de entrada.

## Etapas e responsáveis

1. Inventário e análise do formato interno: agente de arquitetura.
2. Formato, telas e ações do instalador: agente do instalador.
3. Recuperação de recursos e especificação visual: agente de interface.
4. Funcionalidades, integrações e identificação de `autojb`: agente de funções.
5. Ferramentas disponíveis e verificação de integridade: agente de validação.
6. Integração, evidências REA, reconstrução e validação final: agente principal.

## Evidências já verificadas

O executável principal tem SHA-256
`921f0d373b7ddcefd7d4ee5d6da7d339d48e75be36998174368fc0fa90d718d6`.
O invólucro nativo contém referências a Rust, Tao 0.31.1, Wry 0.48.1 e WebView2.
Isso não estabelece o framework do frontend principal.

REA CLI 7.0.0 confirmou um intervalo adicional de 153.851.294 bytes após a
imagem PE, iniciado no offset 1.546.240. O intervalo começa com bytes não
reconhecidos pelo parser; a ferramenta não identifica seu empacotador.
Evidência: `rea/pe-overlay.json`, identificador
`ev_addc4e4a742cbfa516efb600a86419331ba9f1fa0c467731088330f3caf99315`.

A análise estática recuperou o formato `GMBV5VLT` e verificou a autenticação,
a descompressão e os hashes das seis entradas. Relatório:
`../recovered/vault/_vault_recovery.json`. O executável interno
`opencode-cli.exe` tem SHA-256
`e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503`.
O conteúdo inclui dependências Tor e curl-impersonate. Código-fonte original
do motor não foi recuperado nessa etapa.

## Escopo funcional confirmado

Preservar os recursos originais, incluindo Auto JB, Auto WARP, Tor e voz
local. Cada recurso deve ter sua implementação e validação identificadas.

## Critérios de conclusão

- Fontes recuperadas e código reconstruído claramente identificados.
- Dependências, versões e licenças registradas a partir de evidências.
- Todos os recursos solicitados mapeados para implementação e validação.
- Compilação do aplicativo e do instalador reproduzível e executada.
- Comparação funcional e visual com o original, com limites explícitos.
- Ausência de substitutos silenciosos, telas fictícias ou sucesso simulado.
- Integridade dos arquivos de entrada reconferida.

## Estado atual

A revisão publicada usa a nova marca de gato em `assets/`, com arte própria
MIT. O novo host tem SHA-256
`3e551609525d6ba35de2d29fdf6ca593de34a9e18247084151e2294ea667ea83`
e o motor com os novos assets tem SHA-256
`6e578a84f3cbda88c8b395f2dfd895b62bc74fe8cb963a69423161f0bf387552`.
O setup `57bac9e8e19343197529ee6a656ddbf2c378649fa268451fb2c4df29dd852b6a`
concluiu instalação e reinstalação reais no destino padrão. Os 37 arquivos,
atalhos, PATH e registro foram conferidos. Auto JB iniciou ON/auto e seus bytes
foram preservados na reinstalação; WARP permaneceu Connected e saudável.
As evidências atuais estão em `cat-installation-validation.md`.

O código abaixo registra também as etapas anteriores. Para testar a revisão
com gato, use `dist/release-5.0.0-cat/CatHorizon-Setup.exe` ou a instalação em
`%LOCALAPPDATA%\Programs\CatHorizon\CatHorizon.exe`. O repositório desta entrega
é `https://github.com/Drakksz/CatHorizon`.

O host nativo `dist/native/CatHorizon.exe` foi compilado na versão 5.0.0.
O build final incorpora os sete PNGs/grupo de ícones originais e VERSIONINFO
próprio, com arquivo 5.0.0.0 e produto 5.0.0. SHA-256:
`2c103b53c8dece3e394919763e9746fdcb1089b76d37672ab65f62c2348fb19f`.
Os contratos da bridge V5, testes Rust selecionados, recursos PE e self-test
foram verificados. O relatório `native-desktop.md` identifica os testes
executados e os dois testes loopback excluídos dessa rodada. A validação
da janela com o motor V5 final também passou, conforme as evidências abaixo.

O empacotador passou nos 25 testes de contrato sintéticos registrados em
`package-validation.json`. A prévia Chromium do splash e do wizard está em
`visual/`; a mensagem do toggle de rede preserva os três flags originais.
Esses testes da UI não instalam componentes nem executam o backend nativo.

O motor V5 foi recompilado com 76 módulos integrados e 2.878 assets da interface.
O artefato selecionado tem SHA-256
`6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be`.
O relatório `v5-source-build.json` registra 120 testes aprovados e dois ignorados.
O smoke `runtime-v5-01/result.json` passou em readiness autenticado, recusa de
acesso anônimo, entrega de JavaScript e pareamento com cookie novo, com versão
5.0.0 e encerramento da árvore de processo confirmados. A flag nativa não
substitui a autenticação no motor reconstruído.

O setup corrigido selecionado para `dist/release-5.0.0-auto` tem
347.068.416 bytes e SHA-256
`331efa8f2459da9fcb85f378755aff3d033ff453cfe2c91d94834b63fb1df031`.
Seus bytes foram testados na WebView2 real em 880×610, com 12 verificações
aprovadas, sem clique nativo de instalação. A entrega revisada reúne o mesmo
payload de 37 arquivos, o setup corrigido e um snapshot atualizado dos fontes.
Os hashes finais e a verificação dos inputs ficam em `release.json` e
`integrity-verification.json` na pasta revisada.

O helper Whisper transcreveu fala SAPI sintética em português, com modelo
e 16 arquivos conferidos, exit 0 e palavras esperadas presentes. Essa
verificação offline não utilizou microfone. A rota STT real também passou:
HTTP 200 e frase sintética esperada em 0,468 segundos, após warmup de 1,772
segundos; processos/listeners próprios encerrados. As janelas reais do
host e do instalador passaram nos testes em perfis descartáveis.
WARP já estava instalado e foi conectado nesta sessão. Não foi executado um
MSI novo nem feita solicitação real a modelo com Auto JB. Testes locais de
estado e hook são distintos de uma chamada externa.

O primeiro build do motor público concluiu. O smoke em
`runtime-public-02/result.json` validou readiness autenticado com o PID
correto, recusa de acesso anônimo, HTML/módulo de entrada e cookie de
pareamento. O processo do teste foi encerrado. Essa execução usou a versão
`2.3.0-cathorizon.1`, anterior à integração das diferenças recuperadas do V5.

As fontes armazenadas no motor V5 foram recuperadas posteriormente: 3.860
textos de sourcemaps e 660 módulos JavaScript. Entre os 1.500 textos da
aplicação, 1.262 coincidem com o commit público e 24 não existem nele. O
relatório `engine-recovery.md` distingue transformações de build, diferenças
reais e artefatos pré-compilados. O build V5 integrado é uma revisão distinta
do primeiro build público, que permanece preservado como evidência anterior.

O arquivador de fontes passou nos 17 testes de filtros, links, leitura,
publicação exclusiva, procedência, modificação durante a cópia e snapshot sem Git.
O harness HTTP passou nos oito testes que verificam respostas inválidas,
pareamento, identidade do executável, cleanup e sanitização dos logs.
Essas verificações não substituem o smoke do artefato V5 final.

O controle automático WARP passou em 42 testes offline. As funções de URI e
assinatura foram exercitadas diretamente; o fluxo de conexão foi verificado
com dependências externas simuladas. A prova real separada está abaixo.
Os 26 testes de Auto JB da base pública são evidência anterior. Os módulos
V5 integrados passaram posteriormente em 23 testes locais dos hooks reais
`context`, `generate` e `compaction`, ON/OFF, presets e persistência entre
processos. O relatório `v5-autojb-validation.md` registra as divergências
originais reproduzidas e os caminhos idle/runner ainda não exercitados.

O teste da UI real também comprovou OFF inicial, clique ON, ON após reinício
do processo e OFF persistido. Arquivo, resposta HTTP e `aria-pressed` foram
conferidos. As oito capturas/DOM foram copiadas com os hashes originais para
`visual/autojb`; nenhum modelo foi chamado.

O host do pacote verificou os 23 arquivos do motor sem executá-lo; o launcher
`bin/cathorizon.cmd --version` retornou `cathorizon v5.0.0` em perfil separado.
A conferência final dos 19 arquivos originais permaneceu conforme, sem
arquivos ausentes, acrescentados ou alterados.

A janela real do host chegou ao frontend V5: Home, composer com Auto JB,
Preferências, Image Studio e Extensões renderizaram, sem erro JavaScript ou
asset ausente na tentativa aprovada. Capturas e limites da contenção estão
em `native-ui-validation.md`. Essa verificação manteve toggles e provedores
sem mutação; não é um teste de geração.

O teste dirigido de fechamento identificou a janela Tao correta: `WM_CLOSE`
resultou em exit 0 em cerca de 68 ms, com filhos e listeners encerrados em
0,48 s. A correção foi somente no harness, sem recompilar o produto; evidência
em `native-close-validation.md`.

O primeiro setup teve DOM vazio no teste gráfico e permanece preservado em
`dist/release-5.0.0`. A navegação foi corrigida com um documento servido pelo
protocolo interno Wry; URLs externas permanecem recusadas. O novo instalador
reutiliza WARP assinado existente, instala quando ausente e conecta pelo fluxo
da opção marcada, mantendo UAC normal e sem confirmação adicional. Após
publicar os arquivos, inicializa Auto JB ON/auto somente se o arquivo de
preferências ainda não existir. Nove testes Rust e clippy passaram, incluindo
preservação de OFF, presets, conteúdo existente e criação concorrente.

WARP real foi conectado nesta sessão: modo proxy, porta 40000, status
`Connected`, trace oficial HTTP 200 com `warp=on`. A instalação e o registro
existentes foram preservados; o cliente permaneceu conectado. A gravação
anterior de que não houve conexão pertence às etapas anteriores a esse pedido.

A revisão da entrega cruzou os 3.004 inputs V5, os 16 componentes Whisper e
os inventários finais, sem divergências materiais na versão distribuída.
Três limites sintéticos do verificador final foram corrigidos. O teste em
`release-final-validation.json` passou nos cinco casos de manifesto interno,
componentes obrigatórios, asset ausente e procedência de módulo divergente.

## Origem e licenciamento

Recuperar bytes ou descompilar um executável não atribui uma licença aberta
aos materiais originais. Avisos encontrados devem ser preservados. Ferramentas
originais de análise, recursos recuperados e fontes de terceiros devem manter
suas origens identificadas separadamente.
