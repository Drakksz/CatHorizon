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
- `dist/release-0.1.3/`: destino da entrega atual com setup, payload, fontes e hashes.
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

A versão atual do CatHorizon é **`0.1.3`**. Sua numeração própria começou em
`0.1.0`; `5.0.0` identifica a referência V5 de origem. Não substitua versões
históricas em relatórios, licenças ou inventários para simular uma atualização.

Cada nova entrega de atualização exige uma nova versão; nunca reutilize o
rótulo de uma entrega anterior. Aplique SemVer conforme o alcance: patch para
correções, minor para funcionalidades compatíveis e major para mudanças
incompatíveis. O coordenador avalia e registra a escolha. A entrega em curso é
`0.1.3`, correção compatível posterior à `0.1.2` publicada. Edições internas da mesma revisão não
exigem um incremento a cada arquivo ou etapa.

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
`%USERPROFILE%\Desktop\CatHorizon-0.1.3`.
Não declare upload concluído antes de conferi-lo.
Mantenha a mesma equipe de cinco auxiliares.

A versão de compatibilidade enviada no protocolo é distinta da versão comercial.
O `WIRE_VERSION` em `source/packages/core/src/app.ts` é atualmente `2.3.0`.
Preserve o contrato de `App.useragent` e os cabeçalhos canônicos; não troque essa
versão por `0.1.3` apenas para igualar os rótulos do produto.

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

A validação inclui latência de Xingchi, FreeGG e AgentRouter/Gemini: tempo até
o primeiro texto e tempo total, comparando os dois clientes com o mesmo modelo,
prompt e opções. Preserve protocolo e streaming; não force Infinite, fallback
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
bun install --cwd source --frozen-lockfile --ignore-scripts
Expand-Archive .\dist\release-0.1.2\CatHorizon-Payload.zip .\runtime-0.1.2
powershell -NoProfile -File tools\build_source.ps1 -Target Cli -Version 0.1.3
powershell -NoProfile -File tools\build_native_desktop.ps1 -Configuration Release
powershell -NoProfile -File tools\build_release.ps1 -Version 0.1.3 -EngineDependencies .\runtime-0.1.2\engine\deps -OutputDirectory .\dist\release-0.1.3
python -B tools\verify_release.py dist\release-0.1.3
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
powershell -NoProfile -File tools\build_installer.ps1 -PayloadPath .\dist\release-0.1.3\CatHorizon-Payload.zip -OutputPath .\dist\CatHorizon-Setup.exe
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
de fontes. A tag atual deve ser `v0.1.3`; a captura PNG publicada deve se chamar
`CatHorizon-0.1.3.png`. Confirme a release apresentada como atual e confira os hashes dos
arquivos publicados contra os locais. Uma atualização apenas local, um commit
sem push ou um upload não conferido deve ser relatado como pendente.

## Armazenamento, evidências e limpeza

Use `tools/clean_build_outputs.py` para selecionar builds e releases antigos por
seus manifestos e relatórios. Comece sempre pelo plano sem exclusão:

```powershell
python -B tools\clean_build_outputs.py --keep-builds 2 --keep-release release-0.1.3 --keep-release release-0.1.2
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
