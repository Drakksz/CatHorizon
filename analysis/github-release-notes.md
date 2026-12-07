CatHorizon 0.1.3 corrige a abertura pelos atalhos gráficos para iniciar sem
janela de console, mantendo o terminal disponível para a CLI.

- Os atalhos gráficos usam `wscript.exe //B //NoLogo` e `installer/launch.vbs`.
  O PowerShell continua responsável pelo ciclo de vida do Tor e pelos erros
  de inicialização, com execução oculta e espera até sua conclusão.
- O atalho CLI conserva `-NoExit`, mantendo a janela aberta para os comandos.
- O launcher respeita a seleção atual de rede: Tor habilitado no instalador
  não provoca bootstrap quando WARP está escolhido.
- O desinstalador reconhece atalhos com `launch.ps1` e `launch.vbs`,
  normalizando as barras dos caminhos antes da comparação.
- O utilitário WARP reconhece `Connected` sem prefixo, distingue ausência de
  registro de outras falhas e evita repetir a consulta inicial de status.
- A inicialização do proxy local espera somente o launcher, preservando o
  serviço persistente. O health check limita a espera de leitura e escrita.
- O host verifica a integridade em paralelo à preparação da rede, mantendo
  ambas como requisitos para iniciar o motor.
- Os caminhos corrigidos de Tor propagam falhas sem repetir o pedido pelo
  transporte direto; as demais rotas conservam sua seleção.
- Os diagnósticos revistos de proxy/SOCKS/curl usam metadados permitidos,
  sem persistir valores sensíveis de cabeçalhos ou conteúdo das respostas.
- A remoção de skills valida a entrada do inventário, recusa caminhos
  arbitrários e links/junctions e informa o resultado real da operação.
- O modo DEFAULT preserva o `maxTokens` recebido, mantendo os orçamentos e o
  reasoning das escolhas explícitas. O limite corrigido foi confirmado no
  pedido Xingchi da instalação final.

A revisão `20261207-072223-8bf0ed` passou em instalação e reinstalação em 100%,
com 38 arquivos por execução, atalhos gráficos sem console, CLI interativa e
preferências Auto JB preservadas. No motor final passaram cinco contratos da
API, 56 do gateway e 56 do editor, com fixtures locais. Binários e hashes:
`analysis/release-0.1.3-build.json`.
O aplicativo instalado passou em 18 verificações, sem erros JavaScript, com
FreeGG/Gemini Carbon HTTP 200 na interface e gateway próprio OVH HTTP 200,
catálogo separado e recusa anônima 401. Xingchi foi validado independentemente
pela CLI instalada. A GUI do gateway passou em 23 verificações.
Os comparativos instalados de abertura e Xingchi estão disponíveis, com n=1
e condições de cache distintas entre rodadas; não garantem paridade de
velocidade nem atribuem a variação ao ajuste do limite de saída.
Kaspersky concluiu a varredura dos arquivos finais sem detecções nos objetos
processados. O relatório técnico registra o modo `Report only`, o uso de cache
e o exame separado do payload descompactado, sem garantia de ausência de malware.

Auditoria de segurança, medições de abertura e validações desta revisão:
`analysis/version-0.1.3-validation.md`. As evidências publicadas da `0.1.2`
permanecem em `analysis/version-0.1.2-validation.md`, com seus hashes e resultados
originais; não são aprovações da `0.1.3`.

Artefatos: `dist/release-0.1.3`; release: `v0.1.3`; captura:
`CatHorizon-0.1.3.png`; destino de entrega:
`%USERPROFILE%\Desktop\CatHorizon-0.1.3`. Identificação e hashes:
`release.json` e `SHA256SUMS`.

Windows x64, WebView2 e runtimes Visual C++/OpenMP são necessários. A instalação
padrão fica em `%LOCALAPPDATA%\Programs\CatHorizon`; uso e configuração em `USO.md`.
Protocolos, contas, quotas e disponibilidade dos serviços externos continuam
valendo. O limite histórico do AgentRouter GPT/DeepSeek é `400 content-blocked`.
