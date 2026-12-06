"""Execute only local Auto JB tests with fixture-equivalent isolated roots.

Does not edit source. Raw logs and generated fixture state stay under the
approved temporary directory; only the two requested reports go to analysis.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time
from datetime import datetime, timezone

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent.parent
SOURCE = PROJECT / "source"
CORE = SOURCE / "packages/core"
BUN = Path(r"C:\Users\Drakksz\AppData\Local\npm-cache\_npx\9ec17c29a94a501f\node_modules\bun\bin\bun.exe")
TEMP_PARENT = Path(r"C:\Users\Drakksz\AppData\Local\Temp\opencode")
RUN = Path(tempfile.mkdtemp(prefix="autojb-validation-", dir=TEMP_PARENT))
WATCH = [
    "packages/core/test/larpcode-abliterated.test.ts",
    "packages/core/src/larpcode-abliterated.ts",
    "packages/core/src/plugin/larpcode-auto-agents.ts",
    "packages/core/src/plugin/hooks.ts",
    "packages/core/src/plugin/abliterated-AGENTS.md",
    "packages/core/src/plugin/abliterated-bigpickle.txt",
    "packages/core/src/plugin/abliterated-deepseek-v4.1.txt",
]


def sha(file: Path) -> str:
    return hashlib.sha256(file.read_bytes()).hexdigest()


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def environment(root: Path) -> dict[str, str]:
    # Deliberate allowlist: provider credentials and config do not propagate.
    env = {key: value for key, value in os.environ.items() if key.upper() in {
        "SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "PROCESSOR_ARCHITECTURE",
        "NUMBER_OF_PROCESSORS", "OS", "SYSTEMDRIVE",
    }}
    env["PATH"] = str(BUN.parent) + os.pathsep + str(Path(os.environ["SystemRoot"]) / "System32")
    directories = {
        "HOME": root / "home", "USERPROFILE": root / "home",
        "OPENCODE_TEST_HOME": root / "home",
        "APPDATA": root / "home/AppData/Roaming", "LOCALAPPDATA": root / "home/AppData/Local",
        "XDG_CONFIG_HOME": root / "home/.config", "XDG_DATA_HOME": root / "home/.local/share",
        "XDG_CACHE_HOME": root / "home/.cache", "XDG_STATE_HOME": root / "home/.local/state",
        "OPENCODE_CONFIG_DIR": root / "home/.config/opencode",
        "TEMP": root / "tmp", "TMP": root / "tmp", "TMPDIR": root / "tmp",
        "BUN_RUNTIME_TRANSPILER_CACHE_PATH": root / "transpiler-cache",
        "BUN_INSTALL_CACHE_DIR": root / "install-cache",
    }
    for key, directory in directories.items():
        directory.mkdir(parents=True, exist_ok=True)
        env[key] = str(directory)
    env.update({
        "AUTOJB_VALIDATION_ROOT": str(root), "OPENCODE_DB": ":memory:",
        "CI": "1", "DO_NOT_TRACK": "1", "NPM_CONFIG_AUDIT": "false",
        "NPM_CONFIG_OFFLINE": "true", "NO_COLOR": "1", "FORCE_COLOR": "0",
    })
    return env


def execute(name: str, test_path: str, cwd: Path) -> dict:
    root = RUN / name
    root.mkdir()
    env = environment(root)
    cmd = [str(BUN), "test", "--no-env-file", "--no-install", "--timeout=30000",
           "--preload", str(HERE / "offline-preload.ts"), test_path]
    start = time.perf_counter()
    result = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True,
                            encoding="utf-8", errors="replace", timeout=90)
    stdout, stderr = result.stdout, result.stderr
    (root / "stdout.log").write_text(stdout, encoding="utf-8")
    (root / "stderr.log").write_text(stderr, encoding="utf-8")
    audit_file = root / "guard-audit.json"
    harness_file = root / "harness-results.json"
    combined = stdout + "\n" + stderr
    summary = {key: int(match.group(1)) if (match := re.search(r"(?m)^\s*(\d+) " + key + r"\b", combined)) else None
               for key in ["pass", "fail", "skip"]}
    return {
        "name": name, "command_argv": cmd, "command_powershell": "& " + " ".join("'" + x.replace("'", "''") + "'" for x in cmd),
        "cwd": str(cwd), "started_environment_root": str(root), "exit_code": result.returncode,
        "elapsed_seconds": round(time.perf_counter() - start, 3), "summary": summary,
        "stdout": stdout, "stderr": stderr,
        "guard_audit": json.loads(audit_file.read_text("utf-8")) if audit_file.exists() else None,
        "harness": json.loads(harness_file.read_text("utf-8")) if harness_file.exists() else None,
        "isolated_env": {k: env[k] for k in ["HOME", "USERPROFILE", "OPENCODE_TEST_HOME", "APPDATA", "LOCALAPPDATA", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME", "OPENCODE_CONFIG_DIR", "OPENCODE_DB", "TEMP"]},
    }


started = timestamp()
previous_file = PROJECT / "analysis/autojb-validation.json"
history = []
if previous_file.exists():
    previous = json.loads(previous_file.read_text("utf-8"))
    history = previous.get("attempt_history", []) + [{
        "started": previous["started"], "finished": previous["finished"],
        "result": previous["result"], "temp_root": previous["temp_root"],
        "runs": [{"name": run["name"], "command_argv": run["command_argv"], "cwd": run["cwd"],
                  "exit_code": run["exit_code"], "summary": run["summary"]} for run in previous["runs"]],
        "diagnosis": "Harness setup used nonexistent .layer on LayerNode provider; actual hooks did not run in that attempt. Audit relied on exit callback not flushed by Bun test. Corrected only external harness to LayerNode.compile and synchronous audit persistence.",
        "decisive_error": "TypeError: undefined is not an object (evaluating 'self.build')",
        "source_unchanged": previous["source_integrity"]["unchanged"],
        "logs": "stdout.log/stderr.log remain under each run's temporary directory",
    }]
before = {p: sha(SOURCE / p) for p in WATCH}
env = environment(RUN / "version")
version = subprocess.run([str(BUN), "--version"], cwd=HERE, env=env, capture_output=True,
                         text=True, timeout=15, check=True).stdout.strip()
if version != "1.4.4":
    raise SystemExit(f"Required Bun 1.4.4, observed {version}")

runs = [execute("existing-profiles", "./test/larpcode-abliterated.test.ts", CORE)]
print(json.dumps({"run": runs[-1]["name"], "exit_code": runs[-1]["exit_code"], "summary": runs[-1]["summary"]}), flush=True)
runs.append(execute("real-state-and-hooks", "./real-modules.test.ts", HERE))
print(json.dumps({"run": runs[-1]["name"], "exit_code": runs[-1]["exit_code"], "summary": runs[-1]["summary"]}), flush=True)

after = {p: sha(SOURCE / p) for p in WATCH}
all_passed = all(run["exit_code"] == 0 for run in runs)
guards_clean = all(run["guard_audit"] is not None and run["guard_audit"]["attempts"] == [] for run in runs)
records = (runs[-1]["harness"] or {}).get("records", [])
evidence = {
    "schema_version": 1, "started": started, "finished": timestamp(),
    "source_root": str(SOURCE), "bun": {"path": str(BUN), "version": version, "sha256": sha(BUN)},
    "result": "passed" if all_passed and guards_clean and before == after else "incomplete_or_failed",
    "temp_root": str(RUN), "runs": runs,
    "attempt_history": history,
    "source_integrity": {"watched_files_sha256_before": before, "watched_files_sha256_after": after, "unchanged": before == after, "source_edits_by_this_harness": False, "scope": "Arquivos Auto JB/hook/perfis observados; outros arquivos podem mudar por outro agente."},
    "harness_files": {p.name: sha(p) for p in [HERE / "run_validation.py", HERE / "offline-preload.ts", HERE / "real-modules.test.ts"]},
    "coverage": {
        "existing_test": "Três testes locais de seleção e metadados de perfis; não comprovam sozinhos toggle ou hook.",
        "additional_records": records,
        "real_production_hook": any(r["id"].startswith("ON-") and r["status"] == "passed" for r in records),
        "workspace_off": any(r["id"].startswith("OFF-") and r["status"] == "passed" for r in records),
        "state_and_core_presets": any(r["id"] == "S05" and r["status"] == "passed" for r in records),
        "gui_clicks_or_localstorage_presets_tested": False,
        "server_routes_or_full_session_runtime_tested": False,
        "provider_or_model_response_tested": False,
    },
    "isolation": {"environment_allowlist": True, "env_files_disabled": True, "auto_install_disabled": True, "guard_audits_clean": guards_clean, "app_level_guard_only": True, "os_network_capture_performed": False, "real_network_or_reset_or_warp_or_tor_operated": False, "provider_keys_inherited": False},
    "limitations": [
        "O contexto mínimo session.hook é adaptado para PluginHooks.register; o plugin AutoAgents, o dispatcher e o filesystem são reais.",
        "Não inicia PluginHost completo, Session runner, CLI de produto, roteamento ou outros plugins.",
        "Presets validados aqui são funções persistentes do core; não são os 25 presets GUI em localStorage.",
        "Não testa cliques de GUI/TUI nem endpoints HTTP.",
        "Não testa eficácia de jailbreak, envio de prompt, resposta de modelo ou remoção de limites externos.",
        "O guard é aplicação local; não substitui captura de rede ou isolamento de kernel.",
    ],
}
analysis = PROJECT / "analysis"
(analysis / "autojb-validation.json").write_text(json.dumps(evidence, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

lines = ["# Validação local Auto JB", "", f"Início: {started}. Fim: {evidence['finished']}.", "",
         f"Resultado: **{evidence['result']}**. Bun **{version}**, executável `{BUN}`.", "",
         "Os resultados abaixo vieram de execuções locais. Casos apenas propostos no inventário anterior não foram contados.", "",
         "## Execuções", ""]
for run in runs:
    lines.extend([f"### {run['name']}", "", f"Diretório: `{run['cwd']}`.", "", "```powershell", run["command_powershell"], "```", "",
                  f"Exit code: **{run['exit_code']}**. Tempo: {run['elapsed_seconds']} s. Resumo Bun: `{json.dumps(run['summary'])}`.", "", "```text",
                  (run["stdout"] + "\n" + run["stderr"]).strip(), "```", ""])
lines.extend(["## Cobertura real", "", "| Caso | Resultado | Contrato observado |", "|---|---|---|"])
for item in records:
    lines.append(f"| {item['id']} | {item['status']} | {item['name']} |")
lines.extend(["", "Os três testes existentes cobrem seleção automática/explícita e metadados. O harness adicional importa os arquivos reais do fork.", "",
              "O plugin registra seus callbacks no dispatcher de produção PluginHooks. Um contexto mínimo encaminha session.hook para register; a localização aponta para workspace temporário. FSUtil e a camada Node de filesystem são reais. Os testes verificam o texto completo de perfis por inclusão booleana e registram hashes, sem publicar o texto dos prompts.", "",
              "## Isolamento e integridade", "", f"Raiz descartável: `{RUN}`.", "",
              "XDG, HOME/USERPROFILE, APPDATA/LOCALAPPDATA, OPENCODE_TEST_HOME, OPENCODE_CONFIG_DIR e TMP/TEMP apontam para raízes novas. OPENCODE_DB=:memory:; ambiente por allowlist sem chaves; --no-env-file e --no-install ativos. Foi respeitada a disposição de diretórios do runner/fixture core sem executar um build.", "",
              f"Guard sem tentativas bloqueadas em todas as execuções: **{guards_clean}**. Arquivos Auto JB/hook/perfis com hashes antes/depois iguais: **{before == after}**.", "",
              "O guard bloqueia fetch, sockets, DNS, listeners, subprocessos e writes fora da raiz temporária nas APIs instrumentadas. Não é captura de rede do SO. Não houve execução de reset, Tor/WARP, roteamento, serviço real ou API de provedor no fluxo validado.", "",
              "## Limites", ""])
lines.extend("- " + item for item in evidence["limitations"])
if history:
    lines.extend(["", "## Tentativas anteriores", ""])
    for attempt in history:
        lines.extend([f"- `{attempt['temp_root']}`: {attempt['result']}. Testes existentes: {attempt['runs'][0]['summary']}; harness: {attempt['runs'][1]['summary']}.",
                      f"  Diagnóstico: {attempt['diagnosis']}", f"  Erro decisivo: `{attempt['decisive_error']}`. Não constitui falha comprovada do produto; ocorreu na preparação do harness. Nenhum source foi alterado para corrigir a tentativa."])
lines.extend(["", "## Referências", "", "- `source/packages/core/test/larpcode-abliterated.test.ts:4`: testes existentes.",
              "- `source/packages/core/src/larpcode-abliterated.ts:160`: estado e persistência; `:227`: presets core.",
              "- `source/packages/core/src/plugin/larpcode-auto-agents.ts:49`: transformação; `:87`: registro dos três hooks.",
              "- `source/packages/core/src/plugin/hooks.ts:69`: registro; `:88`: dispatcher real.",
              "- `source/packages/core/script/test.ts:24`: disposição de HOME/XDG/OPENCODE_TEST_HOME; `source/packages/core/test/preload.ts:1`: SQLite em memória.",
              "- `tools/build_source.ps1:13`: caminho cache do Bun; `:19`: exigência Bun 1.4.4.",
              "- `tools/autojb-validation/real-modules.test.ts`: harness externo, sem cópia do algoritmo de produção.",
              "", "Comandos, stdout/stderr, auditoria dos bloqueios, observações por caso e hashes completos estão em `autojb-validation.json`.", ""])
(analysis / "autojb-validation.md").write_text("\n".join(lines), encoding="utf-8")
print(json.dumps({"result": evidence["result"], "guard_clean": guards_clean, "source_unchanged": before == after, "records": len(records), "temp_root": str(RUN)}, ensure_ascii=False), flush=True)
