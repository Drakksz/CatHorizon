# Documentação própria CatHorizon

O site canônico está em `source/packages/v5-web/assets/docs/`. A documentação
da versão `0.6.0` descreve os contratos observados no source,
sem atribuir à versão nova resultados históricos da `0.5.0`.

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
Manter o badge neutro `0.6.0` e o link `/releases/latest`. O estado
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
Os textos atuais da árvore de fontes registram publicação e limpeza posteriores,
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
de todo o PC. Os oito textos atuais da branch e sua verificação local constam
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
Preserve campos, métodos HTTP, números, negações e limites. Credenciais dos
exemplos são placeholders; não inserir conteúdo do perfil nem capturas privadas.
Novos resultados da versão pertencem a `analysis/version-0.6.0-validation.md`.
