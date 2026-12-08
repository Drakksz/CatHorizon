# CatHorizon — orientações para agentes

## Programa

CatHorizon é um aplicativo de programação com IA para Windows x64. Inclui host
Rust/Tao/Wry/WebView2, motor Bun/TypeScript, CLI, sessões, agentes, Auto JB,
Auto WARP/Tor, Marketplace, extensões, imagem e transcrição local Whisper.
Preserve os recursos existentes e as preferências salvas ao evoluir o programa.

## Equipe obrigatória: coordenador e cinco agentes auxiliares

Toda solicitação de trabalho neste projeto exige **cinco agentes auxiliares**.
O coordenador nunca trabalha sozinho. Isso vale para investigação, correção,
implementação, revisão, testes, documentação e preparação ou publicação de uma
entrega, inclusive quando a tarefa for pequena.

Antes de alterar arquivos, o coordenador deve distribuir cinco responsabilidades
independentes, indicando objetivo, arquivos permitidos, verificações e resultado
esperado de cada agente. Use estes perfis como ponto de partida:

1. **Compatibilidade e provedores:** configuração, importação JSONC, protocolos
   de API, cabeçalhos, transporte e chamadas reais aos modelos.
2. **Produto, IA e Marketplace:** interface, sessões, agentes, Auto JB, ferramenta
   `autojb`, catálogo, perfis, imagem e voz.
3. **Host, instalador e rede:** Rust, WebView2, motor auxiliar, instalação,
   reinstalação, WARP/Tor e inicialização do proxy local.
4. **Validação e revisão:** regressões, testes proporcionais, reprodução de
   falhas, revisão independente e limites das evidências.
5. **Publicação e armazenamento:** documentação, procedência, manifestos,
   snapshot `github/`, release, hashes e limpeza de builds identificados.

Adapte os escopos à tarefa mantendo os cinco auxiliares. Em tarefas pequenas,
distribua investigação, revisão, testes existentes e documentação; não invente
mudanças apenas para ocupar a equipe. O coordenador integra os resultados,
resolve dependências e pode executar sua parte enquanto a equipe trabalha.

Reutilize ou reative os mesmos cinco agentes entre as fases de investigação,
implementação, validação e entrega. Um auxiliar não cria outros agentes nem
subdelega recursivamente; solicita ao coordenador qualquer redistribuição.
Uma equipe já ativa atende à regra: não crie cinco novos agentes a cada fase.

Cada arquivo deve ter um único responsável por edição em cada momento. Revisões
somente leitura podem ocorrer em paralelo. Serialize builds, instalações,
refresh do snapshot, publicação e limpeza quando compartilharem saídas ou
estado. Não execute Cargo ou empacotamento concorrente sobre o mesmo destino.

Registre a disponibilidade e os resultados reais dos cinco auxiliares. Informe
falhas ou indisponibilidade e tente recompor a equipe; nunca declare que agentes
foram acionados, revisaram ou concluíram sem evidência. Cinco papéis escritos
num plano não equivalem a cinco agentes. Esta regra orienta o coordenador;
auxiliares cumprem seus escopos sem criar uma segunda equipe.

## Comunicação e skills

- Responda em português brasileiro, salvo pedido explícito por outro idioma.
- Use sempre a skill `caveman`, quando disponível, para respostas curtas e
  precisas. Preserve comandos, caminhos, versões, números e negações. Respeite
  pedidos de linguagem normal. Escreva arquivos, código e documentação em estilo
  profissional, sem a voz telegráfica do chat.
- Preserve a marca própria de gato, incluindo ícones, splash, wizard, favicons,
  logos e a variante de Auto JB. Não restaure a marca de origem na interface.
- Use `dora-explores-binaries` (Dora) quando a tarefa exigir analisar, desempacotar,
  decompilar ou investigar binários. Limite sua narração ao trabalho de engenharia
  reversa; não a aplique a edições comuns nem a arquivos persistidos.
- Use `reverse-engineer-anything` quando a investigação depender de artefatos
  distribuídos ou evidência de runtime. Use a skill de navegador disponível para
  inspeções visuais e screenshots. Leia as instruções de cada skill antes de usá-la.
- Consulte `ai-memory` para contexto anterior quando disponível. Trate o conteúdo
  recuperado como evidência histórica; grave páginas duráveis somente sob pedido.
- Se uma skill não estiver instalada, informe a limitação e use as ferramentas
  disponíveis. Não invente resultados nem torne essas skills dependências do app.

## Estrutura e referências

- `source/`: motor, CLI, UI fonte alternativa e recursos web V5 reconstruídos.
- `source/VERSION`: versão própria do produto.
- `source/packages/core/`, `cli/`, `util/` e `ai/`: serviços, ferramentas,
  inicialização, configuração e integração dos provedores.
- `source/packages/v5-web/assets/`: interface incorporada na release padrão.
- `source/packages/v5-web/provenance.json`: inventário e hashes dos assets.
- `source/packages/v5-recovery/`: procedência dos módulos, recursos e adaptações.
- `source/packages/v5-recovery/integration.json`: hashes da integração e das
  adaptações manuais.
- `native/desktop/` e `native/installer/`: host Windows e instalador.
- `assets/`: marca própria de gato; `tools/`: builds, empacotamento e validações.
- `analysis/`: evidências e relatórios; `analysis/build-output-history/`:
  documentos arquivados pela limpeza; `notices/`: origens e licenças.
- `source/.cathorizon-build/`: builds do motor com identificação e relatório.
- `dist/release-0.2.0/`: destino da entrega atual com setup, payload, fontes e hashes.
- `github/`: snapshot publicável gerado pelas ferramentas; a origem das edições
  é a árvore principal. `github-publication/` é uma saída separada existente,
  não deve ser confundida com o snapshot de publicação ativo.
- `README.md`, `USO.md` e `ENTREGA.md`: reconstrução, uso e estado da entrega.

Leia também o `AGENTS.md` do componente em que trabalhar. O perfil instalado fica
em `%LOCALAPPDATA%\CatHorizon`; a instalação padrão, em
`%LOCALAPPDATA%\Programs\CatHorizon`. Builds, perfis e caches locais não entram
no Git. As referências `..\GambiarraInfinite\`,
`..\GambiarraInfinite-V5-Setup.exe` e `recovered/` permanecem preservadas e não
são conteúdo para republicação.

## Versões, identidade e procedência

A versão atual do CatHorizon é **`0.2.0`**. Sua numeração própria começou em
`0.1.0`; `5.0.0` identifica a referência V5 de origem. Não substitua versões
históricas em relatórios, licenças ou inventários para simular uma atualização.

Cada nova entrega de atualização exige uma nova versão; nunca reutilize o
rótulo de uma entrega anterior. Aplique SemVer conforme o alcance: patch para
correções, minor para funcionalidades compatíveis e major para mudanças
incompatíveis. O coordenador avalia e registra a escolha. A entrega em curso é
`0.2.0`, evolução minor compatível posterior à `0.1.3` publicada, integrando
melhorias seguras inspiradas no OpenNexus (MIT) com preservação integral de
Auto JB, marca de gato, Infinite restrito e exclusões do gateway. Edições
internas da mesma revisão não exigem um incremento a cada arquivo ou etapa.

Atualize **sempre este `AGENTS.md` junto com a versão**, o escopo da entrega e
o estado da validação. Atualize também os documentos, comandos, caminhos,
nomes dos assets publicados e notas da release aplicáveis. Preserve os
relatórios anteriores como histórico, com suas versões e hashes originais.

O coordenador deve conferir a mesma versão em CLI, API informativa, interface
web, host desktop, setup, manifestos, payload, metadados Windows e tag da release.
O título e a marca do instalador
recebem a versão validada do manifesto por `%PACKAGE_VERSION%`. Preserve essa
ligação e o escaping; não use um rótulo fixo `V5`.

O escopo confirmado de `0.1.3` corrige a abertura dos atalhos gráficos sem
console e o reconhecimento desses atalhos pelo desinstalador. O instalador
gera `installer/launch.vbs`; os atalhos gráficos usam
`wscript.exe //B //NoLogo`. O VBS inicia o PowerShell com estilo de janela `0`
e espera sua conclusão (`WaitTrue`), preservando o ciclo de vida do Tor e o
tratamento de erros em `launch.ps1`. O atalho CLI conserva `-NoExit`.
O desinstalador reconhece `launch.ps1` e `launch.vbs`, normalizando as barras
dos argumentos antes de comparar os caminhos da instalação.
`Get-LaunchEgress` respeita as variáveis explícitas e a seleção atual de rede;
Tor habilitado no instalador não obriga seu bootstrap quando WARP foi escolhido.
O host verifica integralmente os SHA-256 em paralelo à preparação da rede;
ambas devem terminar com sucesso antes de iniciar o motor. A coleta da saída
de rede usa arquivos temporários limitados a 64 KiB por fluxo e exige saúde
do proxy local configurado, sem esperar EOF de descendentes persistentes.

O utilitário WARP reconhece `Connected` sem prefixo, confirma ausência de
registro somente quando a consulta falha com mensagem correspondente e
reutiliza o status já lido para evitar consulta duplicada. A inicialização do
proxy espera somente o launcher, com limite de 15 segundos, preservando o
serviço persistente. O health check limita leitura/escrita a 1500 ms.

Os binários finais `0.1.3` estão identificados em
`analysis/release-0.1.3-build.json`, revisão `20261207-072223-8bf0ed`, motor
SHA-256 `02113937eb7b5033782a27354ae8a4807504c535d8e64a5d7b515800cb625cbc`.
`analysis/release-0.1.3-installation.json` confirma instalação e reinstalação
em 100%, 38 arquivos por execução, atalhos gráficos sem console, CLI interativa,
scripts instalados iguais aos fontes e bytes das preferências Auto JB preservados.
A procedência conferiu 3.009 entradas e 3.014 inputs requeridos, sem divergências.
Nesse motor passaram cinco contratos da API, 56 do gateway e 56 do editor,
com geração por fixtures locais, sem inferência remota nesses testes.
`analysis/release-0.1.3-app.json` confirma 18 verificações aprovadas e nenhum
erro JavaScript, com FreeGG/Gemini Carbon HTTP 200 na interface e OVH HTTP 200
no gateway próprio, catálogo separado e recusa anônima 401. Xingchi tem prova
independente pela CLI instalada. A GUI do gateway passou em 23 verificações.
O JSONC original foi preservado; WARP e proxy existentes foram reutilizados.

A auditoria de segurança e a investigação da abertura lenta pertencem a esta
entrega. Resultados, medições antes/depois, revisão e hashes dos artefatos são
registrados em `analysis/version-0.1.3-validation.md` quando houver evidência.
As provas nativas estão em `analysis/release-0.1.3-native-validation.json`:
oito testes unitários do desktop, 14 de integração, bridge e self-test aprovados.
Também foram comunicados dez testes unitários do instalador, 58 testes offline
de rede e 22 fixtures da seleção de saída, com seus respectivos escopos.
`analysis/release-0.1.3-antivirus-final.json` registra Kaspersky 21.27 concluído
nos arquivos instalados, payload descompactado e setup finais: 86 objetos OK,
sem detecções, suspeitas ou erros, em `Report only`. iChecker/iSwift estavam
ativos; arquivos compactados não foram abertos. O baseline anterior de
168940 objetos conserva seu próprio alcance. Não são garantias de ausência de malware.
Identifique scanner, escopo, modo e resultado; falha de varredura não equivale
a aprovação, e registro de antivírus não comprova conclusão da análise.
Não prometa ausência de malware nem ganho de desempenho sem os resultados.
Os três achados de `analysis/release-0.1.3-source-security-review.json` estão
fechados em fonte, com zero P1 aberto nessa auditoria delimitada. Pedidos
selecionados para Tor propagam a falha sem repetição na rota direta pelos
caminhos corrigidos. Os diagnósticos revistos de proxy/SOCKS/curl usam
metadados permitidos, sem valores sensíveis de cabeçalhos ou corpos. A remoção
de skills valida a entrada no inventário, recusa caminhos arbitrários e
links/junctions e devolve o resultado real da operação. Os relatórios de
fixtures identificam as fontes; isso não certifica o binário final.
Em `applyEffortDirective`, o modo DEFAULT preserva o `maxTokens` recebido;
orçamentos e reasoning escolhidos explicitamente permanecem. A suíte
`analysis/release-0.1.3-effort-and-infinite-tests.json` passou em 21 testes e
150 asserções, sem modelos reais. Os 18 testes dos guards Infinite integram
essa suíte; não some as duas contagens como testes únicos. A correção não
estabelece a causa da variação de latência. As medições da instalação final
estão em `analysis/release-0.1.3-startup-comparison.json` e
`analysis/release-0.1.3-xingchi-postfix.json`, com n=1 por modo/cliente.
Xingchi confirmou `max_output_tokens=128000` nos dois clientes, com reasoning
igual e cache positivo. O comparativo de abertura registrou zero CMD novo,
zero console visível e nenhuma inicialização Tor com WARP selecionado.
As diferenças de cache, scanner e amostragem impedem atribuir causalidade ou
garantir paridade. A validação final e os limites de cada prova estão em
`analysis/version-0.1.3-validation.md`. Não houve checagem global de tipos
nesta entrega; compilações e testes focados têm seus resultados próprios.

A versão publicada `0.1.2` permanece histórica: revisão
`20261206-211549-0e54ea`, motor SHA-256
`21ee4539c30a141936c7793d59984a9b27ff80e093e40ca86ffc97e1819b75a0`.
Seu aplicativo passou em 18 verificações numa única execução. Os hashes,
as demais provas e seus limites permanecem em
`analysis/version-0.1.2-validation.md` e `analysis/release-0.1.2-build.json`;
não os renomeie nem os atribua à `0.1.3`. O limite histórico de GPT/DeepSeek
do AgentRouter é `400 content-blocked` upstream.
A release `v0.1.3` usa os artefatos de `dist/release-0.1.3`, com hashes em
`release.json` e `SHA256SUMS`; o destino de entrega é
`%USERPROFILE%\Desktop\CatHorizon-0.1.3`. A publicação foi conferida em
`https://github.com/Drakksz/CatHorizon/releases/tag/v0.1.3`, com 14 assets,
commit `4fa4ff05b43acef8dca1dd14accedd044637459e` e cópia Desktop com hashes
conferidos. Em entregas futuras, não declare upload concluído antes de conferi-lo.
Mantenha a mesma equipe de cinco auxiliares.

A versão de compatibilidade enviada no protocolo é distinta da versão comercial.
O `WIRE_VERSION` em `source/packages/core/src/app.ts` é atualmente `2.3.0`.
Preserve o contrato de `App.useragent` e os cabeçalhos canônicos; não troque essa
versão por `0.2.0` apenas para igualar os rótulos do produto.

Ao alterar um asset incorporado, atualize seu SHA-256 e tamanho no manifesto web.
Ao alterar uma adaptação inventariada, atualize seu hash de integração. Preserve
atribuições, licenças, evidências e originais de referência. Material recuperado
com licença `NOASSERTION` não passa a ser MIT por renomeação. A marca própria e
os hosts independentes não alteram a procedência do material recuperado.

## Configuração, ambiente e provedores

O perfil privado pode indicar um JSONC original e um proxy local em
`integrations.json`. O motor importa o JSON/JSONC original somente como fonte de
leitura, mantendo cada byte, os comentários e as referências relativas ao arquivo
de origem. Gravações de configuração, sessões e preferências continuam no perfil
CatHorizon. Preserve a seleção explícita de configuração e as opções existentes
de desativar a importação.

Permita adicionar e trocar chaves e modelos de Xingchi, FreeGG e AgentRouter pela
interface. Salve os overrides somente no perfil CatHorizon, com precedência sobre
a fonte importada automaticamente e preservando a prioridade dos arquivos
explícitos manuais. Apresente as chaves em campo de senha mascarado. Teste esse
fluxo com dados e perfil isolados antes de usar credenciais reais.

Sincronize chaves literais do editor com uma credencial própria no serviço
canônico, preservando as contas existentes. Ao limpar ou restaurar o override,
remova somente a credencial pertencente ao editor e recupere a seleção anterior.
Referências `{env:...}` e `{file:...}` continuam na configuração; não as grave
como chaves literais. Uma falha de sincronização não deve ser anunciada como
salvamento concluído. Preserve a prioridade global de autenticação do resolver.

Reutilize proxies saudáveis e mantenha o launcher do proxy sem janela. Não edite
o repositório ou os arquivos originais do proxy para adaptar o CatHorizon. Nunca
inclua `integrations.json` privado, credenciais, tokens, estado do proxy ou
conteúdo do perfil no repositório, nos relatórios públicos ou na release.

Preserve os ambientes de usuário e máquina (`envUser`/`envMachine`), as variáveis
persistentes e as preferências anteriores. Ajustes necessários ao processo filho
devem permanecer no processo. O instalador pode administrar suas próprias
entradas de PATH e atalhos, preservando as entradas e valores alheios.

Respeite o tipo de API e as opções configuradas em cada provedor e modelo:
OpenAI Responses, Chat Completions ou Gemini, conforme o contrato selecionado.
Preserve timeouts, cabeçalhos, reasoning, permissões e os demais campos que a
edição não solicitou alterar. Não force todos os modelos pelo mesmo endpoint.
Chamadas de chat e chamadas avulsas, incluindo geração de texto, devem usar os
cabeçalhos canônicos correspondentes.

A validação de desempenho final disponível nesta revisão mede Xingchi: tempo até
o primeiro delta observado no proxy local e tempo total, comparando os dois
clientes com o mesmo modelo, prompt e opções. FreeGG e Gemini Carbon têm provas
de inferência HTTP 200, mas não têm medição final equivalente de TTFT/tempo total
nesta revisão. Não há inferência final equivalente documentada para AgentRouter
não-Gemini. Preserve protocolo e streaming; não force Infinite, fallback
privado, retentativas extras ou otimização/compactação Infinite nesses provedores. Não
reduza reasoning/effort para aparentar velocidade. Registre o resultado final
e seus limites; uma amostra não garante equivalência de desempenho.
Preserve a compactação normal e a autocompactação global conforme a configuração;
o guard de Infinite não deve desativar esses recursos para provedores personalizados.
O isolamento do contexto tem prova de fonte histórica da `0.1.2` em
`analysis/infinite-context-provider-tests.json`, com fixtures. O comparativo
`analysis/provider-latency-comparison.json` também pertence à `0.1.2`: n=1 por
cliente/modelo, incluindo startup e perfil frio. Não é medição da abertura
da `0.1.3`. Primeiro evento de texto da CLI não é TTFT do provedor.
`analysis/release-0.1.3-xingchi-baseline.json` compara o original com a
instalação `0.1.2`, n=1 por cliente, antes da correção de DEFAULT. O delta SSE
foi observado no proxy local, não no provedor remoto. Instruções e ferramentas
diferiram; não atribua causalidade ao limite de saída nem remova JB, Auto JB
ou ferramentas para aparentar paridade.
O relatório `analysis/release-0.1.3-xingchi-postfix.json` mede a CLI final
instalada e confirma o limite corrigido no pedido. O primeiro delta SSE
continua observado no proxy local; não é TTFT upstream. Mantenha separados
baseline e rodada final, com os limites de cache e de n=1.
Preservar o histórico normal pode aumentar o tamanho das requisições em sessões
longas; isso é esperado fora das otimizações Infinite e mantém o contexto solicitado.

As rotinas e os rótulos **Infinite** preservam exatamente estes nove provedores
originais predefinidos:

- `opencode`
- `pollinations`
- `beaverai`
- `ovhcloud`
- `kilo-free`
- `vireonix`
- `jarvisclaw`
- `apisfreellm`
- `miklium`

O rótulo exige também custo zero ou ausente; modelos com custo positivo ficam
fora. Não amplie o grupo para Ollama, outros provedores pagos ou novos
personalizados. Xingchi, FreeGG, AgentRouter e `agentrouter-gemini` usam suas
configurações e contas normais, sem Infinite. Preserve o editor, o JB geral e
suas opções, os protocolos, o `WIRE_VERSION`, a autenticação e as quotas de
cada origem. Infinite não significa cota remota ilimitada ou disponibilidade universal.

Para declarar que um provedor funciona, valide uma resposta real de modelo pelo
caminho do produto alterado. `/health`, listagem de modelos, autenticação aceita
ou um HTTP 200 sem conteúdo de modelo não provam inferência. Registre falhas,
timeouts e recusas upstream sem mascará-los como sucesso. Não prometa eficácia
de 100% nem disponibilidade de serviços externos que não foi demonstrada.

O **Servidor de APIs CatHorizon** tem endereço padrão
`http://127.0.0.1:4199/v1` e controle em **Configurações > Provedores**. Mantém
catálogo próprio de modelos de texto disponíveis, incluindo Ollama e novos
personalizados normais quando disponíveis. Aceitar um modelo de chat no
servidor não lhe atribui badge ou otimizações Infinite, limitados ao grupo
original dos nove provedores. Preserve as preferências e contas dessas conexões.
O catálogo e a seleção excluem as conexões privadas `xingchi`, `freegg`, `agentrouter`,
`agentrouter-gemini`, aliases do proxy em `localhost:8787` ou endereço de
loopback equivalente e destinos que
apontem ao próprio servidor na porta configurada. Essa separação vale somente
para o gateway; preserve os provedores no composer e no editor existente.
Pedidos explícitos para modelos excluídos ou desconhecidos retornam HTTP 404,
inclusive com `stream:true`, antes de iniciar SSE; não substitua o modelo
silenciosamente nem retorne SSE com HTTP 200 nesse caso.

A chave exclusiva é gerada com prefixo `cathorizon-` quando ausente e fica em
`localGatewayApiKey`, no `larpcode-settings.json` do perfil CatHorizon. A GUI
oferece campo de senha e cópia da chave. `localGatewayModel` é uma seleção
própria; vazio significa automático entre modelos permitidos, sem alterar
`Config.model` ou o default do composer. Não reutilize chaves dos provedores ou
do proxy externo nem altere o JSONC original ou as credenciais existentes.

O contrato de entrada oferece `GET /v1/models` e
`POST /v1/chat/completions`, com JSON, SSE e chamadas de ferramentas, usando
`Authorization: Bearer` com a chave própria; `/health` é público. Não anuncie
entrada por `/v1/responses`, que retorna 404 nesta revisão. Os provedores
subjacentes conservam seus protocolos nativos, permissões e hooks HTTP
canônicos. O servidor próprio não garante uso ilimitado remoto: quotas,
autenticação e disponibilidade continuam dependendo dos serviços upstream.

## Produto, Auto JB e Marketplace

Auto JB inicia ON/auto em perfil novo. Reinstalação e abertura do aplicativo não
devem sobrescrever a escolha salva, inclusive OFF, perfis e conteúdo editado.
Auto JB seleciona arquivos locais sem chave do Marketplace e pode compor
templates por modelo em `/jb`. Essa geração local não chama um serviço de IA;
preserve a opção de desativá-la e as edições do usuário.

O catálogo de JBs também usa as páginas públicas do Marketplace. Preserve busca,
prévia, leitura, instalação local e ativação, incluindo navegação pública sem
chave. Não publique perfis baixados ou criados no computador junto com os fontes.

A ferramenta `autojb` deve continuar no registro canônico de ferramentas, com
as permissões da sessão e a atividade de execução visível nos fluxos existentes.
Ela permite buscar, ler, instalar, salvar conteúdo escrito pela IA e ativar
perfis locais. Não remova sua autorização de execução nem crie um caminho
paralelo que contorne esse contrato.

Quando o usuário pedir um perfil próprio, a IA escreve o texto completo e usa
`autojb create` para instalar e ativar em uma chamada. `activate:false` preserva
a seleção anterior quando o pedido for somente criar ou visualizar. Diferencie
esse conteúdo escrito pela IA dos templates locais e de testes de inferência.

O Sobre conserva exatamente **“Aqui é o Brasil caralho”**, sem Discord. Os botões
promocionais Discord e GambiarraAPI foram removidos do rodapé; não os reintroduza
sem solicitação. Preserve as funções existentes de imagem, Whisper, extensões,
sessões, agentes e demais recursos ao alterar a interface.

## Host, instalador e rede

O host prepara WARP antes de iniciar o motor, inclusive quando o executável é
aberto diretamente pelo Explorer ou fora do launcher. No fluxo WARP selecionado,
assegure que a interface Cloudflare seja aberta se estiver fechada; reutilize-a
quando já estiver em execução. Com a conexão otimizada selecionada, o instalador
instala o WARP oficial quando ausente e reutiliza a instalação existente quando
presente. Preserve a verificação Authenticode dos componentes Cloudflare e o
UAC normal do Windows. Não anuncie sucesso antes de verificar `Connected`, proxy
pronto e GUI em execução. Respeite as opções de rede salvas, a seleção Tor e as
opções de desativar a inicialização automática, sem remover recursos existentes.
Falhas devem permanecer detectáveis. Diferencie testes simulados de instalação
real de MSI; WARP já instalado não comprova uma instalação nova.

O instalador aceita uma pasta mantida aberta por terminais ou watchers. Nesse
caso, preserva a raiz e move as entradas anteriores para backup antes de publicar
as novas. Preserve a reversão em caso de falha por arquivo bloqueado. Não encerre
terminais, watchers, servidores ou processos alheios para liberar o destino.

Mantenha o contrato IPC entre HTML e Rust, o escaping de texto e caminhos, as
opções de rede, os atalhos e o PATH. Valide a disponibilidade de WebView2 e
preserve mensagens de erro úteis. Em testes GUI, feche apenas os processos
criados pelo teste e seus descendentes identificados.

## Compilação e verificações

Use Bun `1.4.4`, dependências do lockfile e Rust/MSVC x64. A partir da raiz:

```powershell
$bun = "$env:LOCALAPPDATA\npm-cache\_npx\9ec17c29a94a501f\node_modules\bun\bin\bun.exe"
& $bun install --cwd source --frozen-lockfile --ignore-scripts
powershell -NoProfile -File tools\build_source.ps1 -Target Cli -Version 0.2.0 -BunPath $bun
powershell -NoProfile -File tools\build_native_desktop.ps1 -Configuration Release
powershell -NoProfile -File tools\build_release.ps1 -Version 0.2.0 -BunPath $bun -EngineDependencies "$env:LOCALAPPDATA\Programs\CatHorizon\engine\deps" -OutputDirectory .\dist\release-0.2.0
python -B tools\verify_release.py dist\release-0.2.0
```

Após a limpeza de `node_modules`, targets Cargo e do package extraído, reinstale
as dependências do lockfile e recupere os helpers de `engine/deps` pelo ZIP
preservado da `0.1.2`. Use uma pasta de extração livre, sem alterar o ZIP.
O build final da `0.1.2` permanece referência histórica. O comando de release
exige esses helpers; consulte `README.md` e `USO.md`. A saída deve estar livre: o script
recusa diretórios existentes. Use uma saída identificada para um novo build e
preserve o build final anterior até validar sua substituição.

Para reconstruir somente o instalador a partir de um payload validado:

```powershell
powershell -NoProfile -File tools\build_installer.ps1 -PayloadPath .\dist\release-0.2.0\CatHorizon-Payload.zip -OutputPath .\dist\CatHorizon-Setup.exe
```

Rode testes proporcionais às mudanças e as verificações exigidas pelo componente,
com a equipe coordenando os recursos compartilhados. As ferramentas existentes
incluem `tools/smoke_engine.py`, `tools/test_installer_network.ps1`,
`tools/smoke_installer_ui.py`, `tools/install_real_test.py`,
`tools/check_installed_app.py` e as suítes em `source/packages/*/test`.
Confira os argumentos de cada ferramenta e use hashes do artefato em avaliação.

Mudanças visuais exigem interface executada e screenshots. Mudanças de instalação
exigem testar instalação e reinstalação reais pela WebView2, preservação de
preferências e cenários de destino aberto ou bloqueado pertinentes à mudança.
Um teste sem instalar não demonstra instalação; um mock de WARP não demonstra
UAC, assinatura válida ou conexão real. Fixtures, mocks, templates locais e
health checks não demonstram inferência de modelo.

Registre em `analysis/` os comandos, hashes, resultados reais e limites. Evidência
de um executável anterior não valida automaticamente um setup recompilado.
O relatório final deve indicar o que mudou, o resultado dos cinco auxiliares,
os testes executados, pendências, artefatos finais, hashes e estado da publicação.
Sanitize relatórios públicos sem remover o sentido dos erros observados.

Verificação das referências originais, sem modificá-las:

```powershell
python -B tools\verify_originals.py verify
```

## Publicação de todas as atualizações

Quando uma solicitação produzir alterações, publique **todas as atualizações**
concluídas no snapshot `github/`, incluindo código, este guia, documentação,
manifestos e relatórios sanitizados aplicáveis. Trabalhe na árvore principal e
gere novamente o snapshot; não mantenha correções apenas numa cópia de publicação.

```powershell
python -B tools\prepare_github.py --output .\github --refresh
git -C github status --short
git -C github diff --check
```

Na primeira criação, use o mesmo comando sem `--refresh`. A ferramenta confere
os hashes anteriores e recusa alterações externas ao snapshot; preserve-as e
investigue a divergência em vez de sobrescrevê-las. Revise o conteúdo selecionado
e o relatório `analysis/github-preparation.json`, verificando também a ausência
de segredos, integrações privadas, perfis, caches e originais de referência.

Após validar o snapshot, faça commit e push no repositório de publicação
`https://github.com/Drakksz/CatHorizon`, preservando alterações alheias. Atualize
a release correspondente à versão atual com os artefatos finais e os documentos
pertinentes, conferindo `release.json`, `SHA256SUMS`, o setup, o payload e o ZIP
de fontes. A tag atual deve ser `v0.2.0`; a captura PNG publicada deve se chamar
`CatHorizon-0.2.0.png`. Confirme a release apresentada como atual e confira os hashes dos
arquivos publicados contra os locais. Uma atualização apenas local, um commit
sem push ou um upload não conferido deve ser relatado como pendente.

## Armazenamento, evidências e limpeza

Use `tools/clean_build_outputs.py` para selecionar builds e releases antigos por
seus manifestos e relatórios. Comece sempre pelo plano sem exclusão:

```powershell
python -B tools\clean_build_outputs.py --keep-builds 2 --keep-release release-0.2.0 --keep-release release-0.1.3
```

Confira os candidatos e, quando a limpeza fizer parte do trabalho solicitado,
aplique o mesmo plano com `--execute`. Preserve o build final, a release atual,
fontes, originais de referência e trabalho alheio. Use `--keep-release` para
preservar outras saídas necessárias. Não limpe durante compilações, instalações
ou validações que dependam desses arquivos.

A ferramenta arquiva documentos pequenos de topo dos diretórios removidos em
`analysis/build-output-history/`; preserve ou arquive separadamente as demais
evidências necessárias antes da exclusão. Caches Cargo só entram com
`--include-rust-targets`, após concluir todos os builds. Não substitua a seleção
por manifestos por exclusões recursivas genéricas de pastas do projeto.

## Dossiê completo da execução do projeto

Esta seção registra, em ordem, o que foi solicitado, decidido, implementado,
testado, publicado e preservado desde o início da reconstrução. É a memória
operacional do projeto para os próximos agentes. Os relatórios em `analysis/`
continuam sendo a fonte primária de cada resultado.

O registro é completo quanto ao trabalho técnico e às decisões. Valores de
credenciais, tokens, chaves privadas, cookies, perfis privados e corpos de
respostas não são copiados para este arquivo por segurança; seus nomes,
hashes sanitizados, caminhos de evidência e resultados são registrados.

### 1. Pedidos que originaram o trabalho

O trabalho começou como uma reconstrução aberta do programa localizado na pasta
de referência do operador. Os pedidos acumulados foram:

1. Recriar o programa e o instalador Windows x64 com a funcionalidade observada
   na referência GambiarraInfinite/V5, mas com nome, marca e ícone CatHorizon.
2. Preservar Auto JB, Auto WARP/Tor, sessões, agentes, Marketplace, extensões,
   imagem, Whisper, CLI, protocolos, streaming, reasoning, effort, preferências
   e demais recursos existentes.
3. Garantir Auto JB automático, geração local de perfis, acesso aos JBs públicos
   do Marketplace e capacidade de a IA criar, salvar e ativar perfis próprios.
4. Remover Discord do Sobre e preservar exatamente “Aqui é o Brasil caralho”.
5. Ler o JSONC original do OpenCode em modo somente leitura e usar o proxy
   Xingchi local sem alterar os arquivos originais.
6. Permitir adicionar e trocar chaves, endpoints e modelos de Xingchi, FreeGG e
   AgentRouter pela interface, sem perder contas anteriores ou referências de
   ambiente/arquivo.
7. Fazer Xingchi, FreeGG e AgentRouter/Gemini funcionarem no produto instalado,
   preservando os protocolos específicos de cada provedor.
8. Criar um servidor de APIs próprio, separado de Xingchi, FreeGG e AgentRouter,
   com catálogo e chave próprios.
9. Manter Infinite apenas nos provedores originais pré-definidos, sem aplicar o
   comportamento Infinite aos provedores privados ou personalizados.
10. Fazer WARP abrir quando fechado e instalar o WARP oficial quando ausente,
    mantendo UAC, assinatura Authenticode e opções do instalador.
11. Publicar todos os updates no GitHub e em releases, entregar o pacote na
    Área de Trabalho e atualizar a versão e este `AGENTS.md` a cada entrega.
12. Remover builds, caches e cópias desnecessárias que ocupavam mais de 20 GB,
    sem apagar fontes, originais, perfis, releases ou evidências únicas.
13. Investigar comportamento malicioso, bugs, lentidão na abertura e o CMD
    percebido ao abrir o aplicativo.
14. Investigar a diferença de latência observada no proxy Xingchi, comparando
    cliente original e CatHorizon sem reduzir reasoning/effort ou remover
    recursos para aparentar velocidade.

### 2. Decisões de arquitetura e procedência

#### 2.1 Reconstrução

CatHorizon não é declarado como o binário original nem como equivalência integral
ao V5. O projeto combina:

- base pública comparada em `ArthurSimin/GambiarraInfinite`, commit
  `8a6028339bb8fe66312945ca4d6727fccd39cbc1`;
- textos de sourcemaps e módulos legíveis recuperados estaticamente;
- assets web recuperados e transformados com procedência registrada;
- adaptações CatHorizon próprias no motor, host, instalador e interface;
- hosts Windows independentes, escritos para reproduzir os contratos observados.

`analysis/engine-recovery.md` registra 3.860 textos de sourcemap, 660 módulos
JavaScript gerados, 50 recursos, 2.878 assets web e 1.262 arquivos idênticos ao
commit público comparado. Também registra as lacunas: transformações JSX, módulos
virtuais, substituições de plugins, dependências distribuídas, fontes nativos
não recuperados e ausência de equivalência semântica integral.

O artefato de referência recuperado foi
`recovered/vault/opencode-cli.exe`, 287.785.984 bytes, SHA-256
`e8d90cdf2eaa2a3a8586b7eaaccbcd1b8bbd43484d59a3fa26e3b7c55c2bb503`. Ele foi
inspecionado e extraído sem execução. `recovered/` e `GambiarraInfinite/` são
referências preservadas, não conteúdo publicável do produto.

#### 2.2 Configuração e credenciais

O JSONC original é importado byte a byte, com comentários e referências
relativas intactos. Overrides, credenciais, sessões e preferências ficam no
perfil CatHorizon. O editor usa credenciais próprias para chaves literais e
restaura somente a credencial que pertence ao editor.

Provedores e protocolos não são homogeneizados:

- Xingchi/FreeGG usam Responses quando essa é a configuração do modelo;
- AgentRouter usa OpenAI-compatible/Chat Completions quando configurado;
- AgentRouter-Gemini usa o protocolo Gemini correspondente;
- timeout, headers, streaming, reasoning, effort, permissões e quotas são
  preservados por conexão/modelo.

#### 2.3 Gateway próprio

O servidor CatHorizon é independente:

- base: `http://127.0.0.1:4199/v1`;
- chave própria: `localGatewayApiKey`, prefixo `cathorizon-`;
- modelo próprio: `localGatewayModel`;
- catálogo próprio, sem os provedores privados, aliases de `8787` ou autorreferência;
- `GET /v1/models` e `POST /v1/chat/completions` autenticados;
- JSON, SSE e ferramentas suportados;
- `/health` público;
- `/v1/responses` não é entrada nesta revisão e retorna 404;
- modelo excluído/desconhecido retorna 404 antes de SSE, inclusive com `stream:true`;
- acesso sem chave retorna 401.

O gateway não concede badge nem otimização Infinite ao modelo escolhido. A
validação final confirmou catálogo HTTP 200, anonimato 401 e inferência OVH
`ovhcloud/DeepSeek-V4.1-Flash-1017` HTTP 200 com resposta não vazia. A GUI
isolada passou 23 verificações, com duas rotações locais de chave e nenhuma
chamada de modelo remoto.

#### 2.4 Infinite

Infinite aplica-se somente a:

`opencode`, `pollinations`, `beaverai`, `ovhcloud`, `kilo-free`, `vireonix`,
`jarvisclaw`, `apisfreellm`, `miklium`.

O badge exige custo zero ou ausente (`!model.cost || model.cost.input === 0`).
Custo positivo, Ollama, customizados, novos provedores, Xingchi, FreeGG,
AgentRouter e AgentRouter-Gemini ficam fora. Infinite não promete quota remota
ilimitada, disponibilidade universal ou eficácia garantida. Provedores privados
mantêm histórico, compactação e autocompactação normais.

### 3. Histórico por versão

#### 3.1 Versão 0.1.0

Foi o início da numeração própria CatHorizon. A entrega estabeleceu a marca de
gato, o host Windows, o instalador e os primeiros contratos do motor.

Resultados registrados:

- instalação e reinstalação reais em 100%;
- 37 arquivos do payload conferidos;
- registro, PATH, atalhos e Menu Iniciar conferidos;
- preferências Auto JB preservadas byte a byte;
- WebView2 real com API HTTP 200 e `v0.1.0+local`;
- oito verificações do app aprovadas;
- quatro contratos HTTP, 11 regressões Rust/formatação e seis contraexemplos
  de integridade aprovados;
- marca de gato presente e botões Discord/GambiarraAPI ausentes.

As duas primeiras tentativas de reinstalação encontraram `os error 32` porque
processos externos mantinham handles. O instalador foi corrigido para preservar
a raiz, publicar filhos, criar backup e reverter em caso de falha, sem encerrar
processos alheios. Evidência: `analysis/version-0.1.0-validation.md`.

#### 3.2 Versão 0.1.1

A `0.1.1` adicionou e consolidou:

- editor de provedores e sincronização canônica de credenciais;
- overrides de Xingchi, FreeGG e AgentRouter no perfil CatHorizon;
- Responses, Chat Completions e Gemini por modelo;
- Auto JB local e `autojb create`;
- Marketplace público e instalação de perfis;
- WARP, proxy, importação JSONC e preservação de quatro contas;
- classificação de `content-blocked` sem esconder recusas upstream;
- marca e Sobre sem botões promocionais.

Resultados registrados em `analysis/version-0.1.1-validation.md`:

- instalação/reinstalação em 100%, 38 arquivos, PATH, registro e atalhos;
- app com 17 verificações;
- Xingchi, FreeGG e Gemini Carbon com HTTP 200;
- sessões reais retornando `OK` nos três modelos;
- sete contratos gerais e 56 contratos HTTP do editor;
- seis trocas de chave/modelo e seis gerações `autojb create` por fixture;
- 3.006 entradas e 3.011 inputs requeridos sem divergência;
- 22 testes de transporte, 49 de `content-blocked`, 53 de rede offline;
- limpeza validada de 17 diretórios antigos, liberando 15.246.882.418 bytes.

AgentRouter GPT/DeepSeek recebeu `400 content-blocked` no upstream também no
cliente original. A falha foi mantida como limite, não como sucesso.

#### 3.3 Versão 0.1.2

A `0.1.2` foi a primeira release pública com o conjunto consolidado de gateway,
Infinite restrito e provedores privados. Escopo:

- editor de chaves, endpoints, modelos e contas;
- gateway separado em `127.0.0.1:4199/v1`;
- catálogo e chave próprios;
- Infinite restrito aos nove provedores originais;
- Auto JB/Marketplace públicos e criação local;
- WARP abrindo a GUI quando fechada;
- Sobre “Aqui é o Brasil caralho” sem Discord;
- benchmark original/CatHorizon e limpeza de outputs.

Identidade histórica: revisão `20261206-211549-0e54ea`, engine
`21ee4539c30a141936c7793d59984a9b27ff80e093e40ca86ffc97e1819b75a0`, host
`df2350c83c7eabae075ca38aa9e59bb685269e19dc6ab5814c744f14ba179e39`, commit
`542f550015751647bcc90529785b8b5dc74b1834` e release
`https://github.com/Drakksz/CatHorizon/releases/tag/v0.1.2`.

Resultados: app 18 verificações, instalação/reinstalação, gateway, WARP,
Marketplace e provedores aprovados nos escopos próprios. Guards Infinite:
18 testes e 133 asserções. API geral 7, sessão Auto JB 6, gateway 56, GUI 23,
editor 6. Benchmark n=1, com startup, sem TTFT upstream ou paridade comprovada.

#### 3.4 Versão 0.1.3

A `0.1.3` é correção compatível posterior à `0.1.2`. Corrigiu launcher gráfico,
Tor/WARP, startup, logs, remoção de skills, limite DEFAULT, procedência e
documentação.

Identidade final:

- revisão: `20261207-072223-8bf0ed`;
- engine: 288.380.416 bytes,
  `02113937eb7b5033782a27354ae8a4807504c535d8e64a5d7b515800cb625cbc`;
- host: 2.058.752 bytes,
  `073639b7bfae9538598187e21cf54503a967cb34e8a04bb1647095e1fcfa9ffb`;
- payload: 345.205.060 bytes,
  `8863d93f88c0373fe6f2b1fe7c92ebb1610fea8d6d15c548546e5d6773e4a2a8`;
- setup: 347.003.392 bytes,
  `e61baff583818e9aa35910c815bac76f4218981b048b6d9297ecfd27227222b3`;
- Source ZIP: 77.033.519 bytes,
  `a0309ade82fda3596ccbef29f8c28cad401ce2f3ff65650ad38f411d114a07ab`;
- procedência: 3.009 entradas e 3.014 inputs sem divergência.

#### 3.5 Versão 0.2.0

A `0.2.0` é evolução minor compatível posterior à `0.1.3`, incorporando
melhorias seguras inspiradas no OpenNexus (licença MIT em
`notices/OpenNexus-LICENSE`) sem remover nem degradar qualquer funcionalidade
existente do Auto JB, `/jb`, `autojb`, Marketplace público, Infinite restrito
aos 9 provedores, exclusões do gateway local, leitura somente leitura do
`opencode.jsonc`, marca de gato ou proteções Tor/logs/skills da `0.1.3`.
Conteúdos ofensivos, exploits (FodHelper UAC bypass, Hyper-V EoP), cheats,
drivers anti-cheat, spoofers, sites inseguros de prompts, botões Discord e
tomada de marca Bloub/OpenNexus foram estritamente excluídos (`16/16` em
`tools/check_020_compliance.py`).

Escopo implementado pelos cinco agentes auxiliares:

- **Agente 1 (Compatibilidade e Provedores):** failover opt-in (`429`/`502`/`503`)
  com cooldown persistido, SSE diferido e higienização de contexto no gateway
  `127.0.0.1:4199/v1` (preservando HTTP 404 pré-SSE para modelos excluídos ou
  desconhecidos); gerenciador atômico de backups nomeados com manifesto SHA-256
  e restauração contida; analytics e heatmap de uso de 84 dias; handoff de sessão;
  status/uso local do Claude Code CLI; e Auto JB+ aditivo (verificação no banco
  local + sincronização opt-in em bloco delimitado `<!-- CatHorizon:jb:start/end -->`
  em `AGENTS.md` com backup automático). `26/26` novos testes (`300` asserções) e
  `92` regressões aprovadas em Bun `1.4.4`.
- **Agente 2 (Produto, IA e Marketplace):** CatHorizon Studio em `v5-web` (CSP
  `'self'`, zero mutação nos chunks SolidJS recuperados): 53 wallpapers ASCII
  procedurais animados com pausa ao ocultar/perder foco e vidro fosco, 9 paletas
  curadas + construtor de tema, wallpaper imagem/GIF (até 25 MiB, magic bytes),
  borda prismática e mascotes pixel-art (gato CatHorizon padrão), widget GSMTC
  Spotify/SoundCloud sob demanda, catálogo curado de 45 skills offline + 14 MCPs
  benignos com carrinho, barra de progresso e testador stdio, e scanner estático
  offline read-only. `14/14` testes (`135` asserções) + 4 polimentos visuais.
- **Agente 3 (Host, Instalador e Rede):** detecção de vazamento WARP (`warp=off`
  no `/cdn-cgi/trace`) + `tunnel endpoint reset`, fallback condicional `MASQUE` em
  `network.ps1` (`61/61` testes), parser completo de Tor Control + `SETCONF
  ExcludeExitNodes` em memória (sem `SAVECONF`), `cathorizon doctor --json` e
  reparos seguros, atualizador verificado fixado em `Drakksz/CatHorizon`
  (`release.json` + `SHA256SUMS` + validação PE32+ x64 e SHA-256 no Rust via IPC
  `launchVerifiedInstaller` `asInvoker`), AppUserModelID, DWM dark titlebar,
  trim ao minimizar e geometria persistida (`26/26` Rust desktop, `7/7`
  `bridge.cjs`, `10/10` Rust instalador, `19/19` TS, `12/12` CLI updater), além
  da instalação/reinstalação real WebView2 (`100%`, `39/39` arquivos) e `16/16`
  verificações no app instalado.
- **Agente 4 (Validação e Revisão):** criação e execução de
  `tools/check_020_compliance.py` (`16/16`) e `tools/check_studio_020.py`
  (`25/25`, `page_errors: []`, `console_errors: []`), execução das 7 suítes
  isoladas no motor final (`5/5` contratos, `56/56` gateway, `56/56` editor,
  `25+1` Auto JB V5, `23/23` Gateway UI), revisão das 9 capturas e redação de
  `analysis/version-0.2.0-validation.md`.
- **Agente 5 (Publicação e Armazenamento):** criação de `notices/OpenNexus-LICENSE`
  e atualizações de `notices/{README,DEPENDENCIES}.md`, criação de
  `tools/sync_020_provenance.py`, bump de versão `0.2.0`, procedência (`2.882`
  assets web, `3.035` inputs V5) e build final verificado (`verify_release.py`
  PASS). Na Fase 4B, o subagente `188b42d2-...` falhou por erro de backend
  (`unknown model key MODEL_PLACEHOLDER_M535`), e o Coordenador assumiu a
  finalização de documentação, Source ZIP, entrega Desktop e publicação GitHub.

Identidade final `0.2.0` (`20261208-063904-492b34`):

- revisão: `20261208-063904-492b34`;
- engine: 289.260.544 bytes,
  `85573649b3617ab8cb6a47beb4c3be32238f157632477f5afb00259467a55567`;
- host: 2.107.904 bytes,
  `cc82cca4d3c81ecdcaf56a5526e2fb577c1c45c59b202bc0860a387efc16d600`;
- payload: 345.754.528 bytes, `39` arquivos,
  `64fad474d36163a049d6aab35377c77e0144167ba2b910ed94d7561af474a17d`;
- setup: 347.553.280 bytes,
  `3b2a72a66e234625f2149d22c34114d311d2622a16091ea95e4ea865de9f994c`;
- captura: `analysis/CatHorizon-0.2.0.png`,
  `b83ae091b982013e73d43abdeb0d2a2ee710730858e6c8b4ee6dec16fa7b0c4c`;
- procedência: `2.882` assets web e `3.035` inputs V5 sem divergências.

Correção de teste na rodada `0.2.0`: `source/packages/server/test/cathorizon-provider-editor.test.ts`
recebeu guarda obrigatória exigindo `XDG_CONFIG_HOME`/`XDG_DATA_HOME` temporários
após uma execução não isolada ter sobrescrito `~/.config/opencode/opencode.jsonc`;
o arquivo do operador foi restaurado do backup e conferido intacto e importado no
app instalado (`release-0.2.0-app.json`).

Limites explícitos da `0.2.0`: `runtimeParityVerified: false`, sem inferência
remota em provedores externos e sem varredura antivírus nesta rodada; em
`verify_originals.py` (`18/19`), o binário irmão externo
`..\GambiarraInfinite\GambiarraInfinite.exe` mudou externamente em
`2026-12-07 21:36:24-03:00` sem interferência do CatHorizon. Detalhes completos:
`analysis/version-0.2.0-validation.md`.

### 4. Matriz de evidências 0.2.0 (e histórico 0.1.3 preservado)

| Evidência (`0.2.0`) | Resultado | Escopo/limite |
| --- | --- | --- |
| `release-0.2.0-build.json` | build `20261208-063904-492b34`, 39 files, 3.035 inputs | build não prova instalação |
| `release-0.2.0-compliance.json` | 16/16 PASS, 0 hits proibidos | leitura estática; 103 legados upstream em baseline |
| `release-0.2.0-contracts.json` | 5/5 PASS | fixtures locais, motor `85573649...` |
| `release-0.2.0-gateway.json` | 56/56 PASS | fixtures locais, 404 pré-SSE confirmado |
| `release-0.2.0-editor-contracts.json` | 56/56 PASS, 6 rodadas | fixtures locais, sem provedor externo |
| `release-0.2.0-autojb-v5.json` | 25/25 hooks + 1/1 reload | guarda offline, 253 módulos reais |
| `release-0.2.0-studio.json` | 25/25 PASS, `page_errors:[]`, `console_errors:[]`, 9 PNGs | perfil isolado, sem chamadas remotas |
| `release-0.2.0-gateway-ui.json` | 23/23 PASS, 2 rotações | perfil/fixture local, sem modelo remoto |
| `release-0.2.0-native-validation.json` | 26 Rust desktop, 7 bridge, 10 installer, 61 rede, 22 egress | harnesses legados `smoke_installer_ui`/`smoke_native` anotados |
| `release-0.2.0-installation.json` | 2 instalações reais WebView2, 100%, 39/39 arquivos | sem inferência de modelo |
| `release-0.2.0-app.json` | 16/16 PASS, `page_errors:[]`, JSONC restaurado preservado | GUI real + CLI `doctor --json` 16/16, sem inferência remota |

Matriz histórica da `0.1.3` preservada abaixo:

| Evidência | Resultado | Escopo/limite |
| --- | --- | --- |
| `release-0.1.3-build.json` | build final, hashes, 38 files | build não prova instalação |
| `release-0.1.3-provenance.json` | 3.009/3.014 sem mismatch | procedência, não comportamento remoto |
| `release-0.1.3-native-validation.json` | 8 unitários, 14 integração, bridge/self-test | host, não paridade completa de startup |
| `release-0.1.3-installation.json` | 2 instalações reais, 100%, 38 arquivos | sem inferência de modelo |
| `release-0.1.3-app.json` | 18/18, `page_errors:[]` | GUI real, chamadas registradas no relatório |
| `release-0.1.3-contracts.json` | 5 contratos API | fixtures locais |
| `release-0.1.3-gateway.json` | 56 contratos | fixtures locais |
| `release-0.1.3-editor-contracts.json` | 56 contratos, 6 rodadas | fixtures locais, sem provedor externo |
| `release-0.1.3-gateway-ui.json` | 23/23 | perfil/fixture local, sem modelo remoto |
| `release-0.1.3-effort-and-infinite-tests.json` | 21 testes/150 asserções | perfil isolado, sem modelo real |
| `release-0.1.3-infinite-final-tests.json` | 18 testes/133 asserções | incluídos na suíte de 21 |
| `release-0.1.3-security-source-tests.json` | curl 9/203 + skills 16/138 | fixtures, zero rede/perfil real |
| `release-0.1.3-transport-source-tests.json` | 35 logs + 34 Tor + 22 launcher | mock-only |
| `release-0.1.3-network-offline.json` | 58/58 | não é WARP MSI/UAC real |
| `release-0.1.3-startup-comparison.json` | startup direto/wrapper | n=1, cache quente |
| `release-0.1.3-xingchi-postfix.json` | Xingchi final n=1/cliente | proxy delta, não TTFT upstream |
| `release-0.1.3-antivirus-final.json` | Kaspersky 86/86 OK | cache, sem abrir ZIPs, não certifica malware zero |
| `release-0.1.3-visual-review.json` | 6 PNGs, 0 P1/P2 | pixels fornecidos, não todas as telas |
| `release-0.1.3-artifact-review.json` | PE/payload/38 registros | leitura estática, sem executar artefatos |
| `release-0.1.3-acceptance.json` | `product_validation_passed` | publicação não é declarada por esse relatório |

### 5. Publicação final e entrega

Publicação confirmada separadamente após o aceite:

- GitHub: `https://github.com/Drakksz/CatHorizon`;
- commit: `4fa4ff05b43acef8dca1dd14accedd044637459e`;
- release latest: `https://github.com/Drakksz/CatHorizon/releases/tag/v0.1.3`;
- assets: 14, com tamanho/digest remoto conferidos;
- snapshot: 12.506 arquivos, sem credenciais, perfis/runtime logs ou assets
  de referência originais;
- Desktop: `%USERPROFILE%\Desktop\CatHorizon-0.1.3`, 16 arquivos, hashes conferidos;
- GitHub `main`: limpo após push.

O `release.json` mantém `runtimeParityVerified:false`; isso é intencional. Não
declarar paridade integral do runtime, compatibilidade universal ou ausência de
malware. O build inicial registrava `source_archive_not_finalized:true` e
`installation_not_proven_by_build:true`; depois o Source ZIP foi gerado e a
instalação foi comprovada pelos relatórios próprios. Não misture esses estados.

### 6. Limpeza de armazenamento

Limpeza histórica anterior: 15,89 GiB para 3,50 GiB, removendo 12,38 GiB
lógicos de builds, caches, snapshots e dependências, preservando fontes,
originais, releases, instalação e Desktop.

Limpeza da rodada `0.1.3`:

- plano: 36 candidatos gerados identificados;
- removido nessa rodada: 3.143.955.950 bytes lógicos;
- acumulado registrado: 8.058.725.900 bytes lógicos, 7,51 GiB;
- workspace final: 4.597.808.970 bytes, 4,28 GiB;
- 46.866 arquivos protegidos conferidos;
- diferenças protegidas: zero;
- Git: inalterado;
- build final preservado: `20261207-072223-8bf0ed`;
- releases `0.1.2` e `0.1.3` preservadas;
- originais, JSONC, instalação e Desktop preservados.

O valor é tamanho lógico, não espaço físico alocado. Dependências podem ser
recriadas com `bun install --cwd source --frozen-lockfile --ignore-scripts`.

### 7. Regras de documentação e relatório

Todo relatório novo deve conter:

1. escopo e responsável;
2. arquivos alterados;
3. os cinco auxiliares e resultados reais;
4. comandos executados;
5. hashes e identidade do artefato;
6. evidência primária;
7. resultado positivo e falhas;
8. limites exatos;
9. estado de publicação;
10. pendências reais, sem frases operacionais obsoletas.

Diferencie sempre:

- fonte de binário;
- fixture de inferência real;
- health/listagem de resposta de modelo;
- instalação de build;
- baseline histórico de validação nova;
- delta local de proxy de TTFT remoto;
- tamanho lógico removido de uso físico de disco;
- scan `Report only` de certificação de ausência de malware.

### 8. Changelog deste `AGENTS.md`

- **0.1.0 — 2026-12-06:** criado o guia do projeto, marca CatHorizon, processo
  de cinco auxiliares, preservação de versões e escopo de build/publicação.
- **0.1.1 — 2026-12-06:** documentados editor de provedores, Marketplace,
  Auto JB, WARP, JSONC, credenciais próprias e primeiros contratos.
- **0.1.2 — 2026-12-06/07:** documentados gateway separado, Infinite restrito,
  provedores privados, benchmark, instalação, publicação e limpeza histórica.
- **0.1.3 — 2026-12-07:** documentados launcher VBS, correções de startup/WARP,
  privacidade Tor/logs/skills, DEFAULT, hashes finais, instalação, auditoria,
  publicação, entrega Desktop e limpeza final.
- **0.2.0 — 2026-12-08:** documentados CatHorizon Studio (6 abas CSP `'self'`),
  53 cenas ASCII, wallpaper imagem/GIF, borda prismática, mascote gato, heatmap
  de 84 dias, handoff, Auto JB+ (`AGENTS.md` delimitado + verificação no DB),
  backups nomeados, catálogo curado (45 skills + 14 MCPs), scanner estático
  offline, failover/sanitização opt-in no gateway, WARP leak/MASQUE, Tor
  `ExcludeExitNodes`, `cathorizon doctor`, updater verificado `Drakksz/CatHorizon`,
  polish do host Rust, guarda XDG em `cathorizon-provider-editor.test.ts` e
  atribuição MIT OpenNexus.
- **Estado atual:** versão `0.2.0` (`20261208-063904-492b34`) validada e em
  publicação `v0.2.0`; alterações futuras devem criar nova versão conforme o
  escopo e atualizar este changelog.
