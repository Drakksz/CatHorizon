# Valida??o do CatHorizon 0.1.0

A instala??o e reinstala??o reais terminaram em 100%. Os 37 arquivos do payload,
os atalhos do Menu Iniciar, o PATH e o registro de desinstala??o foram conferidos
nas duas execu??es. O registro informa a vers?o 0.1.0. As prefer?ncias existentes
do Auto JB foram preservadas byte a byte.

A aplica??o instalada abriu na WebView2 real, exibiu `v0.1.0+local` e respondeu
HTTP 200 na API com vers?o `0.1.0`. Os dois bot?es Discord e GambiarraAPI est?o
ausentes; Marketplace e Usage reset permanecem dispon?veis. A marca de gato foi
conferida na captura. Nenhum erro JavaScript foi observado.

## Evid?ncias

- `version-0.1.0-build.json`: vers?es Windows, hashes e revis?o do build.
- `version-0.1.0-engine.json`: CLI `--version`/`--help`, API, autentica??o,
  m?dulos incorporados e pareamento com cookie; quatro contratos HTTP aprovados.
- `version-0.1.0-installation.json`: instala??o e reinstala??o reais aprovadas.
- `version-0.1.0-installed-app.json`: oito verifica??es aprovadas na aplica??o.
- `version-0.1.0-installer-regressions.json`: 11 testes Rust, formata??o e
  clippy com todos os alvos e avisos tratados como erro.
- `version-0.1.0-agents-verifier.json`: seis contraexemplos de integridade,
  incluindo recusa de fontes com vers?o diferente do payload.
- [Captura da aplica??o instalada](https://github.com/Drakksz/CatHorizon/releases/download/v0.1.0/CatHorizon-0.1.0.png).

## Corre??o da reinstala??o

As duas primeiras tentativas encontraram `os error 32`. Fechar o CatHorizon n?o
liberou a pasta: OpenCode e ai-memory ainda mantinham handles para o diret?rio.
A corre??o preserva a raiz quando apenas ela est? bloqueada e publica os filhos,
com backup das entradas anteriores e revers?o em caso de falha. Nenhum desses
processos foi encerrado. As duas regress?es novas usam handles reais do Windows:
uma comprova atualiza??o com pasta aberta e preserva??o dos bytes anteriores;
a outra bloqueia um arquivo e comprova restaura??o das entradas j? substitu?das.

O instalador corrigido foi ent?o executado duas vezes no perfil real. O WARP
existente permaneceu `Connected`, com `Network: healthy`. As tr?s op??es do
wizard ficaram marcadas nas duas execu??es. N?o foi necess?rio instalar um MSI
novo.

## Escopo

O `AGENTS.md` foi adicionado ao projeto e ? sele??o obrigat?ria do arquivo de
fontes, com contexto do programa, build e uso de Caveman e Dora quando aplic?vel.
A numera??o pr?pria come?a em 0.1.0; vers?es e licen?as hist?ricas s?o preservadas.
O Auto JB estava salvo em OFF e permaneceu OFF. N?o houve chamadas de modelo;
os testes desta revis?o n?o demonstram efic?cia de instru??es sobre modelos
remotos nem equival?ncia integral com o programa de refer?ncia. Os processos
criados pelas verifica??es foram encerrados.
