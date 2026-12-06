# CatHorizon 5.0.0 — smoke da interface corrigida

Resultado atual: **aprovado**, 12 verificações da WebView real. PNG e viewport
880×610, título `CatHorizon V5`, cabeçalho `Instalar.`, três checkboxes ON,
destino isolado, dois logos 512×512 e três flags true/false confirmados.
`installation_executed=false`: nenhum clique Instalar/Abrir ou transporte
nativo de instalação foi executado. O main ainda deve renovar a distribuição.

## Executável e evidências atuais

- Setup: `dist/validation-setup-next/CatHorizon-Setup.exe`, **347068416 bytes**.
- SHA-256: `331efa8f2459da9fcb85f378755aff3d033ff453cfe2c91d94834b63fb1df031`.
- Payload real: `dist/release-5.0.0/CatHorizon-Payload.zip`, SHA-256
  `ae84dfddb34dd7e55ecc9bcec218d67718af6c7e25578be59cc55ad210d92274`.
- Execução aprovada: `analysis/runtime-installer-v5-02/final-01/report.json`.
- [PNG inicial real](runtime-installer-v5-02/final-01/initial.png),
  [DOM inicial](runtime-installer-v5-02/final-01/initial.html),
  [valores observados](runtime-installer-v5-02/final-01/initial-dom.json),
  [captura local dos flags](runtime-installer-v5-02/final-01/ipc-capture.json).

O setup foi copiado para snapshot novo, mantido sob lock Windows contra escrita
e exclusão. Entrada e snapshot conservaram o hash após fechar o teste. Os
metadados PE confirmaram marca CatHorizon e versão 5.0.0; os sete PNGs do ICO
recuperado e o RGBA Tao também foram conferidos no PE real. Os PNGs dos dois
logos no DOM decodificam para o mesmo recurso original, SHA-256
`ce35477327b84f564523d83ea25a39a03a9feb7c1ff4b52da4d6b7b077c37fc5`.
Arte com licença `NOASSERTION`; nenhuma mudança em `index.html` ou recovered.

## Navegação corrigida e medidas

O HTML recuperado é servido pelo handler interno Wry no endereço exato
`cathorizon-installer://localhost/index.html`, mapeado no Windows para
`http://cathorizon-installer.localhost/index.html`. Somente esse documento pode
navegar; o ICO é servido à parte no caminho exato `/favicon.ico`. URLs externas,
queries e popups permanecem bloqueados. Não existe servidor HTTP externo ou
HTML injetado pelo harness para simular sucesso.

O log do snapshot registra início da navegação, requisição interna, início e
término de carga. O filtro antigo de `about:blank` com `with_html` foi removido;
não se afirma conhecer a URI que ele bloqueou, pois o build anterior não
registrava esse evento. A correção foi verificada pelo conteúdo real carregado.

Viewport e screenshot são 880×610, escala CSS, sem emulação. O host Win32 mede
882×612 em DPI 96; o critério do harness foi corrigido para admitir a borda de
1 px por lado sem modificar o conteúdo. Console e exceções observados via CDP
não apresentaram erros na execução final. O console não é rastreamento global.

## Captura do contrato sem instalação

O screenshot inicial precede a captura. O harness confere os hashes dos corpos
reais de `startInstall`, `spawnShock` e o wrapper Wry. `window.ipc` é imutável
e permanece intacto. Somente o método JS delegado
`window.chrome.webview.postMessage` é temporariamente substituído por uma
função que guarda strings; o método nativo salvo nunca é chamado.

O `startInstall()` real foi invocado duas vezes nesse contexto contido. Com
`optNet=true`, `install_warp`, `connect_warp` e `enable_tor_auto` vieram true;
com false, todos vieram false. `desktop_shortcut` e `add_path` ficaram true,
e o caminho correspondeu ao LOCALAPPDATA descartável. Não houve instalação
nem ativação do Auto JB no perfil real.

Descriptor, estados checked/disabled, atributos dos controles e lista de efeitos
do canvas foram restaurados em finally. `before-ipc.html` e `restored.html`
são idênticos. A captura Playwright acrescenta `style=""` aos três inputs;
essa diferença entre `initial.html` e o baseline posterior ao screenshot foi
registrada em `asset-and-dom-verification.json`. Não foi escondida nem
atribuída à instalação.

## Isolamento e encerramento

PID criado: **56880**; CDP somente em **127.0.0.1:51994**, com dono confirmado
no Job Object exclusivo. O processo foi criado suspenso, colocado no Job e
então retomado. USERPROFILE, APPDATA, LOCALAPPDATA, TEMP, XDG e dados WebView
ficaram na sandbox da execução. O screenshot veio do contexto CDP próprio,
sem interação com a GUI paralela do desktop.

O encerramento enviou WM_CLOSE às janelas próprias e finalizou somente o Job e
seus descendentes. `root_stopped=true`. Não houve kill por nome. O destino
descartável de instalação continuou inexistente. Nenhum MSI, WARP, Tor, engine,
desinstalador ou escrita PATH/registro foi solicitado nesta execução.

Variáveis descartáveis não criam VM ou hive de registro separado; efeitos
incidentais do Windows/WebView2 não foram rastreados. O estado WARP Connected
deixado pelo main não foi alterado por este agente. A evidência de transporte
real do main está separada em `analysis/warp-real-validation.json` e não é
resultado deste smoke da GUI.

## Histórico preservado e limites

- `runtime-installer-v5-01`: setup anterior com hash
  `d9055968b7fe5b34ec9c80cd171e51780226778310246a0b5878b0fe7aad92d6`,
  WebView preta/DOM vazio; todos os PIDs próprios encerrados.
- `runtime-installer-v5-02/report.json`: primeira correção carregou a UI;
  captura do IPC foi recusada por o wrapper ser imutável. Nenhum startInstall.
- `runtime-installer-v5-02/ipc-capture-01`: flags capturados sem transporte
  nativo; comparação contra o DOM anterior ao screenshot detectou os atributos
  adicionados pelo Playwright. Logs também mostraram favicon 403.
- `runtime-installer-v5-02/final-01`: recurso favicon local fornecido e
  comparação com o baseline correto; todas as 12 verificações passaram.

As falhas anteriores e seus snapshots não foram sobrescritos. A entrega final
antiga também não foi substituída. O main precisa promover/reempacotar o novo
setup e renovar release.json, SHA256SUMS e Source ZIP. Instalação/remoção,
UAC/MSI reais, Tor e chamadas de modelo permanecem fora deste smoke.
