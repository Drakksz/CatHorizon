# CatHorizon 0.10.4 — validação e entrega

## Publicação conferida (atualização pós-publicação na branch)

Release `487330001`, stable/latest, tag `v0.10.4` no commit `808c8725b06cce746b04a8e00c22812444dda7d6`. O [recibo remoto](release-0.10.4-publication-verification.json) confirma 8/8 anexos baixados e idênticos por tamanho/SHA-256, com `release.json` e `SHA256SUMS` iguais byte a byte. Source ZIP publicado: `89.011.171` bytes, SHA-256 `ac964b5e514f3ce1c5c05c407d4534140ff15c7f28273baa779b7b41831bded1`. Esta seção atualiza somente a branch; a tag e os anexos permanecem imutáveis.

## Resumo do escopo

Entrega da versão `0.10.4` cobrindo seis frentes sem remoção de recursos nem alteração de `WIRE_VERSION=2.3.0`: redução de lag na troca de abas, redesenho dos pets no modo Auto JB ligado, correção da seta para baixo que ocultava os pets, correções no Prompt Enhancer, integração visual nativa do painel Acesso e Permissões (escuro, claro, Studio e Auto JB vermelho) e Auto-Compact adaptativo na interface e no backend de compactação.

A execução contou com oito agentes auxiliares distintos em rodízio (seis investigadores em duas ondas + dois revisores independentes de backend/nativo e frontend V5), respeitando o limite simultâneo.

## Identidade dos artefatos compilados (0.10.4)

- **Motor CLI (`opencode.exe`, Bun 1.4.4)**: `310.260.224` bytes, SHA-256 `a68a9300b30424e17b261b3c7f8354e65a55efa4b6da0b73fcc2d0a618b0ead5`.
- **Manifesto de inputs compilados**: `analysis/release-0.10.4-engine-inputs.json`, `893.193` bytes, SHA-256 `21abaa4b96552a66d6c4d3e1f72d52cc59621355589622cee0b4badcd9388ca8` (`1.830` fontes e `2.986` assets V5).
- **Payload (`CatHorizon-Payload.zip`)**: `353.419.023` bytes, SHA-256 `74e904e0fcc6d6feb2e39524a41f8a7ee1bdbc5419a9e222b3ce219c09dc717a` (39 arquivos).
- **Instalador (`CatHorizon-Setup.exe`)**: `355.227.136` bytes, SHA-256 `cfcdb1d2a50004c8ed2ff3eaed99b1d053c5ebb5c54d31ef72e91a79d4f33f21` (payload exato embutido e verificado por `verify_release.py`).

## Verificações executadas

- **Nativo e bridge**: `17/17` testes de bridge (`native/desktop/tests/bridge.cjs`), `39/39` testes Rust (`15` unitários + `24` contratos em `native/desktop`) e `--self-test` do binário Release aprovados.
- **Core Bun (perfis temporários descartáveis)**: `65/65` testes aprovados nas suítes `cathorizon-0101-enhancer`, `cathorizon-current-enhancer`, `cathorizon-prompt-enhancer`, `cathorizon-current-session`, `cathorizon-infinite-compaction` e `session-stats`; `3/3` checagens isoladas de validador (`finish_reason: null`, PT-BR sem acento + `Next.js`/`Node.js`, fence `plaintext`). `test/session-compaction.test.ts` passou `37/39` (as 2 falhas restantes nas linhas 527 e 822 são divergências pré-existentes de +44 tokens e tamanho do `system.txt` do baseline `0.10.3`).
- **Interface V5 (Chromium/Edge headless sobre assets reais e fixture loopback sintética)**:
  - `node --check` nos 9 scripts JS alterados: `9/9` OK.
  - `tools/check_0103_palette.cjs`: `6/6` PASS.
  - `tools/test_0102_enhancer_machine.cjs`: `3/3` PASS.
  - `tools/check_access_ui.py`: `13/13` PASS.
  - `tools/check_0103_dom.py`: `7/7` PASS.
  - `tools/check_0103_runtime.py`: `8/8` PASS (`idle-hud` com `LayoutCount: 0` e zero tempestade DOM; navegação entre abas entre `129,3` e `198,2 ms`; sprites Auto JB verificados visualmente e restauração byte a byte ao desligar Auto JB).
  - `tools/check_0102_enhancer.py`: `34/34` PASS.
  - `tools/test_0102_enhancer_recovery.py`: `5/5` PASS.
  - `tools/check_090_visuals.py`: `3/3` PASS (`253` assets, `30` capturas).
  - `tools/check_0101_tabs.py`: `9/9` PASS.
  - Verificação ponta a ponta das seis correções: seta para baixo mantendo pets visíveis (`dockZ=35`, `menuZ=120`, `rootAriaHidden=null`), tema claro (`rgb(255, 255, 255)`) e precedência Auto JB (`rgb(25, 10, 14)`), `0` requisições proibidas em troca rápida de abas + `1` settle após 900 ms, e Auto-Compact agrupado por `data-message-id` mantendo turno em streaming intacto.

## Instalação local e limites

- A instalação local está registrada em [release-0.10.4-installation.json](release-0.10.4-installation.json): `39/39` arquivos do payload conferidos byte a byte em `%LOCALAPPDATA%/Programs/CatHorizon`, `CatHorizon 0.10.4+local` e `cathorizon v0.10.4`.
- Limite documentado: o Edge WebView2 `159.0.4402.55` instalado nesta máquina ignorou `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` (também reproduzido no `CatHorizon-Setup.exe` congelado da `0.10.3`), impedindo a automação CDP do wizard. Por isso, a instalação foi executada diretamente pela biblioteca Rust oficial `cathorizon_installer::windows::install` usando o payload verificado da `0.10.4`, preservando o backup da `0.10.3`, o perfil pessoal e as preferências de rede. A janela gráfica interativa não foi aberta automaticamente após instalar.
- Os testes de interface usam conversas, provedores e ponte nativa sintéticos, sem inferência remota. As tags e anexos publicados da `0.10.3`, `0.10.2` e `0.10.1` permanecem imutáveis.
