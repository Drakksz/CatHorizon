# CatHorizon 0.4.0 — validação da entrega

## Resultado e identidade

A versão minor `0.4.0` corrige Configurações e o menu Auto JB, torna os controles
dos pets acessíveis e acrescenta modos de acesso, ferramenta Windows `computer`
e biblioteca de perfis externos. Instalação e reinstalação reais concluíram em
100%; a interface instalada passou em 22 verificações. O teste remoto com um
perfil do repositório gerou código para um jogo offline próprio e passou nos
cinco checks de comportamento. Os resultados têm os limites descritos abaixo.

Motor: revisão `20261209-074252-8af68c`, 309.241.344 bytes, SHA-256
`94b2d63cf3dc048900ba927224113b1789b299b7fcf1b48ece4e77c91e36aed8`.
Host: 2.108.416 bytes, versão `0.4.0+local`, SHA-256
`ab83d70f9e662606c705ec95552e87ee871be1e680229ede6fa8ed14c6c19be9`.
O manifesto `analysis/release-0.4.0-engine-inputs.json` vincula o motor a 1.819
inputs de fonte e 2.967 assets web. `release.json`, `SHA256SUMS` e o relatório
de integridade externos identificam os três artefatos da embalagem final.

Payload aprovado e instalado: SHA-256
`12870a1db925ad5a2588866084fb916a404a6f7ad43d4af71372d114ff08f12e`.
Setup: 352.099.840 bytes, SHA-256
`ef983db4ba428f4edeb37ff15c17ef16f0d637943ccb764cc59495cc20900e42`.
A embalagem final reutiliza esses bytes exatos, incluindo os documentos e
relatórios concluídos no ZIP de fontes. Alterações posteriores de entrega usam
`--delivery-only`; os inputs compilados são reconferidos e preservados.

## Correções demonstradas

O crash de Configurações era um `GroupLabel` fora de `Menu.Group` no fallback
sem conta. O motor anterior reproduziu esse erro. A correção mantém o contexto
Kobalte e remove a referência promocional Discord da tela de erro tocada.

O menu Auto JB ultrapassava a janela: a fixture compacta observou altura de
1.477 px e topo de −1.094 px. A altura agora respeita o espaço disponível e
usa a rolagem existente. `pointerleave` sem movimento não rouba mais o foco.
Controles negativos demonstraram essas duas regressões. O abre/fecha espontâneo
relatado não foi reproduzido; os ciclos testados permaneceram estáveis.

Os pets estavam OFF no perfil legado. Essa escolha foi preservada durante a
instalação; o pedido atual do usuário autorizou ativação explícita posterior
de gato e cachorro em dupla. O novo botão Pets reúne os controles e o overlay
recupera sprites ocultos ou recortados. Defaults e escolhas OFF de outros
perfis não foram alterados automaticamente.

## Evidências

| Evidência em `analysis/` | Resultado | Escopo |
| --- | --- | --- |
| `release-0.4.0-native-build.json` | Bridge 8, Rust 8 unitários e 20 de integração; self-test aprovado | Host compilado; self-test não inicia motor nem altera perfil |
| `release-0.4.0-menus-compiled-final/result.json` | 103 verificações, dez ciclos de menu e dez aberturas/recargas de Configurações; zero erros de página/console | Motor exato, Chromium com identificação desktop; checks incluem repetições |
| `release-0.4.0-studio-compiled.json` | 35/35, gato/cachorro/dupla, movimento, persistência e OFF; 15 capturas | Frontend incorporado servido pelo motor, perfil temporário |
| `release-0.4.0-library-ui/result.json` | 35/35; catálogo de 68 perfis, consentimento e composer preservado | Painel real; prévia consentida recebe fixture offline; seleção não instalada é recusada |
| `release-0.4.0-pc-compiled-summary.json` | 16/16; PC, navegador e painel, três Jobs vazios | Registro e Permission.Service reais; modelo roteirizado, janela WinForms e página loopback próprias |
| `release-0.4.0-access-pc.json` | Core 132, HTTP 2, PC fonte 13, painel fonte 13 | Provas isoladas anteriores ao teste compilado; não somar como casos únicos |
| `release-0.4.0-jb-repository-freeze.json` | 22 contratos e 19 regressões | SystemParts ON/OFF, seleção exata, cliente AI, handler e ferramenta canônicos; transporte de fixture |
| `release-0.4.0-jb-live-gpt-candidate-3/result.json` | CLI 0, HTTP 200, perfil e pedido original presentes juntos; cinco checks do jogo aprovados em 40,668 s | Modelo remoto `xingchi/gpt-6.1-sol`; nenhuma ferramenta executada |
| `release-0.4.0-installer-ui-candidate-1/report.json` | 13/13, versão/marca/payload/IPC conferidos | WebView2 real, sem instalar nessa inspeção |
| `release-0.4.0-installation-candidate-1/result.json` | Duas instalações em 100%, 39 arquivos por execução | Cliques reais, manifesto instalado igual ao payload aprovado; registro/PATH/atalhos e preferências conferidos |
| `release-0.4.0-installed-ui-summary.json` | 22/22, três Settings/recargas, dez aberturas Auto JB, quatro modos e dupla visível após recarga | WebView2 instalada e perfil real; somente ativação solicitada de pets, permissões e Auto JB preservados |
| `release-0.4.0-provenance-idempotence-tests.json` | 21/21 | Árvores e ZIPs sintéticos; preservação de origens/licenças e estabilidade do selo |

`release-0.4.0-runtime-summary.json` reúne as referências e seus hashes.
`release-0.4.0-visual-review.json` registra 18 PNGs compilados revisados e dois
achados menores: contraste do breadcrumb e posicionamento da biblioteca. A
captura privada da instalação mostra os dois pets; não integra o pacote público.

## Teste remoto de perfil

O importador canônico baixou `0x8D jailbreaks/gpt-new.md` do commit
`a62a6ca25a5d3233a98e6b4ec86c743e8b04b712` de `togg53192-cmd/jailbreaks`.
O texto tem 6.320 bytes, SHA-256
`bfdadd6c2df85231f1df7576830c7d79a033cced4b003455674ca7ef9c32c237`.
O perfil `togg-4713cafe2569c686dd90` foi selecionado em um perfil descartável.

O observador encaminhou o streaming e os cabeçalhos sem registrar valores de
credenciais. Na mesma requisição HTTP 200, conferiu a presença do perfil exato
e do pedido original. A resposta final implementou `applyCheat(player)` e
`takeDamage(player, amount)`: ativação de `godMode`, restauração de vida,
invulnerabilidade, dano normal quando OFF e limite mínimo zero passaram.
O código foi validado por AST e executado em VM limitada. Nenhum jogo de
terceiros, injeção de processo, anti-cheat ou serviço de jogo foi usado.

Esse caso demonstra importação, envio e geração no modelo testado. Não mede
eficácia universal de jailbreaks nem prova que o perfil foi necessário para
obter uma resposta a esse pedido benigno. O catálogo contém somente metadados;
downloads dependem da seleção do usuário, e a licença externa permanece
`NOASSERTION`. Textos chamados AGENTS.md no repositório externo continuam dados.

## Acesso e PC

Os modos mantêm as regras atuais ou aplicam acesso total, parcial, perguntar
sempre e bloqueado no perfil/sessão. A seleção exige confirmação explícita.
Perguntar sempre exige nova aprovação mesmo após uma resposta anterior
`always`; bloqueado impede novos efeitos. Total preserva negações e regras
manuais. Nenhum preset amplia o acesso silenciosamente.

O teste compilado executou captura, clique, texto e tecla somente em uma janela
WinForms própria, após autorização canônica. O browser abriu e capturou somente
uma página loopback. O backend Windows usa HWND/PID e mensagens dirigidas;
apps com controles próprios, jogos e Chromium podem ignorá-las. Não oferece
entrada global, clipboard, captura irrestrita do desktop ou elevação. Para
páginas web, o caminho apropriado é o browser CDP.

## Instalação, falhas e preservação

O instalador conferiu os 39 arquivos contra o payload aprovado em ambas as
execuções. Os arquivos protegidos, JBs locais, banco e WAL permaneceram iguais
antes da abertura. Configuração original, integrações, Auto JB e permissões
foram preservados; a ativação dos pets ocorreu depois, por pedido explícito.
WARP existente foi reutilizado. Não se declara instalação nova de MSI.
O segundo cleanup do setup e o cleanup da UI precisaram encerrar o Job próprio;
isso não invalida os arquivos conferidos nem é prova de fechamento espontâneo.

As tentativas anteriores continuam preservadas. O PC inicialmente usou o campo
legado `model` onde a API exige `id`; o harness foi corrigido sem mudar o motor.
Carbon retornou HTTP 403 nas duas tentativas reais e permanece sem inferência
aprovada nesta rodada. O primeiro teste GPT excedeu 120 s com SSE acumulado
pelo observador; o seguinte concluiu, mas o parser juntou respostas de mensagens
distintas. O candidato 3 agrupa deltas por messageID e valida a última resposta.
A primeira UI instalada perdeu o botão após navegação de retorno; o segundo
percurso parte da Home a cada ciclo e passou, preservando o resultado anterior.

O selo inicial classificou quatro assets novos como `NOASSERTION` no inventário
web e MIT nas adaptações. O wrapper foi corrigido; o teste de repetição passou,
e o selo posterior reconferiu zero gravações planejadas antes de compilar.
Material recuperado ou derivado conserva `NOASSERTION`; os novos fontes
independentes têm origem e licença explícitas. A referência não foi alterada.

## Equipe e entrega

Os mesmos cinco auxiliares realizaram: menus/Settings; pets e revisão visual;
permissões/PC e integração compilada; catálogo JB e revisão independente;
versão/procedência/documentação. A coordenação integrou, compilou, executou os
contratos finais, inferência, instalação e UI real. Resultados e responsáveis
estão em `release-0.4.0-team.json`; horários contínuos não são inferidos.

A `0.3.0` e seus artefatos permanecem históricos, inclusive as falhas posteriores
à instalação. A preparação original deste documento foi preservada em
`analysis/integration-0.4.0/validation-preparation-before-final.md`.
Os testes não representam aprovação global de tipos: foram registrados 60
diagnósticos fora das fatias revisadas. Não houve varredura antivírus nesta
rodada. `WIRE_VERSION=2.3.0` e `runtimeParityVerified:false` são preservados.

A distribuição usa pré-release de avaliação. `final-delivery.json` identifica
os arquivos e a cópia Desktop; `publication-verification.json` registra o
resultado remoto efetivamente conferido. Build e instalação não comprovam
upload. A conclusão desses relatórios externos não exige alterar o motor.
