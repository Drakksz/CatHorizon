# CatHorizon 0.1.0 — entrega

O aplicativo e o instalador Windows x64 foram compilados. A entrega fica em
`dist/release-0.1.0` e usa o motor V5 reconstruído, não o executável original
extraído. Os arquivos originais permanecem como referências de análise.

`0.1.0` inicia a numeração própria do CatHorizon. `5.0.0` permanece como versão
da referência de origem e nos relatórios históricos; as licenças e atribuições
existentes continuam preservadas.

A marca atual usa um gato próprio de óculos pixelados, preservando a composição
monocromática e o losango. A troca cobre ícones PE/Tao, splash, wizard, logos,
favicons e a variante vermelha do Auto JB. Arte vetorial e derivados estão em
`assets/`, sob licença MIT; referências antigas permanecem somente na análise
local. Os hashes atuais ficam em `release.json` e `SHA256SUMS`.

O wizard anterior corrigido passou na WebView2 real em 880×610, incluindo as
três opções e suas mensagens. A instalação e reinstalação reais da revisão com
gato têm resultado próprio em `analysis/cat-installation-validation.json`.

## Arquivos

- `CatHorizon-Setup.exe`: instalador com o payload real embutido;
- `CatHorizon-Payload.zip`: aplicativo, CLI, modelo Whisper e helpers;
- `CatHorizon-Source.zip`: base pública modificada, textos V5 integrados,
  interface em JavaScript, hosts Rust e ferramentas de reprodução;
- `release.json`, `SHA256SUMS` e `integrity-verification.json`: identificação
  e conferência de integridade dos artefatos.

O guia `USO.md` explica instalação, execução sem instalação, opções de rede,
perfil compartilhado e pré-requisitos.

Ao instalar, Auto JB inicia em ON/auto somente em perfis novos; configurações
existentes são preservadas. A opção de rede marcada instala WARP quando
ausente ou reutiliza sua instalação assinada, conecta e verifica o proxy.
O fluxo é automático após clicar Instalar, mantendo o UAC normal do Windows.

## Reconstrução e recursos

O motor CatHorizon 0.1.0 integra 76 módulos e 2.878 assets da interface V5. Auto JB,
perfis, presets, Auto WARP/Tor, imagem, Whisper, marketplace, gateway local,
exportação, extensões e os demais módulos recuperados foram preservados.
O inventário em `analysis/v5-features.json` vincula cada família às fontes e
aos consumidores observados; presença de código não equivale a teste de
todos os caminhos ou de serviços externos.

O splash e a interface do instalador derivam dos templates recuperados,
preservando layout, estilos, animações e ícones. A janela do instalador usa
880 × 610 unidades lógicas. Os hosts Windows são implementações independentes
em Rust/Tao/Wry/WebView2. Seus metadados identificam CatHorizon 0.1.0.

A base pública isolada não correspondia ao V5: faltavam módulos de voz local,
imagem, Auto JB e outras integrações. A versão final usa as diferenças
recuperadas dos sourcemaps e os assets web V5, com hashes de procedência.
A árvore TSX original da interface não foi recuperada; o JavaScript gerado
foi preservado em formato legível e integrado ao build reproduzível.

## Verificações concluídas

Os resultados atuais da versão `0.1.0` estão em
`analysis/version-0.1.0-validation.md`. Incluem a versão da CLI e da API, remoção
dos dois botões do rodapé, instalação e abertura reais. O instalador tem 11
regressões aprovadas e clippy sem avisos, incluindo pasta aberta e restauração
após falha por arquivo bloqueado. O `AGENTS.md` acompanha o repositório e o ZIP
de fontes. Os resultados V5 abaixo são históricos e mantêm suas revisões.

- Motor integrado: 120 testes aprovados e dois ignorados nas suítes
  selecionadas; CLI final com `--version` e `--help` aprovados.
- API do motor final: PID/versão corretos, autenticação, recusa anônima,
  módulos JavaScript e pareamento com cookie novo aprovados em processo
  isolado; árvore de processo encerrada.
- Pacote real: 37 arquivos declarados; host verificou os 23 arquivos do
  motor e o launcher `cathorizon` retornou `v5.0.0` na revisão anterior.
- Integridade: hashes dos três artefatos, inventários dos ZIPs e bytes exatos
  do payload embutidos no setup conferidos.
- Whisper: transcrição de fala SAPI sintética em português aprovada, em
  3,908 segundos, com as 16 dependências/modelo conferidos; sem microfone.
- STT integrado: a rota real do motor retornou HTTP 200 e a frase esperada
  em 0,468 segundos, após warmup de 1,772 segundos. Os processos e listeners
  criados pelo teste foram encerrados.
- Janela real do aplicativo: Home, composer com Auto JB, Preferências,
  Image Studio e Extensões renderizados na WebView2, com API/PID/versão
  conferidos e sem assets ausentes na tentativa aprovada. Capturas e limites
  estão em `analysis/native-ui-validation.md`.
- Fechamento normal: `WM_CLOSE` na janela Tao correta encerrou o app com
  exit 0 em aproximadamente 68 ms; filhos e listeners terminaram em 0,48 s,
  sem terminar o job à força. A seleção da janela no harness foi corrigida.
- Instalador automático: 42 testes WARP offline, nove testes Rust e clippy
  aprovados. Casos incluem instalação existente, MSI ausente, falhas,
  preservação de registro e inicialização exclusiva do Auto JB em perfil novo.
  As dependências externas desses testes foram simuladas.
- Compatibilidade com WARP 2026.1: o parser aceita o prefixo real `(user set)`
  das configurações. As 45 regressões offline atualizadas passaram.
- Revisão com gato: instalação e reinstalação reais chegaram a 100%; arquivos,
  atalhos, PATH e registro conferidos. Auto JB iniciou ON/auto no perfil novo e
  permaneceu intacto na reinstalação. WARP existente reutilizado e conectado.
- Wizard real corrigido: 12 verificações aprovadas; documento e PNG 880×610,
  três opções ON, logos e mensagens conferidos sem executar instalação.
- WARP real: a instalação existente foi conectada em modo proxy na porta
  40000. Status `Connected`, HTTP 200 e `warp=on` confirmados no trace oficial.
  O cliente permaneceu conectado; o registro existente foi preservado.
- Auto JB V5: 23 testes locais aprovados nos hooks reais de contexto,
  geração e compactação, ON/OFF, presets e persistência entre processos.
  O relatório distingue esses testes de qualquer eficácia sobre modelos remotos.
- Toggle Auto JB na WebView2 real: OFF inicial, clique ON, ON restaurado após
  reiniciar o processo e clique OFF persistido. HTTP, arquivo e estado do
  controle conferidos. Capturas em `analysis/visual/autojb`.
- Ferramentas de entrega: 25 testes do empacotador, 17 do arquivador de
  fontes e oito do harness HTTP aprovados nas revisões registradas.
- Verificador final: cinco regressões aprovadas; exige desktop, manifesto
  interno do engine consistente e inputs V5 compatíveis com a procedência.

Relatórios de testes identificam as revisões e o alcance de cada resultado.
O Auto JB da base pública teve 26 verificações próprias; os módulos V5
finais foram exercitados separadamente nos 23 testes registrados em
`analysis/v5-autojb-validation.md`.

## Limites da entrega

Não foi demonstrada equivalência integral de todos os comportamentos com
uma execução do original. Desinstalação, serviços externos de IA/imagem/marketplace
e integração Discord não foram validados nesta revisão. O download oficial foi consultado;
não foi executado um MSI novo, pois WARP já estava instalado. As verificações
gráficas estão em relatórios separados. O STT integrado foi validado com
áudio sintético; captura de microfone e seu fluxo de UI não foram testados.

O motor mantém as rotinas V5 de rede e seus controles. O instalador executa
as operações de WARP escolhidas pela opção marcada, sem um segundo diálogo. Um
checkbox desmarcado no wizard não é um bloqueio global do comportamento de
startup do motor, conforme `analysis/installer-build.md`.

Uma diferença intencional corrige a autorização nativa: o nome do host e
`GAMBIARRA_NATIVE_RUST=1` não concedem acesso sem credenciais. Basic, pairing
e cookies continuam disponíveis. Empacotamento e verificação de assinatura
do MSI também usam os controles descritos nos relatórios de implementação.

A entrega não possui assinatura Authenticode própria. Feeds de atualização e
endereços de serviços herdados continuam apontando aos seus destinos reais;
não foi criado um serviço de atualização CatHorizon.

## Origem e licenças

A base pública preserva a licença MIT, e as ferramentas/hosts próprios têm
licença MIT. Os avisos das dependências acompanham o pacote. A licença dos
textos V5 exclusivos sem aviso identificado permanece `NOASSERTION`; recuperar
bytes não atribui uma licença aberta a esse material. O novo ícone de gato é MIT.
Consulte `notices/RECOVERED-SOURCE.md` e `notices/ASSETS.md`.
