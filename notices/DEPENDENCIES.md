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

## Outras dependências

As dependências do motor compilado estão declaradas no `package.json` e no
lockfile da base pública. Os hosts Rust mantêm seus arquivos `Cargo.toml` e
`Cargo.lock`. Avisos recuperados, fontes públicas e código novo mantêm origens
distintas.
