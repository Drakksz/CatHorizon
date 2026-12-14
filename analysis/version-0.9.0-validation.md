# Validação do CatHorizon 0.9.0 para Windows x64

O coordenador integrou esta versão minor sobre a `0.8.2`. A [lista de adaptações](release-0.9.0-adaptations.json) identifica os arquivos do produto e os testes alterados. A versão do produto é independente de `WIRE_VERSION=2.3.0`. Em `packages/cli`, a alteração é a versão esperada pelo verificador de assets V5. O diff com a versão publicada não contém alterações em `packages/tui`.

## Equipe e integração

A rodada contou com cinco auxiliares. O [registro da equipe](release-0.9.0-team.json) distingue os retornos dos auxiliares das verificações posteriores da coordenação. O contexto após desfazer e depois de várias confirmações curtas foi corrigido após a revisão. A marca de revisão considera a sessão e a posição no histórico. O Enhancer busca até seis mensagens úteis em uma janela de 24, com limite de 480 caracteres por trecho no pedido de melhoria. A comparação conserva o texto editado. As preferências só entram no cache após a substituição do arquivo.

## Verificações de fonte

Os testes Bun foram executados em processos separados com o ambiente descartável de `tools/test_current_integration.py`, a partir de `source/packages/core`, usando Bun `1.4.4` e `test --no-env-file --no-install --timeout=15000 --preload ../../../tools/test_current_integration.preload.ts ./test/<arquivo>`. O preload intercepta APIs JavaScript, não é uma caixa de isolamento do sistema operacional.

| Arquivo | Testes aprovados | Asserções |
| --- | ---: | ---: |
| `cathorizon-current-enhancer.test.ts` | 24 | 286 |
| `cathorizon-prompt-enhancer.test.ts` | 10 | 77 |
| `cathorizon-current-session.test.ts` | 7 | 45 |
| `cathorizon-current-http.test.ts` | 5 | 48 |
| **Total sem somar reexecuções** | **46** | **456** |

`ENH24` cobre o limite da busca. `PREP07` verifica a troca de contexto após desfazer. `HTTP05` força uma falha na substituição do arquivo, confere o erro HTTP 500, os bytes anteriores e a nova tentativa. A primeira checagem de tipos apontou três erros de raiz ambígua e um tipo alargado no teste HTTP. Com a raiz explícita do projeto e o tipo da preferência corrigido, o TypeScript `6.0.3` passou com `noEmit`, oito entradas e 3.002 arquivos, sem diagnósticos. Essa prova é direcionada.

`node --test tools/test_090_review.cjs`: 4/4. Playwright em fonte com `py -3.13 -B -X utf8 tools/check_090_<grupo>.py`: `questions` 7/7, `enhancer` 10/10 e `visuals` 3/3. O editor foi verificado novamente após a mudança da mensagem de erro das regras. As capturas e o tráfego de sessões sintéticas ficam nas subpastas privadas de QA. A tentativa no navegador externo falhou com `net::ERR_SOCKS_CONNECTION_FAILED`; as provas de navegador usam Chromium via Playwright local.

Suítes Python executadas com `-B`: `test_090_provenance.py` 14/14, `test_082_provenance.py` 15/15, `test_verify_release.py` 7/7 (inclui a portabilidade do relatório), `test_package_release.py` 26/26, `test_delivery.py` 18/18 e `test_060_docs_export.py` 7/7. O teste do exportador confirma a exclusão de QA privado e do relatório anterior de preparação. `cathorizon-updater.test.ts` passou em 8 testes e 72 asserções com dados sintéticos. A autoria independente em [registro próprio](release-0.9.0-independent-authorship.json) se limita à nova máquina de estados. A licença das adaptações de material recuperado continua `NOASSERTION`.

## Host e dependências

`dist/native/CatHorizon.exe`, 2.118.656 bytes, SHA-256 `55d09fabb9c787fbdda755ad847a4917b681c137c0e3c881a6177c473b45f421`. O `--self-test` retornou `ok:true`, versão `0.9.0+local`, `engine_started:false` e `profile_modified:false`. Na rodada nativa passaram 10 testes da bridge e 31 de Rust; a biblioteca do instalador passou 12 testes. `py -3.13 -B tools/verify_release.py dist/release-0.8.2` validou a distribuição anterior. Os 22 arquivos de `engine/deps` foram comparados por nome, tamanho e hash com o inventário do payload `a97b788fca3251757523718de9baa5be8b5ae0f26ef140d346b0fea7b92098ed` antes do reaproveitamento.

## Motor compilado e interface

O [selo pré-build](release-0.9.0-provenance.json) `090-stable-candidate-1` passou em `--dry-run`, `--apply --frozen` e `--check-only` sem nova escrita, com 4.957 entradas e 312 linhas históricas preservadas. A [compilação V5](release-0.9.0-engine-build.json) `20261213-215836-3e53cf` usou Bun 1.4.4. A [verificação](release-0.9.0-engine-verification.json) vinculou o motor de 310.166.016 bytes, SHA-256 `0bdcea3627b2620f9d07cd1a0a1181544f3695ccb29c71e2e821a18dbc978cba`, ao [manifesto](release-0.9.0-engine-inputs.json) `0e51aec2e4de497239bb802da5c9fac81cf019c8e12dcfb00c2eaabf5406490b`, com 1.830 fontes e 2.984 assets. O comando `--version` da CLI retornou `0.9.0`. A página inicial e os cinco recursos de `/docs/` corresponderam ao manifesto, com o indicador `0.9.0` na documentação. [Host](release-0.9.0-native-build.json): versão de produto `0.9.0` e versão do arquivo `0.9.0.0`.

Os [testes de interface](release-0.9.0-compiled-ui.json) usaram o Chromium `140.0.7339.16` e os arquivos servidos pelo motor exato. As sessões, as respostas e os eventos do chat eram sintéticos.

| Cenários | Resultado | Capturas privadas | O que foi verificado |
| --- | ---: | ---: | --- |
| Perguntas | 7/7 | 22 | Duas interfaces, rolagem, texto livre, seleção múltipla, clique duplo e nova tentativa após erro 400 simulado. |
| Editor e esforço | 10/10 | 12 | Carregamento de preferências, fila, comparação, regras, cancelamento, falhas, `max`/`xhigh`/`high` e envio opcional após 5,065 s. |
| Matrix e pets | 3/3 | 30 | Seis paletas com chuva em 1280×800 e sem chuva em 626×481; pets nos dois tamanhos, prévia, recarga, ocultação nas perguntas e retorno. |

O teste da [API local](release-0.9.0-compiled-contracts.json) passou em 24/24 verificações, incluindo respostas HTTP repetidas, versão e PID, autenticação, modos, regras, desativação e pareamento. O teste não pediu uma reescrita a um serviço externo. Os processos dos três ensaios de interface foram encerrados por seus próprios Jobs. A análise automática de algumas capturas por OCR ficou indisponível; não houve revisão manual integral das 64 imagens.

Comandos de reprodução com o build local identificado, a partir da raiz do projeto:

```powershell
$cli = 'source/.cathorizon-build/20261213-215836-3e53cf/cli/cli-windows-x64/bin/opencode.exe'
$hash = '0bdcea3627b2620f9d07cd1a0a1181544f3695ccb29c71e2e821a18dbc978cba'
$inputs = 'analysis/release-0.9.0-engine-inputs.json'
$pins = @('--engine', $cli, '--engine-sha256', $hash, '--compiled-inputs', $inputs, '--compiled-inputs-sha256', '0e51aec2e4de497239bb802da5c9fac81cf019c8e12dcfb00c2eaabf5406490b')
py -3.13 -B -X utf8 tools/verify_release.py --source-build-inputs $inputs --engine $cli --source-root source --expected-version 0.9.0
py -3.13 -B -X utf8 tools/check_090_questions.py @pins --label compiled
py -3.13 -B -X utf8 tools/check_090_enhancer.py @pins
py -3.13 -B -X utf8 tools/check_090_visuals.py @pins
py -3.13 -B -X utf8 tools/check_current_runtime.py --engine $cli --sha256 $hash --version 0.9.0 --report "analysis/qa-090-runtime/$([guid]::NewGuid()).json"
```

## Instalação e distribuição

O verificador aprovou o primeiro pacote candidato. O Setup `6187f58a6e4ddcabe80971a9574f3621f15967f7b0c5c8a488a1b6604c3902b7` contém os bytes exatos do payload `3a8c8d4bae66cd08bca074105444c81893ae57f779ec8eaa95a3b021e4d77b32` (39 arquivos). O [assistente](release-0.9.0-setup-ui.json) passou em 13/13 verificações de `tools/smoke_installer_ui.py` na WebView2 real, em 880×610, sem instalar. Após `WM_CLOSE`, o teste encerrou o Job privado de forma forçada; o processo raiz parou com código 1.

A candidata incluía caminhos locais nos manifestos externos. A correção em `tools/build_release.ps1` e `tools/verify_release.py` preserva as identidades e publica nomes portáteis. `tools/make_source_archive.py` exclui `analysis/github-preparation.json`, gerado após a seleção. A embalagem de entrega reutiliza o Setup testado com `-InstallerPath` e `-InstallerSha256`. Apenas os documentos e ferramentas de entrega são sincronizados com `tools/sync_090_provenance.py --delivery-only --compiled-inputs analysis/release-0.9.0-engine-inputs.json`. A conferência do ZIP final usa seu manifesto externo e `SHA256SUMS`.

`tools/run_090_delivery.py --freeze-docs` registra os oito documentos antes da sincronização de entrega. Depois do empacotamento, `tools/run_090_delivery.py dist/release-0.9.0 --snapshot github` compara o ZIP com os arquivos e o índice Git do snapshot preparado. `tools/check_090_updater.ts` recebe a pasta da distribuição e usa o leitor real do atualizador para conferir o manifesto, `SHA256SUMS` e o instalador x64 em modo offline.

## Publicação verificada

O pacote final passou na verificação com 4.967 entradas de procedência, 39 arquivos do payload e 13.234 arquivos de fontes correspondentes ao snapshot. O leitor do atualizador aceitou o manifesto, os checksums e o Setup x64 em modo offline. A cópia da Área de Trabalho passou na conferência dos 24 arquivos.

A [v0.9.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.9.0) foi publicada como estável e mais recente no commit `8bd4311a75ae07fca3f2eae795ea0e486aec822d`. O [recibo remoto](release-0.9.0-publication-verification.json) registra os 24 nomes, tamanhos e hashes SHA-256 comparados com os dados do GitHub. Os downloads de `release.json` e `SHA256SUMS` coincidiram byte a byte com a entrega local. A tag e os anexos conservam a [revisão pré-publicação](release-0.9.0-docs-final.json).

O GitHub CLI inicialmente não encontrou o login porque o `XDG_CONFIG_HOME` do CatHorizon mudou a busca da configuração. A validação com `gh api user --hostname github.com --jq .login` e a publicação em processos novos usaram o diretório padrão do Windows por meio de `GH_CONFIG_DIR` no processo filho. A orientação está em [AGENTS.md](../AGENTS.md).

## Limites

`python -B tools/verify_originals.py verify` retornou código 1: 17 de 19 originais iguais. As divergências externas em `GambiarraInfinite.exe` e `gambiarra.cmd` já constavam do histórico e não foram corrigidas alterando as referências. Não houve inferência remota, instalação sobre o perfil do usuário ou certificação de paridade integral nesta rodada. A revisão pode consultar serviços externos em uso normal; consulte [USO.md](../USO.md#enhancer-e-esforço).
