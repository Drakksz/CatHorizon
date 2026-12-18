# CatHorizon 0.10.3

## Fluidez da interface

O cartão de atividade da tela inicial reconstruía seus elementos a cada quadro. O observador global detectava essas próprias alterações e agendava outra sincronização. Com o HUD ativo e dados disponíveis, esse ciclo mantinha a interface ocupada mesmo sem interação.

A sincronização agora reutiliza o cartão enquanto o snapshot de uso permanece igual. O observador ignora alterações das superfícies do Studio e a atualização de texto da conversa, preservando a detecção de montagem e remoção dos elementos usados pelo Studio. Dados novos, troca de tela e restauração das superfícies continuam atualizando o conteúdo.

## Auto JB e aparência

Com Auto JB ligado, o gato e o cachorro da dupla ficam vermelhos, com chifres, sobrancelhas inclinadas e presas. As poses e a interação de carinho permanecem disponíveis. O estado global governa a aparência também quando o botão do compositor não está montado.

A paleta temporária cobre a janela, o compositor, o seletor de raciocínio, menus, configurações e Studio. Desligar Auto JB restaura as cores e preferências anteriores; a troca visual não grava outro tema nem altera a escolha de esforço. As outras opções de pets mantêm seus desenhos existentes.

## Verificações e limites

No Chromium 140.0.7339.16, com assets reais e API local sintética, o cenário parado passou de 85 reconstruções do cartão e 87 layouts em 1510 ms para zero reconstruções e zero layouts em 1501 ms. O tempo de trabalho observado caiu de 1,527 s para 0,329 s na mesma janela de amostragem. São medidas desse cenário, sem promessa de desempenho universal.

Os cenários de navegação preservaram histórico, ordem e rascunhos. Os testes visuais conferiram o vermelho, os chifres e a restauração de pixels, paleta e preferências ao desligar Auto JB, inclusive com cores personalizadas. Os controles nativos de escala também acompanham o vermelho.

Os recibos e o estado de distribuição estão na [validação](version-0.10.3-validation.md). Os testes de interface usam conversas, provedores e ponte nativa sintéticos, sem inferência de modelo ou leitura do perfil pessoal. A release 0.10.2 permanece imutável.
