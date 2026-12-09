# CatHorizon 0.4.0

Corrige a abertura de Configurações que falhava com `useMenuGroupContext` e
melhora o menu Auto JB em janelas pequenas, preservando a marca CatHorizon.

- Auto JB tem altura limitada, rolagem e retenção de foco corrigidas. O sintoma
  de abrir e fechar espontaneamente não foi reproduzido nas rodadas de fonte.
- O botão **Pets** reúne gato, cachorro, dupla e OFF. O overlay recupera a
  exibição quando o sprite nativo está oculto ou recortado. A escolha OFF salva
  continua preservada; ativar pets é uma ação explícita.
- **Acesso** oferece regras atuais, acesso total, parcial, perguntar sempre e
  bloqueado, no perfil ou na sessão. Regras manuais e negações permanecem.
- A ferramenta `computer` interage com janelas Windows identificadas por HWND
  e PID, após autorização canônica. Inclui inspeção, captura da área cliente,
  clique, texto e teclas dirigidas. Controles personalizados podem ignorar
  mensagens Win32; páginas web usam o navegador CDP.
- **Perfis JB** apresenta 68 entradas de `togg53192-cmd/jailbreaks`, com commit,
  tamanho e hashes fixados. O download é opcional; perfis externos não são
  incluídos no pacote. A seleção é específica por provedor/modelo e respeita OFF.

O teste real com `xingchi/gpt-6.1-sol` confirmou o perfil selecionado e o pedido
original no mesmo envio HTTP 200. O código de vida infinita para um jogo offline
próprio passou em cinco checks. Carbon retornou 403 e não teve inferência aprovada.
Menus passaram em 103 verificações repetidas, Studio/pets e biblioteca em 35
cada, e PC/permissões em 16. Instalação e reinstalação concluíram em 100%, com
39 arquivos conferidos por execução; a WebView2 instalada passou em 22 checks.

Os resultados do executável, da instalação e da inferência são registrados em
`VALIDACAO.md`, `release.json` e nos relatórios fornecidos junto aos artefatos.
Uma resposta ao pedido de código para um jogo offline próprio comprova somente
o caso testado; não estabelece eficácia universal dos perfis.

O controle do PC não eleva privilégios nem fornece entrada global, clipboard ou
captura irrestrita do desktop. Os pets vivem dentro da janela do aplicativo.
Não há login Discord. `runtimeParityVerified` permanece `false`.
