# CatHorizon 0.10.2 — validação da entrega

Estado documental em **2026-12-16**. **QA compilado, QA nativo final, distribuição, instalação GUI e publicação conferidos**. O [recibo remoto](release-0.10.2-publication-verification.json) confirma stable/latest, 9/9 anexos baixados e conferidos e dois manifestos iguais byte a byte. Os resultados têm os alcances abaixo e não estabelecem paridade global. Esta revisão posterior atualiza somente a branch; o anexo publicado desta validação preserva os bytes do freeze da release.

## Artefatos identificados

| Item | Bytes | SHA-256 |
| --- | ---: | --- |
| Motor selecionado | 310.228.992 | `0754bfe9053dc050e9c3e4789520112d963c4eb64c80bc812b2fe3ac8c1fa7e0` |
| [Manifesto dos inputs compilados](release-0.10.2-engine-inputs.json) | 893.191 | `d63f23d496c0172f1b0a2d328c9d15f929f7eb9bad826bc7dffb02568093d7c5` |
| Host `dist/native/CatHorizon.exe` | 2.168.832 | `3d54ec8a261121cabd6b51b3c25b89aa2a633619d7a1058a39b8a0607798791c` |
| Setup instalado `dist/release-0.10.2/CatHorizon-Setup.exe` | 352.745.472 | `ff73f6bc4b1f98445ee4d481fabf10a9aaa19c09eb2b0fdf584b3b519cca444a` |
| Source ZIP publicado `CatHorizon-Source.zip` | 88.469.028 | `f635e34fb7e1941a0fe1cb6f4ddd80622d6a68d4f2ade8d5357945ebeaba9b15` |

O manifesto identifica `0.10.2`, variante `v5`, **1.830 fontes e 2.986 assets**, e mantém `runtime_parity_verified=false`. A distribuição final em `dist/release-0.10.2` passou com Python 3.13, incluindo o repack pré-publicação do Source ZIP. A tentativa inicial com Python 3.14 produziu ZIP diferente e permanece registrada como falha, com seu output preservado. O Setup entregue em `Desktop/CatHorizon-0.10.2/CatHorizon-Setup.exe` tem os mesmos 352.745.472 bytes e SHA-256 do anexo conferido.

## Resultados executados

| Verificação | Resultado | Evidência e alcance |
| --- | --- | --- |
| Enhancer compilado | 34/34 | [Recibo público consolidado](release-0.10.2-qa.json), `results.compiled_enhancer`; assets extraídos do motor exato, API loopback sintética |
| Recuperação compilada | 5/5 | [Recibo público consolidado](release-0.10.2-qa.json), `results.compiled_recovery`; mesmo motor/manifesto |
| Bridge nativo | 17/17 | [Recibo do host](qa-0102-host-exit.json) e [QA de fonte](release-0.10.2-qa.json); confirmação, flush, cancelamento e prioridade de `AskExit` |
| Rust | 39/39 | [Recibo do host](qa-0102-host-exit.json); 15 unitários e 24 contratos, mais `cargo fmt --check` aprovado |
| Máquina de revisão | 3/3 novos | [QA de fonte](release-0.10.2-qa.json); transições de retry, cancelamento e restauração da revisão |
| Procedência | 17/17 | [Recibo de ferramentas](release-0.10.2-provenance-tools.json); árvores sintéticas descartáveis |
| Integração nativa final | Aprovada | [Recibo público consolidado](release-0.10.2-qa.json); host/motor exatos, WebView2 privado, saída natural e reabertura |

Os dois recibos compilados foram gerados em `2026-12-16T23:48:42Z`. Os caminhos locais brutos são `analysis/qa-0102-enhancer/engine-20261216-234842-648984/report.json`, `analysis/qa-0102-enhancer/recovery-engine-20261216-234842-650926/identity.json` e seu `report.json`; não são arquivos exportados. O [recibo público consolidado](release-0.10.2-qa.json), atualizado em `2026-12-17T00:41:24Z`, registra as identidades e os resultados com `passed-with-documented-environment-limits`; SHA-256 `1e5be2676472d7abe9dd511ba1856f4be1d263d8a3cba100582634ed38689633`. Ele substituiu o recibo intermediário no mesmo caminho. Os runs brutos anteriores permanecem como evidência própria; o caminho consolidado não preserva os bytes do recibo anterior.

As execuções de fonte do host ocorreram antes do bump do Cargo para `0.10.2`, com `testedCargoVersion=0.10.1` registrado. A primeira tentativa Rust encontrou `rc.exe` fora do PATH; a execução aprovada usou o SDK existente somente no processo filho. Na suíte de procedência, a expectativa de uma falha inicial foi corrigida porque o guard de autoria por bytes exatos rejeitava antes do guard esperado; nenhum guard foi afrouxado. Reexecuções não acrescentam casos aos totais.

## Recuperação exercitada

Os cinco casos compilados são `retry-success`, `retry-off`, `retry-cancel`, `retry-edit` e `retry-error`. A sequência controlada de falha e sucesso verifica que **Tentar IA novamente** refaz a revisão do original, usa `force:false`, respeita OFF persistido e mantém o envio manual. Após o sucesso, o teste espera mais de cinco segundos sem envio automático e confirma um único envio explícito, preservando modelo e `promptEnhancerReviewed`.

Cancelamento e edição durante a tentativa impedem que uma resposta tardia substitua o texto atual. Falha mantém a revisão editável e a restauração do original. Os 34 casos gerais exercitam revisão, original, envio automático escolhido separadamente, fila e edição concorrente.

As duas suítes compiladas identificam Chromium `140.0.7339.16`, 199 assets e `real_model_calls=0`. A suíte geral registra 14 capturas; a de recuperação, seis. As árvores de processos próprias foram encerradas pelo Job privado atribuído antes da criação do motor. Capturas privadas de QA não são anexos públicos por implicação.

## QA nativo final

A execução fresca terminou com `status=passed` em **2026-12-17T00:35:55Z**, ainda **2026-12-16 no horário local**, com host e motor identificados na tabela. O [recibo público consolidado](release-0.10.2-qa.json) identifica a execução aprovada. O resultado bruto é privado e permanece fora da publicação.

- Janela inicial: 79 amostras TCP; saída natural por X em **0,869 s**, `exit_code=0`, sem encerramento forçado.
- Reabertura com browser novo isolado: 41 amostras TCP; saída natural por Alt+F4 em **0,44 s**, `exit_code=0`. Rascunho ativo, edição final, estado nativo e maximização foram restaurados.
- Cancelamentos de X, Alt+F4 e Ctrl+Shift+Q, comando único de saída, ativação da instância existente e preservação do mesmo documento/rascunho passaram. Não havia botões internos de saída.
- Foram observados **zero endpoints TCP externos e zero pedidos CDP externos**. Ao final, não restaram processos próprios e o perfil descartável foi removido.

Essa prova usa WebView2 privado e um rascunho sintético. As observações de janela, TCP e CDP são amostras; app gates, proxy sem listener e bloqueio CDP após anexação não equivalem a firewall do sistema nem auditoria DNS/UDP. A permissão de foco e gestos físicos do Explorer não foram comprovados. Não houve instalação, inferência ou entrada global do usuário.

## Instalação GUI e preservação

A [instalação GUI 0.10.2](release-0.10.2-installation.json) concluiu em **100%**, usando o Setup `ff73f6bc4b1f98445ee4d481fabf10a9aaa19c09eb2b0fdf584b3b519cca444a`. Os **39/39 arquivos do payload** coincidem com os instalados em `%LOCALAPPDATA%/Programs/CatHorizon`.

O perfil teve **2.714 arquivos comparados: 2.712 inalterados e dois temporários alterados/removidos** — log do instalador WebView2 e registro de serviço PTY de motor órfão. **Um lock PTY ocupado não foi hashado**; não há afirmação de preservação byte a byte de todo o perfil. Nomes e conteúdos privados não são publicados.

A primeira tentativa falhou por acesso negado e preservou a instalação `0.10.1`. Um motor instalado órfão, identificado pelo executável, comando `serve` e pai inexistente, foi encerrado; a segunda tentativa concluiu. A falha inicial permanece no recibo. Essa intervenção não comprova instalação sem processos bloqueadores e não autoriza encerrar processos alheios em futuras atualizações.

## Revisão, equipe e fluxo

A [revisão independente](release-0.10.2-review.json) não encontrou P0–P3 no delta examinado, incluindo host, recuperação do Enhancer e plano de procedência. O recibo descreve seu alcance; não é aprovação global de publicação ou instalação. A máquina nova possui autoria MIT demonstrada por bytes exatos; o bundle adaptado conserva `NOASSERTION`. A [declaração de autoria independente](release-0.10.2-independent-authorship.json) e os inventários próprios são as evidências de procedência.

A [equipe](release-0.10.2-team.json) registra `host_exit`, `enhancer_product`, `qa_regressions`, `provenance_release` e `compatibility_review`, coordenados por `root`. A seleção autorizada é `omniai/gpt-6.1-sol`, esforço solicitado `max`, substituindo o alias `ominiai/gpt-6.1-sol#max`. O esforço físico remoto não foi verificado. Os nomes deste harness não são UUIDs transferíveis.

O QA de fonte registra `100x verify run ch0102-enhancer-recovery` e `100x verify status` com saída zero e duas propriedades `holds`, força `sampled`. Isso comprova as propriedades registradas e não uma nova conclusão formal de `100x finish`. Não foram fabricadas rodadas ou aprovações.

## Limites da inferência

O diagnóstico observou uma resposta do core remoto a um prompt sintético. Essa observação isolada não comprova disponibilidade contínua nem todos os provedores. A falha reproduzida para o aviso e os cenários 503→200, timeout e erro usam respostas controladas. A suíte compilada verifica assets do motor com API loopback sintética; não chama o handler remoto real. Nenhum teste descrito depende de perfil, DB, JSONC, token ou conversa pessoais.

O core remoto do Enhancer permaneceu sem alterações nesta correção. Provider, protocolo, esforço, OFF, original, revisão editável, fila e cancelamento foram preservados. A revisão local é explicitamente identificada como sem IA; tentar novamente exige ação remota explícita e aguarda envio manual.

## Publicação e entrega conferidas

O [verificador remoto](release-0.10.2-publication-verification.json) concluiu com `success=true` em `2026-12-17T02:17:20Z`, ainda 2026-12-16 local. A release `485731804` é stable/latest (`draft=false`, `prerelease=false`, `is_latest=true`); a tag `v0.10.2` aponta ao commit `61e0983e30ce0735f7ce1d5af1d1ee05102a9d4b`.

Todos os **9/9 anexos foram baixados e conferidos por tamanho e SHA-256**. `release.json` e `SHA256SUMS` baixados coincidem byte a byte com os manifestos selecionados. O recibo confirma a lista exata de anexos e reconferiu metadados remotos e inputs locais após os downloads. Instalação e runtime permanecem demonstrados pelos recibos próprios, sem inferência a partir do upload.

## Identidade documental e histórico

Esta revisão de README, USO, ENTREGA, AGENTS, guias e validação, junto aos recibos pós-publicação, atualiza somente a branch, com identidade própria. **Tag, Source ZIP, notas e os nove anexos publicados permanecem imutáveis**; o anexo publicado `version-0.10.2-validation.md` tem 10.900 bytes e SHA-256 `448534bacff42f71cb77c7a15b296cbaa84b9a6a6356bd181712c03e0f5c92cb`. Seus bytes retratam o freeze pré-publicação, não esta revisão da branch. Manifesto compilado, selos e binários não são regravados.

A entrega, a tag, os anexos e a limpeza da `0.10.1` permanecem históricos. As seções inferiores de ENTREGA foram preservadas byte a byte. Consulte o [guia de continuação](../docs/continuacao.md) para retomar pelo estado real, sem repetir operações já concluídas pelo coordenador.
