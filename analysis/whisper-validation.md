# Validação isolada do componente whisper.cpp

A transcrição de fala sintética local passou nos critérios de palavras decisivas.

- Estado: `passed_synthetic_speech`.
- Fixtures: 16 arquivos copiados de `GambiarraInfinite/deps/whisper`, com tamanho e SHA-256 conferidos contra `analysis/original-files.json` antes da execução e novamente ao final.
- CLI: `whisper-cli.exe`, SHA-256 `5d6dfed3346283b7deda6059540903c9fcffb438bdb9691dbbef8703215e74ab`.
- Modelo: `ggml-small-q5_1.bin`, SHA-256 `ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb`.
- Diretório isolado: `analysis/runtime-whisper/run-bb161e10c90149b9ad29b3fc7fdd2ace`.
- `whisper-server.exe` foi apenas copiado e verificado; não foi executado. O app/CLI Gambiarra original não foi executado.

## Áudio e critério

- Síntese: `synthesized`; voz `Microsoft Maria Desktop`, cultura `pt-BR`.
- Texto esperado: Este é um teste local de transcrição do CatHorizon.
- Transcrição: Este é um teste local de transcrição do Cat Horizon.
- Palavras decisivas: `teste, local, transcricao`; ausentes: `nenhuma`.
- Igualdade após normalização: `False`; nome do produto reconhecido: `True`.
- RIFF/WAVE: PCM16 little endian, mono, 16.000 Hz, validado por RIFF e `wave`: `True`.
- Duração de áudio: `5.5148125` s; pico `16221`; RMS `2064.625`.
- SHA-256 do WAV: `0e090323cc6a7c8faddbea8a05c0756f272dfa71dbebb1173f4e7df2e3ffa7cc`.
- Critério: exit code zero, arquivo de saída presente e todas as palavras decisivas após normalizar case, pontuação e acentos. Não foi fornecido prompt/contexto com a frase ao reconhecedor.

## Processos e resultado

- `whisper-help`: PID `29340`, exit `0` (`0x0`), `0.147` s, timeout `False`.

```text
"${PROJECT_ROOT}\analysis\runtime-whisper\run-bb161e10c90149b9ad29b3fc7fdd2ace\cwd\whisper\whisper-cli.exe" --help
```

- `sapi-synthesis`: PID `57668`, exit `0` (`0x0`), `0.917` s, timeout `False`.

```text
C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe -NoLogo -NoProfile -NonInteractive -File "${PROJECT_ROOT}\analysis\runtime-whisper\run-bb161e10c90149b9ad29b3fc7fdd2ace\synthesize.ps1"
```

- `whisper-transcription`: PID `42368`, exit `0` (`0x0`), `3.908` s, timeout `False`.

```text
"${PROJECT_ROOT}\analysis\runtime-whisper\run-bb161e10c90149b9ad29b3fc7fdd2ace\cwd\whisper\whisper-cli.exe" --model "${PROJECT_ROOT}\analysis\runtime-whisper\run-bb161e10c90149b9ad29b3fc7fdd2ace\cwd\whisper\ggml-small-q5_1.bin" --file "${PROJECT_ROOT}\analysis\runtime-whisper\run-bb161e10c90149b9ad29b3fc7fdd2ace\output\synthetic-speech.wav" --language pt --threads 4 --no-gpu --output-txt --output-file "${PROJECT_ROOT}\analysis\runtime-whisper\run-bb161e10c90149b9ad29b3fc7fdd2ace\output\transcription"
```

Threads: `4`. Limite por transcrição: `90` s. Flags confirmados pelo `--help` da cópia verificada. GPU desativada com `--no-gpu`.

Falha concreta: `nenhuma registrada`.

### Backend/ISA observado

```text
load_backend: loaded CPU backend from ${PROJECT_ROOT}\analysis\runtime-whisper\run-bb161e10c90149b9ad29b3fc7fdd2ace\cwd\whisper\ggml-cpu-haswell.dll
system_info: n_threads = 4 / 12 | WHISPER : VITISAI = 0 | COREML = 0 | OPENVINO = 0 | CPU : SSE3 = 1 | SSSE3 = 1 | AVX = 1 | AVX2 = 1 | F16C = 1 | FMA = 1 | BMI2 = 1 | OPENMP = 1 | REPACK = 1 | 
```

### Carga do modelo

```text
whisper_init_from_file_with_params_no_state: loading model from '${PROJECT_ROOT}\analysis\runtime-whisper\run-bb161e10c90149b9ad29b3fc7fdd2ace\cwd\whisper\ggml-small-q5_1.bin'
whisper_init_with_params_no_state: use gpu    = 0
whisper_model_load: loading model
whisper_model_load: n_vocab       = 51865
whisper_model_load: n_audio_layer = 12
whisper_model_load: n_text_layer  = 12
whisper_model_load: ftype         = 9
whisper_model_load: model size    =  189.49 MB
```

### Erros reportados

```text
(sem linha correspondente)
```

### Módulos observados no processo próprio

- `ggml-base.dll`: SHA-256 `8d39c07aa87336605b9f635a620dca54717a05ee469a0a8360a98548c13f79f0`; corresponde à fixture: `True`.
- `ggml-cpu-haswell.dll`: SHA-256 `4f73242546d21ac9d969d7f0b65b59425b6735f200a282217e4bcdb1241b7412`; corresponde à fixture: `True`.
- `ggml.dll`: SHA-256 `854b3c776bf7b5dfe12dc64206a81fece241582d49adff87346b934e1f006361`; corresponde à fixture: `True`.
- `whisper-cli.exe`: SHA-256 `5d6dfed3346283b7deda6059540903c9fcffb438bdb9691dbbef8703215e74ab`; corresponde à fixture: `True`.
- `whisper.dll`: SHA-256 `9b97c86cc0980bf630c673916b2ab7a3f8f591bc8ed59361210d21d111b61e79`; corresponde à fixture: `True`.
- `MSVCP140.dll`: SHA-256 `7c26614e1d733892c2deac7e245ce115504b1d80592dd0a01b08e3e5a55f89ca`; corresponde à fixture: `runtime do sistema`.
- `ucrtbase.dll`: SHA-256 `d93ce42cd625510b2355de086bcd19e2c11307ccade7bad62b09c7f340a866ba`; corresponde à fixture: `runtime do sistema`.
- `VCOMP140.DLL`: SHA-256 `95d4ce4a6802d1e18b5e0e1722cc30ea72ca7e033f83828f05c0b7b993fe7cbf`; corresponde à fixture: `runtime do sistema`.
- `VCRUNTIME140.dll`: SHA-256 `d1f4225df2cd877dbf130d5668a021dce3f94118455ff5ec952061c30afc9ce7`; corresponde à fixture: `runtime do sistema`.
- `VCRUNTIME140_1.dll`: SHA-256 `a7146c08f89fe5b04541ab507cdb59ff7b44534d4ba3c668a426c6450a03434e`; corresponde à fixture: `runtime do sistema`.

Importações PE também registradas com REA: `ev_86714224d495bef4f0b5d81126967d0f8eba9785be685950de1b74d21dfc5b51`, arquivo `analysis\runtime-whisper\run-bb161e10c90149b9ad29b3fc7fdd2ace\output\cli-pe-imports.json`. Os módulos efetivamente carregados acima são evidência de runtime separada do inventário estático.

## Limites e preservação

Foram usados somente texto sintético, voz SAPI instalada e arquivos locais. A síntese escreveu diretamente em WAV, sem reprodução e sem microfone. O ambiente dos subprocessos usa allowlist e perfil/temp/cwd novos, sem herdar credenciais ou proxies. Não foram usados provedor, servidor Whisper, rede ou captura de tráfego pelo código do teste; não houve monitoramento ou bloqueio de rede pelo sistema operacional.

Os arquivos originais e suas cópias continuam com os 16 hashes esperados. Nenhum arquivo de `source`, `recovered` ou `native` foi editado. Somente PIDs criados por esta ferramenta podem ser encerrados em timeout.

Todos os processos registrados encerraram: `True`. PIDs encerrados pela ferramenta: `[]`. Nenhum pacote ou runtime foi instalado.

Este resultado cobre o helper, o modelo e o backend selecionado nesta CPU. Não valida individualmente as nove variantes ISA. O backend STT integrado do V5 e a interface gráfica exigem testes posteriores; este não é um teste de ponta a ponta da UI.

O JSON registra hashes de todos os arquivos, módulos observados, argumentos, PIDs, tempos, logs e validação da frase. Evidência bruta e WAV sintético permanecem em `analysis/runtime-whisper`.
