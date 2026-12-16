# Validação do CatHorizon 0.10.1 para Windows x64

A coordenação integrou a correção sobre `0.10.0`, preservando `WIRE_VERSION=2.3.0`. Os resultados dos cinco auxiliares estão no [registro da equipe](release-0.10.1-team.json). A [lista de adaptações](release-0.10.1-adaptations.json) identifica as mudanças em `source/packages/`. O selo separa oito arquivos de produção do host e três arquivos de teste. O registro de autoria cobre quatro fontes; as origens recuperadas mantêm `NOASSERTION`.

## Fonte e compilação

- `py -3.13 -B tools/check_0101_baseline.py` e `tools/test_0101_provenance.py`: tag e commit documental conferidos, 25 contratos offline. `tools/register_0101_inputs.py` registrou 28 entradas. O selo `0101-stable-candidate-1` passou em simulação, aplicação e conferência sem novas gravações.
- Bun 1.4.4, diretórios XDG temporários e SQLite em memória: `cathorizon-upstream`, `session-runner-retry`, `session-error`, `session-step` e `cathorizon-queue-effort`: 45 testes e 223 asserções. O teste do limite imposto após um hook falhou antes do ajuste. A primeira execução agregada também detectou uma alteração indevida do texto de erro e uma variável de isolamento ausente; ambos foram corrigidos.
- `node --test tools/test_0100_effort.cjs tools/test_0101_effort.cjs`: 16 testes. `tools/check_0101_logo.py --capture` com Bun 1.4.4 conferiu 22 quadros de células OpenTUI e 13 referências do README. Em 40, 80 e 120 colunas, as margens mínimas na tela inicial foram 4/4, 24/24 e 44/44. A captura representa os quadros da fonte renderizada, sem testar uma instalação pessoal.
- `powershell -NoProfile -File tools/build_native_desktop.ps1 -Configuration Release`: 16 testes da ponte, 38 Rust e autoteste do host `0.10.1+local`. O teste nativo do atalho COM conferiu `Exit` e `--request-exit`. A biblioteca do instalador passou em 12 testes com `--no-default-features --lib`; a tentativa inicial com recursos padrão exigia um payload ainda ausente.
- `powershell -NoProfile -File tools/build_source.ps1 -Target Cli -Version 0.10.1` gerou `20261216-112948-9921fa`. `tools/check_0101_build.py --exercise` conferiu a versão da CLI e documentação. [Manifesto](release-0.10.1-engine-verification.json): 1.830 fontes e 2.986 assets. As 22 dependências auxiliares foram comparadas com o payload publicado da 0.10.0.

## Evidência do motor selecionado

Os testes abaixo receberam o executável, o manifesto e seus SHA-256. O [recibo de interface](release-0.10.1-compiled-ui.json) identifica cada cenário, a versão do Chromium e os hashes das provas privadas. Os testes usaram os arquivos estáticos do motor e APIs locais sintéticas. A ponte de abas foi simulada nessa etapa.

| Comando em `tools/` | Resultado |
| --- | --- |
| `check_0101_tabs.py --legacy-assets github/source/packages/v5-web/assets` | 12/12; prévia perdida na 0.10.0 reproduzida, transição entre versões, três conversas e um rascunho, saída durante consulta, 404, 503 e reutilização de porta |
| `check_0101_ui.py` | 18/18 nas duas rotas; seleção manual, automática, teclado, troca de modelo, tela compacta, rascunho e fila |
| `check_0101_enhancer.py` | 34/34; revisão via Enter e clique, fila, cancelamento, OFF, edição durante espera, respostas vazias e falhas HTTP |
| `check_current_runtime.py --version 0.10.1` | 24/24 verificações da API local |
| `check_0101_runtime.py --execute` | Sete turnos Responses com esforço conferido, inclusive fila durante geração, e seis cenários de falha |

O [recibo de transporte](release-0.10.1-compiled-contracts.json) registra dois POSTs na recuperação, na falha persistente e no 503 simples. Houve um POST com recusa de repetição, um com `Retry-After` de 60 segundos e um com saída parcial. Os testes não medem a disponibilidade nem o processamento de um provedor externo.

A versão anterior gravava o mesmo estado vazio ao retornar ao Início e ao fechar a última prévia. A correção segue as abas abertas e marca o fechamento voluntário com `closedAll`. Uma cópia antiga ambígua oferece seleção manual. A cópia local tem teto de 8 MiB. O teste de transição teve uma referência incorreta a `empty` antes da execução final. No Enhancer, a edição enfileirada perdia a marca de revisão e a mensagem de timeout HTTP 504 não aparecia. Os testes finais incluem essas regressões.

## Windows e instalador

Na primeira execução hospedada `49825337385`, o GitHub recusou o download do anexo do rascunho com HTTP 403. O teste não abriu o aplicativo. A permissão do job foi corrigida para a leitura do rascunho, mantendo o hash do payload. [Execução 49826400349](https://github.com/Drakksz/CatHorizon/actions/runs/49826400349): `tools/check_0101_hosted.py --execute` em Windows 2025 descartável. O [recibo nativo](release-0.10.1-native-smoke.json) confirma `SC_CLOSE`, `WM_CLOSE`, Alt+F4, restauração maximizada na mesma janela, cancelamento e confirmação da saída, gravação e recuperação do último rascunho em outra origem. As duas saídas retornaram zero sem encerramento forçado. A verificação usou o comando do menu e os botões da confirmação; não clicou no menu visual do Explorer. A amostragem TCP e as regras temporárias se limitam à VM.

`tools/smoke_installer_ui.py` passou em [13 verificações da WebView2](release-0.10.1-setup-ui.json). A ação de instalação foi interceptada. A limpeza do assistente de teste exigiu encerramento do Job próprio, código 1. Os testes de interface e transporte também usaram Jobs privados com encerramento confirmado. A instalação real fica com o usuário. A publicação tem recibo posterior na branch principal; a tag e os anexos conservam o estado da validação pré-publicação.
