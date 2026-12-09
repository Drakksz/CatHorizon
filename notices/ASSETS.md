# Avisos e procedência dos recursos gráficos

## Marca atual

A preparação `0.3.0` integra assets da recuperação atual `5.0.1` à variante
`source/packages/v5-web`, conservando a marca própria de gato, Studio e CSP.
O inventário registra separadamente hash recuperado e hash final de cada
asset. Assets recuperados sem aviso específico permanecem `NOASSERTION`;
apenas arquivos próprios já identificados por sua origem mantêm MIT.
Os hashes da referência anterior abaixo continuam históricos.

O produto publicado usa a nova arte própria de gato em
`assets/cathorizon-cat.svg`, seus PNGs e `assets/cathorizon.ico`, sob licença
MIT. O logo foi substituído nos executáveis, nas janelas, no splash, no wizard,
nos favicons e nas duas variantes da interface. As referências antigas abaixo
documentam a investigação; os arquivos gráficos recuperados não acompanham
o novo pacote de fontes.

Este documento registra as evidências locais de procedência e as lacunas de licença dos recursos gráficos analisados para CatHorizon. Não atribui uma licença por semelhança visual nem pela simples presença de material em um executável ou clone público.

## Arte recuperada do aplicativo e do instalador

Recursos abrangidos:

- `recovered/ui/logo-512.png` e `recovered/installer/logo.png`;
- os sete `recovered/ui/pe-icon-*-lang-1033.png` e seus equivalentes `recovered/installer/icon-{16,24,32,48,64,128,256}.png`;
- `recovered/ui/pe-group-icon-1-lang-1033.bin` e `recovered/installer/icon-group.bin`;
- `recovered/installer/installer.ico`, cujo diretório foi reconstruído a partir dos recursos PE, preservando os PNGs internos.

O logo e cada recurso PE do aplicativo coincidem exatamente com seus equivalentes do instalador. Essa coincidência não identifica o autor nem concede direitos de redistribuição. Nenhum dos 202 candidatos públicos selecionados, nem seus 24 membros ICO e 33 blocos ICNS examinados, coincide por SHA-256 com os recursos recuperados.

**Licença da arte recuperada: não estabelecida (`NOASSERTION`). Titular: não identificado nos materiais consultados.** Não foi atribuída MIT, domínio público ou licença proprietária a essa arte. A autoria e as permissões de redistribuição, alteração e uso como marca continuam sem documentação específica identificada nesta análise.

O logo recuperado tem SHA-256 `ce35477327b84f564523d83ea25a39a03a9feb7c1ff4b52da4d6b7b077c37fc5`. Esse era o logo da primeira reconstrução. A marca atual foi substituída pela arte própria de gato descrita acima.

## Declarações encontradas no clone público

`source/LICENSE` e `source/packages/ui/LICENSE` contêm a licença MIT e o aviso `Copyright (c) 2025 opencode`. Esses dois arquivos são idênticos, com SHA-256 `b5c625d157735f04e1b2b7ceccee849130b554bdb23cd58db55a38a257efbbdd`.

`source/README.md`, linhas 188–218, informa que os nomes de produtos, logos e marcas pertencem aos respectivos titulares e declara MIT para o código-fonte. O README dos ícones descreve geração e dimensionamento, sem fornecer licença específica para o desenho recuperado. Esses avisos não demonstram que a arte recuperada esteja abrangida pela concessão MIT.

Para material de software efetivamente abrangido pela licença MIT encontrada, devem ser preservados o aviso de copyright e o aviso de permissão nas cópias ou partes substanciais, conforme o texto abaixo. A transcrição registra a licença encontrada no clone; **não licencia o logo ou os ícones recuperados**.

```text
MIT License

Copyright (c) 2025 opencode

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Alcance deste aviso

A comparação foi estática e limitada às pastas de ícones, identidade, favicon, imagens e logos nomeadas em [analysis/asset-provenance.md](../analysis/asset-provenance.md). Não houve execução de código do alvo, operação de endpoints, varredura de `node_modules` ou `.git`, nem alteração de splash, capturas ou recursos recuperados.

Os hashes, correspondências exatas, observações visuais e limites estão registrados em [analysis/asset-provenance.json](../analysis/asset-provenance.json). Este aviso trata dos recursos gráficos examinados; não é um inventário de licenças de todas as dependências ou do empacotamento final.
