# Validação do CatHorizon 0.1.1

## Artefatos finais instalados

A revisão `20261206-200956-2f31ca` inclui o editor e a sincronização canônica
de credenciais. Seu motor tem SHA-256
`508f7bcf4a280b5ac44e76b570173622b5662b85a4f4c20774189ae457699fea`.
O setup correspondente tem SHA-256
`2c344829f433c13e707a7c9e59ad4124a91c0393e5693be016043dd211d39426`.

Instalação e reinstalação reais chegaram a 100%, com 38 arquivos, versão
visível `CatHorizon 0.1.1`, registro, PATH e atalhos conferidos. O aplicativo
instalado passou em 17 verificações: WARP, proxy, importação, editor dos três
provedores, geração local, Marketplace e Sobre. Três chamadas reais pela API
instalada retornaram texto com HTTP 200: Xingchi, FreeGG e Gemini Carbon.
As sessões de chat independentes também responderam exatamente `OK` nos três
modelos. `provider-compatibility-final.json` registra os resultados e os limites
de GPT/DeepSeek do AgentRouter, que receberam `400 content-blocked` no gateway.

O motor final passou em sete contratos gerais da API e em 56 contratos HTTP do
editor. Estes últimos cobriram seis trocas de chave/modelo, uso efetivo das
credenciais novas apesar de contas e ambientes antigos, protocolos Responses
e Chat Completions, restauração dos originais e preservação de quatro contas.
As seis gerações desses contratos usaram uma fixture SSE local. O ciclo
`autojb create` passou em seis verificações adicionais com fixture de modelo.
As evidências finais ficam em `final-0.1.1-installation.json`,
`final-0.1.1-app.json`, `final-0.1.1-contracts.json`,
`final-provider-editor-contracts.json`, `final-provider-chat.json` e
`final-0.1.1-session.json`. O JSONC original permaneceu byte a byte intacto.

O inventário final conferiu 3.006 entradas, sem divergências, e 3.011 inputs
obrigatórios. Os dois exportadores usam a mesma anonimização de caminhos dos
relatórios. A seleção pública passou pela busca das credenciais conhecidas,
sem correspondências; perfis, bancos e logs privados ficam fora da distribuição.

## Editor de provedores e configuração

O editor passou a listar as conexões importadas e permite adicionar ou trocar
chaves, endpoints e modelos de Xingchi, FreeGG e AgentRouter. Responses, Chat
Completions e Gemini podem ser selecionados por conexão ou modelo. Campos não
editados, incluindo transporte, timeouts e opções de raciocínio, são preservados.
Os overrides ficam no perfil CatHorizon; a fonte original continua em leitura.

As regressões de precedência passaram em 12 casos; as do editor, em 18 casos,
além de três casos específicos de referências e dois contratos existentes.
Treze testes do serviço de credenciais passaram, junto com os testes HTTP
direcionados da rota. A credencial própria do editor é ativada ao trocar a chave
e removida ao restaurar, preservando as contas que já existiam. A omissão de uma
chave no registro completo tem a mesma semântica na configuração e na credencial.
Os testes usam perfis descartáveis e segredos de fixture, sem chamadas remotas.

O diagnóstico de `content-blocked` passou em 49 testes e agora projeta
`content_filter`, sem retry. Essa classificação não remove uma recusa upstream.
Os relatórios `provider-editing-tests.json`, `agent-config-precedence-review.json`
e `agent-final-editor-review.json` identificam os casos e os hashes avaliados.

## Revisão anterior de transporte e equipe

O motor `20261206-192939-df3083` foi recompilado com os cabeçalhos canônicos
do cliente também na geração avulsa. O teste de regressão reproduziu
`client_not_allowed` antes da correção; os 22 testes de transporte passaram
depois. A API compilada retornou texto real com HTTP 200 para
`xingchi/gpt-6.1-sol` e `freegg/gpt-6.1-sol`. As sessões reais independentes
também responderam `OK`, com saída 0 e perfis descartáveis. Os resultados
estão em `provider-transport-live/result.json`, `agent-xingchi-live.json` e
`agent-freegg-live.json`.

O teste inicial de `agentrouter/gpt-6.2-sol` retornou upstream
`400 content-blocked` nos dois clientes, CatHorizon e OpenCode 2.4.5. Esse
resultado permanece discriminado; uma falha remota não é registrada como
inferência aprovada.

`final-0.1.1-contracts-transport/result.json` passou em sete contratos HTTP,
incluindo importação do JSONC, geração local, Marketplace e autenticação.
`final-0.1.1-session-transport/result.json` comprovou o ciclo da ferramenta
`autojb create` com uma fixture de modelo programada, salvamento exato e
ativação. Essa fixture não constitui uma chamada de IA remota.

`final-0.1.1-provenance.json` conferiu 3.003 entradas inventariadas, sem
divergências, e 3.008 inputs obrigatórios. O motor dessa revisão tem SHA-256
`e178abac5e70dbf9d91399bdf353c9af4f77dafff0a3077ecd09da6550929ce7`.
O título e a marca do instalador recebem `0.1.1` do payload por
`%PACKAGE_VERSION%`, sem o antigo rótulo fixo `V5`.

Cinco agentes auxiliares dividiram validação Xingchi, FreeGG, AgentRouter,
revisão do instalador/guia e auditoria de publicação/armazenamento. O guia
`AGENTS.md` registra o uso obrigatório dessa equipe em todo trabalho do
projeto. A limpeza validada por quatro testes removeu 17 diretórios antigos,
liberando 15.246.882.418 bytes, sem remover fontes ou originais. Os dois builds
mais recentes e a release atual foram preservados nessa etapa.

## Evidências anteriores da mesma versão

O aplicativo instalado reconectou o WARP a partir de `Disconnected`, confirmou
o proxy SOCKS5 na porta 40000 e iniciou o cliente Cloudflare da sessão. Não foi
criado nem apagado um registro WARP. O teste abriu `CatHorizon.exe` diretamente,
sem depender do wrapper do instalador ou de abrir um projeto.

O Auto JB estava salvo em OFF. O teste ativou seu controle real, alternou a
preferência de geração nos dois sentidos e clicou em **Generate and activate
local profile** para o modelo selecionado no composer. A API confirmou a
criação e ativação; o editor voltou ao modo Auto, com geração automática ON.
Uma segunda abertura confirmou ON e preservação byte a byte do estado salvo.
Nenhum prompt foi enviado a um modelo remoto.

## Evidências desta revisão

- `version-0.1.1-installation.json`: instalação e reinstalação reais em 100%,
  com 38 arquivos, registro de versão, PATH e atalhos conferidos nas duas
  execuções. As preferências existentes foram preservadas pelo instalador.
- `version-0.1.1-installed-app.json`: API e UI 0.1.1, gato, remoção dos dois
  botões promocionais, início do WARP e cliques reais da geração.
- `version-0.1.1-reload.json`: nova abertura com Auto JB ON e estado preservado.
- `version-0.1.1-network.json`: 53 testes offline aprovados, incluindo
  reconexão, reutilização da GUI, preferências de startup, falhas e assinaturas.
- `autojb-generation-tests.json`: 13 testes de persistência e recursos locais,
  25 de hooks reais e um de recarga aprovados; nenhuma operação externa tentada.
- `version-0.1.1-packager-02.json`: 25 testes do empacotador aprovados.
- `version-0.1.1-engine.json`: cinco contratos HTTP aprovados no motor
  compilado, incluindo autenticação, geração, ativação, persistência e recusa
  de geração sem modelo. CLI confirmou `cathorizon v0.1.1`.
- `version-0.1.1-build.json`: hashes e revisões dos executáveis distribuídos.
- [Editor de geração na aplicação instalada](https://github.com/Drakksz/CatHorizon/releases/download/v0.1.1/CatHorizon-0.1.1.png).

O host passou em cinco testes da bridge, 16 testes Rust e no self-test da
versão 0.1.1. Os 3.001 inputs inventariados, incluindo 2.878 assets web, foram
conferidos contra os hashes de procedência. A integridade final da release
também verifica os ZIPs e os bytes exatos do payload embutido no instalador.

## Causas corrigidas e alcance

A abertura direta do host não preparava a rede: o fluxo antigo dependia do
wrapper ou de um plugin carregado posteriormente. Agora o host prepara a
conexão antes do motor e grava `network-startup.json`. O cliente Cloudflare é
validado por assinatura e reutilizado quando já está rodando na sessão.

A seleção de arquivos locais Auto JB dependia de uma chave do Marketplace.
Essa dependência foi retirada. Modelos sem perfil compatível podem receber um
template próprio em `/jb`, com identidade estável, sem duplicação e preservando
edições locais. Conteúdo customizado e a opção de geração desligada continuam
sendo respeitados. O contrato também é aplicado quando o conteúdo customizado
está vazio, de acordo com o helper do motor.

A geração combina templates incluídos. Não usa um modelo para descobrir ou
avaliar jailbreaks. Os testes comprovam fluxo local, aplicação nos hooks e
persistência; não comprovam eficácia de 100% sobre modelos remotos. O WARP
existente foi reutilizado; nenhum MSI novo foi necessário nesta revisão.
Os processos criados pelos testes foram encerrados. A janela Cloudflare
iniciada dentro do job de teste também é encerrada na limpeza desse job.

## Marketplace e ferramenta da IA

O acesso real às páginas públicas encontrou 56 JBs sem chave. A leitura de um
prompt completo retornou 6.977 caracteres. A API autenticada do serviço continua
exigindo chave; o novo caminho usa somente o conteúdo já publicado na página
aberta ao público. O catálogo de APIs conserva sua autenticação.

A ferramenta `autojb` foi adicionada ao registro de ferramentas da IA. Ela
permite pesquisar e ler perfis públicos, instalar na biblioteca, salvar conteúdo
que a própria IA escrever e ativar um perfil nas próximas solicitações. Seis
verificações passaram com o registro real de ferramentas, incluindo permissões,
recusa de sobrescrita, preservação de edições e falhas de acesso. Os testes
usam conteúdo neutro e não avaliam eficácia de jailbreaks em modelos remotos.

`marketplace-tool-tests.json` registra os testes locais. `marketplace-live-public.json`
registra a consulta pública; `marketplace-engine-final.json` e
`marketplace-installed-app.json` registram a revisão final compilada e instalada.
