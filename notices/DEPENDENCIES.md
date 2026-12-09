# Dependências de runtime

## Whisper e modelo de voz

A biblioteca fornecida declara Whisper.cpp 1.9.6. O aviso MIT dessa revisão está
em `whisper.cpp-LICENSE`, obtido de:
https://raw.githubusercontent.com/ggml-org/whisper.cpp/v1.9.6/LICENSE

O modelo fornecido `ggml-small-q5_1.bin` tem SHA-1
`6fe57ddcfdd1c6b07cdcc73aaf620810ce5fc771`, igual ao identificador publicado para
`small-q5_1` em https://huggingface.co/ggerganov/whisper.cpp/raw/main/README.md.
A página declara licença MIT. O aviso do projeto OpenAI Whisper foi preservado
em `OpenAI-Whisper-LICENSE`, de https://raw.githubusercontent.com/openai/whisper/main/LICENSE.
A correspondência SHA-1 não substitui o SHA-256 registrado no manifesto local.

Os binários GGML são dependências do Whisper.cpp. Sua revisão-fonte exata não
foi identificada; o número de versão declarado isoladamente não identifica um
commit GGML.

## SDL2

`SDL2.dll` declara versão 2.28.5. `SDL2-LICENSE.txt` preserva o aviso da revisão
https://raw.githubusercontent.com/libsdl-org/SDL/release-2.28.5/LICENSE.txt.
Espaços finais e linhas vazias foram normalizados na cópia do aviso.

## curl-impersonate

O payload original contém `deps/impersonate/LICENSE`, MIT, com aviso
`Copyright (c) 2026 curl_cffi developers`. O empacotamento das dependências
preserva esse arquivo. O nome do executável não identifica sozinho a revisão
de todas as bibliotecas que ele agrega.

## Tor

O binário recuperado contém as strings `0.4.9.16` e `0.4.9.1-alpha`; nenhuma delas
foi validada por execução. O aviso em offset `0x79ec5f` identifica Roger
Dingledine, Nick Mathewson e The Tor Project. O aviso integral foi obtido do
espelho GitLab da tag `tor-0.4.9.16`:
https://gitlab.com/torproject/tor/-/raw/tor-0.4.9.16/LICENSE

`Tor-LICENSE` preserva os bytes recebidos, incluindo os avisos de terceiros e
da base GeoIP IPFire, distribuída sob CC BY-SA 4.0. A URL, o tamanho e o hash
ficam em `../analysis/tor-license.json`. O aviso não comprova a revisão de
build de todas as bibliotecas estáticas do executável Windows fornecido.

## OpenNexus

Parte dos recursos introduzidos no CatHorizon `0.2.0` adapta conceitos, fluxos e
catálogos do projeto OpenNexus (`https://github.com/RyanNXZ9/OpenNexus`),
distribuído sob licença MIT. O aviso integral foi preservado byte a byte em
`OpenNexus-LICENSE` (`Copyright (c) 2026 RyanNXZ9 — OpenNexus`, 1.079 bytes,
SHA-256 `037484464db3fbf6914d7fe57b7b168df7081a57859cdd33b8efd2f95244e785`).

Escopo das adaptações no CatHorizon `0.2.0`:

- cenas ASCII procedurais, Estúdio de Aparência (temas, borda prismática e
  conceitos de mascotes);
- scanner estático offline;
- heatmap de uso de tokens;
- manifestos de backup nomeados;
- failover e higiene de contexto do gateway local;
- experiência de catálogo curado benigno (skills, MCPs e repositórios);
- fluxos de diagnóstico, verificação de vazamento WARP, exclusão de nós de saída
  Tor e verificador de atualizações.

O CatHorizon reimplementa esses recursos nativamente em TypeScript, JavaScript e
Rust sem empacotar executáveis Python nem bibliotecas vendored de terceiros do
OpenNexus. A atribuição MIT cobre exclusivamente os componentes derivados do
OpenNexus e não reclassifica material recuperado do V5 (`NOASSERTION`).

## Outras dependências

Na preparação `0.3.0`, o manifesto `source/packages/plugin/package.json`
coincide com a recuperação `.2` e declara `@ai-sdk/provider@3.0.19`. O lock
CatHorizon foi reconciliado por dois hunks: versão do workspace `3.0.19` e
remoção da entrada aninhada exclusiva `@opencode/plugin/@ai-sdk/provider@3.0.8`.
O hash final coincide com a referência selada:
`814242101093e4c2b53ada71829f5c7b0ecc2d76e8e6529ba3d96caf99741bf2`.
As demais linhas de conteúdo e cópias transitivas legítimas foram preservadas;
preimages e comparação ficam em `analysis/release-0.3.0-dependency-lock-reconciliation.json`.
A instalação antiga resolveu `3.0.8` no plugin antes da atualização congelada
serial pelo coordenador. O checker posterior passou, com provider `3.0.19`,
Effect `4.1.0` e identidades compartilhadas, conforme
`analysis/release-0.3.0-dependency-resolution-postinstall.json`. A sincronização
de procedência não modifica locks nem instala pacotes.

As dependências reconciliadas na investigação `5.0.1-recovered.2` têm provas
delimitadas a cinco candidatos, incluindo quatro falsos positivos refutados
e um contrato de tipos alinhado. Esses resultados não certificam todas as
dependências, plugins ou o novo binário CatHorizon.

As dependências do motor compilado estão declaradas no `package.json` e no
lockfile da base pública. Os hosts Rust mantêm seus arquivos `Cargo.toml` e
`Cargo.lock`. Avisos recuperados, fontes públicas e código novo mantêm origens
distintas.
