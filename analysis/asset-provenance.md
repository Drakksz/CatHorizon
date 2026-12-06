# Procedência dos recursos gráficos

## Resultado

Nenhum dos recursos gráficos recuperados coincide por SHA-256 com os **202 candidatos públicos selecionados** em `source`. Também não houve coincidência nos **24 membros de ICO** e **33 blocos de ICNS** examinados. Esta conclusão vale para a seleção local descrita abaixo; não estabelece ausência em outras versões ou repositórios.

O logo, os sete PNGs de ícone e o grupo PE do aplicativo são **idênticos aos respectivos recursos do instalador**, por SHA-256 e comparação direta dos bytes. Essa correspondência estabelece procedência entre os dois artefatos locais, mas não estabelece autoria ou licença da arte. A licença específica do desenho recuperado permanece **não estabelecida (`NOASSERTION`)**.

## Método e limites da seleção

Análise estática dos arquivos existentes, sem executar aplicativo, HTML ou JavaScript. Não houve acesso de rede, extração adicional, delegação ou alteração dos recursos. Caminhos abaixo são relativos à raiz de `CatHorizon`.

A seleção começou pelos nomes `logo`, `icon`, `favicon`, `mark`, `identity`, `brand`, `Gambiarra` e `LarpCode`. Foram comparados os arquivos PNG, ICO, ICNS e SVG nas seguintes pastas do clone:

- `source/packages/desktop/icons`, incluindo os canais `prod`, `dev`, `beta` e seus tamanhos de plataforma;
- `source/packages/identity`;
- `source/packages/app/public` e `source/packages/web/public`;
- `source/packages/ui/src/assets/favicon` e `source/packages/ui/src/assets/images`;
- `source/.github/assets`;
- `source/packages/web/src/assets`, limitada a `logo-light.svg` e `logo-dark.svg`;
- `source/packages/stats/app/src/asset`.

As pastas `node_modules`, `.git` e `.cathorizon-build` foram excluídas. O conteúdo de dependências, fixtures, histórico Git, capturas de telas do clone, arquivos remotos e o vault não fazem parte da comparação. As buscas por nomes não equivalem a uma auditoria de todas as imagens do repositório.

Foram identificados 161 PNGs reais, cinco ICOs, três ICNS, nove SVGs e 24 arquivos cujo conteúdo é um caminho relativo. Estes últimos incluem nomes terminados em `.png`, `.ico` e `.svg` nas pastas `app/public` e `web/public`; seus bytes não são imagens. Os destinos locais foram conferidos, sem converter esses arquivos nem alterar links. Dois desses destinos são os arquivos `social-share*.png`, incluídos na seleção de imagens.

Os 27 PNGs públicos com dimensões iguais a algum PNG recuperado distribuem-se em: 32×32 (3), 48×48 (6), 64×64 (3), 128×128 (3), 256×256 (6) e 512×512 (6). Não há PNG público independente de 16×16 ou 24×24 nesta seleção. Dimensões foram lidas do IHDR; igualdade de dimensões não foi tratada como correspondência.

As tabelas ICO foram lidas por seus offsets e comprimentos: 18 membros são PNG e seis são DIB. Dos 33 blocos ICNS, 24 são PNG; os nove restantes foram comparados apenas como bytes, sem decodificar seu conteúdo. Não houve normalização, redimensionamento, comparação de pixels ou rasterização de SVG.

## Correspondências exatas entre aplicativo e instalador

Na tabela, o primeiro caminho tem prefixo `recovered/ui/`; o segundo, `recovered/installer/`. Os nomes originais permanecem intactos.

| Recurso do aplicativo | Recurso do instalador | Dimensões | Bytes | SHA-256 comum |
| --- | --- | --- | ---: | --- |
| `logo-512.png` | `logo.png` | 512×512 | 110555 | `ce35477327b84f564523d83ea25a39a03a9feb7c1ff4b52da4d6b7b077c37fc5` |
| `pe-icon-1-16x16-lang-1033.png` | `icon-16.png` | 16×16 | 900 | `fe9f9dca4fca788f0cf21f330550996794ac035d56b5e57099d2be3ea1df0a0f` |
| `pe-icon-2-24x24-lang-1033.png` | `icon-24.png` | 24×24 | 1563 | `27613467d9d576928cc75164fb0ba747aec011ac5c9c61abfd7068d67609ebb9` |
| `pe-icon-3-32x32-lang-1033.png` | `icon-32.png` | 32×32 | 2345 | `b93d95b940ae0f8febd4a13cc4b418db0a4d2871a6f535395a0b786a5b172d4d` |
| `pe-icon-4-48x48-lang-1033.png` | `icon-48.png` | 48×48 | 4055 | `7f0f51b75f037678825f8153bbad511b97335e0292ecc313266153f079013f91` |
| `pe-icon-5-64x64-lang-1033.png` | `icon-64.png` | 64×64 | 6024 | `9f1423d0e6a0c329823586576f570f6fdc5a8fda17f883f3cd16d3a1f2d0f357` |
| `pe-icon-6-128x128-lang-1033.png` | `icon-128.png` | 128×128 | 15710 | `dda3f2b92a4ce9abe1ff24586e51e1097533871247f8c106124135057908a45c` |
| `pe-icon-7-256x256-lang-1033.png` | `icon-256.png` | 256×256 | 38701 | `8d705095c55eb66e863e10660d58177a1da04281e8944ec440a5151f4fed4de6` |
| `pe-group-icon-1-lang-1033.bin` | `icon-group.bin` | grupo de sete ícones | 104 | `f47ff9946d0eeeb74dcb0f5ad549e5d6c341d1779b7c07895c5156c85248056c` |

Os offsets nos artefatos de origem estão registrados em [ui.json](ui.json) e [installer.json](installer.json). O JSON desta análise preserva os offsets relevantes e os hashes dos arquivos de evidência consultados.

`recovered/installer/installer.ico` tem 69416 bytes e SHA-256 `a47f01347f89ef7955dae2ea22eea231df49547a8ab542606feaa0bf176c1f6f`. Conforme `installer.json`, seu diretório ICO foi reconstruído a partir do grupo PE e dos PNGs; não é um intervalo contíguo do executável. Seus sete payloads coincidem byte a byte com os PNGs recuperados de 16 a 256 pixels. Nenhum ICO público selecionado tem o mesmo hash desse contêiner.

Os 16 PNGs recuperados, incluindo as cópias do instalador, contêm somente IHDR, IDAT e IEND. Não foi encontrado aviso textual de autor ou licença em blocos tEXt, iTXt ou zTXt desses arquivos. A ausência desses blocos não comprova ausência de direitos.

## Comparação com os arquivos públicos

Os candidatos públicos de 512×512 são `packages/desktop/icons/{prod,dev,beta}/icon.png`, `packages/identity/mark-512x512.png`, `packages/identity/mark-512x512-light.png` e `packages/ui/src/assets/favicon/web-app-manifest-512x512.png`, sob `source/`. Todos têm hashes diferentes do logo recuperado. O JSON relaciona os 27 PNGs de dimensões coincidentes e os oito contêineres públicos, com hashes completos.

Há coincidências exatas **entre arquivos públicos**, sem ligação exata com a arte recuperada:

- `source/packages/identity/mark.svg` e os dois `favicon{,-v3}.svg` em `source/packages/ui/src/assets/favicon`: SHA-256 `3170e5551c0efca021076a9ced9411e5ae64345c846aa87ae99c90bf467c9a3a`;
- os logos `logo-ornate-light.svg` de `.github/assets` e `packages/stats/app/src/asset`, e `packages/web/src/assets/logo-light.svg`: SHA-256 `86a95218666fbd3685d67efaeac1ca7e85a4cad5b53378b7a0e30777d72de060`;
- `.github/assets/logo-ornate-dark.svg` e `packages/web/src/assets/logo-dark.svg`: SHA-256 `36b254e65aa308fb5607c94cfdff72b04d22e17a3368955112a933c4cc118df6`;
- os dois `favicon{,-v3}.ico` em `packages/ui/src/assets/favicon`: SHA-256 `808e1ca7659cb52e0240aac075ccecdf5539047da02150f2b95e0aa78a44056f`.

## Observação visual, sem alegação de equivalência

Foi feita leitura direta dos PNGs, sem abrir as páginas ou executar scripts.

- O logo recuperado de 512×512 mostra um cão branco com óculos pixelados sobre um losango com esfera e estrelas. O ícone recuperado de 256×256 mostra o mesmo tipo de motivo com enquadramento, escala e fundo diferentes. São visualmente semelhantes; seus hashes diferem. Não foi demonstrado que um arquivo foi produzido a partir do outro.
- Os ícones públicos principais `prod/icon.png`, `dev/icon.png` e `beta/icon.png` mostram uma marca geométrica retangular em estilos e cores diferentes. Não representam o desenho do cão recuperado.
- `source/packages/identity/mark-512x512.png` e `source/packages/ui/src/assets/favicon/web-app-manifest-512x512.png` mostram marcas geométricas visualmente semelhantes entre si, mas têm SHA-256 diferentes. Não foi comparada igualdade de pixels nem estabelecida equivalência dos arquivos.

Essa amostra visual não permite concluir que nenhum arquivo fora dela contenha um motivo parecido. Não foram usados algoritmos perceptuais para atribuir origem ou licença.

## Evidência de licença e avisos

| Evidência local lida | Fato verificável | Limite |
| --- | --- | --- |
| `source/LICENSE`, linhas 1–21 | MIT; `Copyright (c) 2025 opencode`; exige manter aviso de copyright e permissão em cópias ou partes substanciais do Software. | Não identifica o autor nem concede expressamente direitos sobre o desenho recuperado. |
| `source/packages/ui/LICENSE`, linhas 1–21 | Texto e bytes idênticos ao LICENSE da raiz. | Nenhum recurso recuperado coincide com os candidatos deste pacote. |
| `source/README.md`, linhas 188–218 | Reserva nomes, logos e marcas aos respectivos titulares; declara MIT para o código-fonte. | Não nomeia o titular do cão nem fornece licença específica para ele. |
| `source/packages/desktop/icons/README.md`, linhas 1–18 | Descreve geração e dimensionamento dos ícones Tauri/macOS. | Não apresenta autoria nem licença da ilustração recuperada. |
| `source/packages/desktop/icons/prod/icon.icon/icon.json`, linhas 4–8 | Identifica grupo e camada como `OpenCode`, usando `icon.png`. | Nome da camada não é uma concessão de licença. |
| `source/packages/desktop/script/copy-icons.ts`, linhas 6–19 | Escolhe o canal de ícones e copia seus recursos; `local` reutiliza `dev`. Foi apenas lido. | Não comprova como os recursos da distribuição V5 foram licenciados. |
| `source/installer/LarpCode-Setup.iss`, linhas 31 e 71–72 | Aponta o ícone para `desktop-pkg/resources/icons/icon.ico`. | O arquivo indicado não é uma correspondência com o contêiner V5 recuperado; o script não contém licença da arte. |

Foram procurados LICENSE, LICENCE, COPYING, NOTICE, COPYRIGHT e TRADEMARK nos ancestrais dos candidatos e nas árvores de ícones, identidade e recursos UI selecionadas. A licença local de UI e a licença da raiz foram os textos aplicáveis encontrados. O README de ícones foi lido integralmente. Não foi localizado aviso específico de licença da arte recuperada nesses locais. Os manifestos dos pacotes raiz, UI, desktop, app e web declaram `MIT`; isso não foi usado para licenciar automaticamente os PNGs extraídos.

O clone público é uma evidência separada. Sua presença local e suas declarações de licença não comprovam que seja o código-fonte ou a distribuição V5 dos executáveis fornecidos.

## Inclusão observada e lacunas

O PNG da data URI de `native/desktop/ui/splash.html` decodifica exatamente para `recovered/ui/logo-512.png`. Portanto, a lacuna de licença alcança a imagem atualmente incluída nesse HTML. O arquivo não foi reeditado nem renderizado nesta análise.

Não foram estabelecidos autor, titular dos direitos, licença da arte, autorização de redistribuição comercial, permissão de alteração ou autorização de uso como marca do produto. Não foram atribuídos MIT, domínio público ou licença proprietária por inferência. A extração dos executáveis e a coincidência entre aplicativo e instalador demonstram os bytes, não essas permissões.

As licenças do HTML, JavaScript, fontes, dependências e código do produto não fazem parte desta análise de imagens. Também não foi auditada toda a seleção final de recursos do empacotamento. O aviso correspondente está em [notices/ASSETS.md](../notices/ASSETS.md).

## Integridade

O JSON registra SHA-256 dos recursos, evidências e arquivos protegidos. O splash manteve SHA-256 `5a3ec9bf596d05e2a3cff054bf6e8a0daff8dbc66d01a82b4d7ae7f850a18e0d`. As capturas existentes `analysis/visual/splash-cathorizon.png` e `analysis/visual/installer-cathorizon.png` foram somente lidas para cálculo de hash; não foram substituídas.

As únicas saídas desta tarefa são `analysis/asset-provenance.md`, `analysis/asset-provenance.json` e `notices/ASSETS.md`. O JSON registra a seleção reproduzível por pastas, extensões, exclusões e assinaturas agregadas dos inventários; não é um inventário de dependências.
