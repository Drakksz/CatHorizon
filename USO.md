# Usar CatHorizon 0.1.0

A revisão atual usa o ícone de gato e a versão própria `0.1.0`. Os resultados
de instalação, reinstalação e abertura estão em `analysis/version-0.1.0-validation.md`.

## Instalar

Abra `CatHorizon-Setup.exe` na pasta da entrega. O destino padrão é
`%LOCALAPPDATA%\Programs\CatHorizon`; o botão **Alterar** permite outro destino.

O wizard conserva as três opções do original:

- **Conexão otimizada:** instala e conecta o Cloudflare WARP automaticamente
  e prepara o Tor empacotado. Uma instalação assinada existente é reutilizada.
  Quando precisa instalar, o MSI oficial usa modo passivo; o UAC normal do
  Windows pode solicitar elevação. O instalador verifica `Connected` e o proxy
  local antes de informar conclusão.
- **Atalhos no Windows:** acrescenta o atalho da Área de Trabalho. Os atalhos
  de aplicativo e terminal também ficam no Menu Iniciar.
- **Comando no Terminal:** acrescenta `bin` da instalação ao PATH do usuário.
  Abra outro terminal depois da instalação para usar `cathorizon`.

Para reinstalar, feche o CatHorizon antes de executar o setup. Terminais e
watchers que mantêm somente a pasta aberta podem continuar em execução. O
instalador preserva as entradas substituídas em uma pasta `.cathorizon-backup-*`
ao lado da instalação e tenta restaurá-las se a publicação dos arquivos falhar.
Preferências em `%LOCALAPPDATA%\CatHorizon` são preservadas.

O Windows precisa do Microsoft Edge WebView2 Runtime. Os componentes de voz
também dependem das bibliotecas Visual C++ x64, incluindo OpenMP. O instalador
informa se WebView2 estiver ausente. Não há instaladores desses runtimes no
payload original ou nesta entrega.

Desmarcar a opção de rede evita as operações de instalação escolhidas no
wizard. O motor preserva o comportamento V5 de preparar a saída de rede no
startup; a auto-rotação e a seleção de saída são preferências distintas.

## Abrir sem instalar

Extraia `CatHorizon-Payload.zip` para uma pasta. Abra `CatHorizon.exe` para a
interface ou `CatHorizon-CLI.cmd` para o terminal. Mantenha `engine`, os
manifestos e as dependências ao lado do aplicativo. Não é necessário copiar
arquivos para a pasta do GambiarraInfinite.

CLI e desktop compartilham o perfil `%LOCALAPPDATA%\CatHorizon`.
O modo sem instalação também usa esse perfil.

## Auto JB, voz e recursos V5

Auto JB inicia em ON/auto após instalar em um perfil novo. Uma escolha anterior,
inclusive OFF ou conteúdo personalizado, é preservada. O toggle e os perfis
ficam nos controles da interface e nas configurações.

Auto JB, perfis, presets, Auto WARP, Tor, voz local, imagem, marketplace e
demais módulos V5 recuperados foram preservados no motor. A voz usa o
Whisper e o modelo incluídos; gravar áudio exige permissão para o microfone.

Os relatórios em `analysis` distinguem código presente, testes locais e
serviços externos não exercitados. A compilação não demonstra execução de
todos os recursos ou equivalência integral com o original.

## Fontes e verificação

`CatHorizon-Source.zip` contém a base pública modificada, textos V5 integrados,
JavaScript recuperado da interface, hosts Rust, ferramentas, avisos e
relatórios. A árvore TSX original da interface não foi recuperada. Os
manifestos em `source/packages/v5-recovery` e `source/packages/v5-web`
registram as origens e os hashes.

`SHA256SUMS` e `release.json` identificam os artefatos da entrega.
`integrity-verification.json` registra a conferência dos inventários e dos
bytes do payload embutidos no setup. Hashes verificam consistência dos
arquivos; esta entrega não possui assinatura Authenticode própria.

As instruções de recompilação estão em `README.md`. A licença da base
pública e os avisos de terceiros foram preservados; materiais V5 sem
licença identificada permanecem classificados como `NOASSERTION` em
`notices/RECOVERED-SOURCE.md` e `notices/ASSETS.md`.
