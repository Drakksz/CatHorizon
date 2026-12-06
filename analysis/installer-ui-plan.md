# CatHorizon — plano de smoke da interface do instalador

Estado: **smoke do setup corrigido aprovado** em
`analysis/runtime-installer-v5-02/final-01`. A WebView vazia da primeira versão
permanece documentada em `runtime-installer-v5-01`. Resultados factuais,
screenshot e limites estão em `analysis/installer-ui-validation.md/json`.
`installation_executed=false`; nenhum IPC nativo de instalação foi enviado.

## Entrada e execução futura

Ferramenta: `tools/smoke_installer_ui.py`. Exige Windows com desktop interativo,
o Python 3.13 e o pacote Playwright já instalados. Não instala pacotes ou
browsers, não compila setup e não usa um navegador iniciado pelo Playwright.
Anexa CDP somente à WebView do processo que a ferramenta criou.

O main deve fornecer `--exe` com o **CatHorizon-Setup.exe final** e
`--expected-sha256` obtido da verificação da distribuição final. O hash da
execução está no relatório; novas execuções continuam exigindo hash explícito.
Originais, seus hashes conhecidos, entradas de
`source/`, `recovered/`, `native/` e versões sintéticas são recusados. Também
são exigidos metadados PE de marca CatHorizon e versão de produto válida.
O hash indicado pelo operador identifica os bytes; a prova de origem do motor
permanece com o build e os relatórios de distribuição do main.

`--output` deve apontar para uma pasta **nova**, cujo pai já exista. A
ferramenta nunca sobrescreve uma execução anterior. Exemplo futuro, somente
após conferir a distribuição:

```powershell
$python = 'C:\Users\Drakksz\AppData\Local\Programs\Python\Python313\python.exe'
$finalHash = '<SHA-256 real de CatHorizon-Setup.exe na distribuição final>'
& $python -B -I .\tools\smoke_installer_ui.py --exe .\dist\CatHorizon-Setup.exe --expected-sha256 $finalHash --output .\analysis\installer-ui-final-001
```

O placeholder acima é recusado pela ferramenta. Não executar com fixture nem
substituir a entrada pelo instalador GambiarraInfinite original.

## Snapshot, ambiente e processo

O executável é aberto com `CreateFileW`, leitura e apenas compartilhamento de
leitura. Escrita e exclusão ficam bloqueadas enquanto o handle está aberto.
Uma cópia é criada em `output/snapshot/CatHorizon-Setup.exe`, conferida por
SHA-256 e mantida com o mesmo bloqueio durante a execução. Links, junctions,
caminhos de rede/dispositivo e alternate data streams são recusados. Os bytes
da entrada e do snapshot são reconferidos ao terminar normalmente.

`USERPROFILE`, `HOME`, `APPDATA`, `LOCALAPPDATA`, `TEMP`, `TMP`, `TMPDIR`, os
quatro diretórios XDG, `OPENCODE_CONFIG_DIR` e o user data da WebView apontam
somente para `output/sandbox`. O processo filho recebe um ambiente construído
por allowlist; configurações, credenciais e argumentos WebView herdados não
são copiados. O PATH do processo contém somente System32. O PATH e o registro
do usuário não são escritos por esse procedimento.

A porta é reservada em `127.0.0.1` e liberada imediatamente antes de retomar o
setup. O ambiente recebe exclusivamente:

```text
WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=<porta livre> --remote-debugging-address=127.0.0.1
```

Não há `--no-sandbox`, `--disable-web-security`, `--remote-allow-origins=*` ou
emulação de viewport. O dono da porta é conferido com `GetExtendedTcpTable`:
precisa pertencer ao Job Object privado, com bind em `127.0.0.1`. Porta tomada
por outro processo ou listener exposto em endereço distinto causam falha.
As requisições HTTP da ferramenta são somente para o endpoint CDP local, com
proxy e redirecionamento desabilitados.

O setup é criado suspenso, atribuído a Job Object exclusivo com
`KILL_ON_JOB_CLOSE` e só então retomado. Falha na atribuição interrompe o
processo ainda suspenso. A linha de comando é montada por argv com a cotação
Windows de `subprocess.list2cmdline`, sem shell nem argumentos livres.

Ao terminar, a ferramenta envia `WM_CLOSE` apenas às janelas do PID criado.
Se necessário, encerra somente o Job privado e seus descendentes WebView.
Não pesquisa ou encerra processos por nomes genéricos como `electron`.
O driver Playwright apenas desconecta CDP; não envia `Browser.close`.

## Evidências e critérios

O screenshot vem da **WebView real do setup final em execução**, não de um
HTML avulso. `initial.png` usa pixels CSS da viewport real, sem resize nem
emulação: exige 880 × 610. São registrados também o tamanho físico da área
cliente da janela Tao, o DPI e o tamanho lógico. O harness admite até 2 px a
mais no host Win32 para sua borda, exigindo conteúdo e PNG exatamente 880×610.
Não reduz nem emula a viewport para fazer o teste passar.

São exigidos:

- título do documento CatHorizon, aceitando o sufixo original `V5`;
- título animado já estabilizado em `Instalar.`;
- exatamente `optNet`, `optDesktop` e `optPath`, todos `checked=true`;
- caminho visível, atributo title e `selectedInstallDir` iguais a
  `LOCALAPPDATA` descartável seguido de `Programs\CatHorizon`;
- os dois logos carregados com dimensões naturais positivas;
- opções visíveis, botão Instalar habilitado e Abrir oculto;
- nenhuma exceção JavaScript ou mensagem de console de nível error/assert
  observada pelo CDP;
- nenhum diretório do produto instalado no destino descartável.

`initial.html` e `initial-dom.json` são capturados junto ao PNG. Console e
exceções ficam em `console.json`; `console.csv` usa `csv.writer`, todos os
campos entre aspas e proteção de prefixos interpretáveis como fórmula.
`ui-checks.json` e `report.json` separam observações, critérios, falhas e
limites. CDP pode recuperar console bufferizado disponível, mas as observações
de Log/Network só começam após anexar; não há captura de tráfego do sistema.

## Três flags sem executar instalação

O screenshot e o DOM iniciais são obtidos **antes** do teste de IPC. A
ferramenta compara os corpos de `startInstall` e `spawnShock` com os hashes
conhecidos da UI recuperada. Se divergirem ou o wrapper Wry não for o esperado,
falha sem invocar `startInstall`.

Wry define `window.ipc` imutável. Essa referência fica intacta: somente o método
JavaScript delegado `window.chrome.webview.postMessage` é temporariamente
substituído por um capturador que armazena strings. O método nativo salvo nunca
é chamado. O corpo exato do wrapper também é conferido antes de invocar a UI.
O `startInstall()` real é invocado por JavaScript com `optNet=true` e depois
`false`; não ocorre clique no botão Instalar. Confere os campos
`install_warp`, `connect_warp` e `enable_tor_auto`, todos acompanhando a opção,
além do schema e destino. `desktop_shortcut` e `add_path` permanecem true.

O bloco `finally` restaura o descriptor original do método delegado, atributos
dos controles, estados disabled/checked e a lista de efeitos do canvas.
O DOM é comparado com o baseline após screenshot e antes do IPC. A captura
Playwright pode deixar `style=""` nos inputs; isso é registrado, sem editar o
HTML fonte. Capturar `cmd=install` em memória não
constitui instalação: o relatório registra explicitamente
`installation_executed=false` e `native_transport_invoked=false`.

Não são acionados `launch`, seletor de pasta, atalhos, PATH, MSI, WARP, Tor,
engine ou desinstalador. A configuração optNet não é salva no produto.

## Falhas e limites

Falha de CDP, WebView2 ausente, timeout, processo encerrado, UI divergente,
erro de console ou restauração incompleta produzem status failed e o erro
concreto em `report.json`. Não existe fallback para HTML simulado, screenshot
fabricado ou resultado de sucesso sem observação. Falhas de preflight antes
de criar output aparecem em JSON no console.

Redirecionar variáveis não cria uma conta Windows, sandbox de segurança ou
hive de registro separado. O próprio WebView/Windows pode consultar o perfil
do usuário e chaves do runtime. A ferramenta não solicita escritas de registro,
PATH ou rede do produto, mas não comprova ausência de efeitos incidentais do
sistema. Isolamento de sistema completo requer a execução futura em uma conta
ou VM descartável. Esse limite não muda a proibição de comandos de instalação.

O snapshot e o perfil descartável ficam em output para inspeção após fechar os
processos; não são artefatos de distribuição. Sem instalação, conectividade,
motor ou original em execução, este smoke não demonstra paridade funcional.
