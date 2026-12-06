# Validação da rota STT real do engine V5

A rota HTTP real do CLI V5 transcreveu o WAV sintético e passou nos critérios de conteúdo.

- Estado: `passed_real_stt_api`; engine `5.0.0`, SHA-256 `6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be`.
- Snapshot isolado: `analysis\runtime-stt\run-81873d7e0e934afdb8473a90db469e8c\cwd\cathorizon.exe`.
- Tempo entre lançamento e cleanup: `2.712` s; limite planejado `120` s, POST no máximo `90` s.
- Perfil/cwd/temp/XDG/APPDATA/USERPROFILE novos em `analysis\runtime-stt\run-81873d7e0e934afdb8473a90db469e8c`.
- Gates e lista de plugins lidos exatamente de `analysis/v5-smoke-execution-plan.json`; única mudança funcional do teste: dependências Whisper presentes e warmup local permitido.
- Basic `opencode` com senha aleatória somente em memória; nenhum valor de senha, cabeçalho Basic ou WAV base64 foi registrado.

## Contrato e áudio

A rota foi conferida em `source/packages/server/src/handlers/gambiarra-marketplace.ts:994` e `:1013`. O corpo usado foi JSON com `wavBase64`, `language` e `context` vazio. O backend foi conferido em `source/packages/core/src/gambiarra-stt.ts:387`.

- WAV reutilizado: SHA-256 `0e090323cc6a7c8faddbea8a05c0756f272dfa71dbebb1173f4e7df2e3ffa7cc`, PCM16 mono 16.000 Hz, `5.5148125` s.
- Voz SAPI original: `Microsoft Maria Desktop` (`pt-BR`).
- Frase esperada: Este é um teste local de transcrição do CatHorizon.
- Frase retornada pela API: Este é um teste local de transcrição do Cat Horizon.
- Palavras decisivas ausentes: `[]`; CatHorizon com tolerância a espaços: `True`.

## Warmup, API e processos

- Status antes: `{'ok': True, 'available': True, 'engine': 'whisper.cpp', 'warm': True}`; depois: `{'ok': True, 'available': True, 'engine': 'whisper.cpp', 'warm': True}`.
- Warmup pronto em `1.772` s; observação: `whisper-server descendant with loopback listener before transcription POST`.
- Origem: `http://127.0.0.1:55330`. Somente `GET /_larpcode/stt/status` e `POST /_larpcode/stt/transcribe` foram chamados.
- `GET /_larpcode/stt/status`: HTTP `200`, `0.03` s.
- `GET /_larpcode/stt/status`: HTTP `200`, `0.002` s.
- `GET /_larpcode/stt/status`: HTTP `200`, `0.002` s.
- `GET /_larpcode/stt/status`: HTTP `200`, `0.002` s.
- `POST /_larpcode/stt/transcribe`: HTTP `200`, `0.468` s.
- `GET /_larpcode/stt/status`: HTTP `200`, `0.002` s.

```text
"${PROJECT_ROOT}\analysis\runtime-stt\run-81873d7e0e934afdb8473a90db469e8c\cwd\cathorizon.exe" serve --hostname 127.0.0.1 --port 0
```

- PID `56224`: `cathorizon.exe`, SHA-256 `6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be`, encerrado `True`.
  Argumentos observados: `"${PROJECT_ROOT}\analysis\runtime-stt\run-81873d7e0e934afdb8473a90db469e8c\cwd\cathorizon.exe" serve --hostname 127.0.0.1 --port 0`.
  DLL `ucrtbase.dll`: `d93ce42cd625510b2355de086bcd19e2c11307ccade7bad62b09c7f340a866ba`; fixture `runtime do sistema`.
  DLL `msvcp_win.dll`: `08f2fe38501a88a7d3c13976733c2ca08b5597c3328d51fa1f5f5d8474c33ecf`; fixture `runtime do sistema`.
- PID `42120`: `conhost.exe`, SHA-256 `2266b396ef92534a2a2844438df043d4069a2ec47d4e464f55e8c1cd47124a98`, encerrado `True`.
  Argumentos observados: `\??\C:\Windows\system32\conhost.exe 0x4`.
  DLL `msvcp_win.dll`: `08f2fe38501a88a7d3c13976733c2ca08b5597c3328d51fa1f5f5d8474c33ecf`; fixture `runtime do sistema`.
  DLL `ucrtbase.dll`: `d93ce42cd625510b2355de086bcd19e2c11307ccade7bad62b09c7f340a866ba`; fixture `runtime do sistema`.
- PID `4936`: `whisper-server.exe`, SHA-256 `214418f6705775f8a10fa21f9e4c76f1cd64b3446253cb4d6d9ce0d7c54e9292`, encerrado `True`.
  Argumentos observados: `"${PROJECT_ROOT}\analysis\runtime-stt\run-81873d7e0e934afdb8473a90db469e8c\cwd\deps\whisper\whisper-server.exe" -m "${PROJECT_ROOT}\analysis\runtime-stt\run-81873d7e0e934afdb8473a90db469e8c\cwd\deps\whisper\ggml-small-q5_1.bin" --host 127.0.0.1 --port 55331 -t 8 -bs 1 -bo 1 -mc 0 -et 2.0 -nf -sns -l pt`.
- PID `38448`: `conhost.exe`, SHA-256 `2266b396ef92534a2a2844438df043d4069a2ec47d4e464f55e8c1cd47124a98`, encerrado `True`.
  Argumentos observados: `\??\C:\Windows\system32\conhost.exe 0x4`.
  DLL `msvcp_win.dll`: `08f2fe38501a88a7d3c13976733c2ca08b5597c3328d51fa1f5f5d8474c33ecf`; fixture `runtime do sistema`.
  DLL `ucrtbase.dll`: `d93ce42cd625510b2355de086bcd19e2c11307ccade7bad62b09c7f340a866ba`; fixture `runtime do sistema`.

As 13 DLLs distribuídas foram verificadas por SHA-256. Enumeração das DLLs do servidor Whisper: `unavailable_in_this_run`. O processo servidor e seus argumentos foram observados, mas não houve dados de módulos para ele; não se atribui ao servidor o backend Haswell observado no teste anterior do helper.

Fallback `whisper-cli.exe` observado: `False`. Caminho interno de inferência não foi instrumentado; a resposta registrada veio da rota HTTP real do engine.

## Cleanup e limites

Cleanup: `{'method': 'TerminateJobObject on private assigned job; no name/global kill', 'owned_pids_before': [42120, 38448, 56224, 4936], 'termination_requested': True, 'job_pids_remaining': [], 'owned_listeners_remaining': [], 'all_observed_owned_processes_exited': True, 'api_port_accepts_after_cleanup': False}`.

Erro: `nenhum`.

O teste usou um Job Object privado, atribuído antes de retomar o engine suspenso; somente o engine e descendentes desse job foram encerrados. Não houve kill por nome nem encerramento de processo genérico.

Os 16 arquivos Whisper, o engine original e seu snapshot foram reconferidos por SHA-256. Nenhum arquivo de source/recovered/native/installer/original foi editado; todos os caches e saídas do teste ficam no staging.

Este resultado valida a rota STT do engine compilado com áudio sintético. A interface gráfica permanece um teste separado. Conexões de rede não foram capturadas; os gates limitam os componentes de startup, e o cliente do teste só chama loopback.

Evidência detalhada, argumentos, DLLs, hashes e status constam em `stt-integration.json`; logs sanitizados ficam no diretório runtime-stt.
