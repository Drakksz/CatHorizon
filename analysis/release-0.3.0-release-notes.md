# CatHorizon 0.3.0

Pré-release para avaliação; o canal estável continua separado.

Integra as melhorias da referência `5.0.1-recovered.2`, preservando os recursos,
a marca e as preferências do CatHorizon. Login Discord continua excluído.

- Catálogo com os 8.787 modelos da referência preservados, entre 8.790 entradas
  locais, e três perfis JB embutidos iguais aos da referência.
- Auto Melhoria de Prompt com quatro modos, regras personalizadas, prévia,
  atalho e opção de desativar; Auto JB e suas escolhas salvas preservados.
- Pets gato, cachorro e dupla dentro da janela, com posição, escala, animação
  e opção OFF persistida em CatHorizon Studio > Aparência.
- Ferramentas de interação com o PC e navegador com permissões da sessão.
  No host Rust, o navegador usa uma janela dedicada de Edge/Chrome.
- Gateway próprio com entradas Chat Completions, Messages e Responses,
  preservando autenticação, catálogo separado e exclusões existentes.

O motor e o host foram compilados como `0.3.0`. A verificação da entrega cruza
setup, payload, fontes e manifesto de 1.811 inputs de fonte e 2.963 assets web.
Os hashes dos três artefatos estão em `release.json` e `SHA256SUMS`.

Validações registradas: 35 checks do Studio, 21 do composer, 24 da API do
enhancer, cinco contratos gerais, 56 do gateway e 54 adicionais de protocolos.
O setup passou em 13 checks na WebView2 real sem instalar. A rodada fonte
final executou dez contratos; os outros 30 passes referenciados são históricos.
A revisão independente registrou os limites em
`analysis/release-0.3.0-final-review-candidate-1.json`.

Após autorização do usuário, instalação e reinstalação reais concluíram em
100%, com 39 arquivos conferidos por execução. A abertura instalada passou em
oito checks, com versão `0.3.0`, bridge Rust e preferência Auto JB preservada.
Configuração original, integrações, Studio e banco de sessões permaneceram
preservados na instalação. Evidência: `analysis/release-0.3.0-installation-summary.json`.

Não houve inferência remota nem varredura antivírus nesta rodada.
Catálogo não comprova disponibilidade de cada
modelo. O teste de YouTube usa mock da abertura externa; não comprova reprodução
automática. Pets não são widgets nativos da área de trabalho. O navegador Rust
não oferece ReviewPane Electron, preview, Lighthouse ou downloads; seu smoke
de 11 checks executou os fontes congelados, sem validar o executor no motor
final. O smoke nativo aprovou readiness e fechamento com dois plugins
desativados somente no perfil QA. `runtimeParityVerified` permanece `false`.

![CatHorizon 0.3.0 com cachorro no composer](https://github.com/Drakksz/CatHorizon/releases/download/v0.3.0/CatHorizon-0.3.0.png)
