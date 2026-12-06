# CatHorizon: host nativo Windows

Este host é uma implementação independente em Rust. Não representa o código-fonte recuperado do executável original. O splash em `native/desktop/ui/splash.html` foi preparado por outro responsável a partir do recurso recuperado; este trabalho não altera esse arquivo nem os originais.

## Ícones e metadados Windows

`build.rs` compila um recurso Windows com `rc.exe` e o vincula somente ao binário `CatHorizon`. O ICO de entrada é `recovered/installer/installer.ico`, SHA-256 `a47f01347f89ef7955dae2ea22eea231df49547a8ab542606feaa0bf176c1f6f`. Ele contém os sete PNGs recuperados, de 16, 24, 32, 48, 64, 128 e 256 px. A conferência estática do executável final confirmou que os sete recursos `RT_ICON` mantêm os bytes desses PNGs e que `RT_GROUP_ICON` coincide byte a byte com `recovered/ui/pe-group-icon-1-lang-1033.bin`. Nenhuma imagem foi redesenhada ou reamostrada.

A janela Tao usa `Icon::from_rgba(..., 32, 32)` e `WindowBuilder::with_window_icon`. Sua entrada é o PNG `recovered/ui/pe-icon-3-32x32-lang-1033.png`, SHA-256 `b93d95b940ae0f8febd4a13cc4b418db0a4d2871a6f535395a0b786a5b172d4d`, idêntico ao membro de 32 px do ICO. Esse PNG já é RGBA8, não entrelaçado. Foi decodificado com Pillow `12.3.0` para `native/desktop/ui/window-icon.rgba`: 4.096 bytes, SHA-256 `677c49d79554c760c31e1c6e7034d9dc1ab71c0128a7d57cc4091a50084665a0`. A disposição é linha a linha, de cima para baixo, com canais R, G, B, A de 8 bits e alfa sem pré-multiplicação. Não houve mudança de dimensões, perfil de cores ou valores dos pixels. Um segundo decoder, escrito com `struct`, `zlib` e filtros PNG da biblioteca padrão Python, produziu os mesmos bytes. O bloco RGBA exato também foi localizado no executável final.

Para reproduzir a conversão, execute na raiz com Pillow disponível:

```python
from pathlib import Path
from PIL import Image
with Image.open("recovered/ui/pe-icon-3-32x32-lang-1033.png") as image:
    assert image.mode == "RGBA" and image.size == (32, 32)
    Path("native/desktop/ui/window-icon.rgba").write_bytes(image.tobytes("raw", "RGBA"))
```

O recurso `VERSIONINFO` foi criado para CatHorizon: versão fixa de arquivo e produto `5.0.0.0`, strings `FileVersion=5.0.0.0`, `ProductVersion=5.0.0`, `ProductName=CatHorizon`, `InternalName=CatHorizon` e `OriginalFilename=CatHorizon.exe`. `FileDescription` e `Comments` identificam o host independente. Não foram copiados editor, copyright ou metadados do produto original; não há `CompanyName` ou `LegalCopyright` nesses recursos. O `VERSIONINFO` e os ícones usam idioma de recurso 1033; as strings usam código de página Unicode 1200.

O compilador observado foi Windows SDK `10.0.26100.0/x64/rc.exe`, versão de arquivo `10.0.26100.8249`. O script PowerShell importa `VsDevCmd.bat` se `cl.exe` ou `rc.exe` estiverem ausentes no PATH. `RC` pode indicar outro caminho de compilador; nenhuma dependência Rust foi adicionada. O ICO é resolvido a partir de `CARGO_MANIFEST_DIR/../../recovered/installer/installer.ico`, e a fonte `.rc` e o `.res` são gerados em `OUT_DIR`. Uma compilação isolada desses recursos passou em uma árvore temporária relocada, com espaços e acento no caminho e diretório de trabalho externo. Isso valida a localização dos inputs; não constitui uma segunda compilação completa do aplicativo nessa árvore.

O source ZIP deve conservar `recovered/installer/installer.ico` e o novo `native/desktop/ui/window-icon.rgba`, além dos demais fontes. O build usa o RGBA já gerado e não exige Python ou Pillow. A procedência do PNG continua documentada em `recovered/ui`; o splash permanece com seu hash anterior.

A arte recuperada, inclusive sua conversão RGBA, mantém licença `NOASSERTION`, conforme `notices/ASSETS.md`. Embutir os mesmos pixels não concede nem declara direitos de autoria ou redistribuição. O código do host e seus metadados permanecem identificados como implementação independente.

## Contrato de integração

O pacote coloca `CatHorizon.exe` ao lado de `engine/`. O manifesto é exatamente:

```json
{
  "schema_version": 1,
  "algorithm": "sha256",
  "files": [
    { "path": "opencode-cli.exe", "size": 123, "sha256": "64 hexadecimal characters" }
  ]
}
```

Cada `path` é relativo à pasta `engine`. Dependências e recursos necessários devem constar em `files`. O host valida tamanho e SHA-256 de todos os arquivos listados antes de executar o engine. O manifesto identifica integridade em relação ao pacote fornecido; não é uma assinatura nem comprova a origem de um pacote alterado junto com seu manifesto.

`CatHorizon.exe --extract-engine [--package-dir DIR]` lê `DIR/engine/manifest.json` e instala exclusivamente os arquivos listados em `%LOCALAPPDATA%/CatHorizon/engine`. Sem `--package-dir`, `DIR` é a pasta do próprio executável. O procedimento verifica o pacote, copia para uma pasta temporária no mesmo volume, verifica novamente e troca a pasta. Uma instalação anterior é preservada em `.engine-backup-<random>`; falha na troca tenta restaurá-la. Arquivos não listados não são copiados. Não há download nem extração do vault original.

`CatHorizon.exe --verify-engine DIR` verifica sem executar. `--self-test` verifica contratos básicos sem iniciar engine nem escrever perfil. `--version` identifica apenas o build deste host.

## Descoberta e execução

O host procura primeiro `%LOCALAPPDATA%/CatHorizon/engine/opencode-cli.exe`, depois `engine/opencode-cli.exe` adjacente. Uma instalação existente inválida causa erro explícito, sem substituição silenciosa pelo pacote adjacente.

O processo usa `serve --hostname 127.0.0.1 --port <porta-efêmera>`. Usuário e senha são gerados com aleatoriedade do sistema e enviados por `OPENCODE_SERVER_USERNAME`/`OPENCODE_SERVER_PASSWORD`; a senha também é enviada pelo nome atual `OPENCODE_PASSWORD`. A reserva da porta precisa ser liberada antes da chamada ao CLI, pois esse contrato não aceita um socket herdado. Readiness autenticado confere o PID do processo iniciado para impedir que outro listener seja aceito por engano.

O ambiente do sidecar resolve os helpers abaixo de `engine.parent()/deps`, usando o engine selecionado tanto no pacote adjacente quanto na instalação extraída. Arquivos existentes definem `LARPCODE_TOR_BIN=deps/tor/tor.exe`, `LARPCODE_TOR_GEOIP=deps/tor/geoip` e os dois aliases `LARPCODE_CURL_IMPERSONATE` e `LARPCODE_IMPERSONATE_BIN` para `deps/impersonate/curl-impersonate.exe`. A pasta `deps/whisper`, quando existe como diretório, define `GAMBIARRA_WHISPER_DIR`. Os valores são caminhos completos passados diretamente a `Command::env`, inclusive quando contêm espaços. Caminhos existentes passam pela mesma recusa de links e pontos de reanálise do host. Helpers ausentes ou com tipo incorreto não criam overrides; configurações herdadas permanecem, como no launcher CLI. Nenhum helper é executado durante a montagem do comando ou nos testes.

O nome atual do curl é confirmado por `source/packages/util/src/larpcode-impersonate-fetch.ts`; o nome legado é mantido para compatibilidade com o wrapper original. Esse contrato acompanha os mesmos caminhos declarados em `tools/package_release.py`. Auto JB e WARP permanecem sem alterações; esta integração não inicia nem reconfigura a rede global.

A fonte pública presente neste workspace não implementa `/api/global/health`: `source/packages/protocol/src/groups/server.ts` declara `GET /api/info`, `POST /api/pair` e `GET /auth/connect/:code`. `source/packages/server/src/process.ts` retém `/api/info` até a inicialização. Readiness exige resposta JSON HTTP 200, versão não vazia e PID exato. O limite é 90 segundos, com limites individuais de conexão/leitura. O host também exige HTML com scripts na raiz do engine, recusando pacotes sem frontend. Depois, obtém um código pelo endpoint autenticado `/api/pair` e navega ao link de pareamento. O próprio engine instala seu cookie de sessão HTTP-only e redireciona para o frontend compilado. Nenhuma tela principal é criada pelo host e a senha não é inserida na URL; o código temporário de pareamento usa o caminho previsto pela API.

Há uma diferença factual na fonte: `source/packages/server/src/auth.ts` fixa o usuário como `opencode`, ignorando `OPENCODE_SERVER_USERNAME`. Quando a tentativa com usuário aleatório retorna 401, o host tenta esse usuário confirmado pela fonte, mantendo a senha aleatória. O host sinaliza esse modo de compatibilidade. Um engine que passe a honrar a variável usa o usuário aleatório sem essa alternativa.

## Perfil e supervisão

Configuração, dados, estado, cache e perfil WebView2 ficam abaixo de `%LOCALAPPDATA%/CatHorizon/`. O host define `XDG_CONFIG_HOME=<raiz>/config`, `XDG_DATA_HOME=<raiz>/data`, `XDG_STATE_HOME=<raiz>/state`, `XDG_CACHE_HOME=<raiz>/cache` e `OPENCODE_CONFIG_DIR=<raiz>/config/opencode`, correspondendo ao perfil compartilhado com o launcher CLI. A pasta de trabalho inicial é a raiz desse perfil; configurações injetadas e o endereço de um servidor herdado são retirados do ambiente do processo filho. Isso não constitui um sandbox do engine nem altera suas funcionalidades.

Readiness ignora proxies herdados do ambiente, limita conexão/leitura/escrita e aplica prazo total de três segundos por requisição. HTML é limitado a 2 MiB. O evento de carregamento concluído confirma navegação; a hidratação e o comportamento do aplicativo ainda exigem teste com o engine real reconstruído.

O sidecar entra em um Windows Job Object com `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`. Fechar ou reiniciar o host encerra a árvore do sidecar e recolhe o processo principal. A supervisão também informa término prematuro. A atribuição ao Job Object ocorre imediatamente após `spawn`; não há suspensão prévia do processo. Falhas de criação ou atribuição encerram o filho e aparecem como erro. O splash é criado antes da verificação do engine; uma falha mantém mensagem explícita e diálogo nativo. O pareamento/navegação tem limite adicional de 30 segundos e exige evento de carregamento concluído do WebView. O executável usa o subsistema Windows para não abrir um console ao iniciar a interface; comandos CLI são verificáveis por pipes e códigos de saída.

## Bridge e segurança

`native/desktop/src/bridge.js` é código próprio, explicitamente identificado. O pacote do host e sua entrada raiz em `Cargo.lock` têm versão `5.0.0`; a descrição continua identificando uma implementação independente. A bridge injeta essa versão e a revisão opcional `CATHORIZON_BUILD_REVISION`, resultando em `5.0.0+local` no build local. Não inventa versão recuperada, hash de proteção ou selo. `__GAMBIARRA_RUST__` e `electron.larpcode` são aliases de compatibilidade. O bridge preserva os indicadores de atualizador indisponível observados no template: `ready: false`, `ok: false`, assinatura inerte de evento e luminância constante `0.06`.

O protocolo conserva `{id, method, params}` e o envelope `{id, ok, result, error}`, acrescentando uma capacidade aleatória `token`. Rust exige origem exata do sidecar, token correspondente, método enumerado e argumentos com campos conhecidos. O bridge é injetado apenas na janela principal da origem local. Navegação principal permanece nessa origem; pedidos de nova janela só podem abrir `http`, `https` ou `mailto` pela API Windows.

Métodos implementados: `pickDirectory`, `pickFiles`, `saveFile`, `openPath`, `revealPath`, `openExternal`, `restart`, `themeGet`, `themeSet`, `confirmDialog`, `toggleFullscreen`. Seleção e confirmação usam diálogos locais reais. `pickFiles` retorna sempre `string[] | null`, inclusive na seleção de um único arquivo; `pickDirectory` retorna `string | string[] | null`, conforme `multiple`. `saveFile` retorna `true` somente depois da escrita UTF-8 real e `false` no cancelamento; falhas rejeitam a chamada. Grava somente o caminho escolhido e limita o conteúdo a 8 MiB. Seletores aceitam `title`, `defaultPath`, `multiple`, `extensions: string[]` e os filtros existentes `{name, extensions}`. `defaultPath` admite nome de arquivo como `session.json` ou caminho local absoluto; nomes relativos com diretórios, traversal e ADS são recusados. `revealPath` retorna `true` após a API Windows concluir; falhas de validação ou do sistema rejeitam. `confirmDialog` mantém resposta booleana; `electron.larpcode.confirmUpdate` a envolve em `{ok: boolean}`, como o consumidor V5 exige. Esses contratos têm evidência estática; não foram confirmados por execução do wrapper original.

A fonte pública confirma `themeGet(): Promise<string | null>` e `themeSet(id): Promise<{ok: boolean}>` em `source/packages/app/src/larpcode-theme-runtime.ts`. A evidência V5 recuperada confirma agora os consumidores reais de `__GAMBIARRA_RUST__`, mesmo que não existam como fontes de desenvolvimento na árvore pública. A execução e a equivalência visual permanecem pendentes de smoke do engine V5 reconstruído.

## Consumidores V5 recuperados

A recuperação e sua procedência estão descritas em `analysis/engine-recovery.md`. A análise desta integração leu somente os arquivos recuperados, sem importá-los nem executá-los. O bundle principal `recovered/engine-sources/web-assets/_assets/index-DQ8o4doe.js` tem SHA-256 `b0d401d22f79a41a85664d38d34cbac16814bb0fb024c2a69aad39b7edc10028`. As posições abaixo contam caracteres Unicode a partir de zero, não bytes ou linhas de fonte anterior ao build.

| Contrato | Evidência estática V5 | Integração no host |
| --- | --- | --- |
| Identidade nativa | `index-DQ8o4doe.js`, função `lX`, posição 937859; `uX` escolhe plataforma `desktop` quando o objeto existe. `kY`, posição 921643, também aceita loopback. | O objeto real já é injetado antes do aplicativo na origem do sidecar. Nenhum `shieldActive` ou hash inventado é necessário. |
| Exportação | `index-DQ8o4doe.js`, função `Mp`, posição 143273, chama `saveFile({defaultPath: filename}, JSON.stringify(...))`. | Nome relativo simples aceito como sugestão, escrita real e resultado booleano. O tipo público `PlatformBase.saveFile` e o consumidor `export.saved` corroboram o booleano. |
| Seletor de arquivos | `host-apis-k2WfHA0x.js`, posição 68283, encaminha `title`, `multiple` e `extensions`; espera lista de caminhos ou `null`. | `extensions` passa pela validação e chega ao filtro nativo. A seleção única continua sendo uma lista. |
| Confirmação | `index-DQ8o4doe.js`, posição 933199, verifica `(await confirmUpdate(...))?.ok`. | O resultado real da confirmação nativa é envolvido em `{ok}`; cancelamento continua falso. |
| Imagem e STT | `image-studio-CJyCW02B.js` usa `/_larpcode/images/config`, `/_larpcode/stt/warmup`, `/_larpcode/stt/transcribe` e `navigator.mediaDevices.getUserMedia`. | O engine fornece os resultados reais por HTTP na própria origem. O host não cria métodos de imagem/STT nem respostas de sucesso simuladas. |

SHA-256 dos bundles auxiliares: `host-apis-k2WfHA0x.js` = `11c2d6316d00aa8aa0d6bf2c8d7777f65718ffb0ed60b3324e3ec7712660dcef`; `image-studio-CJyCW02B.js` = `bd578f0e536a51374fc9a144d094886ef656070bf59b34a49b09df21b9160089`.

Antes do smoke final, o responsável pela integração precisa fornecer o novo engine `5.0.0` com esses assets e rotas V5, mantendo os nomes de chunks e a delegação de `/_larpcode/` no servidor de UI. O caminho Whisper já é encaminhado pelo host, mas o pacote precisa conter `whisper-cli.exe` ou `whisper-server.exe`, um modelo suportado (`ggml-small-q5_1.bin`, `ggml-base.bin` ou `ggml-tiny.bin`) e suas dependências reais. A captura requer permissão de microfone no Windows/WebView2. A camada recuperada `GambiarraMarketplaceLayer` chama `GambiarraStt.warmup()` durante sua construção, linha 220, e pode iniciar o helper quando o engine for iniciado; esta rodada não iniciou esse engine. A autenticação recuperada conserva `/api/info`, pareamento e aceitação do cookie de sessão. Nenhuma API Electron adicional foi criada.

`openExternal` recusa esquemas arbitrários e credenciais embutidas. Caminhos precisam ser locais e absolutos; links e pontos de reanálise são recusados. `openPath` não lança executáveis, scripts ou atalhos; `revealPath` permite localizá-los pelo Explorer sem executá-los. Não existe método de shell arbitrário. Tema usa JSON próprio em `CatHorizon/config/theme.json`. As funcionalidades do engine, incluindo Auto JB, não são filtradas pelo host.

## Build e validação

Execute `powershell -NoProfile -File tools/build_native_desktop.ps1` na raiz do projeto. O script importa o ambiente x64 de Visual Studio 18 BuildTools quando necessário, verifica formatação, executa `node --test tests/bridge.cjs` e `cargo test --locked`, compila em release, aguarda o self-test com captura e validação do JSON e copia para `dist/native/CatHorizon.exe`. O build exige Node.js para os testes da bridge. Dependências diretas têm versões exatas e `native/desktop/Cargo.lock` fixa as transitivas. Tao é `0.31.1` e Wry é `0.48.1`, conforme as referências do wrapper original.

Os testes de contrato verificam traversal, dispositivos Windows e ADS, caminhos duplicados, colisões de arquivo/diretório, dependências, hash adulterado mantendo o mesmo tamanho sem alteração da instalação, preservação da versão anterior, rejeição de junctions, IPC e esquemas externos, argumentos de diálogos e gravação real com resultado booleano/cancelamento/falha. A extração e o self-test também são exercitados pelo executável real com perfil temporário. Os cinco testes JavaScript executam somente a bridge própria: invocação/resolução/rejeição, retorno do seletor V5 e extensões, recusa de origem e frames não autorizados, aliases/flags/F11 e objeto de confirmação V5. O teste de confirmação foi observado falhar antes da correção por retornar `boolean` em vez de `object`. Fixtures de pacote são texto e nunca são executadas como engines.

Dois testes unitários de `sidecar.rs` inspecionam o `Command` usado por `Sidecar::spawn`: programa e argumentos loopback exatos, credenciais de fixture, cinco variáveis de helpers, quatro diretórios XDG e `OPENCODE_CONFIG_DIR`. Exercitam caminhos com espaços, ausência de helpers e entradas com tipo incorreto. Não chamam `spawn`, não executam helpers nem engine e não criam o perfil configurado.

Resultados finais de compilação e execução estão registrados em `native-desktop.json`. O teste de UI real e a paridade funcional dependem de um engine reconstruído. WebView2 Runtime `158.0.4370.61` foi encontrado neste ambiente; a ferramenta Orca não estava instalada no PATH, portanto não houve validação visual da janela. Nenhum binário ou script do original foi executado por esta tarefa.

A rodada V5 usa `CARGO_NET_OFFLINE=true`, executa os testes Rust com `--skip readiness_checks_exact_child_pid --skip readiness_surfaces_fixed_username_compatibility` e então chama o build com `-SkipTests`. Os dois testes existentes que abrem listeners loopback foram excluídos desta rodada para respeitar a restrição de não usar rede; não foram removidos. Os 14 testes Rust restantes e os 5 testes da bridge passaram na correção dos contratos. Nenhum helper, módulo recuperado ou engine foi iniciado. O smoke anterior do CLI público `2.3.0`, informado pelo integrador principal, não comprova o novo engine V5.

Build release Windows x64 `5.0.0+local` com ícones e VERSIONINFO concluído com Rust/Cargo `1.96.1`. A conferência estática com `pefile` aprovou os sete PNGs, o grupo, os metadados e os bytes RGBA; o self-test final passou sem iniciar engine ou alterar perfil. Não foi repetida a suíte completa, pois IPC e extração não foram alterados: os resultados anteriores continuam sendo 14 testes Rust e 5 da bridge aprovados, com dois testes loopback filtrados. `dist/native/CatHorizon.exe` tem 2.053.632 bytes e SHA-256 `2c103b53c8dece3e394919763e9746fdcb1089b76d37672ab65f62c2348fb19f`; sua cópia coincide byte a byte com `native/desktop/target/release/CatHorizon.exe`. O teste anterior de manifesto ausente retornou código 1 com erro explícito. O splash conserva SHA-256 `5a3ec9bf596d05e2a3cff054bf6e8a0daff8dbc66d01a82b4d7ae7f850a18e0d`. O ajuste foi validado sem executar helpers, código recuperado ou engine e sem operações de rede. A apresentação efetiva da janela ainda depende do smoke visual. Os manifestos de release precisam ser regenerados com o novo host e o engine final V5.

## Origem e licenças

Esta implementação não altera os avisos dos recursos recuperados nem atribui licença aberta aos bytes do original. O responsável pelo pacote precisa incluir os avisos de licença do engine, dos recursos e das dependências Rust. O host não reivindica que seu código próprio é fonte original recuperada.
