# Código e recursos recuperados do V5

## Referência atual 5.0.1 e CatHorizon 0.3.0

O motor atual de referência tem 289.305.600 bytes e SHA-256
`769867c4d69ac644710922c4905adfae3286a27b3e615cc6aed64056930c0820`.
A montagem local de origem é `5.0.1-recovered.2`. Seu scaffold histórico era
CatHorizon `0.1.3`; a integração atual conserva também as adaptações `0.2.0`.
`source/packages/v5-recovery/current-integration.json` distingue o hash da
recuperação, o hash da montagem selada, o estado anterior e o hash final.
O escopo inventariado é de 1.517 módulos e 22 recursos textuais, além do
lockfile e manifesto do plugin como infraestrutura de dependências.

Os 136 TSX recuperados contêm representações já transformadas pelo build.
Eles não restituem a árvore TSX original e exigem tratamento próprio pelo
compilador. Os módulos geradores de build preservados, incluindo
`packages/plugin/src/runtime-modules.ts`, continuam identificados como
adaptações CatHorizon; sua cópia gerada recuperada não os substitui.

Todos os materiais recuperados sem licença específica estabelecida permanecem
`NOASSERTION`, inclusive depois de adaptações de marca, remoção de login Discord
ou integração de jailbreaks, melhoria de prompts e autonomia. Licenças MIT de
fontes públicos, OpenNexus e implementações próprias mantêm seus escopos.
Executáveis, WASM, addons e helpers continuam componentes compilados; a
recuperação de seus bytes não equivale à recuperação de seus fontes.

Os arquivos novos em `source/packages/plugin-browser/src/external/` são
implementações independentes CatHorizon sob MIT, cobertas por `../LICENSE`.
`integration.json/manualAdaptations` registra cada arquivo com origem
`independent_cathorizon_implementation`, licença MIT, hash final e
`licenseFile=LICENSE`. Esses arquivos implementam o transporte da janela
externa dedicada de Chromium usada pelo host Rust; não são fontes nativos
originais recuperados. Essa atribuição não reclassifica os módulos recuperados
`connection.ts` e `tools.ts`, nem o contrato RPC ou recursos de terceiros.

## Referência histórica 5.0.0

O motor fornecido tem SHA-256
`e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503`.
Seus sourcemaps e módulos armazenados forneceram textos reais para a
reconstrução. `analysis/engine-recovery.json` relaciona origens e hashes;
`analysis/v5-features.json` descreve as diferenças em relação ao repositório
público de referência.

A base pública mantém sua licença MIT e os avisos existentes. A licença na
raiz CatHorizon cobre as implementações e ferramentas próprias, conforme
`notices/README.md`. Esses avisos não atribuem automaticamente licença MIT
às diferenças exclusivas recuperadas, à arte ou aos recursos de terceiros.
A licença específica do material V5 sem aviso identificado permanece
`NOASSERTION` até que sua origem/licença seja demonstrada.

Os relatórios de integração distinguem fontes públicas, textos recuperados,
JavaScript gerado pelo build e código próprio. JavaScript legível recuperado
da interface não é a árvore TSX original. Bun, bibliotecas nativas, WASM e
helpers de runtime continuam dependências compiladas; seus bytes não são
apresentados como fontes recompilados do projeto.

As alterações CatHorizon preservam os avisos encontrados. A correspondência
de um arquivo com código público é registrada por hash, sem estender essa
conclusão aos demais arquivos por proximidade de pasta ou nome.
