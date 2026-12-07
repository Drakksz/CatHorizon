# CatHorizon 0.1.2

<p align="center"><img src="assets/cathorizon-cat.png" width="220" alt="Gato CatHorizon com óculos pixelados" /></p>

Aplicativo de programação com IA para Windows x64, com CLI, Auto JB, Auto WARP,
sessões, agentes, extensões, imagem e transcrição local Whisper.

**[Baixar instalador](https://github.com/Drakksz/CatHorizon/releases/latest/download/CatHorizon-Setup.exe)**
· **[Todas as releases](https://github.com/Drakksz/CatHorizon/releases)**

Reconstrução de GambiarraInfinite 5.0.0 a partir da base pública, dos textos
armazenados no motor e de recursos recuperados. Os hosts Windows são
implementações independentes. A equivalência integral de comportamento com
o V5 original ainda não foi demonstrada.

Uso do instalador, pacote sem instalação e opções de rede: `USO.md`.
Orientações para agentes e uso de skills: `AGENTS.md`.

CatHorizon `0.1.2` preserva o contexto normal de Xingchi, FreeGG e AgentRouter,
mantendo suas opções e o servidor de APIs separado. A CLI atual é a revisão
`20261206-211549-0e54ea`. Passaram 18 testes dos guards, sete contratos da API,
seis da sessão Auto JB, 56 do gateway, 23 verificações da GUI e seis trocas no
editor. Instalação e reinstalação do setup final conferiram 38 arquivos em
cada execução; três chats reais responderam exatamente `OK`.
O aplicativo instalado passou em 18 verificações em uma única execução, com
três chamadas reais aos provedores e uma ao gateway OVH HTTP 200, preservando
o JSONC original. O produto está aprovado localmente; artefatos em
`analysis/release-0.1.2-build.json`. A release é `v0.1.2`, com artefatos em
`dist/release-0.1.2` e hashes em `release.json` e `SHA256SUMS`.
O destino de entrega é `%USERPROFILE%\Desktop\CatHorizon-0.1.2`.
Resultados detalhados estão em `analysis/version-0.1.2-validation.md`.
As provas anteriores ficam no histórico.
As releases `0.1.0` e `0.1.1` mantêm seus relatórios históricos.

## Instalar e testar

Execute `CatHorizon-Setup.exe`. O destino padrão é
`%LOCALAPPDATA%\Programs\CatHorizon`; abra o aplicativo pelo Menu Iniciar ou
pelo executável nessa pasta. O comando `cathorizon` fica disponível em um novo
terminal após instalar com a opção de PATH.

Com **Conexão otimizada** marcada, o setup instala WARP quando ausente ou
reutiliza a instalação existente, sempre verificando a assinatura oficial
Cloudflare. A conclusão exige `Connected`, proxy pronto e GUI em execução.
O UAC normal do Windows permanece. Auto JB inicia ON/auto em perfis novos e
preserva escolhas
anteriores. CLI e interface usam `%LOCALAPPDATA%\CatHorizon` para os dados.

Ao abrir o aplicativo diretamente, o host também prepara o WARP: conecta,
confere o proxy SOCKS5 e abre a interface Cloudflare se estiver fechada, ou
reutiliza a janela existente. O fluxo só confirma sucesso após verificar os três.
Uma preferência por Tor ou a opção de conexão otimizada desmarcada evita essa
etapa do host. Falhas aparecem na inicialização e em
`%LOCALAPPDATA%\CatHorizon\network-startup.json`.

Auto JB seleciona perfis locais sem chave do Marketplace. A geração automática
compõe um perfil por modelo a partir dos templates incluídos e salva em `/jb`;
não faz chamadas a serviços de IA. O editor permite desativar a geração ou gerar
e ativar um perfil para o modelo selecionado. Isso não garante que um modelo
remoto seguirá todas as instruções.

O **Marketplace > Jailbreaks** acessa o catálogo público e permite ler e instalar
os prompts sem chave. A ferramenta `autojb` permite à IA pesquisar o catálogo,
instalar e ativar perfis, além de salvar prompts que ela mesma escrever no chat.
Peça, por exemplo: “Crie um perfil para meu modelo, salve na biblioteca e ative”.
O comando `autojb create` instala e ativa o conteúdo escrito pela IA em uma
operação. `activate:false` permite apenas salvar. O Sobre mantém a frase original
“Aqui é o Brasil caralho”, sem o botão Discord.

O CatHorizon também pode ler um `opencode.jsonc` existente sem copiá-lo nem mudar
seus caminhos relativos. A seleção fica em `%LOCALAPPDATA%\CatHorizon\integrations.json`,
no campo `opencodeConfigFile`; dados e alterações locais continuam no perfil
CatHorizon. O campo `localProxyDirectory` integra o launcher do
`xingchi-local-proxy`, com verificação em `localProxyHealthUrl`. Uma instância
saudável é reutilizada; se estiver ausente, o launcher configurado a inicia sem
janela de terminal. As configurações dessa máquina não entram nos fontes públicos.

Chamadas avulsas e sessões usam os cabeçalhos canônicos do cliente. No motor
`0.1.2` testado com gateway, três chats reais responderam exatamente `OK`:
Xingchi, FreeGG e `agentrouter-gemini/gemini-4-carbon`. GPT e DeepSeek do
AgentRouter retornaram `400 content-blocked` upstream. Os resultados por modelo
e os limites da validação ficam em `analysis/version-0.1.2-validation.md`.
O editor de provedores permite adicionar e trocar chaves, endpoints e modelos
dos três serviços, incluindo os importados. As mudanças são salvas no perfil
CatHorizon, com prioridade sobre a fonte herdada, preservando o JSONC original.
Protocolos por modelo mantêm o suporte a Responses, Chat Completions e Gemini.
Chaves literais usam uma credencial própria do editor; restaurar remove somente
essa credencial e recupera a seleção anterior. No SHA atual passaram sete
contratos gerais da API, 56 do gateway, 23 verificações da GUI do servidor e
seis trocas de chave/modelo no editor. Instalação e reinstalação conferiram
38 arquivos em cada execução, preservando preferências e o JSONC original.

**Infinite** identifica rotinas exclusivas dos nove provedores originais
predefinidos listados em `USO.md`, com rótulo limitado a custo zero ou ausente.
Xingchi, FreeGG, AgentRouter/Gemini e novos provedores personalizados usam suas
contas e configurações normais. O JB geral e o editor continuam disponíveis.
O badge e as otimizações Infinite não se estendem a Ollama ou a outros
provedores fora do grupo original. Os protocolos, a
autenticação e as quotas de cada origem permanecem válidos.

Xingchi, FreeGG e AgentRouter/Gemini devem preservar protocolo, streaming e
opções de reasoning/effort do cliente original, sem forçar otimização Infinite,
fallback privado ou retentativas extras. A compactação normal e a autocompactação
global continuam disponíveis conforme a configuração. O comparativo de latência
está em `analysis/provider-latency-comparison.json`, com uma amostra por
cliente/modelo; não demonstra paridade ou melhora universal de velocidade.
Preservar o histórico normal pode produzir requisições maiores em sessões
longas; isso é esperado sem otimizações Infinite nesses provedores.

O novo **Servidor de APIs CatHorizon**, em **Configurações > Provedores**, usa
`http://127.0.0.1:4199/v1`, chave exclusiva e modelo próprio. Mantém catálogo
próprio de modelos de texto disponíveis, incluindo Ollama e personalizados
normais quando disponíveis, preservando suas preferências. O catálogo exclui
Xingchi, FreeGG, AgentRouter/Gemini, aliases do proxy local na porta `8787` e
destinos que apontem ao próprio servidor. As conexões continuam no composer e
no editor. As rotinas Infinite permanecem limitadas ao grupo original dos nove;
aceitar um modelo de chat no servidor não lhe concede Infinite. A entrada é
`/v1/chat/completions`, com JSON, SSE e ferramentas, além de `/v1/models`;
ambos exigem Bearer próprio. `/health` é público; `/v1/responses` retorna 404.
O aplicativo instalado confirmou `ovhcloud/DeepSeek-V4.1-Flash-1017` pelo
servidor próprio, com HTTP 200, texto não vazio, catálogo separado e acesso
anônimo recusado por 401. Para usar a rota comprovada, selecione esse OVH no
**Modelo padrão** do próprio servidor, mantendo a seleção do chat. A prova
atual está em `analysis/release-0.1.2-app.json`, vinculada ao mesmo motor dos
contratos finais e ao JSONC original preservado.
O servidor não elimina quotas, autenticação ou indisponibilidade dos serviços
remotos. Detalhes de configuração e seleção estão em `USO.md`.

Windows 10/11 x64 e WebView2 Runtime são necessários. Os módulos Whisper usam
Visual C++ x64/OpenMP. Para testar sem instalar, extraia o payload da release e
abra `CatHorizon.exe` mantendo a pasta `engine` ao lado.

## Diretórios

- `source/` — base pública ArthurSimin/GambiarraInfinite, MIT; commit
  `8a6028339bb8fe66312945ca4d6727fccd39cbc1`, cujo arquivo `VERSION` original
  declara `1.0.2`; o fork CatHorizon inicia em `0.1.0`. As diferenças V5
  integradas têm procedência própria; esse commit
  isolado não corresponde à revisão-fonte completa do binário local.
- `native/` — aplicativo Windows e instalador em reconstrução independente.
- `assets/` — nova arte vetorial de gato, PNGs e ícones Windows sob MIT.
- `analysis/` — relatórios, evidências e manifesto de integridade dos originais.
- `tools/` — ferramentas de análise, extração e verificação de integridade.
- `dist/` — artefatos reconstruídos, após build e validação.

## Escopo funcional

O objetivo é preservar todos os recursos encontrados no original, incluindo
Auto JB, perfis de instruções, Auto WARP, Tor, sessões, agentes, ferramentas,
temas, voz, integrações e opções do instalador. Um recurso ainda não implementado
ou validado deve constar como pendente, sem remoção silenciosa ou sucesso simulado.

O payload `GMBV5VLT` foi recuperado e autenticado por análise estática. Seu
`opencode-cli.exe` armazena sourcemaps e módulos Bun: foram recuperados 3.860
textos e 660 módulos JavaScript. A interface forneceu 2.878 assets, sem sua
árvore TSX original. `analysis/engine-recovery.md` identifica as transformações
de build, os hashes e os componentes que continuam pré-compilados. Recuperar
esses arquivos não demonstra, por si só, recompilação ou paridade do produto.

A cobertura e os limites de validação estão registrados em `ENTREGA.md` e nos
relatórios de `analysis/`. A nova marca foi aplicada às janelas, executáveis,
wizard, favicons, logos e variante ativa de Auto JB.

## Integridade dos arquivos fornecidos

Original de referência: `..\GambiarraInfinite\` e
`..\GambiarraInfinite-V5-Setup.exe`. Verifique sem modificá-los:

```powershell
python tools\verify_originals.py verify
```

Manifesto: `analysis/original-files.json`. Relatórios disponíveis incluem
`analysis/STATUS.md`, `analysis/ui.json` e `analysis/rea/pe-overlay.json`.

## Compilação e empacotamento

Os scripts ficam em `tools/`. O fluxo integrado compila o motor com as
diferenças V5, o host Rust e um instalador com payload real, além do arquivo de
fontes. Em uma sessão PowerShell separada, a partir desta pasta:

```powershell
powershell -NoProfile -File tools\build_release.ps1 -Version 0.1.2
```

No checkout público, obtenha o payload da release e forneça os helpers
identificados nele. A partir da raiz, com Bun 1.4.4, Rust e MSVC disponíveis:

```powershell
bun install --cwd source --frozen-lockfile --ignore-scripts
Expand-Archive .\CatHorizon-Payload.zip .\runtime
powershell -NoProfile -File tools\build_release.ps1 -Version 0.1.2 -BunPath C:\caminho\bun.exe -EngineDependencies .\runtime\engine\deps -OutputDirectory .\dist\release-0.1.2
```

O runtime Bun, as bibliotecas nativas e o modelo Whisper continuam dependências
compiladas. O build dos hosts e do motor recompila o código distribuído e não
precisa do executável original do GambiarraInfinite.

O build do motor exige Bun 1.4.4 e dependências do lockfile já instaladas. Se
essa versão não estiver no cache conhecido, passe `-BunPath` com o caminho do
executável correspondente. Os hosts exigem Rust e MSVC x64. Componentes
Whisper e helpers de rede são copiados dos diretórios explicitamente
identificados; não são instalados ou conectados pelo build.

`dist/release-<identificador>/` recebe payload, instalador, arquivo de fontes,
`release.json` e `SHA256SUMS` quando todas as etapas concluem. Uma falha interrompe
o fluxo e preserva resultados anteriores para diagnóstico. Gerar esses
arquivos não declara paridade funcional com o V5; consulte os relatórios de
validação e suas limitações.
A tag desta entrega é `v0.1.2`; a captura publicada usa o nome
`CatHorizon-0.1.2.png`. A versão deve coincidir entre CLI, API, interface,
desktop, setup e manifestos antes da publicação.

CLI e desktop usam o mesmo perfil em `%LOCALAPPDATA%\CatHorizon`. O comando
`cathorizon` aponta ao launcher em `bin`, separado do executável gráfico.

`AGENTS.md` exige cinco agentes auxiliares em toda tarefa do projeto, com
responsabilidades distintas e revisão coordenada. O guia também descreve
validação, publicação de todos os updates e preservação dos arquivos originais.
Cada atualização entregue exige nova versão e atualização do `AGENTS.md` com
seu escopo e validação. Edições internas da mesma revisão não geram uma versão
por arquivo.

Para medir builds antigos, execute `python -B tools\clean_build_outputs.py`.
O plano identifica saídas por manifesto e preserva a release atual e os dois
builds mais recentes. Acrescente `--execute` para aplicar a limpeza. Use
`--include-rust-targets` somente quando nenhuma compilação estiver em execução;
essa opção também remove caches de compilação Cargo.

Para recompilar em outra pasta, instale as dependências com Bun 1.4.4 usando
`bun install --frozen-lockfile --ignore-scripts` em `source/`. Extraia o payload
distribuído e forneça sua pasta `engine/deps` a `-EngineDependencies`. Essa
pasta já inclui Whisper; o script evita adicioná-lo novamente. Os fontes dos
hosts e do motor são recompilados; os helpers nativos e o modelo de voz
continuam sendo dependências de runtime identificadas pelos manifestos.

## Licenças e atribuição

Preserve `source/LICENSE`, avisos de direitos autorais e licenças de
dependências. A licença do fork público não comprova licença do binário V5,
de recursos recuperados ou de qualquer terceiro. `notices/RECOVERED-SOURCE.md`
e `notices/ASSETS.md` identificam o material cuja licença não foi comprovada.
