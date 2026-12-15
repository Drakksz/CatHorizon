# CatHorizon 0.10.0 — terminal, janela e níveis de esforço

CatHorizon é um aplicativo de programação com IA para Windows x64. Na [release v0.10.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.10.0), procure **CatHorizon-Setup.exe**. [Confira o download](ENTREGA.md#conferir-o-download) antes de instalar. Veja as [notas](analysis/release-0.10.0-release-notes.md) e os [testes da versão](analysis/version-0.10.0-validation.md).

**Atualização da 0.9.0:** aguarde as tarefas terminarem, guarde os rascunhos importantes e feche a janela pelo **X** antes de executar o instalador. A recuperação automática de abas começa com os dados salvos pela `0.10.0`.

## Abrir pelo PowerShell

| Interface | Comando após a instalação |
| --- | --- |
| Terminal interativo (TUI) | `cathorizon` |
| Janela gráfica, na pasta padrão | `Start-Process "$env:LOCALAPPDATA\Programs\CatHorizon\CatHorizon.exe"` |

Para usar `cathorizon`, marque **Comando no Terminal** no instalador e abra um novo PowerShell. Esse comando inicia a interface no próprio terminal. Para abrir a janela, use o segundo comando ou o atalho **CatHorizon**.

## Continuar ou encerrar o trabalho

- Com a janela principal carregada, use **X** ou **Alt+F4** para minimizar o aplicativo na barra de tarefas. As tarefas continuam. Clique no ícone ou abra novamente a janela no mesmo perfil para restaurá-la.
- **Sair** ou **Ctrl+Shift+Q** pedem confirmação. **Confirmar interrompe as tarefas em andamento.** Na próxima abertura, o aplicativo tenta recuperar as abas e o texto dos rascunhos salvos localmente, sem reiniciar as tarefas.
- O guia interativo só abre por solicitação, inclusive no primeiro uso: **Studio > Uso & Handoff > Reabrir guia**.

No editor, clique no nível de esforço ao lado do modelo. Em **Níveis do modelo**, veja as opções disponíveis. **Ultra Max** ajusta o máximo conhecido a cada troca de modelo. Selecionar um nível manualmente desativa o ajuste automático. Para retomá-lo, escolha **Ultra Max** outra vez. Veja [exemplos e limites](USO.md#níveis-de-esforço).

## Histórico 0.9.0 — revisão contextual, perguntas, Ultra Max e aparência

No editor, **Ctrl+Shift+E** melhora o rascunho sem enviá-lo. Revise o resultado, edite o texto ou restaure o original. A opção de envio automático fica no menu do **Enhancer**. As perguntas mantêm os botões no rodapé, mesmo quando o texto e as alternativas precisam rolar. **Ultra Max** prioriza `max` nos modelos compatíveis e mostra o nível selecionado.

O **Enhancer** diferencia um pedido novo de uma correção ou continuação. **Comparar** mostra o original e a versão editada. A melhoria pode consultar serviços externos antes do envio ao chat. Consulte [uso e privacidade](USO.md#enhancer-e-esforço).

Em **Configurações > Aparência**, Infinity Matrix ganhou cinco paletas bicolores: Aurora, Órbita, Solar, Sakura e Glacial. Em **Pets**, veja o gato e o cachorro redesenhados no estilo do ícone CatHorizon, sozinhos ou em dupla.

Versão anterior: [0.9.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.9.0), [SHA256SUMS](https://github.com/Drakksz/CatHorizon/releases/download/v0.9.0/SHA256SUMS), [notas](analysis/release-0.9.0-release-notes.md) e [validação](analysis/version-0.9.0-validation.md).

## Histórico 0.8.2 — tamanho do chat e estabilidade geral

A `0.8.2` foi publicada stable/latest, tag `v0.8.2`, commit `55b131339a6ba867a1d7bf7798a4ae0312181989`, com 21 assets conferidos no [recibo remoto](analysis/release-0.8.2-publication-verification.json). Estes textos atualizam a branch; tag, Source ZIP e assets preservam o freeze pré-publicação.

A conversa e o editor usam largura adequada (`960px` confortável, `680px` focado, `1200px` amplo e divisão equilibrada com o painel lateral), exibindo todos os controles do composer sem cortes em telas desktop e mantendo o seletor de modelo acessível com rolagem horizontal em janelas pequenas. A `0.8.2` também corrige problemas de streaming com Auto JB, roteamento Tor/WARP, gateway local `4199`, host Rust (tamanho mínimo/DPI/reinício com Tor), instalador/CLI (`stdout` limpo, proteção `/toString`) e browser externo CDP. Detalhes e limites em [validação 0.8.2](analysis/version-0.8.2-validation.md) e [notas 0.8.2](analysis/release-0.8.2-release-notes.md).

## Versão publicada 0.8.1

A `0.8.1` foi publicada stable/latest, tag `v0.8.1`, commit `8176a4a12ffc2480d81df29c5d83625c2fef37d0`, com 23 assets conferidos no [recibo remoto](analysis/release-0.8.1-publication-verification.json). A instalação local também foi validada. Estes textos atualizam a branch; tag, Source ZIP e assets preservam o freeze pré-publicação.

Correção do formulário de provedores em janelas pequenas: a área dos campos
rola e permite alcançar **Modelos** e **Testar conexão e detectar modelos**,
com **Cancelar** e **Salvar Provider** acessíveis. Adicionar/editar passaram
nos seis cenários de navegador em 626×481, 320×480 e 1280×800, com fixtures locais.
O mesmo ensaio passou no motor compilado. A `0.8.1` foi instalada e reinstalada
em 100%, com 39 arquivos por fase e configurações/conversas preservadas;
a UI instalada passou 11/11. Build, pacote e publicação têm provas próprias; acompanhe
[validação](analysis/version-0.8.1-validation.md). A release `0.8.0` abaixo
permanece preservada como baseline.

<p align="center"><img src="assets/cathorizon-cat.png" width="220" alt="Gato CatHorizon com óculos pixelados" /></p>

Aplicativo de programação com IA para Windows x64, com CLI, Auto JB, Auto WARP,
sessões, agentes, CatHorizon Studio, scanner estático offline, extensões, imagem
e transcrição local Whisper.

**[Baseline publicado 0.8.1](https://github.com/Drakksz/CatHorizon/releases/tag/v0.8.1)** — stable/latest na data da publicação.
· **[Baseline publicado 0.8.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.8.0)**
· **[Baseline publicado 0.7.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.7.0)**
· **[Baseline publicado 0.6.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.6.0)**
· **[Baseline 0.4.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.4.0)**
· **[Todas as releases](https://github.com/Drakksz/CatHorizon/releases)**

## Atualização 0.8.0

Esta versão facilita alterar a chave de um provedor já configurado e trazer
conversas OpenCode para continuar no CatHorizon. Instalação/reinstalação e
importação real têm provas próprias; o aceite local passou 18/18 gates.
A `0.8.0` foi publicada stable/latest em 2026-12-12, tag `v0.8.0`,
commit `324c1786c8958d7f4034fdd6d03538a8a36df634`, com 39 assets e Desktop
39/39 conferidos no [recibo de publicação](analysis/release-0.8.0-publication-verification.json).

Em **Configurações > Provedores**, use **Alterar chave** na conexão desejada,
marque **Substituir chave** e confirme em **Salvar chave**. O valor anterior
fica oculto. A operação preserva endpoint, modelos, protocolo, cabeçalhos,
reasoning, contas e JSONC original. Há atalhos no seletor de modelos do composer
e no diálogo de conexões. Restaurar a credencial anterior exige confirmação;
conjuntos de várias chaves continuam na configuração avançada.

Em **Configurações > Exportar / Importar**, use **Importar conversas do OpenCode**.
Escolha o JSON nativo, confira a prévia e o projeto de destino e confirme a cópia.
Arquivo e requisição completa têm teto de 64 MiB. O histórico mantém ordem,
referências de compactação e origem, com IDs remapeados; reimportar a mesma
transcrição reconhece a cópia existente. Permissões e automações não são
restauradas, e chamadas antigas de ferramentas não são executadas. Anexos sem
bytes têm avisos ou exigem exportação portátil; não há download automático.

A fonte registra chave 23/210, redação legada 8/275, UI 28/28 de fixture,
migração 21/94 e guards de procedência 16 casos, sem somar reexecuções.
No motor exato, chave passou 50/50 com nove gerações SSE locais, gateway 56+54
e migração sintética 22/22 com três SSE locais, histórico completo e idempotência.
A nova chamada `skill(report)` foi negada antes de carregar conteúdo.
Setup GUI passou 13/13; instalação e reinstalação separadas, 100% e 39 arquivos
por fase, com 20 configurações, dois DB/WAL e um JSONC original preservados.
A UI instalada passou 11/11 e quatro fingerprints do perfil iguais; quatro
capturas foram revistas pelo main sem achado maior nos recortes.

O relay solicitado respondeu no motor compilado em 16,164 s, HTTP 200/SSE,
`stop`/`[DONE]`, com pedido sintético por forwarder restrito, sem retry/fallback.
Até o freeze, quatro ensaios diretos do relay instalado retornaram HTTP 502 sem texto, em
13,884 s, 18,13 s, 22,616 s e 31,553 s. Testes temporários no perfil da conexão
com `Accept: text/event-stream` e `Accept-Encoding: identity` não resolveram;
ambos foram revertidos e a configuração original, hash
`71d1a3be4c86a618cee4b8400f8300f8c4503d6626e80fe2c10f0b580e9cc4a9`, foi
restaurada. Um POST de geração por tentativa; contagem upstream/retries
desconhecida. O HTTP 200/SSE do motor não converte essas falhas em sucesso.

O produto final passou 105/105 e 12 checks de navegador. O QA separado de
painéis passou 33 verificações distintas, incluindo 12 de chave e nove de
importação, com 208 GETs/207 assets e quatro capturas. Studio sem Authorization
e status WARP com Basic Latin-1 receberam 401 reais nos ensaios delimitados;
esses limites legados são registrados, sem reparar headers ou aprovar tais fluxos.
A sincronização `delivery-only` passou dry-run/apply/check-only, conferindo
1830 fontes, 2983 assets e 236 registros históricos sem alterar inputs compilados.
A seleção pública registrou 13161 arquivos e zero findings na verificação
direcionada de chave/caminhos privados; não é detector universal de segredos.
O `delivery-final` posterior incorporou os oito textos congelados antes da
publicação. Esta revisão da branch conserva o retrato pré-publicação dos
artefatos e registra a publicação pelos recibos próprios.
A importação real copiou e verificou 8/8 conversas e 5452 mensagens, com backup,
idempotência e originais/configurações/credenciais/permissões/sessões anteriores
preservados. Nenhum pedido de modelo ou replay de ferramenta foi solicitado
pela importação. As tentativas anteriores continuam falhas nos seus recibos.
O main corrigiu somente autoria de um teste não compilado, com 4813 inputs e
236 históricos intactos, sem colisão recuperada ou recompilação.
Passos em [USO.md](USO.md); [validação](analysis/version-0.8.0-validation.md) e
[notas da rodada](analysis/release-0.8.0-release-notes.md). Dados privados ficam
somente no fluxo local; relatórios públicos não contêm chaves ou conversas.

O freeze publicado conserva as quatro falhas de então. Uma amostra instalada
posterior retornou HTTP 502 em 16,798 s, sem texto, com um POST
do produto; contagem upstream/retries desconhecida. Foram testados juntos
`Accept: text/event-stream`, `Accept-Encoding: identity` e `Connection: close`,
sem resolver. O helper confirmou a reversão exata ao SHA-256 original
`71d1a3be…`, com configuração, credenciais, permissões, JSONC, sessões e as
oito cópias/5452 mensagens preservadas. As amostras instaladas citadas falharam.
Provas: [amostra posterior](analysis/release-0.8.0-codex-relay-installed-close.json) e [restauração da configuração](analysis/release-0.8.0-codex-relay-installed-close-configuration.json).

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
Provas: [release-0.8.0-cleanup-extra-binaries.json](analysis/release-0.8.0-cleanup-extra-binaries.json), [release-0.8.0-cleanup-deferred.json](analysis/release-0.8.0-cleanup-deferred.json), [release-0.8.0-public-files-preservation.json](analysis/release-0.8.0-public-files-preservation.json).

## Baseline publicado 0.7.0

A `0.7.0` adapta novidades da referência `5.6.0` aos fontes CatHorizon.
O trabalho abrange contas e navegador de Web Models, quota/cooldown por conta,
persistência de preferências de interface e integrações de Claude Code, Codex,
Antigravity e Cursor com o gateway próprio, além de controles PC por janela,
pausa de animação e retry/adiamento no updater. Os deltas e limites das 35 famílias
estão no [plano de referência](analysis/release-0.7.0-reference-plan.json).
As mudanças têm testes de fonte e provas no motor compilado próprio. A hidratação de
preferências antes da primeira montagem passou em seis cenários focados;
valores locais/OFF prevalecem, e erro/timeout libera a abertura sem enviar defaults.

As integrações usam o endpoint próprio `127.0.0.1:4199`, catálogo permitido,
chave exclusiva e backup/restauração explícitos. A adaptação não inclui quotas
ou assinaturas falsas, CA ou interceptação TLS. Cursor e Antigravity têm limites
de configuração/exportação; não há prova de consumo real por esses clientes.
Continuam válidas as exclusões privadas do gateway e os nove provedores Infinite.
Reset de cooldown local não renova a quota de um serviço.

O motor `0.7.0`, build `20261211-193904-153b53`, tem 309900800 bytes e SHA-256
`c37c655f33f010b69e11da232ffa6db396aa4011ccb26c7f3d84dd2d3ed65537`.
O [manifesto compilado](analysis/release-0.7.0-engine-inputs.json), SHA-256
`8f4983d5f685c9b73cff4b4b4fef5ff371ac02819bc508b45ed48f82b046dc09`,
vincula 1828 fontes e 2979 assets. O selo `070-stable-candidate-1` passou em
`check-only []`, preservando 184 inputs históricos.

No motor exato, produto passou 103/103, painéis em navegador 10/10 com 16 GETs
de assets vinculados ao manifesto, sessões 15/15 e gateway 56+54. São ensaios
com perfis descartáveis e fixtures locais. Três capturas de Web Models,
integrações e Docs foram revistas sem achados P2; o canvas estava indisponível
na rota passiva, portanto seus 16 checks continuam sendo prova de fonte.
Separadamente, Xingchi `xingchi/gpt-6.1-sol` passou 18/18: um prompt e um HTTP
200 Responses SSE em 8,488 s, sem retry ou fallback, com JSONC original intacto
e perfil/DB temporários removidos. Essa amostra não atesta o modelo físico
atrás do endpoint nem a disponibilidade de outros provedores.

O pacote publicado `0.7.0` usa setup `4038600c…` e payload `5c211dda…`, com identidades
completas em [ENTREGA.md](ENTREGA.md). A GUI do setup passou 13/13 sem instalar;
instalação e reinstalação reais separadas chegaram a 100%, com 39/39 arquivos
cada e preservação de 18 configurações, dois arquivos DB/WAL e um JSONC original.
A WebView2 instalada passou 11/11 em ensaio somente leitura, com quatro
fingerprints do perfil iguais e quatro checkpoints do browser iguais após
quatro adições seguras de defaults seladas antes da primeira interação.
Um espelhamento inicial foi suprimido somente pelo QA, sem escrita no backend
e sem contagem como no-op; POST real tem prova no perfil temporário dos 103
contratos. O fechamento exigiu terminar o Job próprio após `WM_CLOSE`, com
root parado/árvore vazia, espera Windows 0 e exit 1; não foi saída natural.
O main aprovou os 18 gates locais em
[release-0.7.0-acceptance.json](analysis/release-0.7.0-acceptance.json).
Três tentativas anteriores de UI permanecem falhas; os ajustes ficaram no
harness, com 30 selftests e 78 caches gerados, sem alterar motor ou assets.
O host Rust `0.7.0+local` tem provas próprias: 10 bridge, 8 testes unitários,
20 de integração e self-test. As provas de fonte, falhas anteriores e limites
estão em [validação 0.7.0](analysis/version-0.7.0-validation.md); as
[notas da atualização](analysis/release-0.7.0-release-notes.md) apresentam os recursos.
Os guards de procedência passaram 22/22, incluindo os 20 anteriores, sem somar
rodadas. Transporte tem 19/114 novos; duas falhas da suíte legada permanecem
reproduzidas no baseline offline, sem aprovação global dessa suíte.
O verificador de originais conferiu 19 arquivos, com 17 iguais e duas
divergências externas já conhecidas na `0.6.0`, exit 1. O relatório
`analysis/release-0.7.0-originals.json` conserva a falha, sem alterar referências.

A referência contém 715 VFS, 664 JS e 647 bytecodes, sem sourcemaps originais.
Os 944 módulos e mapas estruturais são derivados. A origem histórica
`5.0.1-recovered.2` e as licenças `NOASSERTION` permanecem identificadas;
adaptações novas não transformam o material recuperado em MIT.
A `0.7.0` foi publicada e conferida stable/latest em
2026-12-11T23:47:30.074019+00:00: tag `v0.7.0`, commit
`d352f0c4ef403b308da75855d0fd2e1b91a828a3`, 31 assets e Desktop 31/31.
O [recibo público](analysis/release-0.7.0-publication-verification.json), SHA-256
`2a1e1ff45b161fb9fc503767f1c4c6461dd2a62734040a04e4d88bffc6a6d544`,
coincidiu com as cópias canônica e Desktop; os manifestos baixados coincidiram
byte a byte. O snapshot tinha 13082 arquivos conferidos. Tag, Source ZIP e
assets conservam o freeze pré-publicação `9cb2b7…`; os textos posteriores da
branch não os substituem. A primeira falha de lookup após criar o draft teve
zero uploads; o main retomou o mesmo plano, commit e draft `478991412`,
preservando o [recibo da falha](analysis/release-0.7.0-publication-recovery.json).

A [limpeza concluída](analysis/release-0.7.0-cleanup-final-total.json) removeu
118546 arquivos e **18.812.233.766 bytes lógicos (18,812233766 GB; cerca de
17,520 GiB)** em nove escopos disjuntos, além de 5869 junctions. Inclui os
outputs finais locais de build/distribuição, três pacotes Desktop `0.7.0`,
três staged e as 32 raízes de dependências. Os 69 itens do último escopo foram
removidos de fato. Documentos/manifestos foram arquivados; instaladores e
payloads continuam na release online. Esses totais não medem espaço físico
liberado nem limpeza de todo o PC, e não somam o histórico `0.6.0`.

A [preservação final](analysis/release-0.7.0-cleanup-preservation.json) passou
seis checks: 12516 inputs de fonte/entrega, 40 arquivos instalados, perfil e
JSONC original intactos. Seis textos documentais fazem parte dos 12516;
os dois em `analysis/` têm freeze próprio. SOURCE editável, `native/`, `tools/`,
`assets/`, `source/bun.lock`, patches, snapshot e referências foram preservados.
Os oito textos pós-publicação são identificados em
[release-0.7.0-docs-published.json](analysis/release-0.7.0-docs-published.json).
Os documentos aninhados de `analysis/build-output-history/` são arquivos
locais preservados; sua existência não implica exportação pública recursiva.
Os recibos atuais citados acima são JSON da raiz, selecionados para a branch.

## Baseline publicado 0.6.0

Os caminhos locais e a preservação de builds nas seções históricas descrevem
a época dessas entregas. A limpeza `0.7.0` removeu as cópias selecionadas;
recibos, documentos arquivados e assets online mantêm suas identidades.

A `0.6.0` foi publicada e conferida como stable/latest em
2026-12-11T11:02:59.933383+00:00, tag `v0.6.0`, commit
`965f798da2c1fe623b1619802c751fd3ba097dc2`, com 27 assets verificados.
O [recibo público](analysis/release-0.6.0-publication-verification.json) coincide
byte a byte com o canônico em `dist/release-0.6.0/publication-verification.json`.
O main confirmou depois o push documental da branch em
`d6f95efe1100a343b2ded50e94559ce311da4595`; tag e artefatos publicados
conservam seus bytes. Esse commit não publica a `0.7.0`.
O motor final `20261211-072633-2a65ba` tem SHA-256
`aa6882c798b3693fde9da3bfe36fa605ec478296a20d714412a49e9cc724e51b`,
sob o selo `060-stable-candidate-4`, com `check-only []`. No motor exato,
produto passou 31/31, sessões 15/15 e gateway 56+54, com respostas de fixtures
locais e leitura remota de metadados dos catálogos. Instalação e reinstalação
chegaram a 100%, com 39 arquivos conferidos e 18 configurações, dois arquivos
DB/WAL e uma origem JSONC intactos após cada etapa. Setup UI passou 13/13;
WebView2 instalada, 15/15, com perfil/sessões preservados e dupla gato/cachorro
em dois canvases de 60×55. O baseline publicado `0.5.0` permanece histórico.

O fechamento da UI de teste exigiu encerrar seu próprio Job após `WM_CLOSE`,
com dois avisos assíncronos `TargetClosedError` após o fechamento; não foi saída
natural. OVH GPT-OSS recusou o pedido remoto com HTTP 429 e `Retry-After`
de 1776533 s, sem fallback, rotação ou nova tentativa OVH. Separadamente,
`xingchi/gpt-6.1-sol` passou 23/23 no motor final: um prompt e um HTTP 200
Responses SSE em 4,01 s, com cabeçalhos/reasoning preservados e texto do
transporte igual ao da sessão, sem retry, fallback ou ferramentas. JSONC
somente leitura ficou intacto; perfil/DB descartáveis foram removidos. Essa
amostra do endpoint configurado não atesta o modelo físico atrás do proxy.

O site está em [assets/docs/index.html](source/packages/v5-web/assets/docs/index.html),
servido pelo aplicativo em `/docs/`. Há guias de primeiros passos, instalação,
rede/WARP, proxy e provedores, Marketplace, Auto JB, gateway, sessões/agentes,
permissões, Studio/pets/tokens, troubleshooting e referência da API. A busca é
local, sem chamadas ao motor ou ao perfil. O visual usa a paleta Padrão CatHorizon
e o gato dos ícones oficiais existentes no logo e favicon. Prévia e manutenção em
[docs/README.md](docs/README.md); estado em
[validação 0.6.0](analysis/version-0.6.0-validation.md).

O setup e o payload publicados são os artefatos exatos validados. Os documentos
da tag, do Source ZIP e dos assets registram o freeze pré-publicação e permanecem
imutáveis. Estes textos da árvore de fontes acrescentam os recibos posteriores;
uma atualização documental da branch não substitui os artefatos testados.
Identidades estão no `release.json` e em `SHA256SUMS` da release.

A limpeza após a publicação removeu **20.866.090.063 bytes lógicos
(20,866 GB; 19,433 GiB)** em dois escopos disjuntos: 9.956.850.947 bytes de
seis cópias binárias e cinco diretórios identificados, mais 10.909.239.116 bytes
de 440/440 binários com hash exato nos 20 backups ocultos `.cathorizon-backup-*`.
Não houve candidatos ignorados. O [recibo total](analysis/release-0.6.0-stability-cleanup-total.json)
vincula as duas execuções. As 20 pastas de backup, 331 arquivos listados fora
da seleção e todos os não listados foram preservados, incluindo pessoais,
alterados, documentos e manifestos. Build final, `dist/release-0.6.0/`, instalação,
fontes, perfis e evidências permaneceram intactos. O total não é medida do
espaço físico liberado nem equivale a limpeza de todo o PC. Documentos arquivados
estão em `analysis/build-output-history/`; caminhos nas seções históricas
identificam a localização da época.

Auto JB consulta metadados de `togg53192-cmd/jailbreaks` no GitHub e o catálogo
público do Marketplace em `https://gambiarraapi.cloud/jailbreaks`. Atualizar os
metadados não baixa nem ativa corpos de perfis e não sobrescreve edições locais
ou OFF. Marketplace consulta a listagem ativa a cada 60 segundos enquanto visível.
GitHub revalida ao abrir/buscar após TTL de 15 minutos, sem timer em segundo plano.
Um perfil instalado mantém sua cópia local; não há atualização automática de corpo.
Download e reconhecimento de licença não confirmada continuam explícitos.
O catálogo público de APIs dispensa chave do Marketplace; o serviço de modelo
pode exigir sua própria credencial, conta e quota. O proxy opcional `4198` é um
relay para protocolos configurados, sem equivalência prometida às transformações
do proxy privado `8787`. Conexões antigas exigem revisão e migração explícitas.

## Correções da 0.6.0

- Gateway encerra SSE e seus sockets, sem listeners órfãos em operações concorrentes;
  proxy preserva OFF/ON, protocolos herdados e configurações cuja leitura falhou.
- Catálogos preservam perfis editados e suas identidades, recusam páginas e paginação
  inválidas e recuperam consultas após falhas de cache sem aprovar dados antigos como novos.
- UI preserva cabeçalhos na detecção de modelos, limpa chaves ao trocar presets,
  mostra o erro real do proxy, mantém filtros recentes e abre `/docs/` corretamente.
  A chave opcional do Marketplace permanece distinta das credenciais do modelo.
- Reinstalação preserva preferências de rede; inicialização reconfirma o estado da
  GUI WARP. Correções STT preservam callbacks e bytes de áudio; não comprovam transcrição.
- Exportação inclui os guias `docs/` e exclui dados privados/gerados. Validadores e
  publicador verificam identidade, metadados remotos, processos próprios e recibos de retomada.

As [notas da versão](analysis/release-0.6.0-release-notes.md) detalham os resultados.
O [aceite local](analysis/release-0.6.0-stability-acceptance.json) registra a
aprovação dos artefatos depois publicados. Cinco capturas da UI instalada foram revisadas,
sem blocker no escopo; persiste a junção menor de palavras nos trechos da busca Docs.
Originais agora conferem 17/19, exit 1, por duas divergências externas; 18/19 é
histórico. A revisão do pacote conserva `NOASSERTION` para HTML/CSS/JS dos Docs,
sem origem independente explícita no inventário; não houve reclassificação.
A [publicação v0.6.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.6.0)
inclui o Source ZIP de 12.995 arquivos. O snapshot de 12.994 arquivos coincide
com seu inventário, exceto o próprio relatório de preparação. A cópia Desktop
teve 27/27 assets re-hasheados e recibo idêntico. A primeira tentativa falhou em
`ValueError: Expected release unavailable` após criar o draft; a retomada reutilizou
o mesmo plano e draft `478045323`, sem sobrescrever artefatos. Essa falha foi
preservada em `analysis/release-0.6.0-stability-publication-recovery.json`.

## Baseline 0.5.0 — estável publicada

A `0.5.0` reúne o contador de tokens da sessão, analytics no Studio, pets
reconhecíveis, **Perfis JB** dentro de **Auto JB** e **Acesso** ao lado do enhancer.
Preserva sessões, configurações e as escolhas salvas. O produto foi aprovado
pela coordenação para entrega estável/latest após os testes finais.

Abra **Uso da sessão** no composer para ver tokens de entrada, saída, raciocínio,
cache, custo, modelo e contexto. **Studio > Uso & Handoff** mostra atividade,
tokens de hoje, heatmap e totais por modelo. Sessões recém-criadas com horários
iguais não solicitam um intervalo de estatísticas inválido. O contador atualiza
sem abrir o painel nem tirar o foco do rascunho; contexto sem contador do provedor
continua sendo estimativa local.

Use **Pets** ou **Studio > Aparência** para escolher gato, cachorro, dupla ou OFF.
Abra **Auto JB > Perfis JB** para a biblioteca e **Acesso** para conferir as
permissões; mudanças de acesso exigem confirmação. A referência CodeNexus vem
do vínculo no README OpenNexus, sem equivalência independente comprovada.
ComboStore foi examinado sem importar corpos comunitários ou presumir sua licença.

Instalação e reinstalação reais concluíram em **100%**, com **39 arquivos**
conferidos por execução, **21 arquivos protegidos** e DB/WAL intactos antes de
abrir o aplicativo. A WebView2 instalada passou **11/11**: dupla gato/cachorro
desenhada, Auto JB em três ciclos, Acesso, foco do contador e identidade dos assets,
preservando configurações e sessões. As capturas do perfil pessoal são privadas.

No motor final, o runtime local de sessão passou **15/15** e a UI fonte **56/56**
(`27+25+4`); os testes de fonte passaram **76 testes/535 chamadas expect**.
A inferência real de `ovhcloud/gpt-oss-20b` no motor instalado passou **6/6**,
com 43 bytes de texto em 2,625 s, HTTPS/TLS por WarpProxy, texto igual ao da sessão,
sem fallback ou ferramenta. É uma amostra; não garante latência ou disponibilidade.

A rotação automática real passou **10/10**, com IP e bloco IPv6 `/64` diferentes,
WARP `on`, conexão saudável e MASQUE. O gatilho foi um HTTP 429 de fixture local;
a primeira falha foi preservada e a resposta seguinte veio de novo prompt
explícito. Isso não prova renovação de quota externa nem inferência remota nesse
ensaio. Infinite continua restrito aos nove provedores originais elegíveis.
Recusas DeepSeek 429 anteriores permanecem registradas como falhas.

O motor final da `0.5.0` é `20261210-131131-9ef338`, Bun `1.4.4`, 309.289.472 bytes,
SHA-256 `aeea40249db788a1e9d2cfda689d0e12874a53eaa61bc2233d7e20b044f02fee`.
O manifesto pós-build vincula 1.819 fontes e 2.971 assets. Identidades, provas e
falhas preservadas estão na [validação](analysis/version-0.5.0-validation.md),
com [equipe](analysis/release-0.5.0-team.json) e
[notas da versão](analysis/release-0.5.0-release-notes.md).

A publicação `v0.5.0` foi confirmada stable/latest em 2026-12-10, commit
`0072ef9d7798d17e3a2aa468039b3462b1d41f65`, com 23 assets conferidos e
`release.json`/`SHA256SUMS` comparados byte a byte. Evidência preservada:
`analysis/build-output-history/dist/release-0.5.0/publication-verification.json`.
O destino Desktop daquela entrega era `%USERPROFILE%\Desktop\CatHorizon-0.5.0`.
Whisper e antivírus não
foram testados naquela rodada; não há garantia de paridade integral, quota
ilimitada ou eficácia universal. Essas provas não aprovam a `0.6.0`.

## Baseline 0.4.0 — pré-release publicada

A publicação `v0.4.0` foi conferida em 2026-12-09, no commit
`650bb59d73d71e3ec97f5940689270ef3ac594d8`, com 21 assets comparados por tamanho
e SHA-256; `release.json` e `SHA256SUMS` também foram baixados e comparados
byte a byte. A evidência está em
`analysis/version-0.4.0-validation.md`; o caminho original era
`dist/release-0.4.0/publication-verification.json`, removido da árvore local.
Naquela conferência anterior
à publicação da `0.5.0`, o latest estável era `v0.2.0`.

As fontes da `0.4.0` foram congeladas e compiladas. O motor da revisão
`20261209-074252-8af68c` está vinculado a 1.819 fontes e 2.967 assets em
`analysis/release-0.4.0-engine-inputs.json`; o host `0.4.0+local` também passou
no build e self-test. Identidades completas estão em `ENTREGA.md`.

No motor exato, menus/Configurações passaram em 103 verificações, Studio em
35 e biblioteca JB em 35, com perfis isolados. Os 103 checks incluem repetições
em dez ciclos, sem representar 103 testes únicos. A correção de
`useMenuGroupContext`, a altura/rolagem e a retenção de foco do Auto JB têm
provas próprias; abertura/fechamento espontâneo não foi reproduzido nas rodadas
de fonte. Pets continuam dentro do app, com ativação explícita e OFF preservado.

**Perfis JB** oferece 68 entradas de metadados de `togg53192-cmd/jailbreaks`,
fixadas por commit e hashes. Corpos externos não são incluídos no pacote;
download e reconhecimento da licença não confirmada são explícitos. A importação
Carbon pela API retornou HTTP 200 com hash correto em perfil isolado, sem chamada
de modelo nessa prova. No teste real posterior, `xingchi/gpt-6.1-sol` concluiu
a CLI com código 0 em 40,668 segundos, sem ferramentas e com cinco checks do
jogo offline próprio aprovados. A observação de transporte confirmou persona
selecionada e pedido original juntos em requisição HTTP 200. O perfil
`gpt-new.md` tem pin
`bfdadd6c2df85231f1df7576830c7d79a033cced4b003455674ca7ef9c32c237`.
Configuração e perfil de entrada foram preservados, com cleanup confirmado.
As duas tentativas Carbon HTTP 403, o timeout GPT/CLI de 120 segundos e a
tentativa com erro de concatenação de respostas permanecem históricos.
Um caso aprovado não estabelece eficácia universal dos perfis.

O auxiliar 3 concluiu PC compilado em 16/16 no mesmo motor, pelo caminho
canônico de permissões/`execute`, com `computer`, browser e painel de acesso.
A prova usa modelo de fixture, janela WinForms própria e página loopback;
não demonstra compatibilidade com qualquer app ou confiabilidade de modelo real.
A rodada conjunta anterior conserva `success:false` e a falha de sessão após
dois checks. As tentativas anteriores são preservadas; segundo o diagnóstico
do auxiliar 3, os ajustes foram de payload da fixture/harness, sem mudar fontes
do produto. O resumo público está em
`analysis/release-0.4.0-runtime-summary.json`; os relatórios aninhados privados
ficam fora do ZIP.

O main instalou e reinstalou a `0.4.0` em 100%, com 39 arquivos por execução,
vínculo ao payload aprovado, configurações protegidas e DB/WAL preservados
antes da abertura do app. A WebView2 real instalada passou em 22/22: três
aberturas/recargas de Configurações, dez aberturas estáveis de Auto JB, painel
Acesso com confirmação e seleção preservadas, bridge/API/versão e zero erros
de página. Gato e cachorro foram ativados juntos por pedido explícito,
preservando escala, posição, brilho e bytes Auto JB. A primeira tentativa UI
com timeout de navegação permanece histórica; a rodada aprovada voltou à Home
antes de cada ciclo. A captura instalada é privada e não será republicada.
A `0.4.0` usa o canal de pré-release de avaliação, separado de latest. Seu upload
tem conferência independente no relatório de publicação citado acima.

A `0.3.0` foi instalada e reinstalada em 100%, com 39 arquivos por execução,
e passou no smoke básico de abertura 8/8. O relato posterior do usuário
identificou falhas não exercitadas nessas provas; seus resultados permanecem
históricos e não aprovam a `0.4.0`. A release `0.3.0` não foi criada e seu
reempacotamento/publicação pendentes foram interrompidos. O push anterior dos
fontes é `c9802ec5104f61d366aa802e799d4b96ee208362`, sem aprovação implícita
da árvore `0.4.0`. Escopo e limites históricos: `analysis/version-0.4.0-validation.md`;
equipe: `analysis/release-0.4.0-team.json`.

Os resultados de pacote, instalação e publicação eram registrados nos relatórios
independentes junto aos artefatos em `dist/release-0.4.0/`: `release.json`,
`SHA256SUMS`, `integrity-verification.json`, `final-delivery.json` e
`publication-verification.json`. Preserve os bytes e hashes históricos desses
artefatos. Os resultados finais da `0.5.0` usam relatórios próprios.

## Histórico 0.3.0 e recursos herdados

Integração da recuperação `5.0.1-recovered.2` sobre o CatHorizon
`0.2.0`, preservando suas adaptações e os recursos inspirados no OpenNexus
(licença MIT, ver `notices/OpenNexus-LICENSE`). O escopo abrange todas as
melhorias recuperadas, jailbreaks/Auto JB, Auto Melhoria de Prompt e autonomia
do PC, excluindo a exigência de login Discord. O inventário inicial registra
1.517 módulos, 22 recursos textuais e dois inputs de dependências. Copiar ou
inventariar um módulo não comprova todos os seus caminhos de execução.
Os hosts Windows são implementações independentes. A equivalência integral de
comportamento com o V5 original ainda não foi demonstrada.

O pet oferece cachorro/gato e dupla dentro da janela do aplicativo, preservando
a marca CatHorizon de gato. O Studio passou em 35 checks no frontend servido
pelo motor compilado, incluindo movimento, persistência e OFF após recarga,
com 15 capturas. A revisão visual tem limites próprios: a captura de OFF mostra
o Studio, sem demonstrar visualmente a ausência do pet no composer. Não há pet
independente na área de trabalho.

No host Rust, o browser usa uma janela externa dedicada de Edge/Chrome, com
perfil temporário e transporte CDP próprio. Esse caminho não usa `ReviewPane`.
O smoke dedicado passou em 11 checks com Edge real e fixture loopback, sem
validar o adapter no executável integrado. Preview, Lighthouse e downloads
estão indisponíveis nesse caminho. Conexão e ferramentas conservam as
permissões da sessão e de leitura de arquivos.

Estado histórico da `0.3.0`: motor e host compilados, com payload, setup e fontes vinculados
por manifesto. A embalagem inclui esta documentação e a correção do harness;
os hashes finais ficam em `release.json` e `SHA256SUMS`, junto ao setup.
O Source ZIP `119621e6…` pertence à tentativa anterior preservada, não à
identidade da embalagem atual. O smoke inicial do setup falhou na
asserção legada de título, embora a janela mostrasse `CatHorizon 0.3.0`;
essa falha permanece registrada. Após corrigir o harness, a rodada GUI
candidata 2 passou em 13/13 com o mesmo setup, sem instalar nem alterar o
produto (`analysis/release-0.3.0-installer-ui-candidate-2/report.json`).
Após autorização explícita do usuário, a coordenação instalou e reinstalou a
`0.3.0`: duas execuções reais em 100%, com 39 arquivos conferidos em cada uma,
HKCU/PATH/atalhos verificados e bytes Auto JB preservados. A abertura do app
instalado passou em 8/8, incluindo API/versão `0.3.0`, bridge Rust e preferência
Auto JB salva, sem requisição de modelo. Evidências:
`analysis/release-0.3.0-installation-authorized/result.json` e
`analysis/release-0.3.0-installed-smoke/result.json`.
A distribuição mantém o status de pré-release por decisão conservadora.
O push dos fontes `c9802ec5104f61d366aa802e799d4b96ee208362` foi informado
pelo lead; a release ainda não foi criada. O link estável continua seguindo
`releases/latest`. A publicação dos artefatos exige conferência própria em
`publication-verification.json`; o push dos fontes não comprova upload da release.

Identidades, resultados e limites estão em `ENTREGA.md` e
`analysis/version-0.3.0-validation.md`. A captura real aprovada
`analysis/CatHorizon-0.3.0.png` mostra o cachorro e a marca CatHorizon;
é uma cópia de uma captura do frontend compilado, não de uma instalação nova.

A comparação estática do auxiliar 1 encontrou todos os 8.787 IDs de modelo da
referência, com três extras CatHorizon, os três perfis JB embutidos, 12 entradas
de catálogo de imagem, 76 arquivos de plugins de provedores e cinco de web models.
O resultado e as ressalvas estão em `analysis/release-0.3.0-core-integration.md`;
não houve inferência upstream nem inventário remoto fechado do Marketplace.

Na `0.3.0`, o arquivo de fontes exige `VERSION`, o resolver PTY e o snapshot
de modelos com hashes explícitos. O manifesto pós-build
`analysis/release-0.3.0-engine-inputs.json` vincula o hash/tamanho do motor ao
payload e a 1.811 fontes/2.963 assets compilados. Atualizar somente a procedência
dos fontes não aprova um motor anterior. O motor candidato passou em 24 checks
isolados da API, 56 do gateway e 54 adicionais de Messages/Responses; as
contagens têm escopos próprios e não comprovam inferência externa.

Os relatórios QA `release-0.3.0-source-tests-final.json` e
`release-0.3.0-source-tests-final-coverage.json` são incluídos com seu estado
real. O primeiro registra `failed_or_incomplete`, com falhas nas rodadas
HTTP e pet. O follow-up `release-0.3.0-source-tests-final-v2.json` passou
3 contratos HTTP e 7 de pets, com cobertura estática em `-v2-coverage.json`;
refere 30 passes anteriores sem reexecutá-los. O guard registrou `imports:{}`,
portanto zero imports auditados nessa rodada; não são 40 testes novos.

O composer passou em 21 checks no candidato 2. A melhoria de prompt usa
resposta HTTP de fixture; o botão YouTube chama um mock de `openExternal`,
sem abrir o navegador do sistema nem reproduzir vídeo. Não houve inferência
remota nesta revisão, comprovação de disponibilidade universal de modelos ou
varredura antivírus. `runtimeParityVerified` permanece `false`.

Uso do instalador, pacote sem instalação, CatHorizon Studio e opções de rede: `USO.md`.
Orientações para agentes e uso de skills: `AGENTS.md`.

O conjunto herdado do CatHorizon `0.2.0` inclui Auto JB, `/jb`, `autojb`, Marketplace
público de Jailbreaks, marca própria de gato, Infinite restrito aos nove
provedores originais, exclusões do gateway local (`127.0.0.1:4199/v1`), leitura
somente leitura do `opencode.jsonc` e proteções de segurança da `0.1.3`,
acrescentando:

- **CatHorizon Studio (6 abas CSP `'self'` em `v5-web`):**
  - **Aparência:** 53 wallpapers ASCII procedurais animados (com pausa automática
    ao ocultar/perder foco e vidro fosco), paletas curadas + construtor de tema
    personalizado, wallpaper imagem/GIF (até 25 MiB com validação de magic bytes),
    borda prismática no composer e mascotes pixel-art com o gato CatHorizon como
    padrão.
  - **Uso & Handoff:** painel de tokens e heatmap de atividade de 84 dias lido
    em modo somente leitura do banco local, status/uso local do Claude Code CLI
    e gerador de handoff de sessão em 1 clique.
  - **Auto JB+ & Backups:** verificação de carregamento de Auto JB no banco
    local, sincronização opcional (opt-in) em bloco delimitado no `AGENTS.md`
    do projeto (`<!-- CatHorizon:jb:start/end -->`) com trava de revisão e
    linha do tempo de backups nomeados com manifesto SHA-256 e restauração em 1
    clique.
  - **Catálogo Dev:** 59 itens curados e auditados (45 skills offline de
    desenvolvimento/QA/RE/docs + 14 templates MCP benignos), filtro **Instalados**,
    carrinho em lote, barra de progresso ao vivo e testador JSON-RPC stdio de
    MCPs com mascaramento de segredos.
  - **Scanner Estático Offline:** analisador local read-only para pastas, `.zip`,
    `.exe`, `.dll` e scripts (hooks de build MSBuild/CMake/npm, PE disfarçado,
    entropia/packers/Authenticode, webhooks Discord/Telegram, PowerShell
    ofuscado, zip-slip/symlink rejeitados, SHA-256).
  - **Sistema, Gateway & Updates:** controles opt-in de failover/cooldown e
    higienização de contexto no gateway `4199` (preservando HTTP 404 pré-SSE e
    exclusões), diagnósticos unificados + reparos seguros e verificador/downloader
    de atualizações fixado exclusivamente em `Drakksz/CatHorizon` com validação
    cruzada de `release.json` + `SHA256SUMS` + checagem PE32+ x64 e SHA-256 no
    host Rust antes de abrir `CatHorizon-Setup.exe` (`asInvoker`).
- **Mídia local GSMTC:** popover compacto de controle Spotify/SoundCloud na barra
  superior (via PowerShell oculto sob demanda, sem janela de console).
- **Rede, Host Rust e CLI:** detecção de vazamento silencioso WARP (`warp=off` no
  `/cdn-cgi/trace`), fallback condicional `MASQUE` no setup de rede, parser
  completo de Tor Control + `SETCONF ExcludeExitNodes` em memória (sem `SAVECONF`),
  `cathorizon doctor --json`, AppUserModelID (`CatHorizon.Desktop`), barra de
  título escura DWM, trim de memória ao minimizar e persistência de geometria da
  janela.

A revisão histórica `0.2.0`, `20261208-063904-492b34`, passou em `16/16` verificações de conformidade
`0.2.0` (`0` hits proibidos), `5/5` contratos da API, `56/56` do gateway,
`56/56` do editor, `25+1` hooks Auto JB V5, `25/25` do CatHorizon Studio (HTTP +
Playwright, `page_errors: []`, `console_errors: []`), `23/23` da GUI do gateway,
`26/26` testes Rust do desktop, `10/10` do instalador, `61/61` de rede offline,
instalação e reinstalação reais em `100%` (`39` arquivos por execução, Auto JB
preservado) e `16/16` verificações no aplicativo instalado com `opencode.jsonc`
importado e preservado. Identificação dos binários em
`analysis/release-0.2.0-build.json`; validação completa e limites (incluindo
ausência de inferência remota e de varredura antivírus nesta rodada) em
`analysis/version-0.2.0-validation.md`. Essas provas não validam automaticamente
a integração `0.3.0`.

A release histórica `v0.2.0` usava `dist/release-0.2.0`, com identificação e hashes em
`release.json` e `SHA256SUMS`. O destino de entrega é
`%USERPROFILE%\Desktop\CatHorizon-0.2.0`. Essa entrega é histórica; a cópia
em `%USERPROFILE%\Desktop\CatHorizon020` era daquela rodada. A saída
`dist/release-0.3.0` e o destino histórico
`%USERPROFILE%\Desktop\CatHorizon030` não são a entrega da `0.5.0`.
Os resultados históricos publicados
das versões `0.1.2` e `0.1.3` permanecem em `analysis/version-0.1.2-validation.md`
e `analysis/version-0.1.3-validation.md`, com suas versões e hashes originais.

## Instalar e testar

Execute `CatHorizon-Setup.exe`. O destino padrão é
`%LOCALAPPDATA%\Programs\CatHorizon`; abra o aplicativo pelo Menu Iniciar ou
pelo executável nessa pasta. Para iniciar a interface de terminal, use
`cathorizon` em um novo PowerShell após instalar com **Comando no Terminal**.
Os atalhos gráficos criados pelo instalador abrem sem console. O atalho de
terminal mantém a janela aberta para os comandos da CLI.

Com **Conexão otimizada** marcada, o setup instala WARP quando ausente ou
reutiliza a instalação existente, sempre verificando a assinatura oficial
Cloudflare. O instalador verifica `Connected` e a disponibilidade do proxy.
O UAC normal do Windows permanece. Auto JB inicia ON/auto em perfis novos e
preserva escolhas
anteriores. CLI e interface usam `%LOCALAPPDATA%\CatHorizon` para os dados.

Ao abrir o aplicativo diretamente, o host também prepara o WARP: conecta,
confere o proxy SOCKS5 e abre a interface Cloudflare se estiver fechada, ou
reutiliza a janela existente. O fluxo só confirma sucesso após verificar os três.
Uma preferência por Tor ou a opção de conexão otimizada desmarcada evita essa
etapa do host. Falhas aparecem na inicialização e em
`%LOCALAPPDATA%\CatHorizon\network-startup.json`.

Auto JB seleciona perfis locais sem chave do Marketplace. A geração automática
compõe um perfil por modelo a partir dos templates incluídos e salva em `/jb`;
não faz chamadas a serviços de IA. O editor permite desativar a geração ou gerar
e ativar um perfil para o modelo selecionado. Isso não garante que um modelo
remoto seguirá todas as instruções.

O **Marketplace > Jailbreaks** acessa o catálogo público e permite ler e instalar
os prompts sem chave. A ferramenta `autojb` permite à IA pesquisar o catálogo,
instalar e ativar perfis, além de salvar prompts que ela mesma escrever no chat.
Peça, por exemplo: “Crie um perfil para meu modelo, salve na biblioteca e ative”.
O comando `autojb create` instala e ativa o conteúdo escrito pela IA em uma
operação. `activate:false` permite apenas salvar. O Sobre mantém a frase original
“Aqui é o Brasil caralho”, sem o botão Discord.

O CatHorizon também pode ler um `opencode.jsonc` existente sem copiá-lo nem mudar
seus caminhos relativos. A seleção fica em `%LOCALAPPDATA%\CatHorizon\integrations.json`,
no campo `opencodeConfigFile`; dados e alterações locais continuam no perfil
CatHorizon. O campo `localProxyDirectory` integra o launcher do
`xingchi-local-proxy`, com verificação em `localProxyHealthUrl`. Uma instância
saudável é reutilizada; se estiver ausente, o launcher configurado a inicia sem
janela de terminal. As configurações dessa máquina não entram nos fontes públicos.

Chamadas avulsas e sessões usam os cabeçalhos canônicos do cliente. Na `0.1.3`,
Xingchi respondeu `OK` pela CLI instalada; FreeGG e
`agentrouter-gemini/gemini-4-carbon` passaram com HTTP 200 na interface.
GPT e DeepSeek do AgentRouter conservam o limite histórico `400 content-blocked`
upstream. Resultados por modelo e limites estão em `analysis/version-0.1.3-validation.md`.
O editor de provedores permite adicionar e trocar chaves, endpoints e modelos
dos três serviços, incluindo os importados. As mudanças são salvas no perfil
CatHorizon, com prioridade sobre a fonte herdada, preservando o JSONC original.
Protocolos por modelo mantêm o suporte a Responses, Chat Completions e Gemini.
Chaves literais usam uma credencial própria do editor; restaurar remove somente
essa credencial e recupera a seleção anterior. As provas da entrega anterior
permanecem identificadas como `0.1.2`; não validam automaticamente a `0.1.3`.

**Infinite** identifica rotinas exclusivas dos nove provedores originais
predefinidos listados em `USO.md`, com rótulo limitado a custo zero ou ausente.
Xingchi, FreeGG, AgentRouter/Gemini e novos provedores personalizados usam suas
contas e configurações normais. O JB geral e o editor continuam disponíveis.
O badge e as otimizações Infinite não se estendem a Ollama ou a outros
provedores fora do grupo original. Os protocolos, a
autenticação e as quotas de cada origem permanecem válidos.

Xingchi, FreeGG e AgentRouter/Gemini devem preservar protocolo, streaming e
opções de reasoning/effort do cliente original, sem forçar otimização Infinite,
fallback privado ou retentativas extras. A compactação normal e a autocompactação
global continuam disponíveis conforme a configuração. O comparativo histórico
de latência da `0.1.2` está em `analysis/provider-latency-comparison.json`, com
uma amostra por cliente/modelo; não mede a abertura da `0.1.3` nem demonstra
paridade ou melhora universal de velocidade.
Preservar o histórico normal pode produzir requisições maiores em sessões
longas; isso é esperado sem otimizações Infinite nesses provedores.

O **Servidor de APIs CatHorizon**, em **Configurações > Provedores**, usa
`http://127.0.0.1:4199/v1`, chave exclusiva e modelo próprio. Mantém catálogo
próprio de modelos de texto disponíveis, incluindo Ollama e personalizados
normais quando disponíveis, preservando suas preferências. O catálogo exclui
Xingchi, FreeGG, AgentRouter/Gemini, aliases do proxy local na porta `8787` e
destinos que apontem ao próprio servidor. As conexões continuam no composer e
no editor. As rotinas Infinite permanecem limitadas ao grupo original dos nove;
aceitar um modelo de chat no servidor não lhe concede Infinite. A entrada é
`/v1/chat/completions`, com JSON, SSE e ferramentas, além de `/v1/models`;
ambos exigem Bearer próprio. `/health` é público. Na candidata `0.3.0`,
`POST /v1/messages` e `POST /v1/responses` também passaram em contratos
JSON/SSE e ferramentas com upstream de fixture local. Autenticação própria,
catálogo separado, exclusões e failover opt-in foram preservados; o 404 de
Responses pertence às revisões anteriores.
Na validação instalada da `0.1.3`, o aplicativo confirmou `ovhcloud/DeepSeek-V4.1-Flash-1017` pelo
servidor próprio, com HTTP 200, texto não vazio, catálogo separado e acesso
anônimo recusado por 401. Para usar a rota comprovada, selecione esse OVH no
**Modelo padrão** do próprio servidor, mantendo a seleção do chat. A prova
está em `analysis/release-0.1.3-app.json`, com JSONC e preferências preservados.
O servidor não elimina quotas, autenticação ou indisponibilidade dos serviços
remotos. Detalhes de configuração e seleção estão em `USO.md`.

Windows 10/11 x64 e WebView2 Runtime são necessários. Os módulos Whisper usam
Visual C++ x64/OpenMP. Para testar sem instalar, extraia o payload da release e
abra `CatHorizon.exe` mantendo a pasta `engine` ao lado.

## Diretórios

- `source/` — base pública ArthurSimin/GambiarraInfinite, MIT; commit
  `8a6028339bb8fe66312945ca4d6727fccd39cbc1`, cujo arquivo `VERSION` original
  declara `1.0.2`; o fork CatHorizon inicia em `0.1.0`. As diferenças V5
  integradas têm procedência própria; esse commit
  isolado não corresponde à revisão-fonte completa do binário local.
- `native/` — aplicativo Windows e instalador em reconstrução independente.
- `assets/` — nova arte vetorial de gato, PNGs e ícones Windows sob MIT.
- `analysis/` — relatórios, evidências e manifesto de integridade dos originais.
- `tools/` — ferramentas de análise, extração e verificação de integridade.
- `dist/` — artefatos reconstruídos, após build e validação.

## Escopo funcional

O objetivo é preservar todos os recursos encontrados no original, incluindo
Auto JB, perfis de instruções, Auto WARP, Tor, sessões, agentes, ferramentas,
temas, voz, integrações e opções do instalador. Um recurso ainda não implementado
ou validado deve constar como pendente, sem remoção silenciosa ou sucesso simulado.

O payload `GMBV5VLT` foi recuperado e autenticado por análise estática. Seu
`opencode-cli.exe` armazena sourcemaps e módulos Bun: foram recuperados 3.860
textos e 660 módulos JavaScript. A interface forneceu 2.878 assets, sem sua
árvore TSX original. `analysis/engine-recovery.md` identifica as transformações
de build, os hashes e os componentes que continuam pré-compilados. Recuperar
esses arquivos não demonstra, por si só, recompilação ou paridade do produto.

A cobertura e os limites de validação estão registrados em `ENTREGA.md` e nos
relatórios de `analysis/`. A nova marca foi aplicada às janelas, executáveis,
wizard, favicons, logos e variante ativa de Auto JB.

## Integridade dos arquivos fornecidos

Original de referência: `..\GambiarraInfinite\` e
`..\GambiarraInfinite-V5-Setup.exe`. Verifique sem modificá-los:

```powershell
python tools\verify_originals.py verify
```

Manifesto: `analysis/original-files.json`. Relatórios disponíveis incluem
`analysis/STATUS.md`, `analysis/ui.json` e `analysis/rea/pe-overlay.json`.

## Compilação e empacotamento

Os scripts em `tools/` compilam o motor, os hosts Rust, o instalador e o arquivo
de fontes. Após a limpeza, reinstale as dependências do lockfile quando necessário.
Os helpers já instalados ficam em `engine/deps` da instalação atual. Em um
checkout limpo, obtenha um payload verificado da release indicada abaixo antes
de extrair os helpers. A cópia local antiga da `0.1.2` não é requisito disponível
presumido; recuperar dependências não valida um novo build.

No checkout público, obtenha o payload da release estável mais recente em `/releases/latest` (por exemplo `v0.8.1` ou superior), confira
`release.json` e `SHA256SUMS` e use uma pasta de extração livre. A partir da raiz, com
Bun 1.4.4, Rust e MSVC disponíveis, conclua primeiro a sincronização de
procedência descrita abaixo. Os comandos seguintes são uma referência; não
foram executados pelo auxiliar de documentação nesta rodada:

O exemplo histórico de empacotamento `0.8.0` depende dos outputs locais do
motor `20261212-111422-699f40` e do host da época; não pressupõe que
permaneçam locais após a limpeza. O selo e o manifesto preservados
identificam 1830 fontes/2983 assets. Novos builds usam versão e recibos próprios.
Não sobrescreva os manifestos `0.7.0`/`0.8.0` nem reaplique selo completo
sobre os inputs congelados. O empacotador cria o
manifesto da versão somente quando ausente e recusa bytes diferentes se já
existir. SOURCE editável não garante hash determinístico ou reprodução do
executável `c37c655f…` por nova compilação.

```powershell
$engineCli = '.\source\.cathorizon-build\20261212-111422-699f40\cli\cli-windows-x64\bin\opencode.exe'
$sourceReport = '.\source\.cathorizon-build\20261212-111422-699f40\build-result.json'
powershell -NoProfile -File tools\build_release.ps1 -Version 0.8.0 -EngineCli $engineCli -SourceBuildReport $sourceReport -SourceBuildInputs .\analysis\release-0.8.0-engine-inputs.json -NativeDesktop .\dist\native\CatHorizon.exe -EngineDependencies "$env:LOCALAPPDATA\Programs\CatHorizon\engine\deps" -OutputDirectory .\dist\release-0.8.0-nova-embalagem
```

`build_release.ps1`, sem `-EngineCli`, chama `build_source.ps1 -Target Cli` e
compila o motor antes de empacotar. O motor histórico `0.7.0` foi compilado pelo main;
seu comando registrado foi `powershell -NoProfile -File tools/build_source.ps1
-Target Cli -Version 0.7.0`. Para reaproveitar bytes aprovados, a coordenação
informa `-EngineCli`, `-SourceBuildReport`, `-SourceBuildInputs` e
`-NativeDesktop` correspondentes e confere os hashes. Esta edição documental
não executa build. As mudanças funcionais e o HTML `0.8.0` já estão ligados ao
motor `47ca1cdb…` e manifesto `623341db…`; produto final passou 105/105, com os
limites legados e resultados de provedores discriminados na validação própria.

Essas opções de reaproveitamento exigem artefatos identificados disponíveis;
outputs históricos removidos não são uma origem de motor/host para esse comando.
A limpeza geral dos outputs `0.8.0` permanece adiada.

O runtime Bun, as bibliotecas nativas e o modelo Whisper continuam dependências
compiladas. O build dos hosts e do motor recompila o código distribuído e não
precisa do executável original do GambiarraInfinite.

O build do motor exige Bun 1.4.4 e dependências do lockfile já instaladas. Se
essa versão não estiver no cache conhecido, passe `-BunPath` com o caminho do
executável correspondente. Os hosts exigem Rust e MSVC x64. Componentes
Whisper e helpers de rede são copiados dos diretórios explicitamente
identificados; não são instalados ou conectados pelo build.

`dist/release-<identificador>/` recebe payload, instalador, arquivo de fontes,
`release.json` e `SHA256SUMS` quando todas as etapas concluem. Uma falha interrompe
o fluxo e preserva resultados anteriores para diagnóstico. Gerar esses
arquivos não declara paridade funcional com o V5; consulte os relatórios de
validação e suas limitações.
A tag `v0.7.0` e os artefatos finais já foram publicados e conferidos. A tag,
o Source ZIP e os assets da release permanecem como retrato imutável do freeze
pré-publicação. Correções documentais posteriores pertencem à branch de fontes;
as identidades dos artefatos estão em `ENTREGA.md` e nos recibos externos.
Não sobrescreva uma saída existente.
O comando acima é referência para uma reconstrução futura pela coordenação.
Capturas privadas da instalação não devem ser exportadas.

Para a `0.8.0`, o main registrou dry-run/apply/check-only aprovados em
`analysis/release-0.8.0-source-seal.json`, com 236 históricos preservados e
`planned_writes: []` no check. O coordenador usa `tools/sync_080_provenance.py` e
`tools/test_080_provenance.py`, com 16 casos de guard no recibo novo. O baseline
independente preserva o histórico publicado `070`; a prova anterior de 14 casos
não é reescrita. O modo padrão é `--dry-run`; `--apply --frozen`
ocorre somente após encerrar as edições concorrentes e identificar a revisão.
No histórico `0.7.0`, os guards passaram 22 casos em
`analysis/release-0.7.0-provenance-web-inheritance-fix.json`, incluindo os 20
anteriores. Herança MIT legada exige registro e bytes históricos exatos,
inclusive a captura compilada para os assets web; cópias recuperadas não ganham
MIT. O dry-run completo e o selo real têm recibos próprios, já concluídos pelo
main. Após compilar, somente o fluxo `--delivery-only --compiled-inputs` pode
incorporar documentos, reconferindo os inputs capturados. Preserve
os 1.517 módulos e 22 textos de origem `5.0.1` e registre
separadamente os vínculos e adaptações `5.6.0`. Os selos e manifestos anteriores
não são reescritos.

O selo final do baseline `0.6.0` é `060-stable-candidate-4`; seu motor e inputs
capturados permanecem congelados. Os parágrafos a seguir descrevem o histórico
`0.5.0`. O main mantém a migração
histórica `0.4.0` para `0.5.0`, seus guards
de versão, preservação de histórico e testes sintéticos. A ferramenta não deve
reclassificar inputs anteriores como fontes independentes nem atribuir licença
MIT a material recuperado. O selo final `050-stable-candidate-5` foi aplicado e o
`check-only` retornou `[]`, sem writes, conforme o main. O manifesto pós-build
`analysis/release-0.5.0-engine-inputs.json` já existe; o manifesto `0.4.0` mantém
seu hash histórico. Setup/payload e publicação `0.5.0` foram validados; preserve
seu manifesto compilado. A atualização de
metadados de entrega pertence à coordenação, usa
`--delivery-only --compiled-inputs` e recusa mudanças nos inputs capturados.
`--include-evidence` seleciona cada relatório público raiz `release-0.5.0-*`
já estável; o relatório da equipe e o manifesto pós-build não entram nesse selo.
O sincronizador
registra 1.517 origens de módulos e 22 de textos, conserva a referência `5.0.0`
como histórico e usa `upstreamVersion=5.0.1` naquele estado. Ele não modifica
os fontes recuperados nem o lockfile. O contrato de tipos do plugin e o lock
devem estar reconciliados em `@ai-sdk/provider@3.0.19` antes do selo. Não execute
diretamente os sincronizadores históricos `sync_020_provenance.py`,
`sync_030_provenance.py` ou `sync_040_provenance.py` para selar a versão
`0.5.0`. Reutilizá-los como bases importadas não altera seus contratos históricos.

CLI e desktop usam o mesmo perfil em `%LOCALAPPDATA%\CatHorizon`. O comando
`cathorizon` aponta ao launcher em `bin`, separado do executável gráfico.

`AGENTS.md` exige cinco agentes auxiliares em toda tarefa do projeto, com
responsabilidades distintas e revisão coordenada. O guia também descreve
validação, publicação de todos os updates e preservação dos arquivos originais.
Cada atualização entregue exige nova versão e atualização do `AGENTS.md` com
seu escopo e validação. Edições internas da mesma revisão não geram uma versão
por arquivo.

Para medir builds antigos, execute `python -B tools\clean_build_outputs.py`.
Esse helper histórico seleciona saídas por manifesto; seus defaults de
retenção não descrevem a limpeza concluída `0.7.0`. O main usou planos
próprios para remover também os outputs finais locais publicados, mantendo
os documentos arquivados e a instalação. Não amplie a seleção por padrões genéricos.

Para recompilar em outra pasta, instale as dependências com Bun 1.4.4 usando
`bun install --frozen-lockfile --ignore-scripts` em `source/`. Extraia o payload
da release estável mais recente publicada e verificada e forneça sua pasta `engine/deps` a
`-EngineDependencies`, ou use a dependência da instalação preservada. O
builder exige `source/node_modules`, removido na limpeza: 32 roots, 109427
arquivos, 2048747647 bytes lógicos e 5869 junctions, sem remover lock/patches.
O empacotador exige saída livre e recusa diretório existente. Essa
pasta já inclui Whisper; o script evita adicioná-lo novamente. Os fontes dos
hosts e do motor são recompilados; os helpers nativos e o modelo de voz
continuam sendo dependências de runtime identificadas pelos manifestos.

## Licenças e atribuição

Preserve `source/LICENSE`, avisos de direitos autorais e licenças de
dependências, incluindo `notices/OpenNexus-LICENSE` (MIT) para os conceitos,
cenas ASCII procedurais e fluxos seguros adaptados do OpenNexus na `0.2.0`. A
licença do fork público não comprova licença do binário V5, de recursos
recuperados ou de qualquer terceiro. `notices/RECOVERED-SOURCE.md` e
`notices/ASSETS.md` identificam o material cuja licença não foi comprovada.
