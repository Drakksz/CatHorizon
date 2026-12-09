# CatHorizon 0.3.0 — preparação de versão e procedência

## Escopo e responsável

Auxiliar 5, versão, documentação, avisos, inventários e exportação dos fontes.
A coordenação autorizou esta implementação após a importação em lote. O escopo
da entrega inclui todas as melhorias da recuperação `5.0.1-recovered.2`,
jailbreaks/Auto JB, Auto Melhoria de Prompt e autonomia do PC, exceto a exigência
de login Discord. O auxiliar 3 ainda edita o adaptador de browser; o main fará
a sincronização serial depois do congelamento dele. As ferramentas e os
documentos desta área estão finalizados para essa passagem. Não foi executado
`--apply --frozen` nos manifestos reais, nem build do produto neste escopo.

Os cinco auxiliares e seus resultados efetivos pertencem ao relatório
`analysis/release-0.3.0-team.json`, mantido pelo coordenador. Este documento
registra somente o trabalho e as evidências do auxiliar 5; não substitui revisão
da equipe nem declara os outros quatro escopos concluídos.

## Preservação e estado inicial

Antes da primeira edição desta área, 24 arquivos receberam preimages em
`analysis/integration-0.3.0/version-provenance-before/`, com tamanho e SHA-256
em `preimages.json`. Essa saída inclui os manifestos antigos, o inventário de
importação, versões Cargo, documentos e ferramentas alteradas. A preimage
inicial do importador em `analysis/integration-0.3.0/source-import.json`
permanece intacta.

O inventário inicial contém 1.517 módulos, 22 recursos textuais e dois inputs
de dependências. Registra 1.464 imports, 45 entradas idênticas e 32 adaptações
diferidas. O script final conserva `action`, `before_sha256`, hashes da
recuperação, hashes da montagem selada e os totais iniciais; acrescenta hashes,
tamanhos e classificação do estado final. Hash final diferente da referência
é identificado como adaptação, sem ser anunciado automaticamente como
mesclagem funcional aprovada.

As diferenças preexistentes identificadas antes deste trabalho foram
preservadas, incluindo:

- `source/packages/core/src/models-dev/snapshot.txt`: manifesto histórico
  `b92ba1a19320d5dea061700f7a4520020b7291787a68b5cafa18c40659c57f33`,
  arquivo preexistente
  `bdbee31dddb6b781b1d91245570381b44a0cab9dfdfbf2b6a7fa91bf56d31ba1`;
- `source/packages/core/src/gambiarra-custom-providers.ts`;
- `source/packages/core/src/cathorizon-studio-state.ts`;
- assets `logo-C5YwOsu_.js` e `shell-CmccDd-N.js` na variante `v5-web`.

O novo sincronizador registra os bytes que existirem no congelamento; não
substitui esses arquivos para satisfazer os hashes históricos. O snapshot de
publicação `github/` estava limpo, com 12.553 entradas conferidas sem divergência,
na investigação inicial. Não recebeu refresh, commit ou push neste escopo.

## Implementação

Versão própria `0.3.0` em `source/VERSION`, nas duas crates e seus locks Cargo,
nos defaults de `tools/build_source.ps1`, `tools/build_release.ps1` e
`source/packages/cli/script/v5-web-assets.ts`. As demais versões de dependências
Cargo e `WIRE_VERSION="2.3.0"` foram preservadas.

As versões nativas estão estáveis para o build serial do host, conforme
`analysis/release-0.3.0-native-version-stable.json`. O sincronizador final
apenas verifica essas versões; grava somente inventários, sem modificar inputs
nativos nem versões depois da compilação.

`tools/sync_030_provenance.py` é uma ferramenta nova. O script `sync_020_provenance.py`
não foi modificado. O novo sincronizador:

- usa modo padrão somente leitura e exige `--apply --frozen` para gravar;
- confere assembly e selo da referência `.2`, seus hashes e os inputs importados;
- exige 1.517 módulos, 22 textos e exatamente os dois inputs de dependências;
- prepara `upstreamVersion=5.0.1` em todos os inventários atuais e mantém
  `5.0.0`, hashes e evidências anteriores em metadados históricos;
- registra licença `NOASSERTION` para material recuperado e não concede MIT
  automaticamente a assets novos pelo nome `cathorizon-*`;
- mantém MIT de assets próprios já identificados, distinguindo-os dos recuperados;
- sincroniza hashes atuais e contagem de inputs sem escrever fontes ou assets;
- registra adaptações explícitas do builder e aceita outras por
  `--register-adaptations-from`, uma lista JSON com `path` e `reason`;
- rejeita mudança concorrente de input e preserva preimages exatas dos arquivos
  alterados em `analysis/provenance-0.3.0-preimage-<identificador>/`;
- é idempotente no fixture testado e não altera lockfiles nem instala pacotes.

O selo grava somente cinco inventários: `current-integration.json`,
`provenance.json`, `integration.json`, `resources.json` e
`v5-web/provenance.json`. Versões antigas são recusadas sem reescrevê-las.
O lock permanece `814242101093e4c2b53ada71829f5c7b0ecc2d76e8e6529ba3d96caf99741bf2`.

`tools/make_source_archive.py` exclui `.current-build`. `tools/verify_release.py`
conserva a verificação histórica e, para a versão atual, exige o inventário
sincronizado completo, confere seus hashes finais contra o ZIP e compara as
listas entre `provenance.json`, `integration.json` e `resources.json`. Também
recusa `.current-build` no ZIP de fontes. A contagem requerida inclui o inventário
atual e os dois inputs de dependências.

Foram atualizados `AGENTS.md`, `README.md`, `USO.md`, `ENTREGA.md`, guias de
`v5-recovery`/`v5-web` e avisos `notices/{README,RECOVERED-SOURCE,DEPENDENCIES,ASSETS}.md`.
As provas `0.1.x` e `0.2.0` continuam atribuídas às suas revisões. A nova saída
planejada é `dist/release-0.3.0` e `%USERPROFILE%\Desktop\CatHorizon030`; a entrega
existente `CatHorizon020` não foi alterada.

## Adaptações comunicadas pela coordenação

O coordenador comunicou comparação delimitada da CLI: comportamento equivalente
à referência, preservando o import de bootstrap de configuração CatHorizon e
`process.title`. O auxiliar 5 não modificou esse entrypoint.

`packages/plugin/src/runtime-modules.ts` deve conservar o gerador fonte usado
pelo builder. A representação recuperada é uma substituição gerada e removeria
o export necessário. A descoberta comunicada encontrou 484 specifiers
Effect/plugin e zero GUI. Essa observação não é atribuída como teste executado
pelo auxiliar 5.

O builder inventaria 136 caminhos JSX recuperados; seu loader aplica-se a 135.
`packages/cli/src/services/update-preflight.tsx` foi restaurado como TSX
CatHorizon para Solid transformar 22 literais JSX. `buildContract` registra
contagens e motivo; os arquivos de UI não foram editados pelo auxiliar 5.
O builder também mantém `root=source`, segunda entrada Photon e
`OPENCODE_PHOTON_WORKER_PATH="./packages/cli/src/photon-worker.js"`.
Scalar/Swagger devem usar os assets completos, sem o stub anterior. O
sincronizador registra hashes e razões dessas adaptações. O novo binário ainda
exige provas próprias de plugin, Photon e interface após sua compilação.

O builder também emite
`<outdir>/cli-windows-x64/cathorizon-source-inputs.json` com hashes e tamanhos
dos fontes observados, reconfere suas preimages depois da compilação e registra
flags Photon/136 TSX e assets Scalar/Swagger completos, cada um com no mínimo
1.000.000 bytes e recusa do stub. `integration.json/buildContract` descreve esse
contrato, sem convertê-lo em prova de um build ainda não executado.

`integration.json/deliveryInputs` inclui hashes/tamanhos dos probes
`tools/check_current_photon.{build,runtime}.ts`, importadores, sincronizador,
exportador/verificador, checker de dependências, smoke nativo e o novo
`tools/test_030_provenance.py`. Scripts/testes QA novos também são selecionados
para o ZIP por `source_files`, sem descobrir e selar automaticamente relatórios
que ainda estejam sendo escritos. Inclui também
`analysis/release-0.3.0-photon-contract.json`: compilado dedicado SHA-256
`17c35ce983e5a11c4d56f3836d7f1acaa25e8fbdafe9e42fbb0f881d37befdd2`,
handshake `Ready`, duas requisições, duas respostas, PNG 4×2 e nenhum fallback.
O relatório declara `product_binary_validated:false`; não valida o motor
do produto. Os seis hashes de inputs listados coincidiram com os arquivos
atuais na leitura do auxiliar 5. O relatório original não foi alterado.

O arquivo de fontes seleciona automaticamente relatórios JSON/MD da raiz
`analysis/`. Relatórios aninhados exigem caminhos declarados em
`integration.json/deliveryInputs`. Essa seleção explícita
valida caminhos e recusa links/reparse points. Não percorre subpastas de
`analysis/`: backups e preimages não declarados continuam fora do ZIP. Cada
relatório público é sanitizado pelo mesmo `public_report_content` usado pelo
exportador; `sha256/bytes` identificam os bytes públicos e
`localSha256/localBytes` preservam a identidade local. O exportador confere
essa identidade antes de sanitizar e aceita uma cópia já exportada com hash
público válido. O verificador do ZIP confere os bytes públicos; não consegue
reconstituir os caminhos removidos nem recalcular a preimage privada local.

Foram incluídos os três relatórios aninhados pedidos. `current-web-integration/report.json`
registra a migração de 2.878 assets e as preservações three-way;
`pet-contracts.json` registra 6/6 checks do componente dog/cat e da preferência
salva, sem screenshot; `current-tui-integration/report.json` registra 7 testes
de TUI/21 asserções e 6 testes de estado do pet/52 asserções, em perfil isolado.
Os dois relatórios declaram screenshots pendentes. Esses checks não comprovam
execução integral do app nem pet nativo fora da janela.

`analysis/release-0.3.0-pty-binding.json` registra quatro verificações com
helper falso/local, incluindo recusa de adulteração. Helper não executado.
O adaptador PTY está listado em `PRODUCT_ADAPTATIONS` e seu relatório em
`deliveryInputs`.

## Browser externo e licenças por origem

No host Rust, o caminho implementado usa uma janela externa dedicada de
Edge/Chrome, com perfil temporário e CDP, sem `ReviewPane`. O código e o README
do pacote permanecem sob propriedade do auxiliar 3; este auxiliar não os edita.
As permissões `browser`, `read` e `external_directory` mantêm seus papéis.
A presença da implementação não certifica todos os fluxos do browser.

O sincronizador coleta os arquivos de `packages/plugin-browser/src/external/**`
no congelamento e os inclui individualmente em `manualAdaptations`, como
`independent_cathorizon_implementation`, MIT e `licenseFile=LICENSE`.
Há cinco arquivos no instante desta preparação: `analysis.ts`, `cdp.ts`,
`launcher.ts`, `page.ts` e `runtime.ts`. Arquivos novos independentes não são
adicionados artificialmente às 1.517 origens recuperadas.

Também registra `src/connection.ts`, `src/tools.ts` e `README.md` do pacote.
Os módulos que constam da recuperação continuam `NOASSERTION`; misturá-los
com o adaptador independente não lhes atribui MIT. O verificador exige que
todos os arquivos `external/` presentes no ZIP estejam nas adaptações e que
as origens independentes não coincidam com fontes recuperados.

Os documentos refletem os 8.787 IDs de modelo da referência preservados entre
8.790 CatHorizon e os 3 JBs embutidos, conforme prova estática do auxiliar 1.
O pet cachorro/gato é interno à janela. Contratos de componente/estado não
demonstram pet nativo na área de trabalho ou screenshots do produto.

O escopo pedido inclui pet com opções cachorro/gato. A marca própria CatHorizon
permanece de gato. Um widget dentro da aplicação não comprova pet nativo fora
da janela; a entrega deve informar o alcance efetivo conforme provas da UI e
da bridge dos responsáveis. Não há validação desse recurso pelo auxiliar 5.

## Lockfile e manifesto do plugin

`analysis/release-0.3.0-dependency-lock-review.json` registra comparação somente
leitura. O manifesto do plugin coincide com a recuperação selada e declara
`@ai-sdk/provider@3.0.19`; SHA-256
`a790a3e95e3608aeec7e49d73daaf0b2576572de8801f05406ccf2f5f1e8087e`.
O lock anterior a esta reconciliação tinha SHA-256
`3add077026a16214483cc63e6f012a55e512999f6a1241a8e8bc304de7312fe4`;
o da referência,
`814242101093e4c2b53ada71829f5c7b0ecc2d76e8e6529ba3d96caf99741bf2`.

Foram aplicados dois hunks de conteúdo: atualizar a dependência do workspace do plugin de
`3.0.8` para `3.0.19` e remover a entrada aninhada exclusiva
`@opencode/plugin/@ai-sdk/provider@3.0.8`. O port preservou todas as demais
linhas de conteúdo e resultou nos bytes exatos da referência, SHA-256
`814242101093e4c2b53ada71829f5c7b0ecc2d76e8e6529ba3d96caf99741bf2`.
Quatro linhas de contexto e a linha de versão tiveram somente ajuste local
de terminação de linha pelo patch. O manifesto do plugin permaneceu intacto.
Não houve substituição indiscriminada nem remoção de cópias transitivas
legítimas. Preimages exatas em
`analysis/integration-0.3.0/dependency-lock-before/`; resultado em
`analysis/release-0.3.0-dependency-lock-reconciliation.json`.

O checker `tools/check_current_dependency_resolution.cjs` não importa código de
produto ou dependências: resolve entradas e lê metadados. A prova válida em
`analysis/release-0.3.0-dependency-resolution-preinstall-v2.json` confirmou
Effect `4.1.0` com identidade compartilhada por AI/Core/CLI/plugin e SDK Effect
do plugin resolvido no workspace correto por Core e CLI. Core resolve provider
`3.0.19`, mas a instalação antiga do plugin resolveu `3.0.8` naquela rodada.
O auxiliar 5 não reinstalou `node_modules`.

A primeira versão desse checker também consultou provider diretamente em AI,
que não declara essa dependência; esse resultado não era um defeito da árvore.
O checker foi corrigido para consultar seus consumidores reais Core/plugin,
sem modificar o relatório inicial. A divergência `3.0.8` no plugin permaneceu
reproduzida após essa correção.

O lead executou depois a instalação congelada serial Bun `1.4.4`.
`analysis/release-0.3.0-dependency-resolution-postinstall.json` passou com provider
`3.0.19`, Effect `4.1.0`, identidades compartilhadas e `failures:[]`. A divergência
da instalação antiga foi resolvida nessa prova. Este encerramento não altera
novamente o lock nem executa instalação.

## Verificações executadas

`analysis/release-0.3.0-provenance-tool-tests.json` registra a rodada inicial de 16 verificações
sintéticas aprovadas: modo somente leitura, 1.517/22/2 origens, conservação das
decisões iniciais, `NOASSERTION`, adaptações do builder, evidências históricas,
licenças web, recusa de edição concorrente, backups exatos, idempotência,
inventário completo, recusa de módulo omitido ou divergente, exclusão de
`.current-build`, exigência de congelamento e preservação dos manifestos/lock
reais durante os testes. O fixture usa fontes sintéticos e três assets em
diretório temporário; lê a referência selada sem executá-la.

As extensões de `deliveryInputs` passaram na rodada posterior de 20
verificações em `analysis/release-0.3.0-provenance-tool-tests-v2.json`.
A versão que somente verifica versões nativas, sem escrevê-las, passou novamente
nas 20 verificações em `analysis/release-0.3.0-provenance-tool-tests-v3.json`.
Incluem recusa de ferramenta ausente/divergente, presença dos probes/evidências
Photon e contrato do manifesto emitido pelo builder. A regressão do verificador
permaneceu em 6/6 na execução `release-0.3.0-release-verifier-regression-v2.json`.

`python -B tools/test_verify_release.py` passou nos seis contraexemplos
existentes. Resultado registrado em
`analysis/release-0.3.0-release-verifier-regression.json`. A checagem sintática
Python passou nos três scripts alterados. TOML e locks Cargo foram lidos e
comparados: somente a versão própria de cada crate passou de `0.2.0` para
`0.3.0`; as demais entradas foram preservadas.

Houve uma falha inicial do fixture porque sua pasta `analysis` não existia;
o criador de backups passou a criar os pais antes da gravação. A rodada final
de 16 verificações passou. Uma tentativa inicial de relatório de lock usou
caminho relativo incorreto e não gravou saída; a comparação foi refeita com
raiz absoluta. Esses ajustes não executaram produto, builder ou dependências.

Na finalização desta área, `tools/test_030_provenance.py` passou em 10 testes
com fontes, referências e ZIPs sintéticos. O relatório
`release-0.3.0-provenance-finalization-tests.json` cobre cinco inventários,
preimages, idempotência, separação MIT/NOASSERTION, exportação dos relatórios
aninhados, exclusão de backups, hashes públicos/locais, rejeição de módulo
ausente ou licença indevida, caminho inseguro, relatório alterado e versão antiga.
O teste não sincroniza a árvore real nem inicia browser ou aplicação.
As seis regressões existentes passaram novamente, conforme
`release-0.3.0-release-verifier-regression-final.json`.

QA informou estáveis os arquivos `release-0.3.0-source-tests-final.json` e
`release-0.3.0-source-tests-final-coverage.json`; ambos estão em
`OPTIONAL_EVIDENCE`. Duas leituras mantiveram seus hashes, respectivamente
`442b03e0afbd332ce64345bb4d2b9c87f057cd2bdf263660984225f17a238dc6` e
`6490faf16d22f53a43329885e16e87eec40ccb305f27105a836693a72da8d0da`.
O primeiro ainda declara `failed_or_incomplete`, com rodadas HTTP e pet em
`exit_code=1`. Os resultados são preservados, sem alegar aprovação completa.

## Bloqueios do pipeline corrigidos na finalização

O selo registra com hash/tamanho `VERSION`,
`packages/cli/script/opencode-pty.ts` e
`packages/core/src/models-dev/snapshot.txt`. O verificador exige os três inputs
no ZIP e seus hashes na procedência atual, sem depender apenas da seleção Git.
As adaptações também identificam os guias de recuperação e assets web.

O contrato pós-build usa `version` com parte anterior a `+` igual à versão da
release, `source_root=source`, `engine:{sha256,bytes}`, `source_inputs` e
`web_inputs`. O lead é responsável pela emissão desse contrato em `build.ts`;
este auxiliar não o modificou. Cada caminho é relativo a `source/`. Todos os
hashes/tamanhos listados são cruzados com as entradas do Source ZIP, e a lista
web deve cobrir exatamente seus assets. Sete fontes mínimos são obrigatórios:
VERSION, lock, builder, resolver PTY, snapshot de modelos, entrypoint CLI e worker.

`build_release.ps1` procura o manifesto no diretório do pacote CLI ou recebe
`-SourceBuildInputs`. Antes de empacotar, chama o modo somente leitura
`verify_release.py --source-build-inputs` para conferir motor e inputs locais.
Depois copia os bytes para `analysis/release-0.3.0-engine-inputs.json` com
criação exclusiva; um registro de outro build é preservado e causa falha.
`release.json/sourceBuildInputs` registra caminho relativo, hash/tamanho do
manifesto e a identidade do motor. O verificador da release cruza essa
identidade com `engine/opencode-cli.exe` no payload.

O relatório compilado é resultado posterior ao selo e anterior ao Source ZIP.
Não foi inserido em `DELIVERY_INPUTS` ou `OPTIONAL_EVIDENCE` antes de existir.
A procedência declara seu caminho futuro em `sourceArchive`; o exportador
exige sua presença ao arquivar. Não é necessário editar fontes ou inventários
após o build para anexar o próprio resultado. A contagem de inputs do selo
permanece distinta dessa evidência pós-build.

`analysis/release-0.3.0-compiled-input-negative-guards.json` registra 18 testes
aprovados, com zero falhas/erros. As provas incluem fonte alterada e resselada
contra motor antigo, omissão de cada um dos três inputs no ZIP, omissão de seus
hashes no manifesto compilado, motor divergente do payload, identidade de
`sourceBuildInputs` divergente e manifesto pós-build ausente. Usam árvores,
carrier e ZIPs sintéticos; nenhum programa de produto é executado. Os seis
contraexemplos históricos passaram em
`analysis/release-0.3.0-release-verifier-engine-binding-regression.json`.
Parser PowerShell do coordenador de release e sintaxe dos quatro scripts
Python também passaram. Este encerramento não executou selo, build, instalação,
publicação ou nova alteração no lock. A área de ferramentas/documentos está
pronta para congelamento; o main aplica sync depois do auxiliar 3.

## Próximas operações do coordenador

As versões, o lock e a resolução pós-instalação estão estáveis. O host foi
compilado pelo lead, conforme `release-0.3.0-native-build.json`: 8 testes
unitários, 20 de integração e self-test `0.3.0+local`, sem iniciar o motor ou
alterar perfil. Essa prova não cobre alterações posteriores do browser.
A referência foi conferida somente em leitura em
`release-0.3.0-reference-preservation.json`: 34.311 arquivos, zero erros.

Depois do congelamento do auxiliar 3, o main executa na raiz CatHorizon:

```powershell
python -B tools/sync_030_provenance.py --version 0.3.0 --build-revision 030-integration-candidate-1 --dry-run
python -B tools/sync_030_provenance.py --version 0.3.0 --build-revision 030-integration-candidate-1 --apply --frozen
python -B tools/sync_030_provenance.py --version 0.3.0 --build-revision 030-integration-candidate-1 --check-only
```

O main deve preservar a saída JSON do comando em relatório novo e manter os
inputs congelados. As adaptações browser conhecidas são coletadas pelo próprio
sincronizador; não é necessário um JSON adicional para esses arquivos.

Se houver registro adicional, passar o mesmo `--register-adaptations-from`
às operações de plano e aplicação. Fixar `--build-revision` quando a revisão
final for definida, antes de congelar os inputs de compilação. Não sincronizar
os inputs depois do build para inserir o resultado do próprio build; registrar
o resultado em relatórios separados.

Após a compilação e as provas independentes autorizadas, usar uma saída livre
`dist/release-0.3.0` e executar:

```powershell
python -B tools/verify_release.py dist/release-0.3.0
```

O default histórico de `tools/package_release.py` permanece `0.2.0`; o
coordenador `build_release.ps1` já passa `--version 0.3.0` explicitamente.
Chamadas avulsas ao packager também devem passar `--version 0.3.0`.

## Limites e publicação

Sem selo final real, build do produto, serviços, modelos, instalação,
reinstalação, screenshot, refresh de `github/`, commit, push, upload ou cleanup
neste escopo. `runtimeParityVerified` continua falso. Fixtures e hashes não
demonstram equivalência funcional integral, inferência remota, instalação ou
licença de todos os componentes. O estado de publicação `v0.3.0` é pendente.
