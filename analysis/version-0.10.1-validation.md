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

## Publicação e entrega verificadas

A `v0.10.1` foi publicada stable/latest no commit `6f906af3f7795030a2e3f9f6eb8f4d1a1a40f08f`. O [recibo remoto](release-0.10.1-publication-verification.json) confirma 28/28 anexos por tamanho e SHA-256; `release.json` e `SHA256SUMS` foram baixados e comparados byte a byte. Antes do commit, `tools/run_0101_delivery.py dist/release-0.10.1 --snapshot github` conferiu 39 arquivos do payload, 13.320 arquivos de fontes, 5.047 inputs e o índice Git. `git diff --cached --check` passou. O snapshot foi enviado por push normal, sem sobrescrever histórico.

O Setup entregue é o mesmo testado: 352.746.496 bytes, SHA-256 `e09149a7578c453bc15e47ecefd8ceb9ec08e8146c1ed9058ef695a76d0e58f1`, único arquivo em `Desktop/CatHorizon-0.10.1`. Não houve instalação, atualização ou encerramento do aplicativo pessoal. A tag, o ZIP de fontes e os 28 anexos permanecem imutáveis. Os recibos posteriores atualizam somente a branch.

## Limpeza e preservação

A embalagem falha do Python 3.14 tinha os 39 arquivos e o manifesto iguais, mas compressão diferente do payload testado. A promoção reutilizou Setup e payload exatos. Após a verificação pública e a entrega, `analysis/qa-0101-packaging/recover.py --clean-failed` removeu 43 cópias geradas e 1.352.125.781 bytes lógicos, preservando dois metadados. O [recibo desse escopo](release-0.10.1-cleanup-failed-packaging.json) é separado do geral.

`tools/check_0101_cleanup.py --execute cf32e7fea29927928be15cc5f11db0d038ba4df7e13a4011fa84327fc421a3ae` removeu 31.247 arquivos identificados e 36.365.049.040 bytes lógicos. Os metadados necessários foram arquivados antes das exclusões. O wrapper privado preservou 42 logs adicionais e um inventário individual. Uma revisão encontrou que os dois recibos novos quebrariam a comparação estrita da baseline; somente o wrapper foi corrigido para permitir esses dois nomes e preservar integralmente os inputs anteriores. O guard passou em oito testes offline, incluindo rejeições de alteração, remoção e adição inesperada. Produto e ferramentas publicadas não mudaram.

A [conferência posterior](release-0.10.1-cleanup-preservation.json) aprovou 13.322 inputs públicos, 13.323 arquivos do snapshot e 40 arquivos instalados antes/depois, e confirmou ausentes os 31.247 arquivos selecionados. Os dois escopos disjuntos totalizam 31.290 arquivos e 37.717.174.821 bytes lógicos. Isso não mede espaço físico liberado, sobretudo com hardlinks. Perfil, DB, JSONC e originais externos ficaram fora da seleção, sem leitura; não se declara um novo fingerprint desses dados privados. A conferência de processos tem escopo de nomes/imagens, não de todos os handles do Windows.

## Revisão final e limites do fluxo

Os cinco auxiliares desta retomada revisaram procedência, produto, host/instalador, limpeza e publicação/documentos em somente leitura, sem novo teste de produto. O [relatório de entrega](release-0.10.1-delivery-review.json) registra os resultados e a mudança solicitada de `12zx` para `ominiai/gpt-6.1-sol#max` nas mesmas sessões. Não houve nova chamada no `12zx` depois da correção. A variante solicitada não prova o esforço físico do modelo remoto. O [registro original da equipe](release-0.10.1-team.json) conserva o escopo pré-publicação.

`100x review-call --json` retornou `configured:false` e `via:none`. `100x finish --check --json` recusou a conclusão formal por ausência de ledger de propriedades, passes registrados de polish e outros campos obrigatórios. Não foram fabricados testes, rodadas ou aprovações. `100x-continue`, `caveman` e `ultracave` foram usados; Superpowers e ai-memory não estavam disponíveis nas ferramentas consultadas. Esses limites de coordenação não equivalem a instalação pessoal, inferência externa, paridade integral ou uma nova aprovação do produto.
