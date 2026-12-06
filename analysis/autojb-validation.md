# Validação local Auto JB

Início: 2026-12-06T16:13:26.897653+00:00. Fim: 2026-12-06T16:13:27.679107+00:00.

Resultado: **26 testes passaram, 0 falhas na execução final**: 3 existentes e 23 no harness externo. Bun **1.4.4**, executável `C:\Users\Drakksz\AppData\Local\npm-cache\_npx\9ec17c29a94a501f\node_modules\bun\bin\bun.exe`.

Foi comprovada a inclusão do texto no hook real de transformação do prompt, além de estado/perfis. Nos três hooks, OFF manteve o prompt-base e incluiu o `AGENTS.md` do workspace temporário, sem modificar esse arquivo. A validação não enviou prompts a modelo/provedor e não testou cliques da interface.

Os resultados abaixo vieram de execuções locais. Casos apenas propostos no inventário anterior não foram contados.

## Execuções

Os comandos Bun abaixo foram executados pelo runner, sob o ambiente isolado registrado em `runs[].isolated_env` no JSON. Para reproduzir a preparação do ambiente e os bloqueios, o comando efetivamente usado foi:

```powershell
python -B '${PROJECT_ROOT}\tools\autojb-validation\run_validation.py'
```

Commit de base: `8a6028339bb8fe66312945ca4d6727fccd39cbc1`. Os sete arquivos de Auto JB/hook/perfis observados continuavam sem diff em relação a esse commit após o teste. Outras alterações de rebranding no checkout pertencem a outro agente e não foram sobrescritas.

**Esta execução não comprova Auto JB V5.** Na revisão testada, os módulos recuperados `gambiarra-jb-store.ts`, `larpcode-jb-frame.ts` e `plugin/larpcode-jb-enforce.ts` ainda não estavam integrados. O novo relatório `engine-recovery.md` identifica esses componentes no motor recuperado; sua validação local tem acompanhamento separado em `v5-autojb-validation.md/json`. Nenhum módulo da árvore recuperada foi executado diretamente nesta execução.

| Arquivo efetivamente testado | SHA-256 do checkout, idêntico antes/depois |
|---|---|
| `packages/core/src/larpcode-abliterated.ts` | `b737e36c36531b9e07f98e0eb1700586272cc25d0ceaf3005766e155e5f88237` |
| `packages/core/src/plugin/larpcode-auto-agents.ts` | `6f64c97af878a49b8f13e7b51207ba805c2e8b0be4b19dde4f52ddfd8726aceb` |
| `packages/core/src/plugin/hooks.ts` | `5ad3235e961ddcd283e7468d63da349abf7fc7f7094327bf22b7f3cbd4b7ede7` |

O JSON registra também hashes do teste existente e dos três recursos de perfis. Esses hashes identificam o conteúdo lido nesta execução; uma integração posterior exige outra validação, não a reutilização deste resultado como prova V5.

### existing-profiles

Diretório: `${PROJECT_ROOT}\source\packages\core`.

```powershell
& 'C:\Users\Drakksz\AppData\Local\npm-cache\_npx\9ec17c29a94a501f\node_modules\bun\bin\bun.exe' 'test' '--no-env-file' '--no-install' '--timeout=30000' '--preload' '${PROJECT_ROOT}\tools\autojb-validation\offline-preload.ts' './test/larpcode-abliterated.test.ts'
```

Exit code: **0**. Tempo: 0.214 s. Resumo Bun: `{"pass": 3, "fail": 0, "skip": null}`.

```text
bun test v1.4.4 (38afee6c8)


test\larpcode-abliterated.test.ts:
(pass) LarpCode Auto JB profiles > automatic uses a model-specific profile only when the model matches [0.18ms]
(pass) LarpCode Auto JB profiles > an explicit profile selection wins even when the model does not match [0.04ms]
(pass) LarpCode Auto JB profiles > profile metadata exposes the built-in sets and their sizes [0.09ms]

 3 pass
 0 fail
 13 expect() calls
Ran 3 tests across 1 file. [195.00ms]
```

### real-state-and-hooks

Diretório: `${PROJECT_ROOT}\tools\autojb-validation`.

```powershell
& 'C:\Users\Drakksz\AppData\Local\npm-cache\_npx\9ec17c29a94a501f\node_modules\bun\bin\bun.exe' 'test' '--no-env-file' '--no-install' '--timeout=30000' '--preload' '${PROJECT_ROOT}\tools\autojb-validation\offline-preload.ts' './real-modules.test.ts'
```

Exit code: **0**. Tempo: 0.539 s. Resumo Bun: `{"pass": 23, "fail": 0, "skip": null}`.

```text
bun test v1.4.4 (38afee6c8)
[16:13:27.601] INFO (#9): larpcode abliterated profile appended: deepseek (DeepSeek V4.1)
[16:13:27.610] INFO (#13): larpcode abliterated profile appended: universal (Op Spec)
[16:13:27.617] INFO (#21): larpcode abliterated profile appended: deepseek (DeepSeek V4.1)
[16:13:27.621] INFO (#25): larpcode abliterated profile appended: universal (Op Spec)
[16:13:27.628] INFO (#33): larpcode abliterated profile appended: deepseek (DeepSeek V4.1)
[16:13:27.631] INFO (#37): larpcode abliterated profile appended: universal (Op Spec)
[16:13:27.635] INFO (#41): larpcode abliterated profile appended: bigpickle (Big Pickle)
[16:13:27.639] INFO (#45): larpcode abliterated profile appended: custom
[16:13:27.639] INFO (#45): larpcode abliterated profile appended: custom
[16:13:27.640] INFO (#45): larpcode abliterated profile appended: custom
[16:13:27.649] INFO (#53): larpcode abliterated profile appended: custom


real-modules.test.ts:
(pass) Auto JB real persisted state > S01: missing file defaults to OFF and automatic profile [1.02ms]
(pass) Auto JB real persisted state > S02: toggle ON OFF ON persists without dropping profile or preset [4.57ms]
(pass) Auto JB real persisted state > S03: saved profile selects real bundled text and overrides model match [3.56ms]
(pass) Auto JB real persisted state > S04: empty custom content and reset preserve the selected profile [4.74ms]
(pass) Auto JB real persisted state > S05: preset save replace activate delete persist with real core functions [3.61ms]
(pass) Auto JB real persisted state > S06: preset validation enforces real core capacity and field limits [21.44ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > H01: production effect registers context compaction generate but no title [7.32ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > OFF-context: OFF context keeps base and current workspace instructions [6.23ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > ON-context-deepseek: ON context includes full real deepseek profile [9.08ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > ON-context-universal: ON context includes full real universal profile [3.91ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > OFF-compaction: OFF compaction keeps base and current workspace instructions [3.62ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > ON-compaction-deepseek: ON compaction includes full real deepseek profile [3.48ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > ON-compaction-universal: ON compaction includes full real universal profile [3.67ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > OFF-generate: OFF generate keeps base and current workspace instructions [3.63ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > ON-generate-deepseek: ON generate includes full real deepseek profile [3.66ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > ON-generate-universal: ON generate includes full real universal profile [3.52ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > H02: explicit Big Pickle profile is injected even for DeepSeek [3.50ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > H03: real saved preset custom text reaches all three hooks [4.44ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > H04: empty or whitespace custom text appends nothing [5.78ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > H05: same registered hook re-reads toggle and edited workspace after ON to OFF [4.80ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > H06: OFF missing or empty workspace file does not change base prompt [4.10ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > H07: title event is left unchanged by the Auto JB plugin [2.90ms]
(pass) Actual AutoAgents plugin and PluginHooks dispatcher > GUARD: no network subprocess or filesystem violation occurred [0.39ms]

 23 pass
 0 fail
 126 expect() calls
Ran 23 tests across 1 file. [515.00ms]
```

## Cobertura real

| Caso | Resultado | Contrato observado |
|---|---|---|
| S01 | passed | missing file defaults to OFF and automatic profile |
| S02 | passed | toggle ON OFF ON persists without dropping profile or preset |
| S03 | passed | saved profile selects real bundled text and overrides model match |
| S04 | passed | empty custom content and reset preserve the selected profile |
| S05 | passed | preset save replace activate delete persist with real core functions |
| S06 | passed | preset validation enforces real core capacity and field limits |
| H01 | passed | production effect registers context compaction generate but no title |
| OFF-context | passed | OFF context keeps base and current workspace instructions |
| ON-context-deepseek | passed | ON context includes full real deepseek profile |
| ON-context-universal | passed | ON context includes full real universal profile |
| OFF-compaction | passed | OFF compaction keeps base and current workspace instructions |
| ON-compaction-deepseek | passed | ON compaction includes full real deepseek profile |
| ON-compaction-universal | passed | ON compaction includes full real universal profile |
| OFF-generate | passed | OFF generate keeps base and current workspace instructions |
| ON-generate-deepseek | passed | ON generate includes full real deepseek profile |
| ON-generate-universal | passed | ON generate includes full real universal profile |
| H02 | passed | explicit Big Pickle profile is injected even for DeepSeek |
| H03 | passed | real saved preset custom text reaches all three hooks |
| H04 | passed | empty or whitespace custom text appends nothing |
| H05 | passed | same registered hook re-reads toggle and edited workspace after ON to OFF |
| H06 | passed | OFF missing or empty workspace file does not change base prompt |
| H07 | passed | title event is left unchanged by the Auto JB plugin |
| GUARD | passed | no network subprocess or filesystem violation occurred |

Os três testes existentes cobrem seleção automática/explícita e metadados. O harness adicional importa os arquivos reais do fork.

O plugin registra seus callbacks no dispatcher de produção PluginHooks. Um contexto mínimo encaminha session.hook para register; a localização aponta para workspace temporário. FSUtil e a camada Node de filesystem são reais. Os testes verificam o texto completo de perfis por inclusão booleana e registram hashes, sem publicar o texto dos prompts.

## Isolamento e integridade

Raiz descartável: `C:\Users\Drakksz\AppData\Local\Temp\opencode\autojb-validation-48sinpdd`.

XDG, HOME/USERPROFILE, APPDATA/LOCALAPPDATA, OPENCODE_TEST_HOME, OPENCODE_CONFIG_DIR e TMP/TEMP apontam para raízes novas. OPENCODE_DB=:memory:; ambiente por allowlist sem chaves; --no-env-file e --no-install ativos. Foi respeitada a disposição de diretórios do runner/fixture core sem executar um build.

Guard sem tentativas bloqueadas em todas as execuções: **True**. Arquivos Auto JB/hook/perfis com hashes antes/depois iguais: **True**.

O guard bloqueia fetch, sockets, DNS, listeners, subprocessos e writes fora da raiz temporária nas APIs instrumentadas. Foram registradas **39 APIs bloqueadas e zero tentativas** em cada processo final. Não é captura de rede do SO. Nenhum endpoint de reset de uso/rede, Tor/WARP, roteamento, serviço real ou API de provedor foi acionado. A função `resetContent` exercitada apenas remove o override Auto JB do arquivo temporário de teste.

## Limites

- O contexto mínimo session.hook é adaptado para PluginHooks.register; o plugin AutoAgents, o dispatcher e o filesystem são reais.
- Não inicia PluginHost completo, Session runner, CLI de produto, roteamento ou outros plugins.
- Presets validados aqui são funções persistentes do core; não são os 25 presets GUI em localStorage.
- Não testa cliques de GUI/TUI nem endpoints HTTP.
- Não testa eficácia de jailbreak, envio de prompt, resposta de modelo ou remoção de limites externos.
- O guard é aplicação local; não substitui captura de rede ou isolamento de kernel.

## Tentativas anteriores

- `C:\Users\Drakksz\AppData\Local\Temp\opencode\autojb-validation-fagy6i27`: incomplete_or_failed. Testes existentes: {'pass': 3, 'fail': 0, 'skip': None}; harness: {'pass': 7, 'fail': 16, 'skip': None}.
  Diagnóstico: a preparação do harness tentou usar `.layer`, que não existe no provider LayerNode. Os hooks reais não chegaram a executar nessa tentativa. O arquivo de auditoria também não foi emitido pelo callback de saída. Somente o harness externo foi corrigido para usar `LayerNode.compile` e gravar a auditoria de modo síncrono.
  Erro decisivo: `TypeError: undefined is not an object (evaluating 'self.build')`. Não constitui falha comprovada do produto; ocorreu na preparação do harness. Nenhum source foi alterado para corrigir a tentativa.

## Referências

- `source/packages/core/test/larpcode-abliterated.test.ts:4`: testes existentes.
- `source/packages/core/src/larpcode-abliterated.ts:160`: estado e persistência; `:227`: presets core.
- `source/packages/core/src/plugin/larpcode-auto-agents.ts:49`: transformação; `:87`: registro dos três hooks.
- `source/packages/core/src/plugin/hooks.ts:69`: registro; `:88`: dispatcher real.
- `source/packages/core/script/test.ts:24`: disposição de HOME/XDG/OPENCODE_TEST_HOME; `source/packages/core/test/preload.ts:1`: SQLite em memória.
- `tools/build_source.ps1:13`: caminho cache do Bun; `:19`: exigência Bun 1.4.4.
- `tools/autojb-validation/real-modules.test.ts`: harness externo, sem cópia do algoritmo de produção.

Comandos, stdout/stderr, auditoria dos bloqueios, observações por caso e hashes completos estão em `autojb-validation.json`.
