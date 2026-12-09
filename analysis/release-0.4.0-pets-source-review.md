# CatHorizon 0.4.0: pets no aplicativo — revisão de fonte

Responsável: auxiliar 2. Estado: arquivos deste escopo congelados. A integração,
compilação, instalação e publicação pertencem ao coordenador.

## Diagnóstico

O coordenador informou a leitura exclusiva dos campos `mascot` do perfil instalado:
`enabled=false`, `primary=cat`, `secondary=""`, `duo=false`, `scale=1`,
`position=right`, `glow=true`. Esta preferência OFF preservada da 0.2 explica a
ausência relatada. O auxiliar 2 não abriu nem alterou o perfil privado e não
atribui o diagnóstico a uma leitura própria.

Os defaults do core e do frontend continuam OFF. A leitura de um perfil legado
preserva os bytes, e uma gravação não relacionada preserva sua preferência de
pet. Não foi criada migração que reative pets silenciosamente. O pedido atual
autoriza o coordenador a ativar especificamente o pet durante a entrega 0.4.0,
com uma alteração explícita e delimitada, preservando as demais preferências.

Foram identificados dois riscos adicionais de renderização: o overlay dependia
exclusivamente de `[data-component=composer]` e sua detecção do componente nativo
aceitava a existência do nó sem verificar se estava visível ou recortado. Esses
riscos foram corrigidos e reproduzidos com fixtures no DOM do navegador isolado.
Eles não foram confirmados como causa da ausência no perfil privado.

## Alterações

- `source/packages/v5-web/assets/_assets/cathorizon-studio.js`: botão Pets no
  cabeçalho ou na posição flutuante; card de pets no início de Aparência;
  presets Gato, Cachorro, Gato + cachorro e Desativar pets; sete controles
  existentes preservados; dupla automática de gato/cachorro; feedback de erro
  de salvamento com recuperação da última preferência conhecida. O fallback
  aceita âncoras alternativas e cede ao sprite nativo somente quando ele
  corresponde ao pet escolhido e está integralmente visível.
- `source/packages/v5-web/assets/_assets/cathorizon-studio.css`: apresentação,
  estado e foco dos novos controles; espaçamento dos três botões flutuantes.
- `source/packages/core/test/cathorizon-studio-state.test.ts`: regressão de
  leitura de perfil 0.2 com OFF, preservação após gravação não relacionada e
  ativação somente mediante patch explícito.

`cathorizon-studio-state.ts` e `image-studio-C7X_PFT9.js` não foram alterados
por este escopo. Nenhum arquivo de menu/shell, permissões, prompts, versão ou
procedência foi editado. Preimages, diffs e hashes estão em
`analysis/pets-0.4.0/`; o manifesto final é `freeze.json`.

## Validação

- Bun 1.4.4, suíte `test/cathorizon-studio-state.test.ts` em perfil temporário:
  7 testes aprovados, 0 falhas, 57 asserções. Resultado em
  `analysis/pets-0.4.0/state-tests.txt`.
- `node --check source/packages/v5-web/assets/_assets/cathorizon-studio.js`:
  aprovado.
- `py -3.13 -B analysis/pets-0.4.0/check-served-pets.py --output analysis/pets-0.4.0/run-3`:
  43 verificações aprovadas, 0 falhas, 34 nomes de checks distintos, 10 PNGs,
  nenhum erro JavaScript de página. Algumas verificações dos mesmos controles
  são repetidas durante o percurso; essas contagens não representam testes
  independentes adicionais.

O harness serve os assets fontes atuais por HTTP loopback. A API é do motor
0.3.0 existente `f6c4f4f6c7bd971a8d72602aac9c4ca6883808ba99b42c3c4a80454c9cd9a9b4`,
iniciado com XDG, diretórios de usuário e banco inteiramente temporários. Usa
senha efêmera própria de QA, sem credenciais privadas. Browser e motor criados
pelo teste foram encerrados. Não houve build, instalação, sincronização,
publicação nem inferência.

O percurso real confirmou gato, cachorro e dupla no composer de nova sessão
com workspace temporário; dupla e cachorro em uma sessão persistida vazia;
reabertura do Studio; ida à rota real `/settings` e retorno à sessão;
persistência ON/dupla/OFF após reload; e restauração da preferência após uma
falha HTTP 503 deliberada no salvamento. A criação da sessão vazia não enviou
prompt, mensagem ou comando.

Fixtures adicionais removeram marcadores do composer ou ocultaram/recortaram
o sprite nativo somente no DOM descartável do navegador. Confirmaram fallback
pelas âncoras do editor, slot de nova sessão e host de pet, recuperação quando
o sprite está oculto/recortado e ausência de duplicata quando ele está visível.
As capturas do frontend íntegro foram feitas antes dessas mutações de fixture.

Os hashes dos quatro inputs pet observados e dos dez PNGs foram reconferidos
após o teste, sem divergência. As rodadas `run-1` e `run-2` permanecem como
histórico; `run-3/report.json` é a evidência da revisão final congelada.

## Capturas recomendadas

- `analysis/pets-0.4.0/run-3/04-new-session-duo.png`: gato e cachorro juntos no
  composer principal, com marca CatHorizon.
- `analysis/pets-0.4.0/run-3/07-persisted-session-duo.png`: dupla no composer
  de uma sessão persistida vazia.
- `analysis/pets-0.4.0/run-3/01-pet-controls-off.png`: controles visíveis no
  primeiro card de Aparência, preservando OFF legado.

## Limites e coordenação

Esta prova valida fonte servida, não o executável instalado 0.4.0. A Home sem
composer oferece o botão Pets; o pet é ancorado ao campo de mensagem quando
esse campo está presente. Não existe promessa de widget nativo na área de
trabalho. Os logs de console contêm recursos bloqueados intencionalmente pelo
harness e a falha HTTP 503 injetada; não se declara console sem erros.

O Orca CLI e `agent-browser` não estavam disponíveis; a captura foi realizada
com Playwright/Chromium isolado. A API Studio usada não é um mock; somente os
cenários de erro e de âncoras são fixtures identificadas.

Os resultados dos outros quatro auxiliares não foram auditados por este agente.
O coordenador deve integrar os hashes e relatórios na procedência, compilar e
testar o produto final, incluindo ativação explícita solicitada no perfil
instalado. Nenhuma publicação foi realizada neste escopo.
