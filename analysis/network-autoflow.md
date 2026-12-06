# CatHorizon — instalação automática das opções e correção da interface

Estado: fontes do instalador atualizadas, setup real de validação compilado e
smoke gráfico aprovado. A distribuição anterior em `dist/release-5.0.0` não foi
substituída. O main deve reempacotar a entrega e renovar seus hashes/source ZIP.

## Comportamento ao instalar

O checkbox `optNet`, marcado por padrão na UI original, fornece
`install_warp`, `connect_warp` e `enable_tor_auto`. Ao clicar Instalar, essas
escolhas passam a ser executadas automaticamente. O diálogo adicional
`confirm_network` foi removido conforme a instrução atual do usuário. O UAC
normal do Windows permanece para MSI ou início do serviço quando necessário.
O backend não informa conclusão enquanto uma opção solicitada estiver incompleta.

O instalador procura `warp-cli.exe`, `warp-svc.exe` e o serviço
`CloudflareWARP` nos caminhos oficiais de Program Files. Confere o caminho do
serviço, recusa reparse points e valida Authenticode/publicador Cloudflare dos
dois executáveis. Instalação assinada existente é reutilizada antes de qualquer
download. Instalação parcial, assinatura inválida ou caminho inesperado geram
erro; não são sobrepostos automaticamente.

Quando WARP não está instalado, o downloader usa o endpoint HTTPS oficial
`https://downloads.cloudflareclient.com/v1/download/windows/ga`, verifica cada
redirecionamento e limita o arquivo a 512 MiB. O MSI precisa ter cabeçalho
Compound File e assinatura Authenticode válida de Cloudflare. Um handle sem
compartilhamento de escrita/exclusão permanece aberto entre verificação e
execução. `msiexec /i "<arquivo>" /passive /norestart` é executado com `RunAs`;
não há bypass de UAC.

MSI `0` exige CLI/serviço assinados após instalar. `1638` só permite continuar
quando esses componentes realmente existem e passam na mesma verificação.
`3010` reporta reinicialização necessária e bloqueia `done`, sem tentar conectar.
Cancelamento e demais códigos permanecem erros. Não há reinicialização automática.

A conexão consulta primeiro `--version` e `registration show`. Registro
existente, inclusive de organização, é preservado; não há `registration delete`.
`registration new` só é chamado depois de erro que identifica ausência de registro,
e o registro criado precisa ser confirmado com nova consulta. Erros ambíguos
interrompem o fluxo. Respostas de registro não são gravadas nos relatórios.

`settings` precisa confirmar `WarpProxy` na porta 40000. Se necessário, o fluxo
aplica `mode proxy` e `proxy port 40000`, depois consulta novamente. Política
que impede o modo solicitado gera erro. Uma conexão já ativa e compatível evita
reconfiguração e um novo `connect`; caso contrário, executa `connect`. O sucesso
exige exit code zero, status `Connected` e handshake SOCKS5 sem autenticação em
`127.0.0.1:40000`. O probe fala somente com loopback e não solicita destino externo.
Há até 30 verificações, com espera de um segundo entre tentativas. Cada comando
CLI tem seu próprio timeout de 60 s e cada probe local tem timeout de 1 s.
Logo, o limite é de tentativas, não uma promessa de duração total de 30 s.

Os flags permanecem independentes no backend. Desmarcar `optNet` pula essas
operações do instalador. O comportamento posterior de rede do engine é um
contrato separado; desmarcar a opção não foi certificado como isolamento de rede
do engine. Tor continua exigindo módulo autorizado e manifesto, com configuração
e dados próprios. Nenhuma execução Tor foi feita nesta rodada.

## Auto JB em perfil novo

Depois de publicar os arquivos, na etapa de integração e antes de `done`, o
instalador cria `%LOCALAPPDATA%\CatHorizon\data\opencode\larpcode-abliterated.json`
com `{"enabled":true,"profile":"auto"}` **somente se não existir**. Não ocorre
na abertura da GUI nem no preflight. Esse é o delta explícito do default:
primeira instalação usa ON/auto; OFF e presets já salvos continuam preservados.

O gravador exige caminho absoluto sem traversal, recusa links/junctions e usa
`create_new` exclusivo. Não lê, valida, renomeia nem substitui o arquivo existente,
inclusive JSON inválido. Se outro processo criar o arquivo primeiro, mantém o
conteúdo dele. Erros de acesso/criação/persistência reportam integração incompleta.
Não altera o motor, não chama modelo e não apaga perfil. A desinstalação mantém
esses dados pessoais. O funcionamento do toggle OFF no motor continua com seu
leitor estrito original; este trabalho não o recompilou.

## GUI e navegação

O setup anterior, hash
`d9055968b7fe5b34ec9c80cd171e51780226778310246a0b5878b0fe7aad92d6`,
abriu WebView vazia. A observação antiga permanece em
`analysis/runtime-installer-v5-01`. O par `with_html`/filtro exclusivo de
`about:blank` foi substituído por um documento servido por protocolo interno.
Não se atribui uma URI bloqueada ao build antigo sem ter registrado seu evento.

O novo handler serve apenas o HTML original em
`cathorizon-installer://localhost/index.html`, mapeado pelo Wry no Windows para
`http://cathorizon-installer.localhost/index.html`. A navegação só aceita essas
duas URLs exatas; query, fragmento, data URL, domínio externo e popups são
recusados. O handler fornece também o ICO recuperado no caminho exato
`/favicon.ico`, para evitar o erro do favicon sem abrir navegação para ele.
Não há servidor HTTP escutando: Wry intercepta esse protocolo internamente.
HTML, CSS, JavaScript recuperado e `index.html` não foram alterados.

`navigation.jsonl` registra somente URLs internas conhecidas e eventos de início,
requisição e carga; URLs desconhecidas são redigidas. No smoke aprovado foram
observados `navigation_starting`, `document_request`, `load_started` e
`load_finished` para o documento interno. O teste de navegação recusa URLs externas.
O screenshot e a viewport WebView são exatamente 880×610. A área cliente Win32
observada é 882×612 em DPI 96; o critério do harness admite a borda de 1 px por
lado, sem alterar o tamanho do conteúdo nem emular viewport.

## Evidência separada por origem

- **Nesta rodada:** 42/42 regressões PowerShell offline, 9/9 testes Rust e
  clippy sem avisos. As funções reais são carregadas por AST; CLI, serviço,
  downloader, MSI e probe SOCKS recebem dependências simuladas. A rejeição de
  arquivo sem assinatura usa Authenticode real; o lock MSI é exercitado com
  tentativa real de escrita em arquivo temporário. Auto JB foi testado somente
  em temporários: fresh ON/auto, OFF/presets e JSON inválido intactos, oito
  criadores concorrentes com um único vencedor, traversal e erro de diretório.
- **GUI real nesta rodada:**
  `analysis/runtime-installer-v5-02/final-01/report.json` aprovou 12 verificações;
  PNG/DOM reais, três opções ON, destino isolado, dois logos 512×512 e flags
  true/false. O IPC do Wry é imutável; somente o método JS delegado
  `window.chrome.webview.postMessage` foi temporariamente substituído por
  capturador. O método nativo nunca foi chamado. Descriptor, DOM, controles e
  efeitos do canvas foram restaurados. O screenshot inicial precede a captura.
  O Playwright adicionou atributos `style=""` aos inputs durante screenshot;
  a comparação do IPC usa o baseline imediatamente posterior à captura, que
  coincide byte a byte com o DOM restaurado.
- **Transporte real, executado pelo main:**
  `analysis/warp-real-validation.json` registra instalação existente reutilizada,
  registro preservado, `mode proxy`, porta 40000 e `connect` com exit 0,
  `Connected`, proxy ativo e HTTP 200 de
  `https://www.cloudflare.com/cdn-cgi/trace` via SOCKS5h com `warp=on`.
  O main informou CLI 2026.1.150.0 e assinatura válida Cloudflare Inc.
  O arquivo registra `installer_executed=false`. Essa evidência comprova o
  transporte instalado que o main testou, não a execução deste novo wizard ou
  uma instalação MSI nova. Não repetimos a conexão nem alteramos esse estado.

## Build e entrega ao main

Payload real usado: `dist/release-5.0.0/CatHorizon-Payload.zip`, SHA-256
`ae84dfddb34dd7e55ecc9bcec218d67718af6c7e25578be59cc55ad210d92274`.
Novo setup: `dist/validation-setup-next/CatHorizon-Setup.exe`, 347068416 bytes,
SHA-256 `331efa8f2459da9fcb85f378755aff3d033ff453cfe2c91d94834b63fb1df031`.
Foi compilado em Release, com o mesmo payload real embutido. Os sete ícones PNG,
o RGBA Tao e VERSIONINFO 5.0.0 foram conferidos no PE real. O verificador local
confirmou os 345187533 bytes exatos do payload no offset 1023936 do setup;
evidência `runtime-installer-v5-02/final-01/payload-embedding.json`.

`build_installer.ps1` mantém a entrada `CATHORIZON_INSTALLER_PAYLOAD`, MSVC/SDK
locais e `CARGO_TARGET_DIR`. O helper de rede cresceu; o backend agora grava o
script em sua pasta exclusiva e chama `powershell -File`, evitando truncamento
de `EncodedCommand` pelo limite da linha de comando Windows.

O smoke final criou PID 56880 e descendentes em Job próprio, CDP em
127.0.0.1:51994, com perfil/TEMP/XDG descartáveis. O conjunto foi encerrado.
Entrada e snapshot permaneceram com o mesmo hash. `installation_executed=false`:
nenhum clique Instalar/Abrir, instalação, inicialização de Auto JB no perfil real,
WARP, Tor, engine, PATH ou registro foi solicitado pelo smoke. O ambiente não é
uma VM/hive separado; não houve rastreamento de efeitos incidentais do Windows.

O main ainda precisa renovar o setup da entrega, release.json, SHA256SUMS e
Source ZIP após incorporar estes fontes e relatórios. Instalação/remoção ponta
a ponta, UAC/MSI real, nova inscrição Cloudflare e Tor continuam sem validação
real nesta rodada. Não se declara paridade completa nem sucesso de chamadas de
modelo ou Auto JB em um provedor. O MSI é implementado e testado com mocks;
não foi instalado no host para fabricar evidência.
