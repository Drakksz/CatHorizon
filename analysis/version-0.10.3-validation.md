# Validação CatHorizon 0.10.3

## Conclusão após publicação

Distribuição final aprovada: payload com 39 arquivos; Source ZIP e snapshot com 13386 arquivos e 13389 entradas Git conferidas. Release 487238295, stable/latest, tag v0.10.3 no commit 9eba26862c568abfadcb0f7d6362e9e8f725173f. O [recibo remoto](release-0.10.3-publication-verification.json) confirma nove anexos baixados e iguais por tamanho/SHA-256, além de release.json e SHA256SUMS idênticos byte a byte. Instalação local concluída conforme recibo próprio. Setup entregue também em Desktop/CatHorizon-0.10.3/CatHorizon-Setup.exe.

Source ZIP publicado: 88839964 bytes, SHA-256 e302de80ed6ae95aff7dd475bc7affebb7f71953659a208d6d0deab0a94c05a1. Esta seção posterior pertence somente à branch; a cópia anexada à release preserva o freeze anterior à publicação. As pendências do registro abaixo foram encerradas. Não reempacotar ou substituir anexos para incorporar este relato.

## Escopo e estado

Correção do ciclo de sincronização da tela inicial e aparência Auto JB solicitadas em 2026-12-17. Fonte, motor compilado, host nativo, interface do Setup candidato e reinstalação local possuem recibos aprovados. Distribuição final e publicação continuam pendentes de conferência pelo coordenador. A consolidação está em [release-0.10.3-qa.json](release-0.10.3-qa.json), com status `passed-with-documented-environment-limits`, identidades dos recibos e limites de cobertura. A revisão destes arquivos não conta como nova execução de testes.

A 0.10.2 foi concluída anteriormente; seus anexos, tag, manifesto compilado e recibos permanecem imutáveis.

## Identidade do candidato

- Motor selecionado: `source/.cathorizon-build/20261217-210011-19a6dc/cli/cli-windows-x64/bin/opencode.exe`, 310230528 bytes, SHA-256 `702b6f38647b0bfa61a695e64d2ea172d3650a876d3a8648685745f4d2df29b0`.
- Inputs compilados: [release-0.10.3-engine-inputs.json](release-0.10.3-engine-inputs.json), 893191 bytes, SHA-256 `3fe367d9ba3efddcac50e72d468c5752c1a94a6c5c0add3a19ca7ec189e56920`; 1830 fontes e 2986 assets. Seleção conferida em [release-0.10.3-engine-verification.json](release-0.10.3-engine-verification.json).
- Host: `dist/native-0.10.3/CatHorizon.exe`, 2168832 bytes, SHA-256 `f1e2f146563d7884a370eda638b5dc1ce3505fbd0ff8183a18063ea02525c4a3`. [Build nativo](release-0.10.3-native-build.json): 17 verificações de bridge, 15 testes unitários Rust, 24 contratos Rust e self-test aprovado. Nesse self-test, `engine_started=false` e `profile_modified=false`.

## Fonte, DOM e aparência

- `tools/check_0103_dom.py --self-test`: 29 verificações em sete propriedades amostradas; sete defeitos introduzidos em cópias na memória detectados. [Contratos DOM](qa-0103-dom/contracts.json) exercitam funções reais do Studio em Chromium descartável. O SHA-256 do Studio testado coincide com o asset do manifesto compilado.
- `tools/check_0103_palette.cjs --self-test`: seis propriedades amostradas e seis defeitos detectados, conforme [resumo de fonte](release-0.10.3-source-qa.json) e recibos de falha intencional. O harness executa funções reais de sinalização Auto JB, inclusive sem DOM, preferência de destaque e estado estável sem escritas repetidas.
- [Baseline](qa-0103-runtime/baseline-full-20261217-233003-260455/report.json): falha reproduzida no snapshot anterior. HUD com dados registrou 85 reconstruções, 87 layouts em 1510,4 ms e `TaskDuration=1.526797 s`. Essa falha não integra as aprovações do candidato.
- [Runtime compilado final](qa-0103-runtime/compiled-final-20261218-000230-363930/report.json): oito de oito cenários, 40 asserções, 208 assets distintos e 37 screenshots. Os assets servidos coincidem em tamanho e SHA-256 com o motor e o manifesto selecionados; nenhum asset mudou durante a execução. No mesmo caso do HUD: zero reconstruções e zero layouts em 1503,9 ms, com `TaskDuration=0.339767 s`.
- Doze trocas de aba preservaram rascunhos, histórico e ordem; amostras entre 210,9 e 314,2 ms incluem actionability do Playwright, asserções e dois frames. Não representam latência pura de clique. Após a navegação houve 37 layouts e zero reconstruções do card em outra amostra de aproximadamente 1,5 segundo.
- Quatro cenários de aparência cobriram Auto JB ON/OFF, preferência de destaque e paleta personalizada do Studio. Gato e cachorro apresentaram pixels vermelhos e chifres; OFF restaurou os hashes dos dois canvases, cores amostradas e preferências. Compositor, raciocínio, Studio e conversa passaram pelo probe CSS; seis controles de escala ficaram vermelhos. A barra lateral vertical estava ausente no layout exercitado e não integra essa cobertura.

Esses cenários usam assets reais, API loopback, conversas e ponte nativa sintéticas, com zero chamadas reais de modelo. Timers, frames e recálculos continuam presentes; amostras curtas não demonstram custo ocioso nulo, ausência de vazamentos ou desempenho universal. `runtime_parity_verified=false` permanece explícito.

O runtime compilado registra o harness SHA-256 `dbb219e4e859321d3ca4e4aa88c6c35645ae9e9c342c82cb9a24829a21da2ead` na execução. Alterações posteriores do harness têm identidade própria no recibo consolidado e não recebem essa aprovação retroativamente. O processo usado para extrair os assets teve encerramento controlado do job próprio; isso é separado das saídas naturais do QA nativo.

## Host nativo

O [recibo nativo final](qa-0103-native-20261218-000535-227253/result.json) está `passed`, com host e motor selecionados em perfil descartável. `WM_CLOSE` e Alt+F4 abriram confirmação; cancelamentos preservaram o rascunho. Confirmações salvaram o workspace e saíram naturalmente em 1,398 s e 0,54 s, respectivamente, com código zero, `forced_cleanup=false` e nenhum processo restante nas duas fases. Reabertura restaurou maximização, aba ativa e edição final; segundo processo e ativação da janela existente preservaram janela, documento e rascunho. O comando real `--request-exit` foi confirmado e cancelado.

Os 103 e 44 samples TCP, somados à observação CDP e aos bloqueios do harness, não constituem firewall do sistema nem auditoria DNS/UDP. `WM_CLOSE` exercita a via de fechamento do X; gesto físico do Explorer ou do menu da barra de tarefas não foi comprovado.

## Setup e reinstalação local

O [wizard candidato](qa-0103-setup-final/report.json) passou 13 de 13 verificações da interface real e captura JavaScript do IPC, sem instalar ou iniciar o produto nessa execução. O Setup testado possui 352750080 bytes e SHA-256 `7c713260df5b799dea401783860333323bcfe1f1e92f94bb99590da79ae63bc4`; o payload incorporado foi conferido byte a byte. O fechamento do job de teste foi controlado e está registrado nesse recibo.

A [reinstalação local](release-0.10.3-installation.json) foi concluída separadamente pela GUI em 100%, usando o mesmo Setup. Os 39 de 39 arquivos do payload instalado coincidiram exatamente. Foram executados somente os comandos de versão do host e do motor, com saídas `CatHorizon 0.10.3+local` e `cathorizon v0.10.3`; a janela interativa não foi reaberta após instalar. Atalho de desktop e comando de terminal foram selecionados; conexão otimizada ficou desmarcada, sem instalação WARP ou mudança de rota.

O perfil pessoal não foi selecionado nem lido. A conferência cobre arquivos do programa e não afirma fingerprint ou igualdade global de bytes do perfil. O backup da instalação anterior foi preservado, sem limpeza.

## Pendências

Conferência da distribuição final e publicação remota aguardam recibos próprios do coordenador. Nenhuma revisão documental, build, wizard isolado ou execução com fixture substitui essas etapas. Não repetir publicação ou limpeza de versões anteriores.
