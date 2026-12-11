# CatHorizon 0.6.0 — validação, publicação verificada e limpeza

## Estado e escopo

`0.6.0` foi publicada e conferida stable/latest em
2026-12-11T11:02:59.933383+00:00, tag `v0.6.0`, commit
`965f798da2c1fe623b1619802c751fd3ba097dc2`, com 27 assets verificados.
O recibo canônico `dist/release-0.6.0/publication-verification.json` e sua cópia
pública nova `analysis/release-0.6.0-publication-verification.json` são idênticos
em bytes. Seu SHA-256 é
`2f1d4ac0351c08fe8f0df99a268536b17b8bdc7a1c69ce57912699f43b8fbc63`.
O motor final permanece `20261211-072633-2a65ba`, SHA-256 `aa6882c7…`;
o baseline `75d0e177…` conserva seus resultados anteriores aos patches.

Os documentos da tag, do Source ZIP e dos assets da release retratam o freeze
pré-publicação e ficam imutáveis. Estes oito textos atuais da árvore de fontes
registram publicação e limpeza posteriores, sem mudar o commit da tag, o motor,
o Source ZIP ou os assets testados. O relatório de freeze anterior continua
intacto em `analysis/release-0.6.0-stability-docs-final.json`.
O relatório posterior `analysis/release-0.6.0-stability-docs-published.json`
identifica os oito textos atuais da branch, com a publicação verificada,
os totais finais dos escopos de limpeza e a conferência local de links/hashes.

As provas primárias atuais são `analysis/release-0.6.0-stability-compiled.json`,
`analysis/release-0.6.0-stability-setup.json`,
`analysis/release-0.6.0-stability-installed.json`,
`analysis/release-0.6.0-stability-native-build.json` e
`analysis/release-0.6.0-stability-reference-preservation.json`.
A inferência Xingchi real está separada em
`analysis/release-0.6.0-stability-configured-inference.json`. O auxiliar 5 apenas
leu essas provas e finalizou os documentos autorizados; não repetiu navegador,
regressões, build, instalação, inferência ou publicação nesta etapa.

A equipe e o escopo total pertencem ao main em `analysis/release-0.6.0-team.json`.
O auxiliar 5 leu esse relatório e não o editou. A mesma equipe tem cinco sessões:

| Auxiliar | Sessão | Área atribuída pelo main |
| --- | --- | --- |
| 1 | `ses_da31068acfferfJg5SEIzBl9o3` | Provedores e proxy incorporado |
| 2 | `ses_da3104d70ffeXxE43fY7EZykax` | UI e links para `/docs/` |
| 3 | `ses_da3102fc0ffeUWDObwGa9VdugD` | Host, instalação, rede e ciclo de vida |
| 4 | `ses_da31015b4ffeI5peuiVK04yc1g` | Marketplace, catálogo/JB e QA |
| 5 | `ses_da30ff5acffezKuEZdxYklT5Z0` | Site próprio, documentos raiz e este relatório |

Os estados e resultados dos demais auxiliares são os do relatório do main;
esta tabela não declara conclusão ou revisão independente dessas áreas.

## Conteúdo e arquivos desta área

Site canônico, sem cópia HTML duplicada:

- `source/packages/v5-web/assets/docs/index.html`;
- `source/packages/v5-web/assets/docs/docs.css`;
- `source/packages/v5-web/assets/docs/docs.js`;
- `source/packages/v5-web/assets/docs/cathorizon-icon.png`;
- `source/packages/v5-web/assets/docs/favicon.png`.

Os 12 guias cobrem primeiros passos, instalação, rede/WARP, proxy/provedores,
Marketplace/APIs grátis, Auto JB/perfis, gateway, sessões/agentes, permissões,
Studio/pets/tokens, troubleshooting e referência API. Conteúdo profissional
pt-BR, marca CatHorizon, pesquisa local sem acentos, índice do capítulo,
navegação por hash, atalho `/`, menu móvel e leitura sem JavaScript.

Após revisão do main, os guias foram simplificados para uso prático, retirando
provas históricas, hashes e instruções de coordenação do site. O badge é neutro
`0.6.0`; o link de download usa `/releases/latest`, sem anunciar publicação nova.
Informações de QA ficam
neste relatório e em `docs/README.md`; quotas, credenciais, confirmação e OFF
permanecem nos guias quando ajudam a decisão do usuário.

O gato do cabeçalho é cópia exata de `assets/icon-256.png`; favicon, cópia de
`assets/icon-32.png`. Nenhuma imagem foi redesenhada, convertida ou recolorida.
A paleta usa o preset público `Padrão CatHorizon` do Studio: `#08080a`,
`#141418`, `#a78bfa`, `#f1f5f9`, sem ler preferências privadas. Tema escuro fixo
para leitura e papel claro na impressão, com ícones e recursos locais.

Não há CDN, fonte externa, serviço de busca, analytics, `eval`, script inline,
leitura de perfil ou chamada às APIs. Exemplos PowerShell são texto, não são
executados pelo site. Links externos levam às releases do próprio CatHorizon.

Manutenção e mapa de fontes: `docs/README.md` e `docs/source-map.md`. Documentos
raiz atualizados: `AGENTS.md`, `README.md`, `USO.md`, `ENTREGA.md`. As notes novas
estão em `analysis/release-0.6.0-release-notes.md`.

## Contratos conferidos no source

O mapa em `docs/source-map.md` identifica os arquivos consultados. Em particular:

- Gateway padrão `4199`, Bearer próprio, catálogo separado, health público,
  Chat Completions/Messages/Responses e 404 de modelo explícito antes de SSE.
- API do motor em origem distinta, com schemas em `/openapi.json` e autenticação
  de servidor/pareamento quando configurada; não usa a chave do gateway.
- Catálogo público de APIs/categorias/modelos sem chave do Marketplace no source
  novo do auxiliar 4, com caminho autenticado quando houver chave. Busca pública
  de JBs, refresh explícito/automático e indicação de cache sem sobrescrever
  perfis locais. Consultar o catálogo não conecta um provedor, concede Infinite
  ou dispensa as credenciais e quotas do serviço de modelo.
- As origens JB são `togg53192-cmd/jailbreaks` no GitHub e
  `https://gambiarraapi.cloud/jailbreaks` no Marketplace. `list` consulta metadados
  de commit/árvore, com cache e identidade do conteúdo, sem baixar corpos ou
  sobrescrever perfis editados. OFF e seleção são preservados. Download e
  reconhecimento da licença `NOASSERTION` não confirmada permanecem explícitos.
  Marketplace visível consulta a aba ativa de APIs/JBs a cada 60 segundos;
  GitHub revalida quando consultado após TTL de 15 minutos, sem timer em segundo
  plano. Corpos instalados não são mantidos automaticamente na última revisão remota.
- Auto JB com criação/ativação explícitas e permissões canônicas; `create` ativa
  por padrão, `activate:false` preserva seleção, `select` por modelo preserva OFF.
- Proxy incorporado novo em source, opcional, porta padrão `4198`, desativado sem
  configuração, com rotas para IDs personalizados e protocolos selecionados.
  A gestão oferece presets, probe/detecção, campos por modelo, configuração,
  importação e salvamento. O relay `4198`, o gateway `4199` e o proxy privado
  preexistente `8787` são distintos; não há promessa de transformação equivalente.
  Uma conexão importada em `8787` exige migração explícita do upstream e suas
  credenciais. Probe não é inferência; habilitar a rota respeita OFF anterior.
- Rota WARP/Tor, rotação por assinatura IP-wide, teto 30/h, cooldown 45 s,
  singleflight por processo, sem prometer quota remota ilimitada.
- Analytics com cache de 15 s e distinção entre total de sessão/perfil e último
  passo. Presets de acesso preservam recusas e regras existentes.

Essas leituras sustentam a descrição do contrato; não substituem teste de runtime.

## Integração e empacotamento

O main implementou `source/packages/cli/src/services/web-ui.ts`: `/docs`,
`/docs/` e `/docs/index.html` entregam o índice; recurso ausente retorna 404;
HEAD entrega cabeçalhos sem corpo; arquivos docs revalidam com `no-cache`.
O HTML usa CSP `self`, JS/CSS externos e recursos absolutos `/docs/`.

O auxiliar 5 não altera handler, ferramentas, inventários, versões, UI ou assets
capturados. As identidades finais locais são:

| Artefato | Bytes | SHA-256 |
| --- | ---: | --- |
| Motor `20261211-072633-2a65ba` | 309.555.712 | `aa6882c798b3693fde9da3bfe36fa605ec478296a20d714412a49e9cc724e51b` |
| Host `CatHorizon.exe` | 2.111.488 | `8f1a2c6a9d2f124ab01241765159b50bf1ff981ec786c461df64d09c092b4977` |
| `analysis/release-0.6.0-engine-inputs.json` | 889.765 | `8a80704dae5152fab6ee4654e4a28b296fc5f0a0df692dd18397fb95237ba9b8` |
| `CatHorizon-Payload.zip` | 352.965.626 | `709d945cf5e0b3a257b6dee323e05001bacddb8c878de14509dfcff57fb9c316` |
| `CatHorizon-Setup.exe` | 354.768.384 | `9a0b8869a4aab73a627d09d59c812544c5c2b3aa9ad13f0575c76086eea4b227` |

Selo `060-stable-candidate-4`, aplicação concluída e `check-only []`; 1.517
origens de módulos, 22 textos, dois inputs de dependência e lock preservados.
O manifesto vincula 1.822 fontes e 2.976 recursos web ao motor final. O primeiro
planejamento recusou corretamente uma alteração concorrente de verificador;
a tentativa não foi convertida em sucesso. Os artefatos finais publicados
estão em `dist/release-0.6.0/`. O caminho de geração
`dist/release-0.6.0-stability-candidate-4/` dos recibos anteriores foi removido
pela limpeza base, com documentos/manifestos arquivados; não é destino atual.

O main corrigiu a exportação de `docs/`, incluindo política de exclusão de
perfis, integrações, segredos, executáveis e saídas geradas. O relatório
`analysis/release-0.6.0-stability-export-fix.json` registra 7 testes Docs e
18 de entrega, todos aprovados. A revisão somente leitura do ZIP candidato em
`analysis/release-0.6.0-stability-package-review.json` confirmou os dois guias
em bytes exatos, cinco assets Docs e 12 inputs selecionados sem divergência.
É uma revisão delimitada, sem repetir a verificação completa. Esse Source ZIP
candidato era anterior ao fechamento documental. O ZIP final depois publicado
contém 12.995 arquivos; o snapshot de 12.994 arquivos corresponde ao seu
inventário, exceto o relatório próprio de preparação. Foram conferidos
1.822 fontes e 2.976 assets vinculados ao motor. Setup/payload conservaram os
bytes validados. O hash do Source ZIP fica em `release.json` e `SHA256SUMS`
externos, nunca nos documentos que compõem o próprio ZIP.

A mesma revisão registra um achado P3 não bloqueante de atribuição: os registros
HTML/CSS/JS Docs permanecem `NOASSERTION`, sem origem independente ou
`licenseFile` explícitos. A integridade e o vínculo dos bytes passaram; a
declaração de procedência continua conservadora. Não se reclassificou licença,
editou inventário ou recompilou o produto para tratar essa nota. Uma eventual
mudança de procedência exige atualização própria posterior.

Os cinco assets Docs atuais já pertencem ao motor final, com hashes conferidos
no compilado e na WebView2 instalada. O aviso anterior de HTML fora do build
referia-se ao baseline `75d0e177…`; não é pendência do motor `aa6882c7…`.

## Provas finais locais

| Evidência primária | Resultado | Escopo e limite |
| --- | --- | --- |
| `analysis/release-0.6.0-stability-compiled.json` | Produto 31/31, sessões 15/15, gateway 56+54 | Mesmo motor final; relay com envelopes/autenticação/SSE por fixtures locais; 4.950 tokens em sessões e cache normal. GitHub remoto com 70 perfis no commit `06bb71360bab77294a08be44ee22106e32bedd1f`, Marketplace com 63 JBs/48 APIs, sem chave Marketplace; não demonstra inferência remota |
| `analysis/release-0.6.0-stability-setup.json` | 13/13 | WebView2 real do setup exato, marca/versão/IPC/defaults; essa prova não clica Instalar |
| `analysis/release-0.6.0-stability-installed.json` | Instalação e reinstalação 100%/39 arquivos cada; WebView2 instalada 15/15 | Após cada instalação: 18 configurações, dois arquivos DB/WAL e uma origem JSONC intactos; manifesto aprovado do ZIP é a autoridade. App parado nos oito checkpoints, zero processos encerrados pelo guard. UI compara preferências/sessões lógicas após abertura normal |
| `analysis/release-0.6.0-stability-native-build.json` | 10 bridge, 8 Rust unitários, 20 integração, self-test `0.6.0+local`; instalador Rust 13/13 | Host final e regressões de preferências, destino aberto e rollback; build/unitários não provam WARP MSI/UAC real |
| `analysis/release-0.6.0-stability-installed-visual-review.json` | Cinco capturas, zero blocker/major no escopo | Frajola e cachorro reconhecíveis; o recibo mede dois canvases 60×55. Acesso, Auto JB, uso e Docs legíveis. Permanece junção menor de palavras nos trechos da busca; não é revisão de todas as telas |
| `analysis/release-0.6.0-stability-configured-inference.json` | 23/23, um prompt/um HTTP 200, 4,01 s | `xingchi/gpt-6.1-sol` pelo endpoint configurado no motor final, Responses SSE, sem retry/fallback/ferramentas. Não atesta o modelo físico atrás do proxy nem valida OVH |
| `analysis/release-0.6.0-stability-acceptance.json` | Aceite local para embalagem final/publicação autorizada | Válido para as identidades e escopos registrados; Source ZIP final e recibo remoto exigem conferência própria |

## Publicação e cópia Desktop verificadas

O recibo `analysis/release-0.6.0-publication-verification.json` registra
`success:true`, `stable:true`, `latest:true`, `draft:false` e 27 assets com
tamanhos/digests remotos conferidos. `release.json` e `SHA256SUMS` foram também
baixados e comparados byte a byte. A cópia Desktop teve 27/27 assets re-hasheados
independentemente; seu recibo coincide com o da release. A conferência local
desta etapa comparou somente os recibos já fornecidos, sem nova chamada de rede.
URL publicada: `https://github.com/Drakksz/CatHorizon/releases/tag/v0.6.0`.

A primeira tentativa falhou em `ValueError: Expected release unavailable`
após push/tag e criação do draft, com zero uploads. A retomada reutilizou
o mesmo plano, commit, hashes e draft `478045323`, sem clobber ou alteração
do helper; a falha permanece como falha e sua causa não foi estabelecida.
Evidência: `analysis/release-0.6.0-stability-publication-recovery.json`.

O asset público de notas da release veio de
`analysis/release-0.6.0-publication-notes.md`. Os documentos arquivados com
o produto, inclusive os que indicavam publicação pendente, conservam o estado
verdadeiro do freeze anterior. Os textos atuais da branch acrescentam o recibo
posterior sem regenerar aqueles arquivos ou prometer que os bytes publicados
mudaram. Os hashes do Source ZIP e dos assets ficam nos manifestos externos.

Os 15 checks da UI instalada são onze regressões e quatro verificações Docs,
sem somar novamente o baseline de 11. A dupla foi desenhada; preferências e
sessões ficaram preservadas. O cleanup enviou `WM_CLOSE` e precisou encerrar
forçadamente o Job privado, com root exit 1. Dois avisos assíncronos
`TargetClosedError` apareceram após fechar; os arrays de erros de página,
console e HTTP durante os checks ficaram vazios. A saída não é descrita como
natural ou graceful. Capturas do perfil instalado continuam privadas.

## Inferência remota e falhas preservadas

OVH `ovhcloud/gpt-oss-20b` recebeu uma requisição e devolveu HTTP 429,
`rate_limited`, com `Retry-After` de 1776533 s. TLS, WarpProxy e MASQUE foram
observados, mas não houve resposta de modelo aprovada, fallback, rotação ou
nova tentativa OVH. A recusa permanece falha em
`analysis/release-0.6.0-stability-compiled.json`; não prova funcionamento de
provedor gratuito nem renovação de quota.

A prova separada de `xingchi/gpt-6.1-sol` passou 23/23 em 4,01 s: um prompt,
uma requisição HTTP 200 Responses SSE, cabeçalhos canônicos e reasoning
preservados, modelo final solicitado e texto do transporte igual ao da sessão,
sem retry, fallback ou ferramenta. JSONC original sob lock somente leitura
manteve seu hash; perfil e DB descartáveis foram removidos. Não usou o produto
instalado nem alterou seu perfil. A identidade física do modelo atrás do
endpoint/proxy não recebeu atestado independente. A falha preliminar de plugin
do helper, com zero prompts, mantém seu recibo como falha; a correção foi apenas
no helper privado. Foram dois starts de QA e um único prompt no conjunto,
sem somar as tentativas como inferências bem-sucedidas.

## Histórico de fonte e baseline anterior ao motor final

| Evidência | Resultado | Escopo e limite |
| --- | --- | --- |
| `analysis/release-0.6.0-web-ui-source-tests.json` | 4/4, 115 `expect`, Bun 1.4.4, zero falhas | Handler HTTP com assets injetados e perfil descartável; índice/HEAD/404/cache/CSP, provider-proxy na API e regressões; não motor compilado ou conteúdo final |
| `analysis/release-0.6.0-provenance-tests-final.json` | 12/12, zero falhas/erros | Árvores/arquivos sintéticos; procedência final das ferramentas, sem produto, modelo, build ou instalação |
| `analysis/release-0.6.0-catalog-fixture-tests-final.json` | 42 testes, 373 `expect`, zero falhas | Fixtures isoladas para APIs/JBs/Auto JB; sem produto, modelo ou provedor externo |
| `analysis/release-0.6.0-catalog-live.json` | 9 pedidos HTTP 200; metadados de 68 perfis GitHub, 48 APIs/3 categorias/118 modelos e 63 JBs Marketplace observados | Leitura remota limitada via source, sem credenciais, corpos JB, instalação ou inferência; contagens não garantem disponibilidade atual |
| `analysis/release-0.6.0-stability-catalogs.json` | 8 correções de fonte; 54 testes/427 `expect`; 6 arquivos alvo/2.992 alcançados, zero erros nos alvos | Fixtures e typecheck focados; o estado compilado pendente desse recibo é histórico. A prova final posterior está em `stability-compiled.json` |
| `analysis/release-0.6.0-stability-providers.json` | 5 correções de fonte; 65 testes/437 asserções; alvos próprios sem diagnósticos | O exit 1 e os três diagnósticos STT desse recibo são históricos. `analysis/release-0.6.0-stability-stt.json` registra 8 testes aprovados e o grafo server de 1.209 arquivos, cinco alvos, zero diagnósticos; nenhum desses checks é global |
| `analysis/release-0.6.0-stability-baseline.json` | UI instalada 11/11 e E2E compilado 31/31 | Motor `75d0e177…` anterior aos patches; Docs, relay dos três protocolos com fixture local, catálogos reais de metadados e pesquisa/móvel. Não aprova fontes posteriores |
| `analysis/release-0.6.0-stability-coordinator-source.json` | Exportação inicial 1/1, entrega 18/18, Studio focado sem diagnósticos | Etapa anterior à política de exportação 7+18 e à revisão real do ZIP candidato, preservada sem reetiquetar |
| `analysis/release-0.6.0-reference-preservation.json` | Histórico 18/19, exit 1, `success:false` | Resultado anterior. O recibo atual `stability-reference-preservation.json` registra 17/19 |
| `analysis/release-0.6.0-native-build.json` | Host `0.6.0+local`, 8 unitários, 20 integração, 8 bridge e self-test PASS | Build serial de host Windows x64; `engine_started:false`, `profile_modified:false`; não é motor, instalação ou prova de GUI WARP |
| `analysis/release-0.6.0-installer-source-tests.json` | Biblioteca fonte 10/10, zero falhas | ZIPs e diretórios descartáveis, sem instalar; tentativa default anterior exit 101 por `Payload real ausente` preservada como falha antes dos testes |
| `analysis/release-0.6.0-warp-gui-real-candidate-1.json` | `passed_preexisting_reuse_only`, 3 assinaturas verificadas | GUI WARP preexistente reutilizada; preferências preservadas; fechamento/reabertura de GUI alheia não exercitado; não prova conectividade, IP novo ou host compilado |

Provas privadas do baseline `75d0e177…` anteriormente conferidas em
`%LOCALAPPDATA%/Temp/opencode/`, sem exportar capturas ou conteúdo de perfil:

| Relatório privado | Resultado | Identidade e limite |
| --- | --- | --- |
| `cathorizon-060-install-real-91841cf148744759bfc64a705c5808e8/result.json` | Instalação e reinstalação 100%/39 arquivos cada | Setup `d18e54c3…`, payload `b46397ff…`; configurações e DB/WAL preservados antes da abertura; sem inferência; SHA-256 do relatório `3e92801e088a194c1634f0dba77e48fa24c8c61a9e4f276050754cb2f81d1f2b` |
| `cathorizon-060-session-runtime-candidate-3-5901e7b0597d443ba58018e163cbc184/result.json` | 15/15 | Motor `75d0e177…`, manifesto `4ca13720…`; fixture SSE local; SHA-256 `699c2661036afc851d76906d1f4ff97ccfde4f2d7e3e837afceaab63e871b1d9` |
| `cathorizon-060-installer-ui-candidate-3-6131d63e42b349c9a9b5263cbb428136/report.json` | 13/13 | Setup `d18e54c3…`; UI sem clicar em instalar nessa prova; SHA-256 `dc213a03058a4988213bef47f2b86ab44cd48ac1dc38f9b7753b7eb0db42e342` |
| `cathorizon-060-stability-installed-baseline-cb1b10119b3c4c7da31adca0989a7093/runner-result.json` | 11/11, `passed_read_only_ui` | Mesmo motor/host/manifesto, perfil e sessões preservados; `model_called:false`; SHA-256 `d9ef9efce2f935f6ccddc089f5f9baf6557f1c874b82a89d633c94e1aa470bf8` |
| `cathorizon-060-product-baseline2-1c17d00be08041899dd2197539bd441a/result.json` | 31/31, `passed_compiled_product_contracts` | Mesmo motor/manifesto, relay por fixture e catálogos remotos somente metadados; sem perfil pessoal, corpo JB ou inferência remota; SHA-256 `5f8fcdd8b68d09b305025415b6324c33a1143fd81db0c6d44d47cc6ea1ff0496` |

`analysis/release-0.6.0-package-validation.json`,
`analysis/release-0.6.0-session-runtime.json` e
`analysis/release-0.6.0-installer-ui-smoke.json` identificam o motor `6dc27582…`
e o setup `62510308…` anteriores. Continuam históricos, sem atualização de
hashes ou transferência de resultados ao motor atual. A tentativa privada
`cathorizon-060-session-runtime-final-5a4bb2467e494265b867335f878b2db2/result.json`
permanece falha 14/15; o nome `final` não a torna aprovada. A candidate-3 de
15/15 da tabela é o baseline anterior; a prova final do novo motor tem recibo
próprio em `stability-compiled.json`, sem somar rodadas.

O host anterior `040da460…` tinha 2.110.464 bytes,
SHA-256 `040da460ef03a5a9307256b445ad92232f36ec0ab8dc86513851d046464cb21b`.
É evidência histórica do main, somente lida por este auxiliar. As provas antigas de host
e produto `0.5.0` conservam seus próprios bytes e resultados.

Na rodada histórica 18/19, o executável externo tinha SHA-256
`fd5505404a3cd86318c6baecb0c94d008c8bcd24b2f5358e93cfae830bb5c7d7`,
187.947.462 bytes. A nova conferência registra 17/19 e exit 1, sem ausentes ou
adicionados: `GambiarraInfinite/GambiarraInfinite.exe` agora tem 172.201.371 bytes,
SHA-256 `f05ebb78cf536b0e09bbe0823c38cf67ff42fa985beabec46d7bcbd22f9930c5`;
`GambiarraInfinite/gambiarra.cmd`, 1.112 bytes, SHA-256
`b3e6172d389a626093212fe194ffe7de2264a47c404a2a9d6c2399798a5cf77c`.
Evidência: `analysis/release-0.6.0-stability-reference-preservation.json`.
Não houve execução, restauração, alteração dos originais ou reescrita de manifesto
nessa conferência. Os dados não estabelecem a causa das substituições externas.
Não há PASS global de preservação; 18/19 não é o resultado atual.

## Prova estática anterior do site e fechamento documental atual

Na etapa anterior foi executado `node --check source/packages/v5-web/assets/docs/docs.js`,
saída 0. A checagem anterior de links e navegador usou Playwright Python 3.13 já instalado,
servidor estático temporário loopback e contexto Chromium isolado, sem produto.
O servidor de prévia reproduz CSP `self` e o mapeamento das duas URLs; esse
resultado não substitui o handler real do main.

A primeira tentativa do harness verificou dez condições e falhou na leitura
imediata de uma transição de hash. O harness foi corrigido para aguardar o
capítulo visível. A segunda verificou 42 condições sem falhas de produto e parou
num `wait_for_function` com texto bloqueado pela CSP. A espera passou a usar
função explícita; CSP não foi relaxada. A rodada seguinte passou 49/49 sobre o
site anterior ao ajuste de tema e conteúdo. Tentativas anteriores não são
somadas como novas condições únicas.

A rodada estática anterior de estabilidade passou **63/63 condições**: as 56 condições existentes
e sete verificações novas de badge neutro, relay/migração, OFF explícito,
origens JB, preservação de metadados/corpos, frequência de consulta e licença.
Há **34 alvos declarados**,
sendo 32 locais e dois links para a mesma URL `/releases/latest`, zero alvos
quebrados, erros inesperados ou pedidos externos. Nove links/imagens locais
dos oito documentos Markdown também tiveram seus alvos conferidos sem falha.
Inclui 12 capítulos,
âncoras/recursos existentes, pesquisa sem acentos e consulta tratada como texto,
deep link, voltar do navegador, Escape e atalho `/`, layout de 390 px sem
overflow do documento, menu móvel, leitura sem JavaScript e CSP `self`.
Logo visível e favicon foram comparados byte a byte aos ícones oficiais; o
tema permanece na paleta do programa mesmo com preferência clara do navegador.

Execução isolada:

```powershell
py -3.13 -B "$env:LOCALAPPDATA/Temp/opencode/cathorizon-060-stability-docs-qa.py"
```

Relatório sanitizado dessa etapa: `analysis/release-0.6.0-stability-docs.json`.
O JSON anterior `analysis/release-0.6.0-docs-source-tests.json` mantém seus bytes
e os 56/56 do HTML anterior `4c3a8f6f…`; não é a identidade deste freeze.
Relatório local completo: `%LOCALAPPDATA%/Temp/opencode/cathorizon-060-stability-docs-2b6b34ec81ff/report-final.json`.
SHA-256 observado do relatório:
`ff35595d331f572cc2121b5b308ff0ce22b2b597f2479c94e53ef50d6cc44e18`.
Capturas locais: `desktop-cathorizon.png`, `gateway-cathorizon.png`,
`mobile-cathorizon.png`, `mobile-api.png`, `providers-stability.png` e
`catalogs-stability.png`, na mesma pasta. Capturas de desktop, provedores,
catálogos e móvel foram lidas e revisadas por este auxiliar, com gato oficial,
texto legível e navegação visível. Nenhuma sessão do app ou perfil pessoal foi usada.

Na etapa anterior, o main informou revisão no navegador real: 12 artigos, zero âncoras quebradas,
logo oficial e paleta alinhados. Captura de referência informada:
`ab7679fe-9318-4e20-92f1-06dfa458d049`. Essa captura anterior não valida o HTML atual.
O auxiliar 5 não controla a aba compartilhada; todos os seus ensaios usam
Chromium isolado. Essa revisão não é declaração de motor instalado aprovado.

### Identidade dos recursos observados

| Recurso sob `source/packages/v5-web/assets/docs/` | SHA-256 |
| --- | --- |
| `index.html` | `a082938dce2a2c6942ac508b8b09f82cd318b5742bb033c259675c3f648de5e4` |
| `docs.css` | `bbd6c644240ffc233cfb0e3de92fc35553cc61c0f8d442bd304b704888ddb34f` |
| `docs.js` | `daa501025d11fefcec9fa2ed5b56c6d8a7ebd858b7fe24bd6beba1839db0a022` |
| `cathorizon-icon.png` | `ea6d2292e45d3564aec036eabe684a63dc91805b1ff9fb6cde2c768a6e4f9d43` |
| `favicon.png` | `edbeb6f03308cb1f6eaf703ff5a2da4126eb9cb2a812341ed7774221dff1cf91` |

Os cinco hashes acima pertencem também ao motor final. Os assets permaneceram
intactos neste fechamento; não houve reexecução de navegador ou regressões.
Os hashes dos oito documentos do freeze pré-publicação, incluindo a versão
anterior deste MD, ficam em `analysis/release-0.6.0-stability-docs-final.json`.
Esse JSON conserva seus bytes; os documentos atuais diferem por acrescentarem
os recibos posteriores. `analysis/release-0.6.0-stability-docs-published.json`
registra os oito hashes atuais e a checagem local de links, sem autorreferência
ou alteração das provas anteriores. Este fechamento não declara commit/push
dos documentos posteriores nem substitui arquivos da distribuição publicada.

## Correções principais e resultados de fonte

- Provedores/gateway: cinco correções de encerramento SSE, listeners concorrentes,
  OFF/ON, protocolos herdados e preservação de configuração ilegível; 65 testes/437
  asserções. O follow-up STT corrigiu os tipos de callbacks e o armazenamento dos
  bytes WAV, com 8 testes e grafo server de 1.209 arquivos sem erros, sem transcrição real.
- UI: nove correções em cabeçalhos de descoberta, troca de chaves por preset,
  exibição do estado falho de proxy, filtros durante refresh, acesso público sem
  status de chave, nomes de serviços externos, links `/docs/`, credencial Marketplace
  e preservação de controles ao removê-la. Suítes separadas: regressão 56,
  estabilidade 15, companion 22 e links 28, sem somá-las como testes únicos novos.
- Catálogos: oito correções de identidade de perfis, Markdown editado/vazio,
  parser de catálogo, backoff, 304 sem validação, corpos em busca autenticada e
  paginação; 54 testes/427 `expect`. Downloads continuam explícitos e a atualização
  de metadados não sobrescreve cópias instaladas, OFF ou bindings.
- Native: reconfirmação da GUI WARP após conectar, URLs Docs resolvidas contra a
  origem e reinstalação preservando configurações de rede; 127 checks offline
  nos escopos registrados. Host e instalador finais têm provas próprias acima;
  os mocks não demonstram abertura real de GUI ausente nem MSI/UAC novo.
- Exportação/QA: seleção pública de `docs/` com 7+18 testes; validadores corrigem
  aceite de catálogos stale, identidade sob lock, árvore de processos, cleanup,
  preservação de perfis e verificação de modelo/envelope/autenticação, com 7
  contraexemplos aprovados. Os recibos falhos anteriores permanecem históricos.
- Publicador: dois achados de origem e recibos de retomada corrigidos, 22 testes
  offline aprovados; isso não prova push, upload ou publicação. Wrapper de instalação
  corrigido com 15 mocks; a execução final real está em `stability-installed.json`.

Referências: `analysis/release-0.6.0-stability-{providers,stt,ui,catalogs,native,export-fix,validator-fixes,publisher,install-wrapper}.json`.
As contagens mantêm o escopo de cada relatório e não somam reproduções ou reruns.

## Baseline 0.5.0 preservado

`analysis/build-output-history/dist/release-0.5.0/publication-verification.json` registra publicação stable/latest
confirmada em 2026-12-10, commit `0072ef9d7798d17e3a2aa468039b3462b1d41f65`,
23 assets conferidos e `release.json`/`SHA256SUMS` comparados byte a byte.
`runtimeParityVerified:false` permanece. Relatórios, manifestos, preimages,
falhas e documentos selados `0.5.0` não são editados nesta rodada. Os binários
locais antigos foram removidos pela limpeza autorizada; não se afirma que
`dist/release-0.5.0/` ou `dist/release-0.4.0/` ainda existam. O snapshot `github/`
conserva provas `0.5.0`. `analysis/release-0.6.0-cleanup-executed.json` registra
24.381.639.122 bytes lógicos removidos naquela execução, sem equivaler a espaço
físico liberado. Esta área não executou limpeza.

## Histórico do plano seletivo de limpeza

Por pedido do main, o auxiliar 5 inventariou somente a cópia Desktop `0.5.0` e
raízes `cathorizon-*` em `%LOCALAPPDATA%/Temp/opencode/`, com descida limitada a
diretórios de artefatos identificados. Não percorreu todos os discos nem abriu
perfis, segredos ou recovery. Foram identificados cinco arquivos binários:
1.766.766.213 bytes lógicos, aproximadamente 1,645 GiB, sem exclusão naquela
rodada de leitura. O resultado posterior do main está no recibo de limpeza base abaixo.
Setup/payload Desktop conferem com os hashes de seu `release.json`; três cópias
de setup QA também têm SHA-256 registrado. O Source ZIP Desktop foi retido por
conter fontes; 22 arquivos de fonte/evidência Desktop ficaram fora dos candidatos.
Nenhuma raiz de QA inteira é candidata. A lista sanitizada está no relatório
`analysis/release-0.6.0-stability-docs.json`; caminhos locais completos ficam no
plano privado `%LOCALAPPDATA%/Temp/opencode/cathorizon-060-stability-docs-cleanup-plan.private.json`.
O main reconferiu as identidades e executou a seleção autorizada depois da
publicação verificada. O plano inicial não é o recibo de execução nem o total
da limpeza base; ambos conservam seus escopos. Fontes, originais, perfis,
evidências e pacote/build final permaneceram preservados.

Os resultados históricos 76/535 de fonte, UI 56/56, runtime 15/15, instalação e
reinstalação 39 arquivos cada, UI instalada 11/11, inferência GPT-OSS 6/6 e rotação
10/10 pertencem à `0.5.0`. Não são evidência `0.6.0`.

## Limpeza identificada concluída

`analysis/release-0.6.0-stability-cleanup.json` registra a execução autorizada
após publicação: 9.956.850.947 bytes lógicos (9,957 GB; 9,273 GiB), divididos
em seis cópias binárias, 2.121.534.597 bytes, e cinco diretórios de builds/caches,
7.835.316.350 bytes. O recibo vincula a publicação pelo hash do recibo remoto.
Foram mantidos o build `20261211-072633-2a65ba`, `dist/release-0.6.0/`, a
instalação e os perfis, fontes, originais e evidências únicas. Arquivos pequenos
históricos foram arquivados, sem apagar relatórios ou capturas privadas.

A seleção adicional nos 20 backups ocultos `.cathorizon-backup-*` da instalação
foi concluída pelo auxiliar 3: 440/440 binários com hash exato pelo manifesto
removidos, 10.909.239.116 bytes lógicos, sem candidatos ignorados. Recibo:
`analysis/release-0.6.0-stability-install-backup-cleanup.json`, SHA-256
`660e441c3818ba2074d4fec398f0817f660681900fe4f1e7f8ccebea9e4e89ae`.
As 20 pastas, 331 arquivos listados fora da seleção e todos os não listados
foram preservados, incluindo pessoais, alterados, documentos e manifestos;
o recibo confirma motor `aa6882c7…` e host `8f1a2c6a…` instalados intactos.

O main agregou as duas execuções em
`analysis/release-0.6.0-stability-cleanup-total.json`, com recibos, hashes e
escopos explicitamente disjuntos: 9.956.850.947 + 10.909.239.116 =
**20.866.090.063 bytes lógicos (20,866 GB; 19,433 GiB)**. Esse total se refere
a essas duas execuções, sem somar a limpeza histórica de 24.381.639.122 bytes
nem o plano inicial de cinco arquivos. O build final, a distribuição canônica,
a instalação, perfis, fontes, originais e evidências únicas foram preservados.
Não houve varredura de todos os discos nem medida de alocação física liberada;
o comprimento lógico removido não comprova que todo o PC esteja limpo.

## Limites preservados

A prova WARP `passed_preexisting_reuse_only` reutilizou GUI existente, sem
fechamento/reabertura ou conexão/rotação solicitadas pelo ensaio. Não aprova
abertura real quando ausente nem uma instalação MSI/UAC nova. Permanecem as
notas P3 de atribuição conservadora, junção de palavras Docs, sufixo truncado
de uso e avisos após cleanup forçado, com escopos nos recibos. Não se declara
typecheck global, paridade integral, eficácia universal de JB, disponibilidade
universal, renovação de quota, transcrição Whisper ou antivírus. O sucesso
Xingchi não transforma OVH 429 em PASS nem aprova todo provedor gratuito.
