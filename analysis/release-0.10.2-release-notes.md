# CatHorizon 0.10.2

## Fechamento da janela

X e Alt+F4 passam pelo pedido de confirmação e pelo salvamento antes de encerrar. Exit no menu do ícone da barra de tarefas e Ctrl+Shift+Q usam o mesmo fluxo. Minimizar mantém as tarefas em execução; cancelar a saída preserva janela e rascunho.

Uma notificação tardia de restauração já não substitui um `AskExit` pendente. O QA nativo final exercitou host, motor e WebView2 em perfil descartável, incluindo saída natural por X e Alt+F4, reabertura e preservação de estado, rascunho e maximização. Gestos físicos do Explorer permanecem fora dessa prova.

## Recuperação do Enhancer

Quando a revisão remota falha, a interface identifica a proposta disponível como **Revisão local sem IA** e informa a falha da IA remota. O aviso anterior podia sugerir que uma IA local estava desativada. A geração local é identificada como revisão sem IA.

**Tentar IA novamente** pede uma nova revisão remota do prompt original. Essa ação mantém a proposta editável e espera o envio manual após o resultado. OFF continua impedindo a chamada; cancelar, editar durante a tentativa ou receber uma resposta tardia preserva o rascunho atual. Uma nova falha mantém a revisão disponível e a opção de restaurar o original.

Os contratos de fila, `promptEnhancerReviewed`, provider, protocolo e esforço foram preservados. A correção mantém a opção geral de envio automático separada da ação de tentar novamente. O core remoto não recebeu alteração nesta correção.

## Verificações e limites

Foram aprovados **34 casos do Enhancer e cinco de recuperação com os assets extraídos do motor selecionado**, além de **17 testes bridge, 39 Rust, três novos da máquina de revisão e 17 contratos de procedência**. O QA nativo final também passou com os binários exatos. Os casos compilados usam API loopback sintética e `real_model_calls=0`; não demonstram inferência remota nem disponibilidade contínua de upstream. Uma resposta remota a prompt sintético foi observada no diagnóstico, separadamente desses testes.

A distribuição foi conferida e a [instalação GUI](release-0.10.2-installation.json) concluiu em 100%, com 39/39 arquivos do payload iguais. Entre 2.714 arquivos de perfil comparados, 2.712 ficaram inalterados; dois temporários mudaram/foram removidos e um lock PTY ocupado não foi hashado. A publicação permanece pendente. Os recibos, as identidades e os limites estão na [validação 0.10.2](version-0.10.2-validation.md).
