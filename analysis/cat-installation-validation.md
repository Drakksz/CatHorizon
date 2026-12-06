# Instalação e reinstalação reais da marca de gato

O setup CatHorizon com o novo ícone foi executado pelo botão Instalar real,
duas vezes, no perfil atual autorizado. As duas operações chegaram a 100%.
Foram verificados os 37 arquivos instalados, os atalhos do Menu Iniciar, o
segmento `bin` no PATH do usuário e o registro de desinstalação.

O perfil era novo: Auto JB iniciou com `enabled=true` e `profile=auto`.
A reinstalação preservou os mesmos bytes de preferência. O WARP assinado
existente foi reutilizado e permaneceu `Connected`, com rede saudável.
Nenhum MSI Cloudflare novo foi necessário e nenhuma chamada de modelo foi feita.

O teste detectou que o cliente WARP inclui `(user set)` antes de `Mode:`.
O parser foi ajustado e as 45 regressões offline passaram antes da execução
real. O novo gato foi inspecionado nas capturas de instalação e reinstalação.

O executável instalado fica em `%LOCALAPPDATA%\Programs\CatHorizon\CatHorizon.exe`.
Os hashes e a evidência detalhada estão em `cat-installation-validation.json`
e `real-install-cat-01/result.json`. O backup da instalação anterior gerado
pelo setup foi preservado. A validação não demonstra todos os serviços externos
ou equivalência integral com o aplicativo de referência.
