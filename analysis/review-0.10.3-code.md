# Revisão independente de código — 0.10.3

Data: 2026-12-17. Responsável: auxiliar review_0103.

## Parecer

Não foram identificados achados novos P0, P1, P2 ou P3 sustentados pelo delta examinado. O parecer se limita às três fontes abaixo, comparadas com o snapshot local em github/, e às evidências citadas. Não constitui validação de um motor compilado, instalação ou desempenho em sessões pessoais.

O escopo confirmado pelo coordenador inclui a correção do loop do cartão de uso, gato e cachorro vermelhos com chifres e expressão má quando Auto JB está ON, paleta vermelha da aplicação e restauração quando OFF. As outras seis opções de pets existentes devem ser preservadas e não receberam nova aparência neste delta.

## Fontes e identidades

Os caminhos da tabela são relativos a source/packages/v5-web/assets/_assets/. O baseline usa o mesmo caminho sob github/. Identidades conferidas novamente ao encerrar a leitura; nenhum dos seis arquivos mudou durante esta revisão.

| Arquivo | Fonte atual: bytes / SHA-256 | Baseline github/: bytes / SHA-256 |
| --- | --- | --- |
| cathorizon-studio.js | 152232 / 252032e35a8848801ea2bac8b0a44472f14fd64ed5ddaf562c1044846714781e | 149102 / 39bec16b85ca1b68ee531bd265daa05936372de97e2bfa39700021fec71e8c5d |
| cathorizon-studio.css | 58050 / 1f1d0cf34c9d315c2b845fe290a219940009cceb058e36005b57d5c76ead9e04 | 52762 / 379fb1e370585d66f87a8c7aab3c9ff16554ad4d23d59e1601213d5acd9fe16d |
| gambiarra-glitch-fx-BstKj5Fg.js | 34685 / 9ac46b3a3c6abcc5908560e23d0bf4f138404498de2388c5b53a7a2c1de64c05 | 34367 / bdb306d90e3cbe10b774a976d24026e0df9d10ee04646e0ead2b2ab844d3cf33 |

## Cinco resultados da revisão

1. **Cartão de uso idempotente.** Em cathorizon-studio.js:1216-1234, a procura do host e a colocação do cartão antecedem a comparação com o WeakMap. Isso permite acompanhar um novo host mesmo com o mesmo snapshot e evita replaceChildren repetido para a mesma referência de usageStats. Cada fetch bem-sucedido normaliza um objeto novo em :1093. Os contratos state, transitions e postconditions verificam conteúdo, identidade, atualização e reposicionamento.

2. **Observador e navegação delimitados.** Em cathorizon-studio.js:3046-3081 e :3198-3210, o observador considera estruturas da aplicação e ignora mutações em superfícies próprias. Movimentos próprios conectados não realimentam o scan; remoção externa de trigger, dock ou cartão desconectado agenda reparo. Streaming de texto e elementos comuns não agenda sincronização global nos casos cobertos. Os contratos invariants e liveness terminam sem frames pendentes, enquanto postconditions comprova a recuperação de trigger e cartão removidos.

3. **Auto JB e desenho dos dois pets.** Em cathorizon-studio.js:574-609, :633-717 e :883-891, os novos paths acrescentam chifres, sobrancelhas, olhos e presas sem novo timer ou filtro. O marcador global distingue ON de OFF, com fallback para o toggle apenas quando o marcador está ausente. O OFF global prevalece sobre um toggle obsoleto. O timer existente inclui activity.autoJB na chave de pintura, inclusive com movimento reduzido (:3175-3186). Os seis pets pixelados continuam no caminho anterior de drawPet (:795-823).

4. **Preferências preservadas e reversão delimitada.** Em gambiarra-glitch-fx-BstKj5Fg.js:26-34, a alteração limita-se aos atributos data-ch-autojb e data-gb-jb, com gravação apenas quando o valor muda. O primeiro representa o estado Auto JB; o segundo continua respeitando jbOverridesAccent. A nova paleta vermelha independente é intencional no escopo confirmado. O delta não grava a preferência de tema. Os casos appearance, appearance-preserve e appearance-custom comprovam retorno dos valores observados e hashes dos dois pets após ON/OFF, preservação do estado sintético do Studio e da preferência de tema.

5. **Seletores CSS condicionais.** Todas as regras acrescentadas em cathorizon-studio.css:1834-1952 dependem de :root[data-ch-autojb="on"]. O OFF deixa de corresponder aos seletores e expõe novamente a cascata anterior. A leitura confirmou os seletores de abas selecionadas, gatilhos Studio/mídia e controles nativos. O recibo final comprova o CSS de 58050 bytes em superfícies amostradas, inclusive accent-color vermelho e restauração posterior. Não há evidência de alteração persistente de tema por esses seletores.

## Evidências consultadas

- [Contratos DOM](qa-0103-dom/contracts.json): fonte JS atual, Chromium 140.0.7339.16, sete grupos, 29 verificações aprovadas, sete defeitos semeados detectados e zero frames pendentes ao fim de cada grupo. Executa funções reais extraídas em DOM real com dados sintéticos e frames controlados.
- [Runtime source-fixed](qa-0103-runtime/source-fixed-20261217-233157-887284/report.json): sete casos aprovados, sem erros não tratados ou submissões inesperadas registrados. Nos três casos idle, zero reconstruções do cartão; LayoutCount de 0, 1 e 2 no intervalo aproximado de 1,5 segundo. A navegação medida ficou entre 192,4 e 367,1 ms e preservou os rascunhos e a ordem sintéticos. O intervalo inclui automação e verificações; não é latência pura de entrada.
- [Runtime de superfícies final](qa-0103-runtime/surfaces-final-20261217-234055-713465/report.json): caso appearance-custom-preserve, nove verificações aprovadas, sem erro não tratado e sem mudança de assets durante a execução. As três identidades coincidem com a fonte atual. O scan de estilos das superfícies composer, effort, studio e conversation não registrou ocorrências azuis selecionadas; controles range usaram destaque vermelho.

O recibo source-fixed contém o CSS anterior de 57873 bytes, SHA-256 e055baf68ed1299dc99e2bdeca564af6a6039a3d2c64afc6c405c6f2174497c3. Seus sete casos não são reapresentados como uma execução integral do CSS final. O recibo surfaces-final complementa especificamente a revisão do ajuste posterior. Os dois JavaScript são os mesmos nas duas execuções.

## Método e limites

Foram lidos AGENTS.md, analysis/tasks-0103/review.md, o delta das três fontes, contextos de montagem/desenho/tema e os contratos e harnesses pertinentes. A comparação usou git diff --no-index --unified=5 para cada par de arquivos e hashes SHA-256 calculados diretamente dos bytes. A consulta de memória por CatHorizon e cathorizon-studio não retornou páginas; nenhuma afirmação depende de memória histórica.

As execuções de QA foram realizadas por outro responsável; esta revisão conferiu os recibos e sua correspondência com as fontes, sem recontá-las como novos testes independentes. Não houve instalação, build, inferência remota, acesso a perfil pessoal, edição de fontes ou subdelegação por este revisor. Somente este relatório foi criado.

As evidências não cobrem todas as telas, todos os temas, layouts, extensões, reparentings arbitrários ou uma conversa remota transmitida em produção. Em especial, o contrato de streaming usa mutações sintéticas e o runtime usa API loopback isolada. A ausência de achados é limitada ao delta e aos caminhos examinados.
