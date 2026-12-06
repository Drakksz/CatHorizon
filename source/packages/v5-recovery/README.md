# Integração CatHorizon V5

O código desta árvore combina o commit público MIT `8a6028339bb8fe66312945ca4d6727fccd39cbc1` com textos armazenados nos sourcemaps do motor fornecido pelo usuário. O executável de referência não é utilizado como produto compilado.

`provenance.json` identifica os 76 módulos integrados: 52 existentes e 24 novos, com hashes e offsets de origem. `resources.json` registra 23 recursos textuais conferidos, dos quais oito diferem da base pública. `integration.json` registra os ajustes finais e a cobertura dos arquivos essenciais no arquivo de fontes.

A comparação estática de 214 diferenças, aplicando o transformador OpenTUI da instalação congelada, encontrou 144 equivalências de AST. Os 136 TSX transformados não foram copiados sobre os fontes legítimos. As diferenças de comportamento de 14 TSX foram adaptadas nos arquivos originais; três substituições geradas de bindings/runtime permanecem sob responsabilidade do pipeline de build.

A interface V5 está em `../v5-web`, como JavaScript gerado legível e assets com procedência. A árvore original TSX dessa interface não foi recuperada. O builder seleciona essa variante explicitamente com `--web-assets=v5`; o wrapper `tools/build_source.ps1` usa `-Variant V5` por padrão e versão de produto `5.0.0`. Os manifests workspace continuam com suas versões de dependências existentes.

Uma distribuição desta árvore já contém os inputs de build. Os scripts de auditoria/importação acessam a evidência recuperada somente para repetir a análise histórica; eles não precisam ser executados para compilar. A licença MIT pública e os créditos existentes foram preservados. O registro de procedência dos textos exclusivos do artefato não altera suas licenças.

Os testes locais usam instruções neutras, configuração descartável e loopback; não chamam provedores de inferência, Tor, WARP, Discord ou Whisper. Eles não demonstram disponibilidade de serviços externos nem funcionamento do Whisper sem seus executáveis e modelo.
