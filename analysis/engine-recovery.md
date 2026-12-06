# Recuperação estática do motor Bun

O executável contém fontes legíveis além de bytecode. Foram recuperados 3.860 textos de sourcemaps, 660 módulos JavaScript gerados, 50 recursos adicionais e 2.878 assets da interface web. Os arquivos estão em `recovered/engine-sources`. Nenhum executável, script ou módulo do alvo foi executado. Não houve chamadas às APIs encontradas no código.

Há uma base real de código para reconstrução: 1.262 arquivos da aplicação são idênticos aos respectivos arquivos do commit público comparado. Isso não transforma o executável inteiro em um projeto open source nem demonstra que a árvore recuperada compila sem integração adicional.

## Identidade e evidência

- Entrada: `recovered/vault/opencode-cli.exe`, 287.785.984 bytes.
- SHA-256 conhecido, confirmado pelo inventário REA: `e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503`.
- Ferramenta: REA CLI 7.0.0. Foram consultados `inspect-artifact --help` e `--schema`; a inspeção e a extração usaram `--detail summary` com `--evidence_output`.
- Inventário completo: [rea/engine-artifact.json](rea/engine-artifact.json), evidência `ev_24570b4d5ab897fd061a696ac104ef5ca016be3483cc561fa175ffb5a4b52170`.
- Inspeção: `ev_dd7e34216f9da60899afde358e606350f7df0777707a8d3ef8d742d5bb9c07bb`.
- Extração: [rea/engine-extraction.json](rea/engine-extraction.json), evidência `ev_0a3aa07dabed384e398a03437ca84fe49b53c2359a256a21bf3697f0041d6930`. Foram criados 2.013 arquivos, com contenção verificada e zero contradições de integridade.
- Análise estrutural de sete fontes: [rea/engine-javascript.json](rea/engine-javascript.json), evidência `ev_cad0e22fdc8eea042faaa8253ff430a5218452b42c40eb85aaae5d14d6f59828`. Essa análise é parcial; não abrange a semântica das outras 1.493 fontes da aplicação.
- [engine-recovery.json](engine-recovery.json) registra hashes de origem e saída, offsets, identificadores REA, comparação por arquivo, recursos e lacunas. Não contém valores de credenciais.

## O que está armazenado

| Representação | Quantidade | Interpretação |
| --- | ---: | --- |
| Módulos Bun | 710 | Grafo armazenado no executável |
| Módulos com loader `js` e texto legível | 660 | JavaScript gerado pelo bundler, recuperado sem descompilação |
| Regiões de bytecode | 643 | 50.153.296 bytes preservados; bytecode não foi executado nem convertido em fontes |
| Sourcemaps Bun | 660 | 19.778.457 bytes, com fontes comprimidas em Zstandard |
| Textos extraídos dos sourcemaps | 3.860 | 38.725.985 bytes: 1.500 da aplicação, 2.359 de dependências e um módulo virtual |
| Outros recursos Bun | 50 | Prompts, WASM, bibliotecas nativas, executável PTY, áudio, worker JS e arquivo da interface |
| Assets web descomprimidos | 2.878 | 89.396.260 bytes, incluindo 2.646 arquivos JS; nenhum `.map` |

O payload Bun usa o carrier `pe-section`: seção `.bun` em raw `115167744`, payload em `115167752`, comprimento `172618023`. O inventário identifica o layout como `bun-1.3.9`; esse nome é uma revisão de layout, não a versão comprovada do runtime.

Literais `Bun v1.4.5` em raw `0x62a6618` e `0x63e4c80`, além de `Bun/1.4.5` em `0x626e670` e `0x63992b8`, são evidência estática compatível com Bun 1.4.5. O entrypoint é o módulo 62, `B:/~BUN/root/opencode`.

Argumentos compilados observados: `--smol --user-agent=larpcode/local/5.0.0/cli --use-system-ca --no-warnings --`. Nenhum desses argumentos foi executado.

## Método e fidelidade das fontes

O formato de sourcemap foi conferido com `SerializedSourceMap` no código público do Bun, tag `bun-v1.3.9`, arquivo `src/StandaloneModuleGraph.zig`, linhas 1468–1535. O decoder lê dois `u32le` para contagem de fontes e tamanho do VLQ; depois lê tabelas de nomes e corpos, cada ponteiro formado por `u32le offset,length`. Os offsets são relativos ao mapa. Os corpos são frames Zstandard.

Os bytes extraídos são textos armazenados no pacote. Não foram inventados por descompilação. Entretanto, nem todo texto de sourcemap é o arquivo original anterior ao build:

- 136 fontes TSX da aplicação já passaram pela transformação de JSX para chamadas de `@opentui/solid`. Elas não restituem automaticamente o JSX original.
- Três fontes são substituições de plugins de build: `packages/plugin/src/runtime-modules.ts`, `packages/core/src/filesystem/watcher-binding.ts` e `packages/core/src/persistent-pty/pty-binding.ts`.
- O módulo virtual `opencode:opencode-app-assets` é código gerado no build; foi salvo como `virtual/opencode-app-assets.ts`.
- Os outros 1.361 textos da aplicação não receberam essas classificações de transformação. A igualdade com o source público é registrada separadamente; não se presume equivalência para arquivos diferentes.
- Os 2.359 textos de dependências são as representações distribuídas que foram incluídas no build, frequentemente JavaScript de `dist`. Não representam necessariamente os fontes de desenvolvimento completos dessas dependências.

Comentários e avisos existentes foram preservados. A licença MIT do repositório público foi copiada para `licenses/public-source-LICENSE.reference` e está identificada como referência externa, não como uma licença recuperada do executável ou aplicável automaticamente a todos os componentes.

## Comparação com o source público

Referência: `https://github.com/ArthurSimin/GambiarraInfinite.git`, commit `8a6028339bb8fe66312945ca4d6727fccd39cbc1`.

A comparação usou blobs imutáveis desse commit. O checkout contém alterações de outro agente; nenhum arquivo de `source` foi editado. Diferenças de bytes entre checkout e Git também podem decorrer de CRLF/LF, portanto o hash do checkout não foi tratado como prova de alteração funcional.

| Resultado para as 1.500 fontes da aplicação | Arquivos |
| --- | ---: |
| Idênticos byte a byte ao commit público | 1.262 |
| Diferentes | 214 |
| Ausentes desse commit público | 24 |

Os 214 diferentes incluem 136 transformações de JSX, três substituições de build, dois arquivos com a mesma AST após excluir comentários/posições/formatação e 73 outras diferenças sintáticas. Não foi demonstrada equivalência semântica dessas diferenças.

O `package.json` público declara versão `2.3.0` e `bun@1.4.4`; o arquivo `VERSION` contém `1.0.2`. São declarações distintas presentes na referência. O user-agent `local/5.0.0/cli` do executável não estabelece correspondência exata com uma release pública.

Exemplos de arquivos ausentes do commit: `gambiarra-jb-store.ts`, `larpcode-jb-frame.ts`, `plugin/larpcode-jb-enforce.ts`, `session/gambiarra-backend-context.ts`, `gambiarra-custom-providers.ts`, `gambiarra-image.ts`, `gambiarra-stt.ts` e `server/src/gambiarra-local-gateway.ts`. A lista completa dos 24 está no JSON.

## Recursos solicitados preservados

| Recurso | Evidência recuperada e comparação |
| --- | --- |
| Auto JB | `source-tree/packages/core/src/larpcode-abliterated.ts` difere do público. Store, frame e enforcement foram recuperados; vários estão ausentes do commit comparado. Os três arquivos `abliterated-*` estão em `resources`, intactos. |
| Tor | `source-tree/packages/core/src/larpcode-tor.ts` difere do público. O recuperado acrescenta caminhos de descoberta e `setKeepAlive(true, 15_000)` na linha 369. Código e recursos existentes de Tor em `recovered/vault` foram preservados. |
| WARP | `source-tree/packages/util/src/larpcode-warp.ts` difere do público. O recuperado importa `activeWarpProxyUrl` e utiliza o proxy na sondagem, linhas 6, 154 e 168. Nenhuma sondagem foi executada. |
| Gateway, imagem e voz | Fontes `gambiarra-local-gateway.ts`, `gambiarra-custom-providers.ts`, `gambiarra-image.ts` e `gambiarra-stt.ts` foram preservadas. Sua ausência da referência é registrada, sem implementar nem testar serviços externos. |

Os exemplos descrevem código observado, não comportamento medido. Nenhum recurso ou perfil de prompt foi removido.

## Arquivos recuperados

```text
recovered/engine-sources/
  stored/bun-modules/       conteúdo, .bunmap e .bytecode conforme inventário REA
  source-tree/packages/    textos da aplicação, nos caminhos reconstruídos
  source-tree/node_modules/ textos de dependências; não é uma instalação npm completa
  virtual/                 módulo virtual gerado no build
  resources/               50 recursos com seus nomes Bun, inclusive prompts e binários
  web-assets/              2.878 assets descomprimidos do arquivo Brotli
  licenses/                referência identificada da licença pública
```

O módulo 681 contém `bun-app-archive-b5215jza.bin`, SHA-256 `9d64a204c1e51e9a56300b649734411a28c03e4faecfc3dd51fda6577b30beb0`. Seu formato é `u32le` com tamanho do índice JSON; cada entrada declara `[offset,size]` de um corpo Brotli independente. O decoder da aplicação recuperado é idêntico ao público em `packages/cli/src/app-archive.ts`. Todos os intervalos e bytes desse arquivo foram consumidos; cada asset recebeu hash de origem e saída.

## Verificação e limites

- Babel analisou sintaticamente os 3.860 textos de sourcemaps, 660 módulos JS e 2.646 JS da interface: zero erros. Isso não executa código nem demonstra resolução de dependências ou funcionamento.
- Os hashes de todas as regiões REA foram conferidos antes da decodificação; os arquivos escritos foram relidos para conferir integridade. Os seis artefatos de `recovered/vault` continuam com os hashes do relatório anterior.
- Foram rejeitados 15 caminhos de teste com travessia, drive/UNC, ADS, nomes reservados ou componentes ambíguos. A extração usa diretório fixo, rejeita reparse points e não sobrescreve conteúdo diferente.
- A inspeção de credenciais examinou textos, regiões armazenadas e assets descomprimidos. Nenhum achado exigiu redaction; padrões curtos de templates não foram tratados como chaves reais. Essa varredura não prova ausência de todos os tipos possíveis de segredo.
- O runtime nativo Bun, as cinco dependências PE embutidas e os módulos WASM continuam pré-compilados. Seus fontes nativos não foram recuperados por esta etapa.
- Os assets web não trazem sourcemaps. O JavaScript servido foi recuperado; a árvore original da interface web não foi restituída a partir desse arquivo.
- Manifestos, lockfiles, testes, scripts de build, dependências não incluídas e vínculos originais dos assets não formam um projeto completo só com estes arquivos. O build público permanece sob responsabilidade do outro agente.
- Não foi repetida a análise Ghidra do lançador; não houve delegação, mudança de licença, contorno de DRM ou teste de APIs.

Ferramentas originais: `tools/engine_recovery.py`, `tools/engine_static_check.cjs` e `tools/engine_finalize.py`. O código recuperado é dado de análise; nenhum desses utilitários o importa ou executa.
