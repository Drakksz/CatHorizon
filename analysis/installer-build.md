# CatHorizon — implementação e validação do instalador

Data: 6 de dezembro de 2026.

## Estado comprovado

O backend Windows foi implementado em Rust, com Tao 0.31.1, Wry 0.48.1 e
WebView2. Nove testes Rust, 42 regressões WARP offline e o smoke da GUI real
passaram. O novo setup com payload real está em
`dist/validation-setup-next/CatHorizon-Setup.exe`, SHA-256
`331efa8f2459da9fcb85f378755aff3d033ff453cfe2c91d94834b63fb1df031`.
Foi iniciado somente em snapshot para a GUI. Nenhuma instalação, engine,
WARP, Tor ou desinstalador foi executado por este agente. A conexão real WARP
foi testada separadamente pelo main e está em `analysis/warp-real-validation.json`.
MSI real continua não testado. O main deve renovar a distribuição final; a
entrega anterior não foi sobrescrita. O build recusa payload ausente/inválido.
Não foi demonstrada paridade funcional completa com o V5 original.

O HTML é responsabilidade da recuperação separada. Este trabalho não o alterou:
`native/installer/ui/index.html`, SHA-256
`871317301208ed474348b929c9bc60c94e21421eb3b0b68d698356cf025ef435`.
Os três controles originais continuam marcados por padrão. A janela nativa
reconstruída usa 880 × 610 unidades lógicas, conforme o vetor estático no
offset `0xD7C60` e o ponto de uso em RVA `0x221C0`, registrados em
`analysis/installer.json`. O grid recuperado mantém a coluna esquerda de
276 px, intervalo de 24 px e padding horizontal de 28 px. O smoke real confirmou
viewport e PNG 880×610 em DPI 96. A área cliente externa Win32 foi 882×612,
registrada separadamente no harness. Comparação por DPI com o original ainda
não foi realizada.

## Ícone e informações de versão

`build.rs` compila `ICON` e `VERSIONINFO` com o `rc.exe` do Windows SDK
disponível no ambiente MSVC. O `.rc` e o `.res` ficam em `OUT_DIR`; somente o
executável `CatHorizon-Setup` recebe o recurso no link. Não foi acrescentada
dependência Cargo nem instalado software global. O manifesto `asInvoker` e
`longPathAware` continua embutido pelo linker.

O ícone PE usa `recovered/installer/installer.ico`, SHA-256
`a47f01347f89ef7955dae2ea22eea231df49547a8ab542606feaa0bf176c1f6f`.
Esse ICO remonta o grupo original e conserva os sete PNGs de 16, 24, 32, 48,
64, 128 e 256 px. A inspeção do PE de teste confirmou cada `RT_ICON` byte a
byte com seu PNG recuperado, além do grupo `RT_GROUP_ICON` correspondente.
Procedência: `analysis/installer.json`, `analysis/installer.md` e o instalador
original de SHA-256
`e498513d726806d52ae504926980cc7c925061a83514b64fa48eb3444b15bb6b`.
Os recursos recuperados não foram alterados. A licença da arte é
**NOASSERTION**: não há licença verificada para atribuir à arte. A identidade
CatHorizon nos metadados não muda sua procedência nem lhe atribui licença aberta.

`FileVersion` e `ProductVersion` recebem integralmente `version` do
`package-manifest.json` validado, também exportado como
`CATHORIZON_PACKAGE_VERSION`; não recebem um valor fixo do crate. A parte
numérica anterior a `-` ou `+` precisa ter de um a quatro componentes entre
0 e 65535. Os campos numéricos PE são completados com zeros até quatro
componentes; sufixos permanecem nas strings. Marca, descrição, nome interno e
nome original são CatHorizon. O recurso usa tradução pt-BR/Unicode
`041604B0`, com comentário explícito sobre a arte `NOASSERTION`.

A janela Tao recebe `Icon::from_rgba` com
`native/installer/ui/window-icon.rgba`, 32 × 32 px, 4096 bytes, SHA-256
`677c49d79554c760c31e1c6e7034d9dc1ab71c0128a7d57cc4091a50084665a0`.
O arquivo deriva exclusivamente de `recovered/installer/icon-32.png`, SHA-256
`b93d95b940ae0f8febd4a13cc4b418db0a4d2871a6f535395a0b786a5b172d4d`.
A conversão determinística valida os CRCs PNG, descomprime os blocos IDAT e
desfaz os filtros PNG. Mantém os canais RGBA8 por linha, de cima para baixo,
com alpha não premultiplicado, sem redimensionar ou corrigir cores. A imagem
RGBA também foi localizada no executável linkado. O HTML, CSS, JavaScript e
seus recursos embutidos permanecem intactos. A exibição do ícone em uma janela
executada ainda não foi observada.

## Contrato com o packager

Entrada de build: `CATHORIZON_INSTALLER_PAYLOAD`, caminho para um ZIP ou para
o diretório stage. `tools/build_installer.ps1 -PayloadPath` define essa mesma
variável apenas durante o build e restaura seu valor anterior. A entrada deve
conter `package-manifest.json` diretamente na raiz, sem diretório intermediário.

O payload real fornecido pelo main está em
`dist/release-5.0.0/CatHorizon-Payload.zip`, SHA-256
`ae84dfddb34dd7e55ecc9bcec218d67718af6c7e25578be59cc55ad210d92274`.
O CLI público anterior não foi adotado como substituto do motor final.

O manifesto raiz exige `schema_version: 1`, `algorithm: "sha256"`,
`name: "CatHorizon"`, `version` e `files: [{path, size, sha256}]`.
O manifesto `engine/manifest.json` usa os mesmos campos de inventário, com
caminhos relativos ao próprio `engine`; `name` e `version` não são exigidos nele.
Metadados adicionais do packager são aceitos e os bytes originais dos
manifestos são preservados. O instalador verifica integridade e formato PE x64;
isso não comprova que o motor foi recompilado dos fontes. A comprovação de
origem continua no relatório do build do motor.

Arquivos obrigatórios:

- `CatHorizon.exe`;
- `CatHorizon-CLI.cmd`;
- `bin/cathorizon.cmd`;
- `engine/opencode-cli.exe`;
- `engine/manifest.json`;
- `package-manifest.json`.

ZIP aceita somente store ou deflate. Um diretório stage é convertido em ZIP
store com ordem estável. Arquivos não declarados, arquivos ausentes, hashes ou
tamanhos divergentes, inventários engine/raiz inconsistentes, caminhos fora da
raiz, nomes de dispositivos Windows, links e duplicatas sem distinção entre
maiúsculas e minúsculas são recusados. O limite expandido é 16 GiB e cada
manifesto tem limite de 4 MiB. Todo arquivo do produto precisa estar listado;
o manifesto raiz não lista a si mesmo. Tor e Whisper são opcionais no pacote,
mas selecionar Auto Tor exige os arquivos autorizados correspondentes.

Exemplo, após o packager produzir o produto real:

```powershell
powershell.exe -NoProfile -File .\tools\build_installer.ps1 -PayloadPath .\dist\package -OutputPath .\dist\CatHorizon-Setup.exe
```

Equivalente para Cargo:

```powershell
$env:CATHORIZON_INSTALLER_PAYLOAD = (Resolve-Path .\dist\CatHorizon-package.zip).Path
cargo build --locked --release --manifest-path .\native\installer\Cargo.toml --bin CatHorizon-Setup
```

O script usa Cargo disponível no PATH, importa `VsDevCmd.bat` de VS18
BuildTools no próprio processo quando `cl.exe`, `link.exe` ou `rc.exe` não estão
disponíveis e respeita `CARGO_TARGET_DIR`. A saída não pode sobrescrever o ZIP
de entrada nem ficar dentro do diretório de payload. Só copia o setup para o
destino de distribuição após Cargo concluir com sucesso; não executa o setup.

## Wizard e efeitos locais

Destino padrão: `%LOCALAPPDATA%\Programs\CatHorizon`. `pick_dir` abre o seletor
nativo. O inicializador exato `let selectedInstallDir = "%INSTALL_DIR%";` recebe
um literal JSON; os dois tokens restantes recebem escape HTML. As mensagens
`drag`, `minimize`, `close`, `pick_dir`, `launch` e o JSON `cmd: "install"`
seguem o contrato recuperado. `install_warp`, `connect_warp`,
`enable_tor_auto`, `desktop_shortcut` e `add_path` permanecem campos booleanos
independentes no backend; o HTML fiel fornece os três primeiros a partir de
`optNet`.

`__onProgress`, `__onError`, `__onDone` e `__onDirPicked` recebem argumentos
serializados em JSON. O backend só emite `__onDone` depois de concluir os
arquivos e as integrações solicitadas. Erros reabrem as opções e não são
convertidos em sucesso. Enquanto a instalação está em andamento, fechar a
janela é bloqueado; o usuário pode cancelar o MSI na própria interface Windows.
O aplicativo só é aberto pelo botão `launch` depois de uma instalação concluída.

WebView2 é verificado antes de abrir a interface. Falta ou falha do runtime
gera diálogo nativo com orientação para obter o Evergreen Runtime oficial;
nenhum runtime é instalado silenciosamente.

Os arquivos são extraídos para uma pasta exclusiva ao lado do destino e depois
publicados por renomeação. Uma instalação anterior reconhecida é preservada em
backup; destinos ocupados sem o manifesto e marcador desta implementação são
recusados. Nenhum processo é encerrado por nome. Uma falha de integração depois
da publicação mantém os arquivos no destino e informa instalação incompleta;
não há rollback automático de MSI, configuração WARP, atalhos ou registro.

Atalhos GUI e CLI são criados no Menu Iniciar e, opcionalmente, o atalho GUI
na Área de Trabalho. Somente `destino\bin` é acrescentado ao PATH do usuário;
os dois launchers do packager permanecem intactos. O namespace próprio é
`HKCU\Software\CatHorizon` e a entrada de remoção fica em
`HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\CatHorizon`.
O desinstalador usa um inventário dos arquivos registrados, preserva arquivos
não registrados, dados pessoais e WARP, e remove somente o segmento exato
`destino\bin` do PATH. A presença de um processo sob o destino gera pedido
para fechar o aplicativo; não provoca encerramento genérico de processos.
Os scripts locais de lançamento e remoção usam `ExecutionPolicy Bypass`
somente no processo filho, sem alterar a política persistida do Windows.

## Rede opcional e perfil efetivo

O checkbox `optNet` seleciona o fluxo automático ao clicar Instalar, sem diálogo
adicional `confirm_network`. UAC normal permanece quando necessário. WARP
existente com CLI/serviço assinados é reutilizado antes de baixar. MSI necessário
vem somente do endpoint HTTPS oficial Cloudflare, com validação de redirects,
Authenticode/publicador e lock contra escrita/exclusão até terminar o MSI.
Usa `/passive /norestart` com `RunAs`. `1638` exige instalação assinada existente;
`3010` reporta reboot e bloqueia a conclusão. Registro existente é preservado;
`registration new` só ocorre após ausência identificada. Sucesso exige modo proxy
40000, `Connected` e handshake SOCKS5 no loopback. Detalhes e limites:
`analysis/network-autoflow.md/json`.

Auto Tor exige `engine/deps/tor/{tor.exe,geoip}` ou `deps/tor/{tor.exe,geoip}`,
mais licença sob o mesmo diretório, todos cobertos pelo manifesto. O wrapper
dos atalhos verifica o hash do executável, usa SOCKS em `127.0.0.1:9150` e
controle com cookie em `127.0.0.1:9151`, compatíveis com o módulo fonte.
As duas portas precisam estar livres. O wrapper aguarda o log novo
`Bootstrapped 100%` e encerra apenas o processo Tor que criou quando a aplicação
termina. Não há download alternativo nem processo Tor global reaproveitado
por esse wrapper. O guard do próprio motor tem comportamento distinto,
descrito abaixo. A configuração gerada fica em `installer/torrc`; os dados
ficam no perfil próprio, em `data/opencode/tor/tordata`.

O host usa `%LOCALAPPDATA%\CatHorizon/{config,data,state,cache,webview2,engine}`.
O backend resolve `LOCALAPPDATA` diretamente do ambiente, igual ao host;
não usa um KnownFolder diferente para localizar essas preferências.
O wrapper configura os quatro `XDG_*_HOME` nesse mesmo root e
`OPENCODE_CONFIG_DIR=config/opencode`. `util/global-roots.ts` acrescenta
`opencode` ao `XDG_DATA_HOME`; portanto as preferências do motor são gravadas
em `%LOCALAPPDATA%\CatHorizon\data\opencode\larpcode-settings.json`, nunca no
perfil antigo em APPDATA. A gravação preserva os outros campos existentes,
recusa JSON inválido e links, e publica o arquivo por renomeação. Esses dados
permanecem após desinstalação.

`autoRotate` acompanha `connect_warp || enable_tor_auto`. Se WARP foi
selecionado, `egress="warp"` e `forceTor=false`; somente Tor selecionado usa
`egress="tor"` e `forceTor=true`. Com ambos desligados, `autoRotate=false` e a
saída previamente configurada é preservada. Nenhuma opção fictícia de saída
"off" é escrita: a fonte só aceita `warp` ou `tor`. Ambiente tem precedência
sobre o arquivo, conforme `util/larpcode-settings.ts`.

**`optNet` desmarcado não garante engine sem rede.** O plugin
`core/src/plugin/larpcode-ua-spoof.ts` chama `ensureEgress()` no startup,
independentemente de `autoRotate`; a saída padrão da fonte é WARP.
`core/src/larpcode-egress.ts` pode conectar WARP ou iniciar e rotear Tor.
O módulo Tor fonte também pode reaproveitar uma porta de controle já aberta.
Assim, os limites de processo próprio deste wrapper não demonstram os mesmos
limites em todos os caminhos internos do motor. Este backend não modifica
esses módulos, que estão fora de sua área. Nenhum teste desta entrega iniciou
o motor, realizou rotação, usou provedores externos ou alterou rotas globais.
O teste do startup com `optNet` desligado continua pendente em ambiente isolado
com contenção dos efeitos de rede.

Essas observações descrevem a árvore fonte examinada antes da integração
final do V5 recuperado. O agente responsável pelo motor deve reconferir os
mesmos efeitos no artefato final; o instalador não toma o CLI público anterior
como substituto desse motor.

O wrapper fornece `LARPCODE_TOR_BIN`, `LARPCODE_TOR_GEOIP` e a variável real
`LARPCODE_CURL_IMPERSONATE` quando o helper está no pacote. O host e o launcher
CLI do packager precisam fornecer os mesmos helpers nos caminhos de entrada
que não passam por esse wrapper; eles não são alterados por este backend.

## Verificação executada e limites

- `cargo test --locked --offline --no-default-features --features ui --lib --quiet`:
  9 passaram. Casos: store/deflate e extração temporária; conteúdo divergente,
  ausente ou não declarado; manifesto engine inconsistente; PE inválido;
  caminhos Windows; colisão de nomes; escape HTML/JSON; flags IPC e preflight
  Tor, navegação interna exata e Auto JB fresh/existing/concorrência. Os PE
  mínimos de teste são fixtures e nunca viraram payload de release.
- `cargo clippy --locked --offline --no-default-features --features ui --lib -- -D warnings`:
  passou sem avisos.
- `cargo fmt --all`: executado.
- Parser PowerShell: os quatro scripts têm sintaxe válida, sem executar seus
  fluxos de rede, lançamento ou remoção.
- Build negativo sem `CATHORIZON_INSTALLER_PAYLOAD`: recusado com
  `Payload real ausente`.
- `powershell.exe -NoProfile` com PATH sem MSVC e payload inválido:
  importou MSVC e recusou o payload no build; nenhuma saída de setup foi criada.
- Build completo do bootstrapper com fixture sintética e `CARGO_TARGET_DIR`
  absoluto em `%TEMP%\opencode`: link concluído e saída copiada apenas para o
  diretório temporário do teste. O setup não foi executado nem distribuído;
  o resultado não comprova a presença do produto real. O link foi refeito com
  os fontes finais e as cópias executáveis de teste foram removidas.
- Ajuste de recursos PE: `cargo check --locked --offline --bin CatHorizon-Setup`
  e link com `rc.exe` do SDK `10.0.26100.0` passaram em temporários. O payload
  sintético usou `7.11.13-icon-check+offline`, diferente do crate `5.0.0`;
  `FileVersion`/`ProductVersion` conservaram a string e os campos numéricos
  resultaram em `7.11.13.0`. Sete PNGs do ICO, manifesto e RGBA foram conferidos
  no PE. Todas as cópias executáveis sintéticas foram removidas, inclusive a
  intermediária em `target/debug/deps`, sem execução ou distribuição. Os sete
  testes anteriores não foram repetidos neste ajuste
  de recursos, que não muda a lógica de instalação. A verificação de rede
  independente continua documentada em `analysis/warp-validation.md/json`.

- Regressão WARP atualizada: 42/42 casos offline, sem WARP/MSI/HTTP externo.
- Setup real novo compilado em Release; smoke em
  `analysis/runtime-installer-v5-02/final-01` passou com 12 verificações, flags
  capturados sem transporte nativo, DOM restaurado e PNG real 880×610.
- Logos do DOM, sete PNGs dos recursos PE, RGBA Tao e VERSIONINFO 5.0.0
  conferidos no novo setup real. Evidências em `installer-ui-validation.md/json`.

Auto JB novo: após publicar os arquivos e antes de `done`, criação exclusiva de
`data/opencode/larpcode-abliterated.json` com `enabled=true, profile=auto` somente
se ausente. Existentes OFF/custom/JSON inválido não são lidos nem sobrescritos;
erros de acesso ou diretório bloqueiam a conclusão. Os testes usam temporários.

Pendente: main renovar a distribuição final e Source ZIP, instalação/remoção
ponta a ponta em ambiente descartável, UAC/MSI e download reais, Tor e integração
com engine em execução. O transporte WARP existente foi testado pelo main em
relatório separado; isso não comprova uma instalação MSI nova. Nenhuma
credencial ou preferência do perfil real foi lida ou alterada por este agente.
