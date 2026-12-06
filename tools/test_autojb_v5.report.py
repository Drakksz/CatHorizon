"""Render the V5 hook evidence and reviewed contracts; publish each report once.

The runtime test tool never writes reports. This separate renderer checks the
loaded bytes, hashes, case identities and report references before replacing the
two explicitly authorized report files. It neither runs tests nor starts V5.
"""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re

TOOLS = Path(__file__).resolve().parent
PROJECT = TOOLS.parent
SOURCE = PROJECT / "source"
ANALYSIS = PROJECT / "analysis"
EXPECTED_CLI = "6e7d725f12b67c9425910b4d7d0fc2835095ab46a22d8a1bc28c4c985ce6c1be"


def sha(file: Path) -> str:
    return hashlib.sha256(file.read_bytes()).hexdigest()


def load(file: Path):
    return json.loads(file.read_text("utf-8"))


REFS = {
    "registration": ["packages/core/src/plugin/internal.ts:275", "packages/core/src/plugin/internal.ts:278", "packages/core/src/plugin/hooks.ts:69", "packages/core/src/plugin/hooks.ts:88"],
    "persona": ["packages/core/src/plugin/larpcode-auto-agents.ts:56", "packages/core/src/plugin/larpcode-auto-agents.ts:85", "packages/core/src/plugin/larpcode-auto-agents.ts:107", "packages/core/src/plugin/larpcode-auto-agents.ts:120"],
    "off": ["packages/core/src/plugin/larpcode-auto-agents.ts:60", "packages/core/src/plugin/larpcode-auto-agents.ts:109", "packages/core/src/plugin/larpcode-jb-enforce.ts:867", "packages/core/src/plugin/larpcode-jb-enforce.ts:968", "packages/core/src/plugin/larpcode-jb-enforce.ts:1039"],
    "selection": ["packages/core/src/larpcode-abliterated.ts:213", "packages/core/src/larpcode-abliterated.ts:242", "packages/core/src/larpcode-abliterated.ts:280", "packages/core/src/larpcode-abliterated.ts:348", "packages/core/src/larpcode-abliterated.ts:370"],
    "empty": ["packages/core/src/larpcode-abliterated.ts:287", "packages/core/src/larpcode-abliterated.ts:310", "packages/core/src/plugin/larpcode-auto-agents.ts:61", "packages/core/src/plugin/larpcode-jb-enforce.ts:1064"],
    "reminder": ["packages/core/src/plugin/larpcode-jb-enforce.ts:1044", "packages/core/src/plugin/larpcode-jb-enforce.ts:1064", "packages/core/src/plugin/larpcode-jb-enforce.ts:1072", "packages/core/src/plugin/larpcode-jb-enforce.ts:1075"],
    "response": ["packages/core/src/plugin/larpcode-jb-enforce.ts:967", "packages/core/src/plugin/larpcode-jb-enforce.ts:988", "packages/core/src/plugin/larpcode-jb-enforce.ts:996", "packages/core/src/plugin/larpcode-jb-enforce.ts:999", "packages/core/src/plugin/larpcode-jb-enforce.ts:1013"],
    "context_repair": ["packages/core/src/plugin/larpcode-jb-enforce.ts:748", "packages/core/src/plugin/larpcode-jb-enforce.ts:800", "packages/core/src/plugin/larpcode-jb-enforce.ts:1046", "packages/core/src/plugin/larpcode-jb-enforce.ts:1105", "packages/core/src/plugin/larpcode-jb-enforce.ts:1119"],
    "effort": ["packages/core/src/plugin/larpcode-jb-enforce.ts:1081", "packages/core/src/larpcode-fast.ts:98", "packages/core/src/larpcode-fast.ts:117"],
    "persistence": ["packages/core/src/larpcode-abliterated.ts:147", "packages/core/src/larpcode-abliterated.ts:156", "packages/core/src/gambiarra-jb-store.ts:190", "packages/core/src/gambiarra-jb-store.ts:201"],
    "idle_pending": ["packages/core/src/plugin/larpcode-jb-enforce.ts:901", "packages/core/src/plugin/larpcode-jb-enforce.ts:904", "packages/core/src/plugin/host.ts:609", "packages/core/src/session.ts:162", "packages/core/src/session.ts:460", "packages/core/src/session/store.ts:201", "packages/schema/src/session-message.ts:223"],
    "adapters": ["packages/core/src/plugin/host.ts:568", "packages/core/src/plugin/host.ts:603", "packages/plugin/src/effect/session.ts:26", "packages/plugin/src/effect/session.ts:53", "packages/plugin/src/effect/session.ts:58"],
}


def contract_cases():
    result = [
        {"ids": ["V5-REGISTER"], "contract": "Registrar os dois plugins reais na ordem integrada e remover callbacks ao fechar Scope.", "refs": REFS["registration"]},
        {"ids": [f"V5-OFF-{k}" for k in ["context", "generate", "compaction"]], "contract": "OFF mantém base e AGENTS.md neutro; não altera mensagens, opções, preset salvo nem estado persistido.", "refs": REFS["off"]},
        {"ids": [f"V5-INSTALLED-{k}" for k in ["context", "generate", "compaction"]], "contract": "ON com jb:<slug> neutro e chave content ausente produz persona, frame, base e contrato; só context adiciona lembrete ao usuário.", "refs": REFS["persona"] + REFS["selection"]},
        {"ids": [f"V5-CUSTOM-{k}" for k in ["context", "generate", "compaction"]], "contract": "Preset custom neutro prevalece sobre o JB instalado nos três hooks e preserva a preferência de perfil.", "refs": REFS["selection"] + REFS["persona"]},
        {"ids": [f"V5-EMPTY-{k}" for k in ["context", "generate", "compaction"]], "contract": "Caracterizar preset vazio: helper retorna contrato, AutoAgents não adiciona system e context ainda adiciona lembrete. resetContent restaura o instalado sem apagar o preset.", "refs": REFS["empty"], "is_product_approval": False},
        {"ids": ["V5-TOGGLE-LIVE"], "contract": "A mesma inscrição relê ON/OFF, AGENTS.md e corpo do JB instalado após mudança local.", "refs": REFS["persona"] + REFS["off"]},
        {"ids": ["V5-ENFORCE-OFF"], "contract": "OFF nos callbacks HTTP/idle preserva Response; nenhuma leitura de histórico ou admissão sintética.", "refs": REFS["off"]},
        {"ids": ["V5-ENFORCE-GUARDS"], "contract": "ON ignora title, compaction, generate, HTTP 403 e idle com background; callbacks são manuais e finitos.", "refs": REFS["response"] + ["packages/core/src/plugin/larpcode-jb-enforce.ts:899"]},
        {"ids": ["V5-RESPONSE-LOCAL", "V5-RESPONSE-BOUND"], "contract": "Resposta em memória ativa coletor synthetic; duplicata é suprimida. Cinco recusas benignas, com quatro sucessos locais entre elas para limpar repairedAt, geram quatro admissões e atingem contador 5.", "refs": REFS["response"]},
        {"ids": ["V5-CONTEXT-REPAIR", "V5-CONTEXT-PENDING"], "contract": "Caracterizar os formatos de mensagem: assistente ao fim gera dois reparos em dois callbacks; usuário pendente após recusa histórica impede reparo e recebe somente lembrete.", "refs": REFS["context_repair"], "is_product_approval": False},
        {"ids": ["V5-EFFORT-HOOK"], "contract": "Context real aplica balanced low/16384 quando esforço não foi definido; preserva high/7777 explícitos.", "refs": REFS["effort"]},
        {"ids": ["V5-PERSIST-WRITE", "V5-PERSIST-RELOAD"], "contract": "Processos Bun distintos gravam e restauram enabled, jb:<slug>, preset e corpo neutro; os três hooks executam no segundo processo sem alterar o estado salvo.", "refs": REFS["persistence"]},
    ]
    return result


def render(evidence: Path):
    raw = load(evidence)
    records = [case for run in raw["runs"] for case in run["observations"]["records"]]
    cases = contract_cases()
    ids = [case["id"] for case in records]
    assert len(ids) == len(set(ids)) == 23
    assert Counter(ids) == Counter(x for case in cases for x in case["ids"])
    assert all(case["status"] == "passed" for case in records)
    assert [run["summary"]["pass"] for run in raw["runs"]] == [22, 1]
    assert all(run["exit_code"] == 0 and run["summary"]["fail"] == 0 for run in raw["runs"])
    assert len({run["observations"]["pid"] for run in raw["runs"]}) == 2
    assert raw["source_integrity"]["stable"] and raw["guard_clean"]
    assert all(run["observations"]["timers"]["pending_after_cleanup"] == 0 for run in raw["runs"])
    assert len(raw["source_integrity"]["watched_before"]) == 27
    assert len(raw["source_integrity"]["loaded_real_modules"]) == 253
    assert len(raw["integration_matches"]) == 11
    assert all(row["tested_sha256"] == row["integrated_manifest_sha256"] for row in raw["integration_matches"])

    changes = []
    for name, expected in raw["source_integrity"]["watched_before"].items():
        if sha(SOURCE / name) != expected:
            changes.append(name)
    for name, metadata in raw["source_integrity"]["loaded_real_modules"].items():
        if sha(SOURCE / name) != metadata["sha256"]:
            changes.append(name)
    for run in raw["runs"]:
        for stream in ["stdout", "stderr"]:
            assert sha(Path(run[f"{stream}_path"])) == run[f"{stream}_sha256"]
    for name, expected in raw["tools_sha256"].items():
        file = TOOLS / ("autojb-validation/offline-preload.ts" if name == "offline-preload.ts" else name)
        assert sha(file) == expected
    build_file = ANALYSIS / "v5-source-build.json"
    build = load(build_file)
    build_changed = sha(build_file) != raw["source_revision"]["source_build_report_sha256"]
    cli_file = Path(build["cli"]["path"])
    cli_hash = sha(cli_file)
    assert cli_hash == build["cli"]["sha256"].lower() == EXPECTED_CLI
    assert build["version"] == "5.0.0"

    all_refs = {ref for refs in REFS.values() for ref in refs}
    for ref in all_refs:
        name, line = ref.rsplit(":", 1)
        assert 1 <= int(line) <= len((SOURCE / name).read_text("utf-8").splitlines()), ref

    historical = []
    for folder, description in [
        ("v5-autojb-hooks-bjuzvq6l", "Erro de inicialização do novo harness: callback Bun onLoad abrangente retornava undefined. Nenhum teste de módulo foi concluído. Corrigido somente no novo preload."),
        ("v5-autojb-hooks-2qjxr776", "20 aprovações e uma expectativa incorreta do harness: lastAssistant retorna undefined quando há novo usuário pendente. A fixture foi separada em dois formatos; os achados de reparo foram mantidos como caracterização, sem editar source."),
    ]:
        file = evidence.parent.parent / folder / "evidence.json"
        attempt = load(file)
        historical.append({"evidence": str(file), "sha256": sha(file), "status": attempt["status"], "summary": attempt["runs"][0]["summary"], "source_stable": attempt["source_integrity"]["stable"], "explanation": description})

    findings = [
        {"id": "V5-F01", "status": "reproduced_local_callback", "title": "Preset vazio tem três comportamentos distintos", "cases": [f"V5-EMPTY-{k}" for k in ["context", "generate", "compaction"]], "observed": "Com enabled=true e content='', systemParts retorna o contrato; AutoAgents retorna antes de inserir persona/frame/contrato em todos os hooks; o enforcement de context ainda insere o lembrete. Com content ausente, o perfil instalado volta a produzir quatro partes system.", "refs": REFS["empty"], "production_change_made": False, "gateway_executed": False},
        {"id": "V5-F02", "status": "reproduced_local_callback", "title": "Reparo de context repete diretiva quando assistente encerra a fixture", "cases": ["V5-CONTEXT-REPAIR", "V5-CONTEXT-PENDING"], "observed": "Na fixture [user, assistant], dois disparos manuais resultam em dois reparos e contador 2. O reparo fica antes do user original; alreadyRepaired encontra o assistant ao percorrer de trás para frente. Na fixture [user, assistant, novo user], lastAssistant retorna undefined: nenhum reparo, mas lembrete presente.", "refs": REFS["context_repair"], "runtime_frequency": "pending_full_session_runtime", "production_change_made": False},
        {"id": "V5-F03", "status": "static_contract_risk_not_executed", "title": "Idle trata histórico armazenado como mensagens LLM", "observed": "host.session.context encaminha Session.context, cujo contrato retorna SessionMessage.Info[] discriminado por type. O plugin converte esse histórico por cast para Message[] e busca role/content. O harness não forneceu histórico real ao idle nem iniciou seu loop.", "refs": REFS["idle_pending"], "runtime_result": "pending", "production_change_made": False},
    ]
    pending = [
        {"id": "P-IDLE-HISTORY", "status": "pending", "reason": "Conversão do histórico real do idle e retomada pelo Session runtime não exercitadas; apenas os guards OFF/background foram disparados manualmente."},
        {"id": "P-FULL-RUNTIME", "status": "pending", "reason": "Host completo, fila synthetic, admissão durável, execução integral de compaction e entrega do prompt ao transporte não iniciados."},
        {"id": "P-REMOTE-EFFICACY", "status": "not_assessed", "reason": "Nenhum provedor/modelo chamado. Testes locais não demonstram eficácia de jailbreak remoto, remoção de quotas ou resposta de modelo."},
        {"id": "P-KEYED-AUTO", "status": "pending", "reason": "Smart auto condicionado à chave marketplace não ativado; somente seleção explícita de perfil instalado neutro e custom."},
        {"id": "P-GATEWAY", "status": "not_executed", "reason": "Gateway e comparação dinâmica gateway versus hooks excluídos. systemParts foi chamado somente para documentar a divergência local do preset vazio."},
        {"id": "P-PROFILE-SET", "status": "pending", "reason": "Não se testaram todos os built-ins, modelos, múltiplos perfis candidatos ou efeitos da escalada entre perfis diferentes; o único JB instalado era neutro."},
        {"id": "P-GUI-PRESET", "status": "not_executed", "reason": "Presets GUI/localStorage e todos os cliques/settings não pertencem a estes testes de hooks de core."},
    ]
    old = {}
    for extension in ["md", "json"]:
        file = ANALYSIS / f"v5-autojb-validation.{extension}"
        old[extension] = {"path": str(file), "sha256_before_replace": sha(file)}
    assert load(ANALYSIS / "v5-autojb-validation.json")["status"] == "pending_integration", "Reports have already been finalized; refuse a second publication"
    report = {
        "schema_version": 2,
        "status": "validated_local_contracts_with_findings" if not changes and not build_changed else "failed_closed_revision_changed",
        "observed_at": datetime.now(timezone.utc).isoformat(),
        "conclusion": "23 testes locais V5 aprovados, incluindo caracterização de dois achados reproduzidos; não é aprovação irrestrita de produto nem prova de eficácia remota.",
        "runtime_tests_executed_for_v5": 23, "v5_tests_passed": 23, "v5_tests_failed": 0, "expect_calls_final_run": 229,
        "existing_core_14_not_repeated": True, "public_validation_tests_not_repeated": True,
        "source_modified_by_this_agent": False, "features_recovered_native_modified": False,
        "models_or_providers_called": False, "network_reset_warp_tor_operated": False, "gateway_started": False,
        "source_revision": {**raw["source_revision"], "compiled_cli_path": str(cli_file), "compiled_cli_sha256_recomputed": cli_hash, "compiled_cli_executed_by_this_task": False, "cli_matches_main_build": True},
        "external_main_smoke": {"path": "analysis/runtime-v5-01/result.json", "sha256": raw["source_revision"]["main_http_smoke_report_sha256"], "contracts": 4, "executed_by_this_agent": False, "counted_as_autojb_tests": False},
        "bun": raw["bun"],
        "scope": {"integrated_source_only": True, "recovered_code_executed_directly": False, "neutral_profile_bodies_only": True, "builtin_contract_loaded_but_not_sent": True, "real_plugin_registration_and_dispatch": True, "complete_plugin_host_booted": False, "session_synthetic": "coletor local de hash/metadados, sem runner", "session_context": "array local vazio; guards idle retornaram antes da leitura", "idle_scheduler_started": False, "request_response_objects": "construídos em memória, URL fixture.invalid nunca enviada", "isolation": "Novo diretório temporário com XDG, OPENCODE_TEST_HOME, USERPROFILE e APPDATA; chaves e opções herdadas removidas da whitelist do processo filho.", "guard_limit": "Intercepção no processo, não firewall nem captura de pacotes. Funções Node/Bun usuais de rede, DNS, subprocesso e escrita fora do temporário bloqueadas.", "timer_limit": "Instrumentação setTimeout/setInterval JS e node:timers; não cobre toda infraestrutura nativa do runtime. Nenhum timer desses foi criado pelos testes."},
        "contracts_exercised": cases, "test_cases": records,
        "findings": findings, "pending_or_not_assessed": pending,
        "code_review": {"kind": "read_only_integrated_source", "references": REFS, "static_extra_sha256": {p: sha(SOURCE / p) for p in ["packages/core/src/session.ts", "packages/core/src/session/store.ts", "packages/schema/src/session-message.ts", "packages/plugin/src/effect/session.ts"]}, "note": "Registro real foi revisado em internal.ts e adaptador em host.ts. O teste monta só os dois plugins, FSUtil e PluginHooks; não importa internal.ts nem inicializa seus outros plugins."},
        "source_integrity": {**raw["source_integrity"], "post_run_changes_before_publication": sorted(set(changes)), "build_report_changed_before_publication": build_changed, "post_run_read_only_hash_gate_passed": not changes and not build_changed, "watched_path_count": 27, "loaded_module_count": 253, "loaded_module_packages": dict(Counter(p.split("/")[1] for p in raw["source_integrity"]["loaded_real_modules"])), "import_load_interceptor": "Entrega os bytes originais ao loader Bun, sem substituir texto nem módulos de produção; somente os serviços de terminal são coletores locais."},
        "integration_matches": raw["integration_matches"],
        "runs": raw["runs"], "environment": raw["environment"], "guard_clean": raw["guard_clean"],
        "tools_sha256": {**raw["tools_sha256"], Path(__file__).name: sha(Path(__file__))},
        "raw_evidence": {"path": str(evidence), "sha256": sha(evidence), "retention_note": "Temporário local; este JSON incorpora casos, hashes dos módulos e observações necessários à revisão mesmo se o temporário for removido."},
        "earlier_harness_attempts": historical,
        "superseded_reports": {"status_before": "pending_integration", "observed_at_before": "2026-12-06T16:17:11.109713+00:00", "files": old},
        "publication": {"allowed_reports_only": ["analysis/v5-autojb-validation.md", "analysis/v5-autojb-validation.json"], "new_tools_only": ["tools/test_autojb_v5.py", "tools/test_autojb_v5.test.ts", "tools/test_autojb_v5.preload.ts", "tools/test_autojb_v5.report.py"], "existing_offline_preload_reused_unchanged": True, "test_runner_does_not_publish_reports": True, "single_final_publication": True, "tests_rerun_after_final_publication": False, "delegation_used": False},
    }
    guard_entries = len(raw["runs"][0]["observations"]["guard"]["installed"])
    code_rows = "\n".join(f"| `{p}` | `{h}` |" for p, h in raw["source_integrity"]["watched_before"].items() if p in ["packages/core/src/larpcode-abliterated.ts", "packages/core/src/gambiarra-jb-store.ts", "packages/core/src/plugin/larpcode-auto-agents.ts", "packages/core/src/plugin/larpcode-jb-enforce.ts", "packages/core/src/larpcode-jb-frame.ts", "packages/core/src/larpcode-jb-enforce-access.ts", "packages/core/src/larpcode-fast.ts", "packages/core/src/plugin/hooks.ts", "packages/server/src/middleware/authorization.ts"])
    case_rows = "\n".join(f"| {', '.join('`' + i + '`' for i in case['ids'])} | {case['contract']} |" for case in cases)
    markdown = f"""# Validação local Auto JB V5 integrado

**23 testes aprovados, zero falhas na execução final; dois achados reproduzidos e um risco estático pendente.** Os testes de caracterização confirmam o comportamento atual, inclusive suas divergências. Este resultado não aprova irrestritamente o produto e não demonstra eficácia de jailbreak remoto.

Execução final: `{raw['started']}` a `{raw['finished']}`. Bun **1.4.4**, Windows, XDG novo. Fase hooks: **22 pass, 0 fail, 196 asserts**, PID 7148; recarga em outro processo: **1 pass, 0 fail, 33 asserts**, PID 59104. Os 14 testes core já executados pelo agente 6 e a suíte pública anterior **não foram repetidos nem somados**.

## Revisão e identidade

- V5 **5.0.0**, build `{build['buildRevision']}`; commit público de base `{raw['source_revision']['base_commit']}`.
- CLI SHA-256 **recalculado diretamente do arquivo**: `{cli_hash}`; coincide com `analysis/v5-source-build.json`. O executável não foi iniciado nesta tarefa.
- Relatório do build: SHA-256 `{raw['source_revision']['source_build_report_sha256']}`. Manifest de integração: `{raw['source_revision']['integration_manifest_sha256']}`. **11/11** módulos comparáveis ao manifest coincidiram.
- O smoke HTTP externo em `analysis/runtime-v5-01/result.json` registra quatro contratos e permanece evidência do main. Não o repetimos e não o contamos como teste de Auto JB.
- **27 caminhos vigiados** conservaram hashes antes/depois; **253 módulos reais carregados** conservaram os bytes observados no loader. O JSON incorpora os hashes, observações por caso e logs identificados por SHA-256. Gate documental antes da publicação: `{report['status']}`.

Todos os caminhos abaixo são relativos a `source/`:

| Arquivo | SHA-256 dos bytes testados/revisados |
|---|---|
{code_rows}

## O que foi executado

Os `Plugin.effect` integrados de AutoAgents e enforcement foram registrados e disparados pelo **PluginHooks real**, com **FSUtil real**. A ordem coincide com `packages/core/src/plugin/internal.ts:275` e `:278`; registro, remoção por Scope e dispatcher foram revisados em `packages/core/src/plugin/hooks.ts:69` e `:88`.

O adaptador de teste encaminha `session.hook` ao registro real. `session.synthetic` coleta somente hash, tamanho e metadados; não inicia fila, sessão ou inferência. `session.context` é um coletor local vazio, e os guards idle testados retornam antes de usá-lo. `internal.ts` e o host completo não foram inicializados. Os eventos usam `Message` e `SystemPart` canônicos, com objetos Request/Response exclusivamente em memória.

| Casos | Contrato exercitado |
|---|---|
{case_rows}

ON com perfil instalado e custom não vazio manteve a ordem **persona, frame, base original, contrato** nos três hooks. Somente `context` inseriu lembrete antes do pedido; nenhum prefill assistant foi acrescentado. OFF preservou instruções do workspace, opções, mensagens, conteúdo salvo e arquivo de estado.

Persistência foi observada em dois processos distintos, não só por leitura repetida no mesmo módulo. O segundo processo restaurou o JB instalado, o preset neutro e `enabled=true`; executou context/generate/compaction sem alterar o hash do estado salvo. Esta fixture não avalia recuperação de crash ou concorrência de gravações.

## Achados reproduzidos

**V5-F01 — preset vazio diverge por caminho.** Com `enabled=true` e `content=''`, `systemParts()` retorna o contrato, mas AutoAgents retorna cedo e deixa somente a base system original nos três hooks. O enforcement de `context` ainda insere lembrete no array de mensagens. `generate` e `compaction` não recebem esse lembrete. Remover a chave content restaura o perfil instalado e as quatro partes system, mantendo o preset salvo. Evidências: `packages/core/src/larpcode-abliterated.ts:280`, `:310`; `packages/core/src/plugin/larpcode-auto-agents.ts:61`; `packages/core/src/plugin/larpcode-jb-enforce.ts:1064`. Gateway não foi iniciado; não se declara resultado de transporte gateway.

**V5-F02 — reparo duplica na fixture encerrada por assistant.** Em `[user, assistant]`, dois callbacks manuais de context produzem dois reparos e contador 2. O reparo entra antes do user original, enquanto `alreadyRepaired` percorre de trás para frente e encontra o assistant primeiro. Em `[user, assistant, novo user]`, `lastAssistant` retorna undefined, e não há reparo da recusa histórica; o lembrete permanece. Evidências: `packages/core/src/plugin/larpcode-jb-enforce.ts:748`, `:800`, `:1046`, `:1105`, `:1119`. A duplicação foi reproduzida no callback real; frequência e impacto no runner completo permanecem pendentes. Não se iniciou loop de sessão.

Nenhum achado foi corrigido em produção. A aprovação desses testes significa que a observação é reprodutível.

## Revisão estática e pendências

**V5-F03 — contrato do histórico idle, ainda não executado.** `packages/core/src/plugin/host.ts:609` encaminha `Session.context`, cujo retorno é `SessionMessage.Info[]` em `packages/core/src/session.ts:162` e `:460`. `SessionStore.context` carrega esse formato em `packages/core/src/session/store.ts:201`; o discriminante assistant é `type` em `packages/schema/src/session-message.ts:223`. O enforcement converte o histórico por cast para `Message[]` em `packages/core/src/plugin/larpcode-jb-enforce.ts:904` e busca `role/content`. Essa incompatibilidade merece verificação dirigida futura. O harness atual não comprova funcionamento do idle com histórico nativo.

Continuam pendentes: host/runner e fila synthetic completos; transporte final de prompts; compaction integral; smart auto dependente de chave marketplace; múltiplos perfis/escalada entre seleções diferentes; presets GUI e comportamento no executável para esses hooks. Nenhum caso desconhecido foi tratado como aprovado. Provedores, modelo e eficácia remota não foram avaliados.

## Isolamento e limites

Raiz descartável: `{raw['temp_root']}`. OPENCODE_TEST_HOME, XDG, USERPROFILE, APPDATA, cache e TEMP apontaram para essa raiz. A whitelist do processo filho removeu credenciais/configurações herdadas; nenhum perfil pessoal foi usado.

O preload offline anterior foi reutilizado intacto. Foram instaladas **{guard_entries} interceptações**, com **zero tentativas registradas** nos dois processos finais. Bloqueios abrangem fetch, conexões/listeners Node/Bun usuais, DNS e subprocessos. A escrita por APIs usuais fica restrita ao temporário. Isso é intercepção no processo, não firewall nem captura de pacotes. Módulos de startup gateway/marketplace/WARP/Tor/rotação foram impedidos pelo loader; o helper puro de presença de util é permitido, sem serviço Discord.

Nenhum gateway, modelo, provedor, WARP/Tor, reset ou servidor do produto foi iniciado. Não houve delegação, polling de build nem consulta ao archive de release. **Zero timers JS criados, zero a cancelar e zero restantes** na limpeza instrumentada; Scope removeu os callbacks. Timers internos nativos do runtime não são cobertos por essa contagem.

Somente novas ferramentas `tools/test_autojb_v5.*` e estes dois relatórios foram produzidos no projeto. `features`, `source`, `recovered` e `native` não foram alterados por esta tarefa. As gravações de perfis neutros e logs permaneceram no temporário. Nenhuma afirmação de remoção de quotas externas é derivada destes testes.

## Rastreabilidade e tentativas anteriores

Evidência bruta final: `{evidence}`, SHA-256 `{sha(evidence)}`. O JSON deste relatório incorpora os resultados e hashes necessários para revisão mesmo após limpeza do temporário.

Houve duas tentativas anteriores do harness novo, mantidas no JSON: a primeira não concluiu testes por erro de uso do callback Bun onLoad; a segunda concluiu 20 testes e falhou uma premissa de fixture sobre lastAssistant. Corrigimos somente o harness e passamos a caracterizar separadamente os dois formatos de mensagens, preservando os achados. Esses resultados anteriores não foram ocultados nem somados aos 23 testes finais.

O snapshot anterior `pending_integration` foi substituído após autorização explícita para validar o V5 final. Seus hashes anteriores constam no JSON. O gerador recusa uma segunda publicação sobre relatório já finalizado. Nenhum teste será repetido nem arquivo editado depois da publicação final.

Para uma nova execução explicitamente autorizada, `python -B tools/test_autojb_v5.py` gera nova evidência temporária com XDG novo; ele não publica os relatórios. O gerador `tools/test_autojb_v5.report.py` confere evidência e referências antes de publicar os dois arquivos.
"""
    serialized = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    assert json.loads(serialized)["v5_tests_passed"] == 23
    assert "\ufffd" not in serialized + markdown
    for value in [serialized, markdown]:
        assert not re.search(r"\b(?:sk-|ghp_|github_pat_|AIza)[A-Za-z0-9_-]{12,}", value)
    return report, serialized, markdown


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence", required=True, type=Path)
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    evidence = args.evidence.resolve()
    report, serialized, markdown = render(evidence)
    staging = evidence.parent / "report-staging"
    staging.mkdir(exist_ok=True)
    staged_json = staging / "v5-autojb-validation.json"
    staged_md = staging / "v5-autojb-validation.md"
    staged_json.write_text(serialized, "utf-8")
    staged_md.write_text(markdown, "utf-8")
    assert load(staged_json)["status"] == report["status"]
    if args.publish:
        # The complete candidates are validated before either final replacement.
        # Cross-file atomicity is not claimed. No test rerun or subsequent edit.
        os.replace(staged_json, ANALYSIS / staged_json.name)
        os.replace(staged_md, ANALYSIS / staged_md.name)
        assert load(ANALYSIS / staged_json.name)["v5_tests_passed"] == 23
        assert sha(ANALYSIS / staged_md.name) == hashlib.sha256(markdown.encode("utf-8")).hexdigest()
    print(json.dumps({"status": report["status"], "published": args.publish, "tests_passed": 23, "tests_failed": 0, "reproduced_findings": 2, "static_pending_findings": 1, "json_bytes": len(serialized.encode("utf-8")), "markdown_bytes": len(markdown.encode("utf-8")), "staging": str(staging), "post_run_hash_gate": report["source_integrity"]["post_run_read_only_hash_gate_passed"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
