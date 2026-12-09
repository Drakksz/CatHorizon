# Integração CatHorizon V5

## Integração atual 0.3.0

A referência atual é `5.0.1-recovered.2`, motor
`769867c4d69ac644710922c4905adfae3286a27b3e615cc6aed64056930c0820`.
`current-integration.json` inventaria 1.517 origens de módulos, 22 textos e dois
inputs de dependências. Preserva ações de importação, hashes anteriores,
hashes recuperados e hashes finais. A sincronização final usa
`tools/sync_030_provenance.py` somente após congelar as edições concorrentes.
O selo preparado usa `upstreamVersion=5.0.1`; sua aplicação aguarda congelamento
do browser. Os relatos `5.0.0` abaixo são históricos.

O builder mantém o gerador fonte `packages/plugin/src/runtime-modules.ts`,
o bootstrap e título CatHorizon da CLI e o inventário de 136 origens JSX.
O loader trata 135 como já transformadas; `update-preflight.tsx` foi restaurado
como TSX CatHorizon para Solid processar seus 22 literais JSX. Preserva também
a raiz `source`, a segunda entrada Photon e o define
`OPENCODE_PHOTON_WORKER_PATH="./packages/cli/src/photon-worker.js"`.
Scalar/Swagger devem conservar os assets completos das dependências congeladas.
Essas adaptações e seus hashes integram o inventário final; sua existência
não comprova os fluxos de runtime do novo binário.

O builder emite `cli-windows-x64/cathorizon-source-inputs.json` com hashes e
tamanhos dos inputs observados e os reconfere após compilar. `deliveryInputs`
em `integration.json` cobre as ferramentas de importação, teste e Photon,
incluindo a prova do compilado dedicado de duas requisições/respostas e PNG
4×2 sem fallback. Essa prova conserva `product_binary_validated:false`.

O browser do host Rust usa uma janela externa dedicada de Edge/Chrome, sem
`ReviewPane`. Os arquivos novos `plugin-browser/src/external/**` são
inventariados individualmente como implementações independentes MIT;
`connection.ts`, `tools.ts` e README também entram nas adaptações manuais.
Textos recuperados mantêm `NOASSERTION`. O pet cachorro/gato é interno à janela;
os testes de componente/persistência não substituem screenshots do aplicativo.

O ZIP inclui scripts e testes novos. Relatórios JSON/MD da raiz `analysis/`
são selecionados automaticamente; os relatórios web/TUI aninhados exigem
caminhos explícitos em `deliveryInputs`, com hashes públicos dos bytes
sanitizados. Backups/preimages das subpastas não entram.
Os relatórios QA `source-tests-final.json` e `source-tests-final-coverage.json`
mantêm seus resultados reais, inclusive `failed_or_incomplete` quando registrado.

`VERSION`, `packages/cli/script/opencode-pty.ts` e
`packages/core/src/models-dev/snapshot.txt` recebem hashes explícitos no selo.
Após compilar, `analysis/release-0.3.0-engine-inputs.json` vincula a identidade
do motor ao payload e os inputs observados aos bytes do ZIP. O resultado é
copiado antes do arquivo de fontes e permanece separado dos cinco inventários
congelados antes da compilação.

O escopo inclui todas as melhorias recuperadas, jailbreaks/Auto JB,
Auto Melhoria de Prompt e autonomia do PC, excluindo a exigência de login
Discord e preservando as permissões de execução existentes. Os textos
exclusivos e recursos sem licença estabelecida mantêm `NOASSERTION`.

## Reconstrução histórica da referência 5.0.0

O código desta árvore combina o commit público MIT `8a6028339bb8fe66312945ca4d6727fccd39cbc1` com textos armazenados nos sourcemaps do motor fornecido pelo usuário. O executável de referência não é utilizado como produto compilado.

`provenance.json` identifica os 76 módulos integrados: 52 existentes e 24 novos, com hashes e offsets de origem. `resources.json` registra 23 recursos textuais conferidos, dos quais oito diferem da base pública. `integration.json` registra os ajustes finais e a cobertura dos arquivos essenciais no arquivo de fontes.

A comparação estática de 214 diferenças, aplicando o transformador OpenTUI da instalação congelada, encontrou 144 equivalências de AST. Os 136 TSX transformados não foram copiados sobre os fontes legítimos. As diferenças de comportamento de 14 TSX foram adaptadas nos arquivos originais; três substituições geradas de bindings/runtime permanecem sob responsabilidade do pipeline de build.

A interface V5 está em `../v5-web`, como JavaScript gerado legível e assets com procedência. A árvore original TSX dessa interface não foi recuperada. O builder seleciona essa variante explicitamente com `--web-assets=v5`; o wrapper `tools/build_source.ps1` usa `-Variant V5` por padrão e versão de produto `5.0.0`. Os manifests workspace continuam com suas versões de dependências existentes.

Uma distribuição desta árvore já contém os inputs de build. Os scripts de auditoria/importação acessam a evidência recuperada somente para repetir a análise histórica; eles não precisam ser executados para compilar. A licença MIT pública e os créditos existentes foram preservados. O registro de procedência dos textos exclusivos do artefato não altera suas licenças.

Os testes locais usam instruções neutras, configuração descartável e loopback; não chamam provedores de inferência, Tor, WARP, Discord ou Whisper. Eles não demonstram disponibilidade de serviços externos nem funcionamento do Whisper sem seus executáveis e modelo.
