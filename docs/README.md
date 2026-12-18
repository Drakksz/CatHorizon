# Documentação própria CatHorizon

## Guias da 0.10.4 instalada e publicada

A `0.10.4` foi compilada, verificada, instalada localmente (`39/39` arquivos idênticos, `CatHorizon 0.10.4+local`, `cathorizon v0.10.4`) e publicada **stable/latest** em `v0.10.4` (release `487330001`, 8/8 anexos conferidos em [release-0.10.4-publication-verification.json](../analysis/release-0.10.4-publication-verification.json)). Inclui troca de abas assíncrona/sem tempestade de requisições, pets Auto JB refinados, correção da seta para baixo mantendo os pets visíveis, melhorias no Prompt Enhancer, painel Acesso e Permissões nativo em todos os temas e Auto-Compact adaptativo. Consulte as [notas](../analysis/release-0.10.4-release-notes.md), a [validação](../analysis/version-0.10.4-validation.md) e o [recibo de instalação](../analysis/release-0.10.4-installation.json).

## Histórico — Guias da 0.10.3 instalada e publicada

A 0.10.3 está stable/latest, com nove anexos baixados e conferidos por tamanho/SHA-256; veja o [recibo remoto](../analysis/release-0.10.3-publication-verification.json). A distribuição final foi aprovada e a instalação local concluiu em 100%. Os parágrafos do candidato abaixo registram as verificações anteriores à publicação, sem criar pendências novas.

A página de ajuda fica em `source/packages/v5-web/assets/docs/index.html`. Para consultá-la sem iniciar o aplicativo, siga a [prévia isolada](#prévia-isolada). Consulte também o [guia de uso](../USO.md) e o [mapa de fontes](source-map.md).

Esta revisão documental acompanha o **candidato `0.10.3`, instalado localmente**. A correção interrompe o ciclo contínuo de atualização do cartão do HUD na tela inicial quando os dados permanecem iguais, preservando os recursos e as atualizações após novos dados, navegação e restauração.

Com **Auto JB** ligado, a interface recebe uma paleta temporária vermelha e o gato e o cachorro da dupla ficam vermelhos, com chifres, sobrancelhas inclinadas e presas. Poses, carinho e seleção de pets, incluindo OFF, são preservados. Ao desligar Auto JB, as cores e preferências anteriores retornam, sem gravar outro tema nem alterar o esforço escolhido. Os demais desenhos dos pets são mantidos.

O QA de fonte aprovou sete cenários e o CSS final passou nove asserções com assets reais e API local sintética, sem inferência remota ou leitura do perfil pessoal.

O motor `0.10.3` compilado passou **8/8 cenários**. No host nativo, a saída natural ocorreu em **1,398 s** por **X** e **0,54 s** por **Alt+F4**, com restauração da janela e do rascunho. O Setup candidato também foi compilado.

A [reinstalação GUI](../analysis/release-0.10.3-installation.json) foi concluída em **100%**, com **39/39 arquivos** do payload idênticos aos instalados. A conferência por `--version` registrou `CatHorizon 0.10.3+local` no host e `cathorizon v0.10.3` no motor. A distribuição final e a publicação permanecem pendentes.

O `CatHorizon-Setup.exe` candidato tem **352.750.080 bytes** e SHA-256 `7c713260df5b799dea401783860333323bcfe1f1e92f94bb99590da79ae63bc4`. As fontes finais informadas para esta rodada têm SHA-256 `252032e35a8848801ea2bac8b0a44472f14fd64ed5ddaf562c1044846714781e` no JavaScript e `1f1d0cf34c9d315c2b845fe290a219940009cceb058e36005b57d5c76ead9e04` no CSS.

Consulte as [notas](../analysis/release-0.10.3-release-notes.md) e a [validação 0.10.3](../analysis/version-0.10.3-validation.md). Este ajuste dos guias Markdown não recompila nem modifica o HTML incorporado.

- **Instalação e atualização** (`#instalacao-powershell` e `#instalacao-janela`): no PowerShell, `cathorizon` inicia a interface de terminal; `Start-Process "$env:LOCALAPPDATA\Programs\CatHorizon\CatHorizon.exe"` abre a janela gráfica na instalação padrão. **X** e **Alt+F4** pedem confirmação, salvam e encerram a janela principal carregada. Reabrir no mesmo perfil restaura a janela. **Exit** no menu da barra de tarefas e **Ctrl+Shift+Q** usam a mesma confirmação.
- **Sessões e agentes** (`#sessoes-recuperacao`): a recuperação local das abas e do texto dos rascunhos após a saída não reinicia tarefas interrompidas.
- **Studio, pets e tokens** (`#studio-perfil`): o guia interativo é manual, inclusive no primeiro uso. O caminho é **Studio > Uso & Handoff > Reabrir guia**.
- **Primeiros passos** (`#inicio-esforco`): o seletor reúne os níveis de raciocínio disponíveis. **Ultra Max** acompanha a troca de modelo. Uma escolha manual desativa o ajuste até que o usuário selecione **Ultra Max** novamente.

A versão no cabeçalho e no rodapé do HTML identifica seu conteúdo incorporado. Os resultados de validação e publicação de versões anteriores pertencem ao histórico abaixo.

## Histórico da 0.10.2

A `0.10.2` incluiu X/Alt+F4 com confirmação e salvamento, prioridade de saída pendente e recuperação explícita do Enhancer. O QA compilado e nativo e a instalação local aprovados daquela entrega constam da [validação 0.10.2](../analysis/version-0.10.2-validation.md). O [recibo remoto](../analysis/release-0.10.2-publication-verification.json) registrou stable/latest e 9/9 anexos baixados e conferidos. Tag, Source ZIP e anexos publicados permanecem imutáveis.

## Histórico da 0.10.1

A [verificação remota da 0.10.1](../analysis/release-0.10.1-publication-verification.json) registra a publicação stable/latest e 28 anexos conferidos daquela versão. Tag, Source ZIP e anexos preservam seu freeze pré-publicação. A [revisão documental final](../analysis/release-0.10.1-docs-published-final.json) identifica os textos daquela entrega e sua limpeza posterior; não identifica os bytes da revisão atual `0.10.3`.

## Histórico da 0.9.0 à 0.8.1

Os guias incorporados à [v0.9.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.9.0) correspondem ao motor publicado. A [verificação remota](../analysis/release-0.9.0-publication-verification.json) registra os 24 anexos.

Na `0.9.0`, a página inicial de `/docs/` explica as perguntas, a comparação de rascunhos, o contexto da revisão, as consultas externas, a pausa do envio automático e o nível selecionado por Ultra Max. Em **Studio, pets e tokens**, veja as paletas Infinity Matrix e os controles dos pets. Ver [uso](../USO.md) e [validação](../analysis/version-0.9.0-validation.md). O HTML segue com `NOASSERTION`.

A `0.8.2` foi publicada stable/latest, tag `v0.8.2`, commit `55b131339a6ba867a1d7bf7798a4ae0312181989`, com 21 assets conferidos no [recibo remoto](../analysis/release-0.8.2-publication-verification.json).

Na `0.8.2`, os guias em `source/packages/v5-web/assets/docs/` trazem badge `0.8.2` (`NOASSERTION` preservado) e correção da busca offline para manter espaços entre blocos HTML. O chat usa largura confortável (`960px`), rolagem horizontal na barra do composer em janelas estreitas e cabeçalho sticky opaco. Veja [uso](../USO.md) e [validação 0.8.2](../analysis/version-0.8.2-validation.md).

A `0.8.1` foi publicada stable/latest, tag `v0.8.1`, commit `8176a4a12ffc2480d81df29c5d83625c2fef37d0`, com 23 assets conferidos no [recibo remoto](../analysis/release-0.8.1-publication-verification.json). A instalação local também foi validada. Estes textos atualizam a branch; tag, Source ZIP e assets preservam o freeze pré-publicação.

Na correção `0.8.1`, o formulário de provedores permite rolar até **Modelos**
e **Testar conexão e detectar modelos** em janelas pequenas. O HTML dos guias
incorporados conserva o conteúdo `0.8.0`; apenas o formulário recebe a correção.
Resultados próprios em [validação 0.8.1](../analysis/version-0.8.1-validation.md).

## Baseline documental 0.8.0

O site canônico está em `source/packages/v5-web/assets/docs/`. A documentação
daquela revisão acompanha a versão publicada `0.8.0`, compilada e instalada,
com importação real concluída. Produto final passou 105/105 e navegador 12/12.
O aceite local do main passou 18/18 gates em `analysis/release-0.8.0-acceptance.json`.
A `0.8.0` foi publicada stable/latest em 2026-12-12, tag `v0.8.0`,
commit `324c1786c8958d7f4034fdd6d03538a8a36df634`, com 39 assets e Desktop
39/39 conferidos no [recibo de publicação](../analysis/release-0.8.0-publication-verification.json).

## Chaves e importação na 0.8.0

O badge neutro `0.8.0` identifica a versão; publicação é comprovada pelo recibo remoto. O HTML ganhou os passos de
**Alterar chave**, **Substituir chave**, **Salvar chave** e restauração confirmada,
além de **Importar conversas do OpenCode** em **Exportar / Importar**. O menu do
projeto também abre a importação. A prévia antecede a confirmação e não exibe
o corpo da transcrição. Há novos destinos internos `provedores-chave`,
`sessoes-importar` e `api-chave-historico`, sem novos scripts ou recursos externos.

O main transferiu somente `index.html` ao auxiliar 5 na fase pré-build. O HTML foi
congelado antes de compilar e inventariado pelo main, mantendo
`NOASSERTION`. CSS/JS/ícones e a marca oficial de gato conservaram seus bytes.
Os recibos `docs-prebuild` e `docs-final` permanecem históricos intactos.
Tag, Source ZIP e assets conservam o freeze pré-publicação `752fb03f…`.
Estes oito textos atualizam a branch com identidade própria no [recibo documental pós-publicação](../analysis/release-0.8.0-docs-published.json).
O HTML compilado e os textos `070` em `analysis/` permanecem imutáveis.

Chave pontual tem prova 23/210 e tipos 1109/0. A redação posterior do editor
legado tem recibo próprio 8/275 e tipos 1121/0; omitir chave/pool/cabeçalhos
preserva o valor interno, sem devolvê-lo ao formulário. UI tem 28/28 checks de
fixture com prévia JSON grande sintética, sem upload dessa amostra. Migração
tem 21/94 e quatro roots/grafo 1106 sem diagnósticos. Não somar essas rodadas
ou confundir a prévia com importação real do arquivo grande.

O limite é de 64 MiB para arquivo e requisição completa, incluindo seu envelope.
Formato nativo, ordem, IDs, `keepID`, pais e reimportação têm contrato próprio.
Permissões e automações da origem não são ativadas; anexos sem bytes têm
avisos ou recusa, sem download automático. Os guards `080` têm 16 casos após
o P2 de histórico editável, com o baseline independente fixado por SHA-256;
a prova anterior de 14 casos permanece histórica. O selo real
`080-stable-candidate-1` passou dry-run/apply/check-only, com check sem writes
e 236 históricos preservados. Motor `47ca1cdb…`, 310000128 bytes, e manifesto
`623341db…` vinculam 1830 fontes/2983 assets. O HTML conserva 50269 bytes e
SHA-256 `06321a96edae024c46f2dfcdac239fc24545e53b2fb1ce1a1156c59e19f07714`.
Depois da compilação, `delivery-only` passou dry-run/apply/check-only, conferindo
os 4813 inputs e 236 históricos sem alterar inputs compilados. O scan de seleção
pública cobriu 13161 arquivos, zero findings direcionados; não é detector
universal de segredos.
O `delivery-final` posterior incorporou o freeze dos oito textos antes da
publicação, com 4813 inputs/236 históricos e check-only sem writes.

As provas compiladas registram chave 50/50 com nove SSE locais e gateway 56+54.
Setup GUI passou 13/13 sem instalar; instalação/reinstalação reais separadas
passaram em 100%/39 arquivos por fase, com 20 configurações, dois DB/WAL e um
JSONC original preservados. UI instalada passou 11/11, quatro fingerprints do
perfil iguais e quatro capturas revistas pelo main, sem achado maior no recorte.
O relay respondeu no motor por forwarder restrito, HTTP 200/SSE em 16,164 s,
`stop`/`[DONE]`, sem retry/fallback. No freeze, quatro tentativas diretas instaladas
retornaram 502 sem texto em 13,884 s, 18,13 s, 22,616 s e 31,553 s.
`Accept: text/event-stream` e `Accept-Encoding: identity` foram testados
temporariamente no perfil da conexão, sem corrigir; ambos foram revertidos e a
configuração original restaurada, hash `71d1a3be4c86a618cee4b8400f8300f8c4503d6626e80fe2c10f0b580e9cc4a9`.
Um POST por ensaio; contagem upstream/retries desconhecida. Configurações,
opções, chaves, JSONC e sessões foram preservados.
O QA de painéis passou 33 checks distintos, incluindo 12 de chave e nove de
importação, com 208 GETs/207 assets e quatro capturas privadas revistas.
Studio sem Authorization e WARP com Basic Latin-1 receberam 401 reais nos
ensaios; o wrapper observou os GETs passivos sem reparar headers. São limites
legados, sem aprovação desses fluxos ou alegação de console limpo. O agregado
anterior 101/103 permanece falha histórica. A migração compilada candidata 2
passou 22/22 com três SSE locais, histórico
completo e idempotência; `skill(report)` foi negada antes de carregar conteúdo.
Tentativas anteriores ficam como falhas. O main completou só a autoria de um
teste não compilado, preservando 4813 inputs e 236 históricos, sem colisão
recuperada. A importação real concluiu 8/8 conversas e 5452 mensagens,
com backup/idempotência verificados e originais/configurações/credenciais/
permissões/sessões anteriores preservados. Não solicitou modelo ou replay
histórico. A falha offline anterior permanece histórica. Publicação remota
tem recibo próprio; o sucesso de todos os provedores não é declarado.

[Validação 0.8.0](../analysis/version-0.8.0-validation.md) e
[mapa de fontes](source-map.md) vinculam contratos e evidências. Nesta rodada,
somente verificações estáticas dos documentos/links são executadas pelo auxiliar;
não há execução de produto, navegador, modelo, build ou publicação.

O freeze publicado conserva as quatro falhas de então. Uma amostra instalada
posterior retornou HTTP 502 em 16,798 s, sem texto, com um POST
do produto; contagem upstream/retries desconhecida. Foram testados juntos
`Accept: text/event-stream`, `Accept-Encoding: identity` e `Connection: close`,
sem resolver. O helper confirmou a reversão exata ao SHA-256 original
`71d1a3be…`, com configuração, credenciais, permissões, JSONC, sessões e as
oito cópias/5452 mensagens preservadas. As amostras instaladas citadas falharam.
Provas: [amostra posterior](../analysis/release-0.8.0-codex-relay-installed-close.json) e [restauração da configuração](../analysis/release-0.8.0-codex-relay-installed-close-configuration.json).

A limpeza extra concluída removeu 51 arquivos e 3.059.031.002 bytes lógicos
de cópias identificadas; seus recibos registram preservação na data daquela execução.
A limpeza geral de builds, pacotes, targets Cargo e dependências Bun permanece
adiada por decisão do usuário, que optou por continuar usando o aplicativo.
A conferência `verify-only` recusou `active_consumer_preserved`, `executed:false`;
nenhuma exclusão geral foi executada. O plano guardado retrata um inventário anterior.
A conferência documental posterior verificou 4813 inputs e 40 arquivos instalados
por hash/tamanho, sem acessar perfil, DB ou JSONC privado. As provas de importação
e relay conservam suas datas; não atestam o estado atual do perfil em uso.
SOURCE permanece editável. Os totais não medem espaço físico liberado.
Provas: [release-0.8.0-cleanup-extra-binaries.json](../analysis/release-0.8.0-cleanup-extra-binaries.json), [release-0.8.0-cleanup-deferred.json](../analysis/release-0.8.0-cleanup-deferred.json), [release-0.8.0-public-files-preservation.json](../analysis/release-0.8.0-public-files-preservation.json).

## Histórico publicado 0.7.0

As identidades e provas abaixo pertencem ao HTML e ao motor publicados `0.7.0`.
O hash do HTML antigo não identifica o arquivo editado para `0.8.0`.

O [mapa de fontes](source-map.md) separa Web Models, integrações de clientes e
compatibilidade de UI/wallpaper por contrato e responsável. Implementações,
provas de fonte e falhas anteriores estão nos relatórios `release-0.7.0-*`;
o estado verificável está em
[version-0.7.0-validation.md](../analysis/version-0.7.0-validation.md).
UI passou 26 checks novos e 15 regressões em navegador de fixture. Web Models
revisão 2 passou 26/138, substituindo 25/131; clientes, 43/260 e tipos dos quatro
arquivos sem diagnósticos; estado/wallpaper, 32/145. PC tem 8/86 e dez checks WPF,
com grafo 1.094 sem diagnósticos; canvas, 16 facades; wrappers QA, 44 selftests.
Essas provas de fonte não são execução de clientes reais. O motor integrado
tem recibos separados: produto 103/103, painéis em navegador 10/10, 16 GETs
de assets vinculados ao manifesto, sessões 15/15 e gateway 56+54.

O motor é `20261211-193904-153b53`/`c37c655f…`, 309900800 bytes, com manifesto
`8f4983d5…` de 1828 fontes e 2979 assets. O selo
`070-stable-candidate-1` passou em `check-only []`, preservando 184 inputs
históricos. Três PNGs compilados, incluindo Docs, foram revistos sem achados P2;
não aprovam todas as telas. O canvas ficou indisponível na rota passiva, sem
converter os 16 checks de fonte em prova visual compilada.

O main atualizou `source/packages/v5-web/assets/docs/index.html`: badge neutro
`0.7.0`, guias de contas/navegador/quota, planos de clientes e ações por janela.
O arquivo possui 45309 bytes, SHA-256
`d75bc4dccaadb2537c6506cbe50131537418cbd0fe40d22ac3315944a5f0fc15`,
registrado em `analysis/release-0.7.0-coordinator-source-checks-final.json`.
A leitura conferiu 12 guias, 71 IDs únicos, links locais e os dois ícones oficiais.
O auxiliar documental não altera os assets nesta fase. CSS/pesquisa/ícones
permanecem com seus bytes anteriores. O badge não declara publicação.

O bootstrap antes da montagem passou em seis cenários focados, registrados no
recibo UI novo; os 26+15 anteriores não foram repetidos ou reatribuídos ao novo
bootstrap. Ele aguarda a instância de sincronização autenticada na origem atual,
por até 1400 ms; erro/timeout libera montagem, descarta resposta tardia e não
envia defaults. OFF local prevalece. O host nativo `0.7.0+local` tem prova
própria, sem iniciar o motor. O grafo integrado do servidor passou em 1.207
arquivos sem diagnósticos. Depois da recusa real de teste MIT histórico fora
do build, a correção de herança de procedência passou 20 testes sintéticos,
incluindo os 18 anteriores, sem aplicar selo naquela prova. Os guards finais
passaram 22/22 e o dry-run completo real em
`release-0.7.0-provenance-web-inheritance-fix.json`; o selo posterior tem recibo
próprio. Transporte passou 19/114, com duas falhas legadas reproduzidas no
baseline e preservadas.

A verificação de originais `0.7.0` registra 19 conferidos, 17 iguais e duas
divergências, exit 1, com os mesmos hashes externos da estabilidade `0.6.0`.
Os recibos de fonte continuam distintos dos resultados compilados. Entre eles estão
`release-0.7.0-integrated-types.json`, `release-0.7.0-originals.json` e
`release-0.7.0-provenance-inheritance-fix.json`, sob `analysis/`.

O setup `4038600c…` passou 13/13 em GUI sem instalar. O recibo separado
`release-0.7.0-installation.json` confirma instalação/reinstalação reais em
100%, 39/39 arquivos cada, com 18 configurações, dois DB/WAL e um JSONC original
preservados após cada fase, além de HKCU/PATH/atalhos/scripts conferidos.
A UI instalada passou 11/11 em
`analysis/release-0.7.0-installed-ui-accepted.json`, com quatro fingerprints
do perfil iguais e quatro checkpoints do browser iguais. Quatro defaults
seguros antes ausentes foram adicionados e selados antes da interação,
preservando valores existentes e OFF. Um espelhamento inicial foi suprimido
somente pelo QA (`migration_suppressed:1`), sem escrita no backend ou contagem
como no-op; POST real tem prova nos 103 contratos com perfil temporário.
O fechamento exigiu forçar o Job próprio após `WM_CLOSE`, root parado/árvore
vazia, espera Windows 0 e exit 1; não foi saída natural. O main aprovou os
18 gates de `analysis/release-0.7.0-acceptance.json`. A publicação posterior
foi conferida pelo main em `analysis/release-0.7.0-publication-verification.json`:
tag `v0.7.0`, commit `d352f0c4ef403b308da75855d0fd2e1b91a828a3`, 31 assets
e Desktop 31/31 antes da limpeza dos pacotes. O recibo público `2a1e1ff4…`
coincidiu com canônico/Desktop; manifestos baixados coincidiram byte a byte.
Xingchi tem prova real separada de 18/18, um prompt
e um HTTP 200 Responses SSE em 8,488 s, sem fallback/retry, JSONC intacto e
perfil/DB temporários removidos; não demonstra outros modelos ou clientes.
Os oito textos pré-publicação têm freeze imutável em
`analysis/release-0.7.0-docs-final.json`, `9cb2b7…`, como os textos da tag/ZIP/assets.
Os textos posteriores da branch têm identidade própria em
[release-0.7.0-docs-published.json](../analysis/release-0.7.0-docs-published.json).
Nenhum asset do site foi editado; `NOASSERTION` dos Docs é preservado.
A primeira UI instalada permanece falha agregada em
`analysis/release-0.7.0-installed-ui.json`, apesar dos 11 checks funcionais e
quatro checkpoints de perfil iguais. Os ajustes de guard/cleanup pertencem
somente ao harness; as capturas instaladas permanecem privadas.
A segunda `analysis/release-0.7.0-installed-ui-final.json` falhou antes dos
checks por inicialização de chaves ausentes no browser, com três checkpoints
de perfil iguais e cleanup confirmado. A revisão visual privada refere-se à
primeira tentativa; a segunda não gerou capturas. A terceira,
`analysis/release-0.7.0-installed-ui-verified.json`, também falhou antes dos
checks e permanece intacta. O guard final passou 30 selftests e 78 caches CSS
gerados: faltava `larpcode-ink` na whitelist, e CSS Ink já passava; o caso
`color-mix` era independente. A execução aceita posterior tem recibo próprio,
sem reatribuir as imagens antigas ou provar OFF global/handoff pelas capturas.

A limpeza posterior está concluída em nove escopos disjuntos: 118546 arquivos,
18.812.233.766 bytes lógicos (18,812233766 GB; cerca de 17,520 GiB) e 5869
junctions. Inclui outputs finais locais e 32 roots de dependências, sem
remover SOURCE editável, `native/`, `tools/`, `assets/`, lock/patches, snapshot,
instalação/perfil ou referências. Documentos/manifestos aninhados foram
arquivados localmente; não há exportação pública recursiva dessas pastas.
[Recibo final](../analysis/release-0.7.0-cleanup-final-total.json) e
[preservação](../analysis/release-0.7.0-cleanup-preservation.json): seis checks
aprovados, 12516 inputs (seis textos), 40 instalados, 27 configurações, um DB
lógico e JSONC original preservados; os dois textos `analysis/` têm freeze
próprio. O digest estendido `5172622b…` coincide com a UI aceita antes de
todas as limpezas. O total não mede espaço físico ou limpeza de todo o PC.

A reconstrução usa dependências do payload publicado `v0.7.0` ou da instalação
preservada. Reinstale `node_modules` pelo lock/patches com Bun `1.4.4` sem scripts;
o builder o exige e o empacotador recusa saída existente. Exemplos `0.7.0`
descrevem a base congelada. Atualizações exigem nova versão/SemVer, selo,
build, manifesto e recibos; não sobrescreva o manifesto `0.7.0` ou aplique
selo completo sobre o produto congelado. SOURCE editável não garante hash
determinístico. Estes textos compõem a atualização documental pós-publicação
da branch, identificada pelo recibo próprio. Sincronização/push têm prova
separada; tag, ZIP e assets preservam o freeze pré-publicação.

## Arquivos e publicação estática

- `index.html`: conteúdo dos 12 guias, navegação sem JavaScript e exemplos.
- `docs.css`: layout responsivo, paleta Padrão CatHorizon, foco e impressão.
- `docs.js`: navegação por hash, pesquisa local sem acentos e índice da página.
- `cathorizon-icon.png`: cópia exata de `assets/icon-256.png`, usada no cabeçalho.
- `favicon.png`: cópia exata de `assets/icon-32.png`, usada no favicon.

Os únicos recursos carregados pelo site são os cinco arquivos acima. Não há CDN,
fonte externa, analytics, chamadas de API, leitura de perfil ou dependência de build.
Os links de release apontam ao próprio repositório CatHorizon. Nenhum guia
redireciona a documentação para um serviço alheio.

O main informou o contrato do handler CLI: `/docs` e `/docs/` servem
`docs/index.html`; recursos existem sob `/docs/`; recurso ausente retorna 404;
HTML usa CSP `self` e arquivos são revalidados com `no-cache`. HTML referencia
CSS/JS por caminhos absolutos `/docs/docs.css` e `/docs/docs.js`, inclusive no
acesso sem barra final. Não há script inline, `eval` ou manipulador inline.

## Baseline publicado 0.6.0

O motor final `20261211-072633-2a65ba`, selo `060-stable-candidate-4`, incorpora
os cinco recursos Docs. As provas compiladas passaram 31/31; a WebView2 real
instalada passou 15/15, incluindo quatro checks Docs e onze regressões do app.
A instalação/reinstalação chegou a 100% com 39 arquivos cada e preservação
após cada etapa. A entrega foi publicada stable/latest como `v0.6.0`, commit
`965f798da2c1fe623b1619802c751fd3ba097dc2`, com 27 assets conferidos em
2026-12-11T11:02:59.933383+00:00. Recibo público:
`analysis/release-0.6.0-publication-verification.json`, idêntico ao canônico em
`dist/release-0.6.0/publication-verification.json`. As provas locais estão em
`analysis/release-0.6.0-stability-compiled.json`,
`analysis/release-0.6.0-stability-installed.json` e
`analysis/release-0.6.0-stability-setup.json`. O aceite local está em
`analysis/release-0.6.0-stability-acceptance.json`; o fechamento forçado do Job
e os dois avisos após fechamento estão preservados no recibo instalado.
O main confirmou o push documental posterior da branch em
`d6f95efe1100a343b2ded50e94559ce311da4595`, sem substituir os assets/tag.

O inventário do candidato conserva `NOASSERTION` nos registros HTML/CSS/JS dos
Docs, sem origem independente explícita. O achado P3 de
`analysis/release-0.6.0-stability-package-review.json` documenta essa limitação
de atribuição, sem falha de integridade. Este fechamento não reclassifica a
licença nem altera o manifesto ou os assets capturados.

## Marca e conteúdo

O site usa o gato oficial existente, sem redesenho ou conversão. Sua paleta vem
do preset público `Padrão CatHorizon` em `cathorizon-studio.js`: fundo `#08080a`,
painéis `#141418`, acento `#a78bfa` e texto `#f1f5f9`. Não consulta preferências
privadas. O tema é escuro mesmo quando o navegador prefere tema claro; impressão
usa papel claro. Logo, favicon e demais recursos permanecem locais, com CSP `self`.

O HTML é destinado ao usuário: passos práticos, opções e limites úteis, sem
relatórios de QA, hashes de build ou instruções de coordenação nos guias.
Manter o badge neutro `0.7.0` e o link `/releases/latest`. O estado
da publicação permanece separado dos contratos documentados.

Proxy, catálogo público e atualização de JBs foram conferidos nos módulos finais,
controles da UI e provas fonte/compiladas em `analysis/release-0.6.0-stability-catalogs.json`
e `analysis/release-0.6.0-stability-compiled.json`. O proxy
próprio é um relay opcional em `4198`, aceita os protocolos exibidos e mantém
separados o gateway `4199` e o proxy externo `8787`. Não promete transformações
equivalentes; conexões legadas exigem migração explícita. O catálogo público não exige chave do
Marketplace, mas a API listada pode exigir credencial própria; listagem não prova
inferência nem concede Infinite. Refresh, cache e preservação de perfis editados
seguem os contratos do source. As origens de JB são `togg53192-cmd/jailbreaks`
no GitHub e `https://gambiarraapi.cloud/jailbreaks` no Marketplace. Atualizar
metadados não baixa corpos, não sobrescreve edições e não altera OFF/seleção.
Marketplace visível consulta a aba ativa de APIs/JBs a cada 60 segundos; GitHub
revalida quando consultado após TTL de 15 minutos, sem timer em segundo plano.
Corpos instalados não são atualizados automaticamente. Licença não confirmada e
consentimentos de download continuam explícitos. O contrato detalhado está em
`analysis/release-0.6.0-stability-catalogs.json` (`refresh_contract`).

O main corrigiu a seleção de `docs/README.md` e `docs/source-map.md`, ausentes do
Source ZIP/snapshot anterior. Exportação 7/7 e entrega 18/18 constam em
`analysis/release-0.6.0-stability-export-fix.json`; a revisão do ZIP candidato
confirmou ambos em bytes exatos. O Source ZIP final foi publicado com 12.995
arquivos, preservando setup, payload e inputs do motor. O snapshot de 12.994
arquivos corresponde ao ZIP, exceto seu relatório de preparação próprio.
As identidades externas estão em `release.json` e `SHA256SUMS` da release.

Os oito documentos da tag, do Source ZIP e dos assets conservam o freeze
pré-publicação identificado por `analysis/release-0.6.0-stability-docs-final.json`.
Os textos daquela etapa registraram publicação e limpeza posteriores,
sem alterar aquele retrato, os assets ou o motor. As notas públicas enviadas à
release são `analysis/release-0.6.0-publication-notes.md`; não substituem o
histórico dos relatórios de freeze. A prova estática 63/63 anterior permanece
em `analysis/release-0.6.0-stability-docs.json`, sem nova execução.

A limpeza pós-publicação foi concluída nos escopos identificados: base de
9.956.850.947 bytes lógicos, seis binários e cinco diretórios, mais
10.909.239.116 bytes de 440/440 binários com hash exato nos 20 backups, sem
candidatos ignorados. O total disjunto é 20.866.090.063 bytes lógicos
(20,866 GB; 19,433 GiB), em `analysis/release-0.6.0-stability-cleanup-total.json`.
As 20 pastas de backup, 331 arquivos listados fora da seleção e todos os não
listados foram preservados, assim como fontes, perfis, pessoais/alterados,
documentos e manifestos. Não é medida de espaço físico liberado ou limpeza
de todo o PC. Os oito textos pós-publicação daquela etapa e sua verificação constam
em `analysis/release-0.6.0-stability-docs-published.json`; o freeze anterior e
os artefatos publicados continuam intactos, sem nova rodada de testes do produto.

## Prévia isolada

Na raiz do projeto, sem iniciar o motor ou tocar no perfil:

```powershell
py -3.13 -B -m http.server 8766 --bind 127.0.0.1 --directory source/packages/v5-web/assets
```

Abra `http://127.0.0.1:8766/docs/`. Esse servidor demonstra o site estático;
não comprova o handler CLI, autenticação, cache ou CSP do motor compilado.
Abrir `index.html` diretamente em `file://` não resolve URLs absolutas `/docs/`.

## Manutenção

Edite os arquivos canônicos diretamente; não mantenha uma segunda cópia HTML.
Confira os contratos no [mapa de fontes](source-map.md) antes de alterar os guias.
Na prévia, teste a busca por `PowerShell`, `Ctrl+Shift+Q`, `rascunhos`,
`Reabrir guia` e `Ultra Max`. Verifique os links entre capítulos e os exemplos
de terminal e janela separadamente, sem executar os comandos.

Na fase `0.8.0`, o auxiliar 5 manteve os oito textos e somente o HTML
incorporado transferido pelo main. O freeze pré-build desses nove arquivos
está em `analysis/release-0.8.0-docs-prebuild.json`. As identidades antigas
permanecem em `analysis/release-0.7.0-docs-published.json`; o freeze pré-publicação
`analysis/release-0.7.0-docs-final.json` e os recibos anteriores
`analysis/release-0.7.0-docs-prebuild-2.json`,
`analysis/release-0.7.0-docs-prebuild.json` e
`analysis/release-0.7.0-docs.json` permanecem históricos, sem regeneração.
Preserve campos, métodos HTTP, números, negações e limites. Credenciais dos
exemplos são placeholders; não inserir conteúdo do perfil nem capturas privadas.
Os resultados da `0.8.0` estão em `analysis/version-0.8.0-validation.md`; os recibos
`0.6.0` permanecem congelados. O P3 histórico continua `NOASSERTION`.
Uma revisão futura de autoria exige evidência específica e inventário de
uma nova revisão, sob responsabilidade do main. Nesta entrega, os três
arquivos mantêm `NOASSERTION`; não se altera a classificação dos assets publicados.
