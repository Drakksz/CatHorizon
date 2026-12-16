# CatHorizon 0.10.1 para Windows x64

Baixe **CatHorizon-Setup.exe**. O instalador já inclui o pacote completo. Confira o SHA-256 em `SHA256SUMS`.

**Para atualizar a 0.10.0:** termine as tarefas, guarde rascunhos importantes, pressione **Ctrl+Shift+Q** e confirme a saída. Aguarde o encerramento antes de executar o instalador.

## Conversas e janela

- A janela restaura as abas locais salvas, a ordem, a conversa ativa e os rascunhos. Voltar ao Início mantém a prévia aberta.
- Se a versão anterior deixou a lista vazia, use **Início > Reabrir conversas recentes**, marque os chats e clique em **Abrir selecionadas**. Essa escolha evita reabrir uma conversa que você fechou de propósito. Textos que não chegaram a ser salvos não podem ser reconstruídos.
- Com a janela carregada, o **X** nativo e **Alt+F4** minimizam e mantêm as tarefas em andamento. Os botões internos duplicados foram removidos.
- Para encerrar, clique com o botão direito no ícone do CatHorizon na barra de tarefas e escolha **Exit**, ou pressione **Ctrl+Shift+Q**. Confirme para salvar e sair. Tarefas interrompidas não reiniciam. Quando minimizado, o gato também oferece **Exit** perto do relógio.

## Editor e terminal

- Com o **Enhancer** ativado, Enter, Enviar e a fila acionam a revisão automática. Você pode continuar editando durante a espera. A edição mais nova prevalece. O envio automático continua sendo uma opção separada.
- Um único seletor reúne os níveis de raciocínio do modelo. **Manual · max** fixa a escolha; **Ultra Max · max** acompanha o modelo selecionado.
- Para falhas do provedor identificadas como `upstream_error`, HTTP 502, 503 ou 504, o chat tenta novamente no máximo uma vez por etapa. Respostas parciais são preservadas. O aplicativo respeita a recusa de repetição e evita esperas automáticas acima de dez segundos nesses casos.
- O terminal exibe o gato pixelado centralizado conforme a largura disponível. O README agora apresenta o programa, a instalação e o uso.

[Guia de uso](https://github.com/Drakksz/CatHorizon/blob/v0.10.1/USO.md) · [Validação e limites](https://github.com/Drakksz/CatHorizon/blob/v0.10.1/analysis/version-0.10.1-validation.md)

## Registro posterior na branch

A `v0.10.1` foi publicada stable/latest no commit `6f906af3f7795030a2e3f9f6eb8f4d1a1a40f08f`, com [28 anexos conferidos](release-0.10.1-publication-verification.json). O Setup foi entregue sozinho no Desktop; a instalação permanece manual. A [limpeza identificada](release-0.10.1-cleanup-preservation.json) preservou fontes e pacote instalado. Esta seção atualiza somente a branch: o texto da release, a tag, o ZIP de fontes e os anexos públicos mantêm o freeze original.
