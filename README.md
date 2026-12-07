# CatHorizon 0.1.3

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

CatHorizon `0.1.3` corrige a abertura pelos atalhos gráficos para iniciar sem
janela de console. O atalho de terminal continua aberto para uso da CLI, e o
desinstalador reconhece os atalhos antigos e os novos.
A inicialização também corrige o reconhecimento do estado conectado do WARP
e a espera pelo launcher do proxy local, sem aguardar o serviço persistente.
Quando WARP está selecionado, o launcher não inicia Tor apenas por ele ter
sido habilitado na instalação. A verificação de integridade e a preparação
da rede ocorrem em paralelo, ambas antes de iniciar o motor.

As correções de segurança impedem a repetição direta dos pedidos selecionados
para Tor após falha nos caminhos corrigidos, retiram dados sensíveis dos
diagnósticos revistos e limitam a remoção de skills à entrada do inventário.
O modo DEFAULT de esforço preserva o limite de saída recebido, mantendo os
orçamentos das escolhas explícitas. A validação Xingchi confirmou o limite
corrigido no pedido da instalação final, sem reduzir reasoning/effort.

A revisão `20261207-072223-8bf0ed` passou em instalação e reinstalação, ambas
em 100%, com 38 arquivos por execução e preferências Auto JB preservadas.
No motor final passaram cinco contratos da API, 56 do gateway e 56 do editor,
usando fixtures locais. O aplicativo instalado passou em 18 verificações,
sem erros JavaScript; a GUI do gateway passou em 23. A identificação dos binários está em
`analysis/release-0.1.3-build.json`; resultados e limites estão na validação técnica.
Os comparativos da abertura e do Xingchi instalado estão disponíveis, com
uma amostra por modo/cliente e condições de cache distintas entre rodadas;
não garantem paridade de velocidade nem isolam a causa das diferenças.

A release `v0.1.3` usa `dist/release-0.1.3`, com identificação e hashes em
`release.json` e `SHA256SUMS`. O destino de entrega é
`%USERPROFILE%\Desktop\CatHorizon-0.1.3`. A auditoria de segurança e as medições
de abertura desta revisão são registradas em `analysis/version-0.1.3-validation.md`.
Os resultados publicados da `0.1.2` permanecem em
`analysis/version-0.1.2-validation.md`, com suas versões e hashes originais.

## Instalar e testar

Execute `CatHorizon-Setup.exe`. O destino padrão é
`%LOCALAPPDATA%\Programs\CatHorizon`; abra o aplicativo pelo Menu Iniciar ou
pelo executável nessa pasta. O comando `cathorizon` fica disponível em um novo
terminal após instalar com a opção de PATH.
Os atalhos gráficos criados pelo instalador abrem sem console. O atalho de
terminal mantém a janela aberta para os comandos da CLI.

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

Chamadas avulsas e sessões usam os cabeçalhos canônicos do cliente. Na `0.1.3`,
Xingchi respondeu `OK` pela CLI instalada; FreeGG e
`agentrouter-gemini/gemini-4-carbon` passaram com HTTP 200 na interface.
GPT e DeepSeek do AgentRouter conservam o limite histórico `400 content-blocked`
upstream. Resultados por modelo e limites estão em `analysis/version-0.1.3-validation.md`.
O editor de provedores permite adicionar e trocar chaves, endpoints e modelos
dos três serviços, incluindo os importados. As mudanças são salvas no perfil
CatHorizon, com prioridade sobre a fonte herdada, preservando o JSONC original.
Protocolos por modelo mantêm o suporte a Responses, Chat Completions e Gemini.
Chaves literais usam uma credencial própria do editor; restaurar remove somente
essa credencial e recupera a seleção anterior. As provas da entrega anterior
permanecem identificadas como `0.1.2`; não validam automaticamente a `0.1.3`.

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
global continuam disponíveis conforme a configuração. O comparativo histórico
de latência da `0.1.2` está em `analysis/provider-latency-comparison.json`, com
uma amostra por cliente/modelo; não mede a abertura da `0.1.3` nem demonstra
paridade ou melhora universal de velocidade.
Preservar o histórico normal pode produzir requisições maiores em sessões
longas; isso é esperado sem otimizações Infinite nesses provedores.

O **Servidor de APIs CatHorizon**, em **Configurações > Provedores**, usa
`http://127.0.0.1:4199/v1`, chave exclusiva e modelo próprio. Mantém catálogo
próprio de modelos de texto disponíveis, incluindo Ollama e personalizados
normais quando disponíveis, preservando suas preferências. O catálogo exclui
Xingchi, FreeGG, AgentRouter/Gemini, aliases do proxy local na porta `8787` e
destinos que apontem ao próprio servidor. As conexões continuam no composer e
no editor. As rotinas Infinite permanecem limitadas ao grupo original dos nove;
aceitar um modelo de chat no servidor não lhe concede Infinite. A entrada é
`/v1/chat/completions`, com JSON, SSE e ferramentas, além de `/v1/models`;
ambos exigem Bearer próprio. `/health` é público; `/v1/responses` retorna 404.
Na validação instalada da `0.1.3`, o aplicativo confirmou `ovhcloud/DeepSeek-V4.1-Flash-1017` pelo
servidor próprio, com HTTP 200, texto não vazio, catálogo separado e acesso
anônimo recusado por 401. Para usar a rota comprovada, selecione esse OVH no
**Modelo padrão** do próprio servidor, mantendo a seleção do chat. A prova
está em `analysis/release-0.1.3-app.json`, com JSONC e preferências preservados.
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

Os scripts em `tools/` compilam o motor, os hosts Rust, o instalador e o arquivo
de fontes. Após a limpeza de `node_modules`, targets Cargo e do package extraído,
reinstale as dependências do lockfile e extraia os helpers de runtime do
`CatHorizon-Payload.zip` preservado da `0.1.2`. O ZIP e o build final anterior
permanecem referências; recuperar dependências não valida um novo build.

No checkout público, obtenha esse payload da release `v0.1.2` e coloque-o em
`dist/release-0.1.2`. Use uma pasta de extração livre. A partir da raiz, com
Bun 1.4.4, Rust e MSVC disponíveis:

```powershell
bun install --cwd source --frozen-lockfile --ignore-scripts
Expand-Archive .\dist\release-0.1.2\CatHorizon-Payload.zip .\runtime-0.1.2
powershell -NoProfile -File tools\build_release.ps1 -Version 0.1.3 -BunPath C:\caminho\bun.exe -EngineDependencies .\runtime-0.1.2\engine\deps -OutputDirectory .\dist\release-0.1.3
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
A tag desta entrega é `v0.1.3`; a captura usa o nome
`CatHorizon-0.1.3.png`. A versão deve coincidir entre CLI, API, interface,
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
