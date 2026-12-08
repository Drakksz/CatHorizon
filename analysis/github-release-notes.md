CatHorizon 0.2.0 adiciona o **CatHorizon Studio** e melhorias seguras de rede,
gateway, diagnósticos, backups e atualizações verificadas inspiradas no
OpenNexus (licença MIT, ver `notices/OpenNexus-LICENSE`), preservando
integralmente Auto JB, `/jb`, `autojb`, Marketplace público de Jailbreaks,
marca de gato, Infinite restrito aos 9 provedores originais, exclusões do
gateway local (`127.0.0.1:4199/v1`) e leitura somente leitura do
`opencode.jsonc`.

### Novidades da `0.2.0`

- **CatHorizon Studio (6 abas CSP `'self'` em `v5-web`, sem alterar chunks SolidJS):**
  - **Aparência:** 9 paletas curadas + construtor de tema personalizado, 53
    wallpapers ASCII procedurais animados (com pausa automática ao ocultar/perder
    foco e vidro fosco), wallpaper imagem/GIF (até 25 MiB, validação por magic
    bytes), borda prismática interativa no composer e mascotes pixel-art com o
    gato CatHorizon como padrão.
  - **Uso & Handoff:** HUD de tokens e heatmap de atividade de 84 dias lidos em
    modo somente leitura do banco local, status/uso local do Claude Code CLI e
    geração de handoff de sessão em 1 clique.
  - **Auto JB+ & Backups:** preserva todo o Auto JB existente e acrescenta
    verificação de carregamento no banco local, sincronização opcional (opt-in)
    em bloco delimitado no `AGENTS.md` do projeto (`<!-- CatHorizon:jb:start/end -->`)
    com trava de revisão e linha do tempo de backups nomeados com manifesto
    SHA-256 e restauração em 1 clique.
  - **Catálogo Dev:** 59 itens curados e auditados (45 skills offline + 14
    templates MCP benignos), filtro **Instalados**, carrinho em lote, barra de
    progresso ao vivo e testador JSON-RPC stdio de MCPs com mascaramento de
    segredos.
  - **Scanner Estático Offline:** inspeção 100% local e read-only de pastas,
    `.zip` (com proteção contra zip-slip e symlinks), `.exe`, `.dll` e scripts
    para hooks de build, webhooks, PE disfarçado, entropia/packers/Authenticode,
    PowerShell ofuscado e SHA-256.
  - **Sistema, Gateway & Updates:** failover opt-in (`429`/`502`/`503`) com
    cooldown persistido, SSE diferido e higienização de contexto no gateway
    `127.0.0.1:4199/v1` (mantendo HTTP 404 pré-SSE para modelos excluídos ou
    desconhecidos), diagnósticos unificados + reparos seguros e atualizador
    verificado fixado em `Drakksz/CatHorizon` (`release.json` + `SHA256SUMS` +
    checagem PE32+ x64 e SHA-256 no host Rust antes de executar
    `CatHorizon-Setup.exe` como `asInvoker`).
- **Mídia local GSMTC:** popover compacto de controle Spotify / SoundCloud na
  barra superior sob demanda (sem janela de console).
- **Rede, CLI e Host Rust:** detecção de vazamento WARP (`warp=off` no
  `/cdn-cgi/trace`) + `tunnel endpoint reset`, fallback condicional `MASQUE` no
  setup de rede, parser completo de Tor Control + `SETCONF ExcludeExitNodes` em
  memória (sem `SAVECONF`), `cathorizon doctor --json`, AppUserModelID
  (`CatHorizon.Desktop`), DWM dark titlebar, trim de memória ao minimizar e
  persistência de geometria da janela.

### Validação (`20261208-063904-492b34`)

- Conformidade `0.2.0`: `16/16` PASS (`0` hits proibidos, `WIRE_VERSION = "2.3.0"`,
  9 provedores Infinite, 4 excluídos no gateway, MIT OpenNexus, CSP `'self'`).
- Motor compilado (fixtures locais): `5/5` contratos API, `56/56` gateway,
  `56/56` editor de provedores, `25+1` hooks Auto JB V5, `25/25` CatHorizon
  Studio (HTTP + Playwright, `page_errors: []`, `console_errors: []`, 9
  capturas revisadas) e `23/23` Gateway UI.
- Host, instalador e rede: `26/26` Rust desktop, `7/7` `bridge.cjs`, `10/10`
  Rust instalador, `61/61` rede offline, `22/22` launch egress, `34/34` Tor,
  `35/35` logs.
- Instalação e reinstalação reais via WebView2: `100%` em ambas, `39/39`
  arquivos conferidos, atalhos gráficos sem console (`launch.vbs`), CLI
  interativa (`-NoExit`) e preferências Auto JB preservadas byte a byte.
- Aplicativo e CLI instalados: `16/16` verificações sem erros JavaScript (com
  `opencode.jsonc` importado e preservado, WARP conectado, proxy `:8787`
  saudável, Marketplace público sem chave e Sobre exato `"Aqui é o Brasil
  caralho"` sem Discord), `cathorizon v0.2.0` e `cathorizon doctor --json`
  `16/16` verdes.

Relatório técnico completo, hashes e limites (incluindo `runtimeParityVerified:
false`, ausência de inferência remota e de varredura antivírus nesta rodada):
`analysis/version-0.2.0-validation.md`.

Artefatos: `dist/release-0.2.0`; release: `v0.2.0`; captura:
`CatHorizon-0.2.0.png`; destino de entrega:
`%USERPROFILE%\Desktop\CatHorizon-0.2.0`. Identificação e hashes:
`release.json` e `SHA256SUMS`.

Windows 10/11 x64, WebView2 e runtimes Visual C++/OpenMP são necessários. A
instalação padrão fica em `%LOCALAPPDATA%\Programs\CatHorizon`; uso em `USO.md`.
