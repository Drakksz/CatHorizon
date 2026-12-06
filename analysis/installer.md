# Recuperação estática do instalador CatHorizon

## Procedência

- Entrada: `C:\Users\Drakksz\Desktop\Nova pasta (6)\GambiarraInfinite-V5-Setup.exe`; 345701668 bytes.
- SHA-256: `e498513d726806d52ae504926980cc7c925061a83514b64fa48eb3444b15bb6b`.
- Executável e scripts extraídos não foram executados; endpoints não foram acessados.
- Original não foi alterado. O payload opaco não foi extraído nem descriptografado.
- `source/installer/LarpCode-Setup.iss` é fonte pública Inno de um instalador anterior. Não é fonte nem prova de equivalência do instalador V5 Rust.

## Identificação

- PE x64: máquina `0x8664`, base `0x140000000`, overlay em `0x16bc00`.
- Evidências de Rust, Tao 0.31.1, Wry 0.48.1 e WebView2; UI local em HTML/CSS/JavaScript dentro de janela nativa.
- Recursos Inno/Nullsoft não identificados. Texto `NSIS` no overlay não identifica o instalador.
- Assinatura Authenticode embutida: não constatada (diretório Security PE vazio).

## Recursos recuperados

- Template bruto: `recovered/installer/template.raw.bin`, começa no PE `0xf7dec` e termina logo após `</html>` em `0xfd666`; preserva bytes de formatação Rust.
- SHA-256 bruto: `da13ef0350904d227df3f3b0f6777492fa0c3fef44c63279fa3dfaee50714531`.
- Logo PNG 512×512 RGBA: extraído de `0xDCDFB`; PNG intacto. Ícones 16, 24, 32, 48, 64, 128 e 256 px e manifesto XML extraídos dos recursos PE.
- Manifesto: `asInvoker`, `longPathAware=true`; sem versão mínima de Windows declarada.
- `recovered/installer/manifest.xml` guarda os bytes exatos do recurso XML. Sete `icon-<px>.png` guardam cada recurso RT_ICON sem conversão.
- `icon-group.bin` e `version-info.bin` preservam os recursos PE originais. `installer.ico` é remontado do grupo e dos sete PNGs originais; só o cabeçalho e os offsets ICO são gerados.
- `template.format.bin` preserva também os três bytes de prefixo e o terminador do formato nativo. `ipc_bridge.js` preserva os 122 bytes reais da ponte WebView2; nenhum script foi executado.

## HTML CatHorizon e transformações

- Documento derivado: `native/installer/ui/index.html`; SHA-256 `871317301208ed474348b929c9bc60c94e21421eb3b0b68d698356cf025ef435`; 317451 bytes.
- CSS idêntico byte a byte. JavaScript idêntico, exceto o inicializador do destino. Estrutura, controles, canvas e animações vêm dos segmentos literais reais; não foram redesenhados.
- Cinco inserções foram reconstruídas a partir dos offsets originais, sem deslocamento causado pelo base64: `0xFAA7D` e `0xFACD4` recebem o mesmo PNG codificado; `0xFB43F` e `0xFB443` recebem destino escapado para HTML; `0xFB88E` recebe o destino serializado em JSON.
- Nome visível `GambiarraInfinite` e comando minúsculo `gambiarra` renomeados para CatHorizon. Versão `V5`/`5.0.0` mantida.
- O helper nativo monta o destino com segmentos `LOCALAPPDATA`, `Programs` e `GambiarraInfinite` (RVA `0x31F90–0x32249`; literais nos recursos de string). Equivalente CatHorizon: `%LOCALAPPDATA%\Programs\CatHorizon`.
- `%INSTALL_DIR%` é token de integração; main resolve `%LOCALAPPDATA%\Programs\CatHorizon`. Primeiro substitua o literal JavaScript inteiro `"%INSTALL_DIR%"` pelo caminho serializado em JSON. Depois substitua os dois tokens HTML restantes pelo caminho escapado, nesta ordem: `&`, `<`, `>`, `"`. Não insira um caminho Windows bruto dentro do literal JavaScript.
- `optNet` “Conexão otimizada” continua presente e marcado por padrão. Mantém os três flags originais `install_warp`, `connect_warp`, `enable_tor_auto`, todos derivados do mesmo checkbox. `optDesktop` e `optPath` também ficam preservados e marcados por padrão.
- Auto WARP mantém o rótulo original “Conexão otimizada”; não há remoção ou ocultação seletiva. A transição original troca o painel inteiro de opções pelo progresso ao instalar; preservada para fidelidade.
- Integração informada pelo caller: backend separado em `native/installer/src`, agente `agent8 ses_db3fea718ffeT9vdmHHvYleqBf`; manter os três campos opcionais e validar assinatura Authenticode do MSI antes da execução. Estado/implementação pertencem ao trabalho desse backend, fora desta recuperação UI.

### Contrato de mensagens observado

Mensagens UI → nativo via `window.ipc.postMessage`, ponte para `window.chrome.webview.postMessage`:

- Host deve injetar `recovered/installer/ipc_bridge.js` antes dos scripts da página. Nenhum fallback fictício ou simulação de instalação foi incluído.
- `drag`: arrasto da titlebar fora de botões; sem argumento.
- `minimize`: minimizar; sem argumento.
- `close`: fechar ou cancelar; sem argumento.
- `pick_dir`: abrir seletor; sem argumento. Callback `window.__onDirPicked(newPath)` atualiza texto e estado ao receber caminho não vazio.
- `launch`: abrir aplicativo após sucesso; sem argumento.
- JSON do botão Instalar: `cmd: "install"`, `install_warp`, `connect_warp` e `enable_tor_auto` leem o mesmo checkbox `optNet`; `desktop_shortcut` lê `optDesktop`; `add_path` lê `optPath`; `install_dir` contém `selectedInstallDir`.
- Nativo → UI: `window.__onProgress(pct, msg)` atualiza porcentagem e mensagem; `window.__onDone()` mostra sucesso/ação Abrir; `window.__onError(err)` mostra erro e reabilita botões.
- Template não estabelece schemas tipados, faixa/limites de porcentagem, validação de caminho, ordenação garantida, cancelamento durante execução nem efeitos internos do backend. Esses detalhes seguem desconhecidos.

## Instalação e remoção declaradas no nativo

- Destino padrão: `%LOCALAPPDATA%\Programs\GambiarraInfinite`; o instalador aceita destino alternativo e verifica escrita.
- Preparação encerra `GambiarraInfinite`, `electron`, `opencode-cli` e `whisper-server`, procura processos sob o diretório escolhido, limpa backup `.old.*` e certos arquivos antigos `LarpCode`.
- Fluxo embutido: extrair e verificar pacote, instalar executável e módulos locais de voz, gravar `gambiarra.cmd`, atalhos do Menu Iniciar GUI/CLI e atalho de Área de Trabalho condicional, incluir PATH por usuário opcional e registrar versão 5.0.0 em HKCU.
- Template original vincula os três flags WARP/Tor a um checkbox. O backend planejado deve torná-los opcionais e validar a assinatura Authenticode do MSI antes de executar; requisito registrado a pedido do caller, sem alegar implementação verificada nesta etapa.
- Árvore fornecida não contém executável separado de desinstalação. `UninstallString` PowerShell encerra `GambiarraInfinite` e `opencode-cli`, remove diretório, atalhos e registro.
- Remoção declarada não apaga o PATH inserido, chaves `GambiarraCode`, WARP, dados fora da instalação ou processo `whisper-server`.
- Há mensagem nativa de falha de inicialização do WebView2 em `0xDB490`. Dependências dentro do payload não foram inventariadas nesta tarefa.

## Limites e reprodução

- Overlay começa no offset `0x16BC00`; trailer de 92 bytes termina com `GMBV5VLT` e declara comprimento de payload coerente com o overlay.
- Marcadores estáticos incluem `VaultManifest`, `VaultEntryMeta`, `blake3_hex`, DEFLATE e falhas de autenticação. 7-Zip 26.06 não reconheceu o arquivo como archive. Nenhuma rotina de extração, chave ou autenticação foi contornada.
- Ferramenta `tools/recover_installer.py` valida SHA-256 e tamanho de entrada, percorre recursos PE com limites, valida CRC e dimensões PNG, confere o manifesto, verifica unicidade dos tokens de formatação e gera arquivo de evidência. `--verify-only` compara saídas sem escrevê-las.
- Reprodução a partir de `CatHorizon`: `python -B .\tools\recover_installer.py`; conferência: `python -B .\tools\recover_installer.py --verify-only`. A ferramenta recusa sobrescrever um recurso ou HTML alterado externamente após a recuperação registrada, incluindo a injeção de destino pelo main.
- A extração não prova paridade executada/renderizada. A aparência tem estrutura HTML fiel e dados de formatação comprovados; o caminho inicial final exige integração com backend CatHorizon.
- Correções desta revisão: offsets agora são sempre anteriores à expansão do base64; o inicializador é identificado como JSON, e a transição original para progresso foi restaurada. A verificação compara CSS, JavaScript e contrato IPC com o bruto sem executar os scripts.

## Arquivos produzidos

- `recovered/installer/template.raw.bin` — 22650 bytes; SHA-256 `da13ef0350904d227df3f3b0f6777492fa0c3fef44c63279fa3dfaee50714531`.
- `recovered/installer/template.format.bin` — 22654 bytes; SHA-256 `b638d884fbdff9d863e0a097e957942974aa551b2dbee31dbe8add2e0c31df3b`.
- `recovered/installer/logo.png` — 110555 bytes; SHA-256 `ce35477327b84f564523d83ea25a39a03a9feb7c1ff4b52da4d6b7b077c37fc5`.
- `recovered/installer/manifest.xml` — 599 bytes; SHA-256 `c49e12b411ba820555aa7d693881fb66907e32f8e0c27c0908955f12f24f1254`.
- `native/installer/ui/index.html` — 317451 bytes; SHA-256 `871317301208ed474348b929c9bc60c94e21421eb3b0b68d698356cf025ef435`.
- `recovered/installer/ipc_bridge.js` — 122 bytes; SHA-256 `4356f2e75661dd62f7231d47d20dc4011d87b0b3edc3b5768d89729f75a491fa`.
- `recovered/installer/icon-group.bin` — 104 bytes; SHA-256 `f47ff9946d0eeeb74dcb0f5ad549e5d6c341d1779b7c07895c5156c85248056c`.
- `recovered/installer/version-info.bin` — 732 bytes; SHA-256 `bf86ef966fdd4c6b4d7fb0c0e216e32e8b61e8052de345acc5669cc973ac6633`.
- `recovered/installer/icon-16.png` — 900 bytes; SHA-256 `fe9f9dca4fca788f0cf21f330550996794ac035d56b5e57099d2be3ea1df0a0f`.
- `recovered/installer/icon-24.png` — 1563 bytes; SHA-256 `27613467d9d576928cc75164fb0ba747aec011ac5c9c61abfd7068d67609ebb9`.
- `recovered/installer/icon-32.png` — 2345 bytes; SHA-256 `b93d95b940ae0f8febd4a13cc4b418db0a4d2871a6f535395a0b786a5b172d4d`.
- `recovered/installer/icon-48.png` — 4055 bytes; SHA-256 `7f0f51b75f037678825f8153bbad511b97335e0292ecc313266153f079013f91`.
- `recovered/installer/icon-64.png` — 6024 bytes; SHA-256 `9f1423d0e6a0c329823586576f570f6fdc5a8fda17f883f3cd16d3a1f2d0f357`.
- `recovered/installer/icon-128.png` — 15710 bytes; SHA-256 `dda3f2b92a4ce9abe1ff24586e51e1097533871247f8c106124135057908a45c`.
- `recovered/installer/icon-256.png` — 38701 bytes; SHA-256 `8d705095c55eb66e863e10660d58177a1da04281e8944ec440a5151f4fed4de6`.
- `recovered/installer/installer.ico` — 69416 bytes; SHA-256 `a47f01347f89ef7955dae2ea22eea231df49547a8ab542606feaa0bf176c1f6f`.
- `analysis/installer.json` — inventário estruturado completo; SHA-256 `7f25f3274b31e018fd8a457b32bf78afcbeff41f6343230ff217b72a68fc04b5`.
- Referência completa de offsets, hashes, recursos, substituições e contrato: `analysis/installer.json`.
