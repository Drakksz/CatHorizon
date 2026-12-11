# Fontes dos guias CatHorizon

Mapa de fontes dos guias e das provas da `0.6.0` publicada stable/latest.
O motor `20261211-072633-2a65ba` conserva seus resultados compilados/instalados.
O recibo `analysis/release-0.6.0-publication-verification.json` confirma tag
`v0.6.0`, commit `965f798da2c1fe623b1619802c751fd3ba097dc2` e 27 assets.
A leitura deste mapa não executa o produto ou faz consultas de rede.

| Guia | Evidência fonte consultada, relativa à raiz |
| --- | --- |
| Primeiros passos / instalação | `native/installer/src/windows/mod.rs` (`default_destination`, perfil, backup/rollback e manifesto); `AGENTS.md` para requisitos e baseline |
| Rede / WARP | `source/packages/util/src/larpcode-settings.ts` (rota e defaults), `larpcode-egress.ts`, `larpcode-warp.ts`; `native/installer/src/windows/network.ps1` |
| Proxy / provedores | `source/packages/core/src/cathorizon-provider-proxy.ts` (porta padrão `4198`, protocolos, validação, separação de `4199` e lifecycle); `source/packages/server/src/handlers/cathorizon-provider-proxy.ts` (presets, probe, providers, configuração, importação e salvamento); `source/packages/util/src/cathorizon-config.ts:4` (importação somente leitura). O proxy externo `8787` continua explícito e separado; não há promessa de transformação equivalente |
| Marketplace / APIs grátis | `source/packages/server/src/handlers/gambiarra-marketplace.ts`, `publicCatalogRequest` e handlers categories/apis/models (caminho público sem chave e caminho autenticado quando configurado); `source/packages/core/src/gambiarra-jb-catalog.ts`, `publicApis`, `publicApiDetail` e `search`; `cathorizon-jb-repository-cache.ts` para estado/cache. O relatório histórico `analysis/release-0.6.0-catalog-fixture-tests-final.json` registra 42 testes/373 `expect`; a estabilização posterior está na linha seguinte de frequência/estabilidade |
| Origem GitHub e preservação JB | `source/packages/core/src/cathorizon-jb-repository.ts`, `repository`, `list`, `catalog` e `install`; `cathorizon-jb-repository-catalog.ts` (metadados fixados, sem corpos); origem `togg53192-cmd/jailbreaks`. Refresh de commit/árvore, cache e instalação explícita sem sobrescrever edições; Marketplace em `gambiarra-jb-catalog.ts`, origem `https://gambiarraapi.cloud/jailbreaks`; licença `NOASSERTION` preservada |
| Frequência das consultas e estabilidade | `analysis/release-0.6.0-stability-catalogs.json`, `refresh_contract`: Marketplace visível, aba ativa, timer 60 s; GitHub na consulta após TTL 15 min, sem timer em segundo plano; corpos instalados não são atualizados automaticamente. Fonte: 8 correções, 54 testes/427 `expect`, typecheck focado de 6 arquivos sem erros. `analysis/release-0.6.0-stability-compiled.json` comprova a leitura final de 70 perfis GitHub, 63 JBs e 48 APIs pelo motor novo |
| Auto JB / perfis | `source/packages/core/src/tool/plugin/autojb.ts:15` (ações), `:34` (contratos de criação/ativação), `:58` (permissões), `:83` (ativação), `:119` (default de create) |
| Gateway | `source/packages/server/src/gambiarra-local-gateway.ts:400` (exclusões), `:820` (health), `:832` (autenticação), `:837` (modelos), `:871` (protocolos), `:897` (404 antes de SSE); `larpcode-settings.ts:118` (defaults) |
| Sessões / agentes | `source/packages/protocol/src/groups/session.ts:128` (lista), `:167` (criação/parentID), `:293` (agente/modelo), `:357` (prompt), `:459` (compact), `:522` (contexto); `groups/agent.ts` |
| Acesso / permissões | `source/packages/core/src/permission/access.ts:15` (precedência), `:38` (constrain), `source/packages/protocol/src/groups/permission.ts` e handler correspondente |
| Studio / pets / tokens | `source/packages/v5-web/assets/_assets/cathorizon-studio.js:1386` (abas), `:1783` (wallpaper), `cathorizon-usage.js`; `source/packages/server/src/handlers/cathorizon-extensions-api.ts:181` (analytics/handoff), `source/packages/core/src/cathorizon-usage-analytics.ts` |
| Troubleshooting | Contratos de resposta dos handlers acima, erros explícitos e limites históricos dos relatórios `0.5.0` preservados |
| Referência API | `source/packages/protocol/src/groups/{model,agent,session,message,permission}.ts`; `source/packages/server/src/routes.ts:212` (`/openapi.json`), `src/auth.ts` e `src/middleware/authorization.ts`; gateway e extensões acima |
| Passos dos controles novos | `source/packages/v5-web/assets/_assets/shell-LvijhyD3.js`: `Adicionar provedor ou proxy`, `Testar conexão e detectar modelos`, `Usar proxy próprio do CatHorizon`, campos por modelo, `catalogLabel` e `Atualizar catálogo`; documentação própria em `source/packages/v5-web/assets/docs/index.html` |
| Paleta e identidade | Preset `Padrão CatHorizon` em `source/packages/v5-web/assets/_assets/cathorizon-studio.js:64`; cópias sem conversão de `assets/icon-256.png` e `assets/icon-32.png` em `assets/docs/` |

## Baseline publicado

`analysis/build-output-history/dist/release-0.5.0/publication-verification.json` registra `success:true`,
stable/latest, commit `0072ef9d7798d17e3a2aa468039b3462b1d41f65`, 23 assets
conferidos e comparação byte a byte de `release.json`/`SHA256SUMS`.
Esse relatório foi arquivado após a limpeza dos binários antigos e é somente
lido; não é reescrito para a versão `0.6.0`. O snapshot `github/` conserva suas
próprias provas `0.5.0`.

## Integração de documentação

Conforme reporte do main e leitura de
`source/packages/cli/src/services/web-ui.ts:54`, o handler entrega `/docs` e
`/docs/`, aplica CSP `self`, revalida arquivos e retorna 404 para recurso ausente.
`analysis/release-0.6.0-web-ui-source-tests.json` registra quatro testes/115
`expect` com assets injetados, sem motor compilado. As provas posteriores
`analysis/release-0.6.0-stability-compiled.json` e
`analysis/release-0.6.0-stability-installed.json` identificam o motor final
`aa6882c7…`: produto 31/31 e WebView2 instalada 15/15, com cinco assets Docs
exatos, navegação e pesquisa. O baseline `75d0e177…` conserva escopo anterior.

`analysis/release-0.6.0-stability-package-review.json` conferiu os guias `docs/`
no ZIP candidato e registra a nota P3: HTML/CSS/JS Docs continuam `NOASSERTION`,
sem origem independente explícita no inventário. Preservar essa declaração;
os textos do ZIP publicado continuam como retrato imutável do freeze.
O aceite local está em `analysis/release-0.6.0-stability-acceptance.json`.
A prova separada `analysis/release-0.6.0-stability-configured-inference.json`
registra Xingchi 23/23, uma resposta Responses SSE no motor final; OVH 429
continua falha em `stability-compiled.json`. Não há atestado do modelo físico
atrás do proxy nem comprovação de disponibilidade de todos os provedores.
`analysis/release-0.6.0-stability-docs-final.json` identifica os oito documentos
antes da publicação e continua histórico. Os documentos atuais da branch
acrescentam os recibos posteriores, sem reeditar assets, Source ZIP, tag ou
arquivos da distribuição. O hash do Source ZIP fica nos manifestos externos
`release.json`/`SHA256SUMS`, sem autorreferência nos textos.

`analysis/release-0.6.0-stability-publication-recovery.json` preserva a falha
inicial de lookup após criação do draft e sua retomada no mesmo plano/draft.
`analysis/release-0.6.0-stability-cleanup.json` comprova a limpeza base de
9.956.850.947 bytes lógicos. `analysis/release-0.6.0-stability-install-backup-cleanup.json`
comprova a remoção de 440/440 binários com hash exato em 20 backups,
10.909.239.116 bytes lógicos, sem candidatos ignorados. As 20 pastas, 331
arquivos listados fora da seleção e todos os não listados permanecem preservados.
`analysis/release-0.6.0-stability-cleanup-total.json` agrega os escopos disjuntos:
20.866.090.063 bytes lógicos (20,866 GB; 19,433 GiB). Não mede espaço físico
liberado nem comprova limpeza de todo o PC. O relatório
`analysis/release-0.6.0-stability-docs-published.json` identifica o freeze dos
oito textos atuais da branch, mantendo o freeze pré-publicação e os artefatos
da release imutáveis.

As referências por símbolo prevalecem sobre números de linha quando os demais
responsáveis atualizam seus módulos. O site não carrega esses módulos nem lê
configuração privada; a consulta de source ocorre apenas durante sua manutenção.
