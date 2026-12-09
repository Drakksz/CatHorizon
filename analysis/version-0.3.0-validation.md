# CatHorizon 0.3.0 — validação da integração

## Escopo e identidade

A integração reúne a recuperação selada `5.0.1-recovered.2` e as adaptações
CatHorizon existentes. Inclui novos catálogos, Auto JB, melhoria de prompts,
visão, continuidade de tarefas, ações locais e pets cachorro/gato. O login
Discord não é exigido nem oferecido no percurso validado.

Motor compilado dos fontes: revisão `20261208-234406-26cff4`, 309.039.104 bytes,
SHA-256 `f6c4f4f6c7bd971a8d72602aac9c4ca6883808ba99b42c3c4a80454c9cd9a9b4`.
Host Rust: 2.108.416 bytes, SHA-256
`fa9d6f749bc48b7980f45dbc0771e40bf3aaf1595c128b2c0ccc75bf0b82f910`.
O manifesto pós-build `analysis/release-0.3.0-engine-inputs.json` tem SHA-256
`286d94da648a9c8718650d711d81ca02e0c1aca5b898e694f8b582bcdb6a488d` e vincula
o motor a 1.811 inputs de fonte e 2.963 assets web. A verificação compara cada
input com a árvore e, na entrega, com o ZIP de fontes e o motor do payload.

Os responsáveis reais são os cinco auxiliares identificados em
`release-0.3.0-team.json`: motor e revisão; interface e pets; rede e navegador;
QA e contratos; versão, procedência e documentação. A coordenação integrou as
alterações, compilou e executou as verificações do produto. Resultados de uma
área não são atribuídos a outra nem somados quando há sobreposição.

## Cobertura demonstrada

| Evidência | Resultado | Alcance |
| --- | --- | --- |
| `release-0.3.0-core-integration.md` e cobertura QA | 8.787/8.787 modelos da referência; 8.790 no alvo; 3/3 JBs e 22/22 textos preservados | Comparação estática, sem disponibilidade remota comprovada |
| `release-0.3.0-source-tests-final-v2.json` | 10 contratos executados: HTTP 3/3 e pets 7/7; 30 aprovações anteriores referenciadas sem nova execução | Fontes e fixtures isoladas; a auditoria de imports registrada está vazia; não são 40 testes reexecutados no motor final |
| `release-0.3.0-runtime-candidate-1.json` | 24/24 | Motor compilado, autenticação, quatro modos, regras, bypass e pairing; sem modelo remoto |
| `release-0.3.0-studio-candidate-1.json` | 35/35, 15 capturas, zero erros JavaScript ou de console | Frontend servido pelo motor; seis abas, cachorro/gato, movimento, dupla, persistência e OFF |
| `release-0.3.0-composer-ui-candidate-2.json` | 21/21 | Controles reais e persistência; Ctrl+Shift+E com resposta HTTP de fixture; YouTube somente pelo mock `openExternal` |
| `release-0.3.0-gateway-candidate-1/result.json` | 56/56 | Gateway compilado, autenticação, exclusões, ferramentas, JSON/SSE e estado; fixtures locais |
| `release-0.3.0-gateway-protocols-candidate-1.json` | 54/54 novos contratos | Entrada Messages/Responses JSON/SSE e ferramentas; reutiliza a suíte-base, sem inferência externa |
| `release-0.3.0-contracts-candidate-2/result.json` | 5/5 | HTML e módulos incorporados, autenticação, pairing e geração local Auto JB |
| `release-0.3.0-native-smoke-candidate-2/result.json` | Aprovado; encerramento em 0,507 s; nenhum processo ou listener pertencente ao teste restante | Host real Tao/WebView2, fechamento `WM_CLOSE`; dois plugins desativados somente no perfil QA; sem instalação |
| `release-0.3.0-installer-ui-candidate-2/report.json` | 13/13, título e marca `CatHorizon 0.3.0`, zero erros de console observados | Setup final em WebView2 real, PNG 880×610 e captura de IPC com restauração; não instala nem inicia o produto |
| `release-0.3.0-installation-summary.json` | Instalação e reinstalação reais em 100%, 39 arquivos por execução; oito checks do aplicativo instalado aprovados | Cliques reais na WebView2 após autorização do usuário, manifesto instalado igual ao payload aprovado, registro/PATH/atalhos e preservação conferidos; sem inferência remota |
| `release-0.3.0-browser-final-smoke.json` | 11/11, 11 hashes estáveis, nenhum processo restante observado | Edge real e fixture loopback; nenhum pedido externo encaminhado; fontes do adapter, não o executável integrado |
| `release-0.3.0-engine-inventory-candidate-1.json` | 717 módulos, 2.034 regiões verificadas | Inspeção REA estática confirma worker Photon, WASM e arquivo web incorporados |
| `release-0.3.0-photon-contract.json` | Duas requisições/respostas, PNG 4×2, sem fallback | Executável dedicado com worker real; não comprova por si só execução do worker no motor final |
| `release-0.3.0-native-build.json`, `native-regressions.json`, `installer-unit.json` | Host: 8 unitários e 20 de integração; bridge: 8; rede offline: 61; instalador: 10 | Provas separadas; rede simulada não comprova WARP conectado nem instalação real |
| `release-0.3.0-operator-files-preserved.json` | Quatro fingerprints iguais ao baseline | Configuração pessoal preservada; valores privados não foram publicados |
| `release-0.3.0-reference-preservation.json` | 34.311 entradas do manifesto da referência conferidas, zero divergências | Leitura da referência, sem alteração de seus arquivos |

## Correções e tentativas preservadas

O fallback do enhancer acrescentava uma ordem de implementação a pedidos de
explicação. A correção preserva intenção, pronomes e negações; o teste focado
passou em três casos e 100 asserções, e a suíte posterior confirmou `ENH06`.
O binding PTY deixou de depender de um caminho da máquina de origem; a
resolução local confere versão/hash e o builder incorpora o helper selecionado.

A primeira rodada nativa registrou um segundo listener inesperado,
`autojb_visible:false` e perda do contexto da página. A rodada seguinte
desativou duas pontes locais de plugins de catálogo somente no perfil de QA
e aprovou readiness e fechamento. Não repetiu todo o percurso funcional da
primeira rodada. A porta do segundo listener não foi registrada; a evidência
não permite atribuí-la individualmente a uma das pontes nem estabelecer uma
causa única para as falhas. O produto conserva ambas as integrações.

A primeira rodada do composer perdeu o rascunho ao recarregar a página. O
harness passou a reabrir um rascunho pelo botão real da aplicação. A segunda
rodada concluiu os 21 checks, sem injetar DOM nem criar sessão de inferência.
Os 403 de console desse teste são respostas deliberadas dos guards de QA.

A primeira tentativa de pacote indicou uma cópia ainda inexistente do manifesto
pós-build. A segunda produziu setup/payload, mas o Source ZIP recusou hashes de
ferramentas alteradas após o selo inicial. Os artefatos dessa tentativa foram
preservados em `dist/release-0.3.0-package-attempt-1`. A atualização de metadados
usa `--delivery-only`, reconfere todos os inputs capturados e só pode alterar
`integration.json`; qualquer mudança de fonte ou asset exige novo build.

## Limites e estado da entrega

Os modelos são entradas de catálogo. Não houve inferência remota nesta revisão,
validação universal de contas, quotas ou disponibilidade, nem varredura
antivírus. Permanecem 48 diagnósticos históricos do grafo de tipos documentados
em `release-0.3.0-core-diagnostics.json`; não se declara aprovação global de tipos.

No host Rust, o navegador abre uma janela externa dedicada de Edge/Chrome com
perfil temporário. O `BrowserPane` Electron e seus embeds não foram portados ao
Rust. Preview, Lighthouse e downloads estão indisponíveis nesse adapter externo;
os caminhos Electron permanecem nos fontes. CPU, tracing, heap, frames entre
origens e upload/drop possuem implementação, com cobertura parcial declarada
no relatório do navegador. Não há garantia adicional de encerramento de
descendentes reparentados após crash da raiz fora do Job Object do host.

Os pets vivem dentro da janela da aplicação. A prova de YouTube no composer usa
mock do opener; não demonstra reprodução automática de vídeo no navegador do
sistema. Continuidade automática e ferramentas com permissões não constituem
controle irrestrito de qualquer aplicativo do desktop.

A montagem candidata concluiu a verificação dos três artefatos, dos 39 arquivos
do payload e dos 4.604 inputs V5. O setup incorpora os bytes exatos do payload:
SHA-256 `1fa7a70288fbcd965a3a4b8f84a0210b211e828c85fe25340447a07f7f070d7e`
para o setup e `a68fe4a60e6bbaee1db8de936bfcce427eccd2145ad36708c12b48d0578b30f4`
para o payload. A embalagem final incorpora a documentação e o harness
atualizados; seu ZIP de fontes tem identidade própria em `release.json` e
`SHA256SUMS`, sem alterar os inputs compilados registrados acima.

A captura real `analysis/CatHorizon-0.3.0.png` foi copiada sem alterar bytes de
`release-0.3.0-studio-candidate-1/09-current-dog.png`: 1440×900, 862.888 bytes,
SHA-256 `450212389a4bd381ab712680ba221a5d63be98e4bac069b39cd08afd34b035fc`.
Mostra o cachorro sobre o composer e a marca CatHorizon. Não comprova modelo
remoto, pet na área de trabalho ou abertura externa do YouTube.

A primeira inspeção do setup encontrou o título correto `CatHorizon 0.3.0`,
mas o harness ainda exigia `CatHorizon` ou `CatHorizon V5`. Sua falha e os PNGs
originais permanecem preservados. Os demais sete checks iniciais passaram;
a falha de título impediu os checks posteriores de IPC nessa primeira rodada.
A segunda rodada passou nos 13 checks com o mesmo setup e payload. O harness
obtém a versão do manifesto do payload, prova que seus bytes estão incorporados
no setup e confere os metadados Windows antes de exigir título e marca exatos.
O relatório registra `installation_executed:false`, `product_modified:false`,
destino descartável sem produto instalado e encerramento do processo criado.
A captura `analysis/CatHorizon-Setup-0.3.0.png` preserva os bytes desse wizard:
880×610, 105.792 bytes, SHA-256
`53ea4fe9745e3db95841962f37cd55ea291751e8a506b1c69615fba8a8de98a4`.

Após o usuário solicitar expressamente a instalação, a coordenação executou
instalação e reinstalação reais da `0.3.0`, ambas em 100%, com 39 arquivos
conferidos por execução. Uma verificação adicional comparou o manifesto instalado
byte a byte com o manifesto do payload aprovado e reconferiu seus 39 arquivos.
Registro de desinstalação, PATH e atalhos do Menu Iniciar passaram nos contratos
do harness. Os backups da instalação anterior foram mantidos pelo instalador.
Sete arquivos protegidos, incluindo configuração original, integrações, Auto JB
e Studio, conservaram seus bytes. As preferências de rede também permaneceram
iguais, sem precisar de restauração. O banco de sessões e seu WAL permaneceram iguais antes da primeira
abertura. Uma cópia privada de recuperação SQLite foi feita fora do projeto.

A abertura instalada passou em oito checks: versão da API e da tela, título,
bridge Rust, PID do motor, ausência de botões promocionais e preservação Auto JB.
Não houve solicitação a modelos. O aplicativo foi reaberto pelo atalho gráfico
instalado e sua janela ficou aberta para o usuário. Essa abertura normal pode
atualizar bancos, caches e geometria; não se declara perfil integralmente imutável
após uso. WARP existente foi reutilizado, sem prova de um MSI novo.

A distribuição permanece uma pré-release para avaliação. `final-delivery.json`
registra a identidade da embalagem final e a cópia Desktop;
`publication-verification.json` registra separadamente o resultado remoto,
sem incluí-lo como prova do build.
Os manifestos mantêm `runtimeParityVerified:false`; a prova do pacote não
declara conclusão de instalação nem publicação.
