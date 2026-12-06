CatHorizon 0.1.0 para Windows x64: primeira versão com numeração própria do projeto, com a marca de gato no aplicativo, no instalador e na interface.

O número 5.0.0 identificava a referência de origem. CatHorizon passa a usar 0.1.0 no motor, na interface, nos metadados Windows e no registro de instalação. Os avisos de origem e as licenças são preservados.

- Removidos os botões Discord e GambiarraAPI do rodapé.
- Adicionado `AGENTS.md` com contexto do programa, builds e uso de Caveman, Dora e outras skills quando aplicáveis.
- Corrigida a reinstalação quando terminais ou watchers mantêm a pasta aberta. Os arquivos anteriores ficam em backup; uma falha na atualização restaura as entradas já substituídas e é informada pelo instalador.
- Auto JB com perfis e persistência; ON/auto em instalações com perfil novo, preservando preferências existentes.
- WARP: instalação automática quando ausente, reutilização de instalação assinada e verificação de conexão/proxy. UAC normal do Windows preservado.
- Voz local Whisper com modelo incluído, sessões, agentes, extensões, marketplace e Image Studio.
- Instalador, pacote sem instalação e fontes com manifestos SHA-256.
- Instalação e reinstalação reais aprovadas: arquivos, atalhos, PATH, registro e preservação do Auto JB conferidos. WARP existente reutilizado e conectado.

Baixe `CatHorizon-Setup.exe`. O destino padrão é `%LOCALAPPDATA%\Programs\CatHorizon`. O pacote `CatHorizon-Payload.zip` permite execução sem instalação. Windows x64, WebView2 e runtimes Visual C++/OpenMP são necessários.

Os avisos de origem e licença acompanham o projeto. Os hosts e a nova arte são MIT; materiais V5 exclusivos sem licença identificada permanecem `NOASSERTION`. A interface recuperada está em JavaScript legível; a árvore TSX original não foi recuperada. Não se declara paridade integral com todos os serviços externos.
