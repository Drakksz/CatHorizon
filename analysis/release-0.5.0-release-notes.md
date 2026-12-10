# CatHorizon 0.5.0 — notas da versão

## O que muda e como usar

- **Uso da sessão** no composer mostra tokens, cache, custo, modelo e contexto;
  atualiza sem abrir o painel nem tirar o foco. Sessões recém-criadas não pedem
  estatísticas com intervalo vazio. Contexto sem contador upstream é estimativa.
- **Studio > Uso & Handoff** mostra atividade, tokens de hoje e por modelo,
  heatmap e totais do perfil. O cache normal de analytics tem TTL de 15 s.
- **Auto JB > Perfis JB** mantém a biblioteca dentro do menu. **Acesso** fica ao
  lado do enhancer e exige confirmação para alterar permissões.
- **Pets** e **Studio > Aparência** oferecem gato, cachorro, dupla e OFF salvo.
  A dupla foi desenhada na WebView2 instalada sem mudar as preferências.
- O exame de ComboStore preservou o escopo de leitura, sem importar corpos
  comunitários ou presumir licença. CodeNexus é referência assumida pelo vínculo
  no README OpenNexus, sem equivalência independente demonstrada.

## Instalação e resultados finais

O produto foi aprovado pela coordenação para entrega stable/latest. Instalação
e reinstalação reais concluíram em 100%, com 39 arquivos por execução, 21 arquivos
protegidos e DB/WAL intactos antes da abertura. A WebView2 instalada passou 11/11:
perfil/sessões preservados, pets desenhados, Auto JB em três ciclos, Acesso,
contador/foco e assets vinculados ao motor final. Capturas do perfil pessoal
continuam privadas e não serão exportadas.

| Prova | Resultado e limite |
| --- | --- |
| Fontes | 76 testes/535 chamadas `expect`, fixtures/mocks isolados |
| UI fonte | 56/56 (`27+25+4`), incluindo intervalo vazio |
| Runtime de sessão | 15/15 com SSE local; 4.950 tokens em API/UI após 2,020 s, TTL 15 s, sem force |
| Inferência remota | 6/6 no motor final instalado, `ovhcloud/gpt-oss-20b`, 43 bytes/2,625 s, TLS via WarpProxy, texto igual ao da sessão, sem fallback ou ferramenta |
| Rotação automática real | 10/10, IP e `/64` diferentes, WARP `on`, saudável e MASQUE; 429 de fixture local, primeira falha preservada, novo prompt explícito |

A rotação não demonstra renovação de quota externa ou replay automático. A
inferência é uma amostra do modelo escolhido explicitamente, sem garantir
latência ou disponibilidade dos nove serviços. Infinite mantém o grupo original,
o custo elegível, o teto de 30/h e as demais preferências e limites.

Relatórios finais em `analysis/release-0.5.0-`:
`source-preinstall-tests.json`, `usage-empty-range.json`,
`session-runtime-final.json`, `rotation-final.json`, `installation-final.json`,
`installed-ui-final.json`, `inference-final.json` e `package-preinstall.json`.
Identidades e limites completos: `analysis/version-0.5.0-validation.md`.

## Identidade da entrega

Motor V5 `20261210-131131-9ef338`, Bun `1.4.4`, selo
`050-stable-candidate-5` e `check-only []` aprovado conforme o main.

| Artefato | Bytes | SHA-256 |
| --- | ---: | --- |
| Motor | 309.289.472 | `aeea40249db788a1e9d2cfda689d0e12874a53eaa61bc2233d7e20b044f02fee` |
| Host | 2.108.416 | `d4921abef50449a737fa3f38839e6b15e9114e13ec6112ad4b64c5e395173f3f` |
| Manifesto compilado | 888.330 | `da4becccd1f3674e3c4e54c47294c750d4f9cd6829d82ea32885af95271e726b` |
| Setup | 352.138.752 | `6a60776ab268d44563c8c9a7f3ea67b921d5a46dcbf7456a5ec854d3ac2b5444` |
| Payload | 350.339.717 | `fbf6eb7b9f1ffaf48728e05a197e8c09bd1443fd58c577843083d9ed90c47c3f` |

O manifesto vincula 1.819 fontes e 2.971 assets; o payload contém 39 arquivos.
O hash do Source ZIP final fica fora dos documentos que compõem o próprio ZIP.

## Histórico, limites e publicação

As duas recusas DeepSeek 429 no motor final continuam falhas em
`analysis/release-0.5.0-final-initial-attempts.json` e
`analysis/release-0.5.0-inference-final-attempt-1.json`. O motor `a257…`, sua
inferência anterior, runtime candidate6 14/15 e setup `cd57…` pertencem a
candidatos anteriores. A embalagem candidate1 falhou no Source ZIP após mudança
das notes. Nenhuma dessas provas foi reetiquetada. Baselines `0.4.0`/`0.3.0`,
preimages e relatórios anteriores permanecem preservados.

A conferência de referências continua 18/19, exit 1, com a divergência externa
histórica de `GambiarraInfinite.exe`. Há achados visuais menores de texto truncado
e controles numa faixa horizontal rolável. Whisper e antivírus não foram testados;
não há declaração de paridade integral, quota ilimitada ou eficácia universal.

Main finaliza Source ZIP, integridade completa, snapshot, commit/push, tag,
upload e conferência após este freeze. A promoção stable/latest está autorizada;
upload ainda não foi comprovado. Destino previsto:
`https://github.com/Drakksz/CatHorizon/releases/tag/v0.5.0` e
`%USERPROFILE%\Desktop\CatHorizon-0.5.0`. O resultado da publicação fica no
relatório externo `dist/release-0.5.0/publication-verification.json`.
`v0.2.0` era latest na conferência histórica anterior à promoção planejada.
Os cinco auxiliares e o freeze estão em `analysis/release-0.5.0-team.json`.
