# CatHorizon 0.6.0 — publicada stable/latest

`0.6.0` foi publicada stable/latest como `v0.6.0`, commit
`965f798da2c1fe623b1619802c751fd3ba097dc2`, com 27 assets conferidos em
2026-12-11T11:02:59.933383+00:00. Recibo público:
`analysis/release-0.6.0-publication-verification.json`, idêntico ao canônico em
`dist/release-0.6.0/publication-verification.json`. O aceite local anterior
continua em `analysis/release-0.6.0-stability-acceptance.json`.
Motor final `20261211-072633-2a65ba`, SHA-256
`aa6882c798b3693fde9da3bfe36fa605ec478296a20d714412a49e9cc724e51b`,
selo `060-stable-candidate-4`, com `check-only []`. Release publicada:
`https://github.com/Drakksz/CatHorizon/releases/tag/v0.6.0`.

## Documentação própria

O CatHorizon passa a ter um site estático próprio em `/docs/`, com navegação por
capítulos e pesquisa local em português. Os guias cobrem instalação, rede/WARP,
proxy e provedores, Marketplace/APIs grátis, Auto JB/perfis, gateway, sessões e
agentes, acesso, Studio/pets/tokens, diagnóstico e referência da API.

O site funciona sem serviços externos de busca ou CDN, sem ler seu perfil ou
executar exemplos. A leitura continua disponível com JavaScript desativado.
Arquivos canônicos: `source/packages/v5-web/assets/docs/`; manutenção em `docs/`.
O cabeçalho e favicon usam o gato oficial existente. A paleta acompanha o tema
Padrão CatHorizon, com fundo escuro e acentos violeta. Os guias concentram-se no
uso: proxy próprio, consulta pública de APIs e atualização dos catálogos de JB,
preservando as escolhas OFF e os limites de cada serviço. O badge mostra apenas
`0.6.0`; o download usa `/releases/latest`, sem anunciar publicação da nova versão.

As origens de JB são `togg53192-cmd/jailbreaks` no GitHub e
`https://gambiarraapi.cloud/jailbreaks` no Marketplace. O refresh consulta
metadados, com origem e cache identificados; não baixa corpos automaticamente,
não sobrescreve edições locais e não muda OFF ou a seleção ativa. Download de
corpos GitHub e aceite de licença não confirmada continuam explícitos.
`NOASSERTION` permanece não confirmado. Marketplace aberto e visível consulta
a listagem ativa a cada 60 segundos. GitHub revalida ao consultar a biblioteca
depois do TTL de 15 minutos, sem timer em segundo plano. Corpos instalados
conservam sua cópia local; não são mantidos automaticamente na última revisão remota.

O proxy opcional `4198` é um relay para Responses, Chat Completions e Gemini
configurados. Não promete transformação equivalente ao proxy privado `8787`.
Conexões importadas continuam exigindo revisão e migração explícitas para outro
upstream. O gateway `4199` conserva chave e catálogo separados. O catálogo
público de APIs dispensa chave do Marketplace, mas cada provedor pode exigir
conta, credencial e quota próprias; uma listagem não comprova inferência ou Infinite.

## Correções de estabilidade

- Provedores/gateway: cancelamento de SSE e encerramento dos sockets próprios;
  starts concorrentes sem listeners órfãos; OFF/ON serializados; preservação
  dos protocolos herdados por modelo e dos arquivos cuja leitura falhou.
- UI: descoberta mantém cabeçalhos importados; trocar preset limpa chaves do
  anterior; erro do proxy mostra seu estado real; filtros recentes substituem
  consultas antigas; falha no status de chave não bloqueia o catálogo público.
  Nomes de serviços externos, links `/docs/`, credencial Marketplace e controles
  de refresh após removê-la também foram corrigidos.
- Catálogos: JSON corrompido não promove seu Markdown a outro perfil; identidade
  segue o arquivo; edições recentes/vazias são respeitadas; páginas e paginação
  inválidas são recusadas; backoff/304 não simulam revalidação; buscas
  autenticadas conservam somente metadados no cache.
- Native: estado da GUI WARP é reconfirmado após conectar; URLs relativas Docs
  são resolvidas contra a origem; reinstalação preserva preferências de rede,
  inclusive OFF e Tor, e só cria defaults quando o arquivo está ausente.
- STT/Studio: tipagem de callbacks e armazenamento próprio dos bytes WAV, sem
  mudar MIME/nome ou algoritmo de áudio; rotas OPTIONS preservam tipos literais.
  Não é prova de transcrição Whisper.
- Entrega/QA: exportação inclui guias públicos `docs/` e exclui dados privados
  e gerados; validadores conferem catálogos frescos, identidade sob lock,
  preservação, processos próprios, modelo final e envelopes dos três protocolos.
  Publicador valida origem e recibos de retomada; wrapper verifica preservação
  após cada instalação e mantém relatório em falhas.

## Resultados finais locais

Motor exato: produto 31/31, sessões 15/15 e gateway 56+54, com fixtures locais
e leitura real de metadados GitHub/Marketplace. A consulta final observou
70 perfis GitHub no commit `06bb71360bab77294a08be44ee22106e32bedd1f`,
63 JBs e 48 APIs; essas contagens não garantem disponibilidade futura.
Host: 10 bridge, 8 unitários Rust, 20 integração e self-test `0.6.0+local`.
Instalador Rust: 13/13; setup WebView2: 13/13.

Instalação e reinstalação reais concluíram em 100%, com 39 arquivos por fase.
Após cada uma, 18 configurações, dois arquivos DB/WAL e uma origem JSONC
permaneceram intactos. WebView2 instalada: 15/15, onze regressões e quatro
checks Docs, preservando perfil e sessões. Gato frajola/cachorro desenhados em
dois canvases de 60×55. Cinco capturas privadas receberam revisão sem
blocker/major no escopo; a junção menor de palavras da busca Docs permanece.
O cleanup exigiu encerrar o Job próprio após `WM_CLOSE`, root exit 1, com dois
avisos `TargetClosedError` após o fechamento. Não houve erro de página/console/HTTP
durante os checks; não se declara saída natural.

Fonte: provedores/gateway 65 testes/437 asserções; catálogos 54/427; STT 8 PASS
e grafo server de 1.209 arquivos sem diagnósticos; UI em suítes separadas
56, 15, 22 e links 28; exportação 7+18; publicador 22 offline. A prova estática
Docs 63/63 e os 15 mocks do wrapper mantêm seus escopos anteriores. Não foram
reexecutados neste fechamento nem somados como novos testes únicos.

Xingchi `xingchi/gpt-6.1-sol` passou 23/23 no motor final em 4,01 s: um prompt,
um HTTP 200 Responses SSE, cabeçalhos/reasoning preservados, modelo final correto
e texto do transporte igual ao da sessão, sem retry/fallback/ferramenta.
JSONC somente leitura preservado; perfil/DB temporários removidos. A falha
preliminar de plugin do helper ocorreu com zero prompts e foi mantida.
Não há atestado independente do modelo físico atrás do endpoint/proxy.

A revisão real do ZIP candidato confirmou os guias `docs/README.md` e
`docs/source-map.md` em bytes exatos. O Source ZIP final foi publicado com 12.995
arquivos e o snapshot de 12.994 arquivos corresponde ao seu inventário, exceto
o relatório de preparação próprio. Setup/payload publicados mantêm os bytes
validados; suas identidades e a do Source ZIP ficam em `release.json` e
`SHA256SUMS` externos, sem autorreferência nestas notas.

A tag, o Source ZIP e os assets da release são retratos imutáveis do freeze
pré-publicação, registrado em `analysis/release-0.6.0-stability-docs-final.json`.
Este texto atual da branch acrescenta o recibo remoto e a limpeza posterior;
não substitui os documentos arquivados. O asset público de notas foi preparado
separadamente em `analysis/release-0.6.0-publication-notes.md`.

A primeira publicação falhou em `ValueError: Expected release unavailable`
depois de criar o draft e antes de uploads. A retomada reutilizou plano,
commit/hashes e draft `478045323`, sem sobrescrita. O recibo final confirma
stable/latest, 27 assets e `release.json`/`SHA256SUMS` baixados byte a byte iguais.
Desktop passou 27/27 re-hashes e tem recibo idêntico. A falha não foi apagada:
`analysis/release-0.6.0-stability-publication-recovery.json`.

A limpeza pós-publicação foi concluída em dois escopos disjuntos. A base
removeu 9.956.850.947 bytes lógicos de seis binários e cinco diretórios;
a seleção dos 20 backups removeu 440/440 binários com hash exato,
10.909.239.116 bytes lógicos, sem candidatos ignorados. O total é
**20.866.090.063 bytes lógicos (20,866 GB; 19,433 GiB)**, registrado em
`analysis/release-0.6.0-stability-cleanup-total.json` com os hashes dos recibos
individuais. As 20 pastas de backup, 331 arquivos listados fora da seleção e
todos os não listados foram preservados; perfis, fontes, pessoais/alterados,
documentos e manifestos permanecem intactos. O total não mede espaço físico
liberado nem representa limpeza de todo o PC. Os oito documentos atuais da
branch têm freeze próprio em `analysis/release-0.6.0-stability-docs-published.json`,
preservando a tag, o Source ZIP, os assets e os relatórios anteriores.

## Histórico e limites

`v0.5.0` foi publicada stable/latest, commit
`0072ef9d7798d17e3a2aa468039b3462b1d41f65`, com 23 assets conferidos em
`analysis/build-output-history/dist/release-0.5.0/publication-verification.json`.
A limpeza autorizada removeu os binários de builds/releases antigos; os documentos
disponíveis foram arquivados, sem alterar números, hashes ou resultados históricos.
Essas provas não aprovam a `0.6.0`.

Os baselines `75d0e177…` e `6dc27582…` mantêm números e hashes anteriores,
sem reetiquetar suas provas. Resultados primários finais e limites estão em
`analysis/version-0.6.0-validation.md`.

OVH `ovhcloud/gpt-oss-20b` continua falha: uma requisição, HTTP 429 e `Retry-After`
de 1776533 s, sem resposta aprovada, fallback, rotação ou nova tentativa OVH.
O sucesso Xingchi não valida OVH nem garante quota ou disponibilidade universal.

Originais atuais: 17/19, exit 1, por divergências externas de executável e `.cmd`,
em `analysis/release-0.6.0-stability-reference-preservation.json`. 18/19 permanece
histórico; nenhum original ou manifesto foi reescrito. A nota P3 de
`analysis/release-0.6.0-stability-package-review.json` conserva HTML/CSS/JS Docs
como `NOASSERTION`, sem origem independente explícita no inventário. Bytes e
vínculo com o motor passaram; essa atribuição conservadora não foi reclassificada.

A prova WARP real permanece `passed_preexisting_reuse_only`; não comprova
abertura de GUI ausente, MSI/UAC novo ou renovação de quota. Não há typecheck
global, paridade integral, eficácia universal de JB, transcrição Whisper ou
antivírus demonstrados. Capturas, perfis, credenciais e corpos privados não são
exportados. Esta finalização documental não executou build, instalação,
inferência, limpeza, publicação ou novas rodadas de navegador/regressões.
