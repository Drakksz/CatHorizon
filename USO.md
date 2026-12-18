# Usar CatHorizon 0.10.4

Este guia acompanha a **0.10.4, instalada localmente e publicada stable/latest** (release `487330001`, tag `v0.10.4`). A [publicação conferida](analysis/release-0.10.4-publication-verification.json) registra 8/8 anexos baixados e idênticos por tamanho e SHA-256. Consulte as [notas](analysis/release-0.10.4-release-notes.md), a [validação](analysis/version-0.10.4-validation.md) e o [recibo de instalação](analysis/release-0.10.4-installation.json) para conferir o escopo e as provas disponíveis.

Em [Releases](https://github.com/Drakksz/CatHorizon/releases), confira a versão e baixe `CatHorizon-Setup.exe` para Windows x64. O instalador já inclui o conteúdo de `CatHorizon-Payload.zip`. [Como conferir o download](ENTREGA.md#conferir-o-download).

## Novidades na 0.10.4

- **Troca de abas mais fluida**: gravação assíncrona do workspace nativo, fim da tempestade de requisições/polling do painel de Uso com modal fechado, cache LRU de anexos em rascunho e encerramento do timer legado de pet SVG oculto.
- **Pets Auto JB e menus da barra inferior**: arte refinada de gato e cachorro no modo Auto JB ligado e menus suspensos que não escondem mais os pets ao clicar na seta para baixo.
- **Prompt Enhancer, Acesso nativo e Auto-Compact adaptativo**: melhorias de confiabilidade/PT-BR no Enhancer, painel Acesso e Permissões integrado aos temas escuro, claro, Studio e Auto JB vermelho, e Auto-Compact adaptativo na interface (recolhimento visual reversível por turno) e no backend sem truncamento de resumo.

## Histórico — Fluidez na 0.10.3

A correção interrompe o ciclo contínuo de atualização do cartão de atividade do HUD na tela inicial quando os dados permanecem iguais. Novos dados, navegação e restauração continuam atualizando a interface, sem remover recursos.

O QA de fonte aprovou sete cenários; o CSS final passou nove asserções. Os ensaios usaram assets reais, API local, conversas e ponte nativa sintéticas, sem inferência remota ou leitura do perfil pessoal. As provas e seus limites estão na [validação 0.10.3](analysis/version-0.10.3-validation.md).

O motor `0.10.3` compilado passou **8/8 cenários**. No host nativo, a saída natural ocorreu em **1,398 s** por **X** e **0,54 s** por **Alt+F4**, com restauração da janela e do rascunho. O Setup candidato também foi compilado.

A [reinstalação GUI](analysis/release-0.10.3-installation.json) foi concluída em **100%**, com **39/39 arquivos** do payload idênticos aos instalados. A conferência por `--version` registrou `CatHorizon 0.10.3+local` no host e `cathorizon v0.10.3` no motor.

## Abrir pelo PowerShell

**Interface de terminal (TUI).** Marque **Comando no Terminal** ao instalar. Abra um novo PowerShell na pasta do projeto e execute:

```powershell
cathorizon
```

O comando inicia a conversa no próprio terminal, sem abrir a janela gráfica. Se o PowerShell não reconhecer o comando, confira a opção do instalador ou abra `CatHorizon-CLI.cmd` na pasta de instalação.

**Janela gráfica.** Use o atalho **CatHorizon** ou execute o comando abaixo. Se instalou em outra pasta, ajuste o caminho:

```powershell
Start-Process "$env:LOCALAPPDATA\Programs\CatHorizon\CatHorizon.exe"
```

O guia interativo não aparece automaticamente, nem na primeira abertura. Para iniciá-lo, escolha **Studio > Uso & Handoff > Reabrir guia** e clique em **Começar guia**.

## Minimizar ou sair

- **Para deixar as tarefas em execução**, use o botão **Minimizar** da janela principal. O **X** e **Alt+F4** pedem confirmação, salvam e encerram o aplicativo. Clique no ícone, use o atalho ou execute novamente o comando da janela. No mesmo perfil, o CatHorizon restaura a janela existente.
- **Para encerrar**, clique com o botão direito no ícone do CatHorizon na barra de tarefas e escolha **Exit**. Com a janela minimizada, o menu também fica no ícone do gato perto do relógio, inclusive entre os ícones ocultos. Na janela, use **Ctrl+Shift+Q**. Se confirmar, as tarefas em andamento param. Se aparecer um aviso de falha ao salvar, cancele a saída e guarde o texto antes de tentar novamente.

Para atualizar a partir da `0.10.0`, aguarde as tarefas terminarem, guarde rascunhos importantes e use **Ctrl+Shift+Q** na janela antiga. Só abra o instalador depois de confirmar a saída. A opção **Exit** chega na `0.10.1`.

Ao abrir a janela depois de sair, o CatHorizon tenta recuperar as abas do motor local, a conversa ativa e o texto dos rascunhos no mesmo perfil. A cópia de recuperação em `%LOCALAPPDATA%\CatHorizon\state\desktop-workspace.json` tem limite de **8 MiB no total**. Ela pode conter texto não enviado e anexos. Mantenha esse arquivo privado. Confira o texto e os anexos antes de enviar. A recuperação não retoma tarefas interrompidas.

Se a versão anterior deixou a lista de abas vazia, abra **Início > Reabrir conversas recentes**. Marque as conversas desejadas e clique em **Abrir selecionadas**. A lista oferece até oito conversas locais; as demais continuam no histórico. A partir da 0.10.1, voltar ao Início mantém a prévia, enquanto fechar a última aba registra que a janela deve reabrir vazia.

## Perguntas no chat

Leia o enunciado e escolha uma opção ou digite uma resposta própria. Para selecionar várias alternativas, siga a indicação abaixo da pergunta. Textos longos e listas têm rolagem; **Próximo**, **Voltar** e **Enviar** ficam no rodapé. **Ctrl+Enter** executa a ação principal. As escolhas ficam guardadas enquanto você volta às etapas anteriores. O envio exige uma resposta para cada pergunta obrigatória. Se a conexão falhar, confira sua resposta e tente novamente.

## Enhancer e esforço

- **Ctrl+Shift+E** melhora só o rascunho. Com o **Enhancer** ligado, a tentativa de enviar também propõe uma melhoria quando aplicável. Revise no próprio editor. Clique em **Enviar** ou use **Enter** para confirmar. **Restaurar original** recupera o texto anterior à melhoria. Durante o processamento, use **Cancelar** ou **Enviar direto**.
- A seta do **Enhancer** abre os quatro modos e as regras personalizadas. **Envio automático** vem desligado. Ao ativá-lo, a proposta gerada ao enviar aguarda cinco segundos. **Pausar**, **Esc**, editar o texto ou sair da janela interrompe a contagem. O atalho de melhoria manual nunca inicia a contagem.

**Exemplo:** depois de “Crie um filtro de datas”, escreva “agora só no celular”. O Enhancer pode propor “Considere o filtro de datas apenas no celular.” Para deixar o tema anterior de lado, comece com “Outro assunto:”. O histórico da revisão considera até seis mensagens úteis nas últimas 24 mensagens de usuário e assistente da sessão. Confirmações curtas e mensagens desfeitas ficam de fora.

**Comparar** abre o original e a versão atual, inclusive suas edições. **Voltar ao editor** mantém essas edições. Se optar por colocar a mensagem na fila, a revisão mantém essa escolha. Se as regras não puderem ser salvas, corrija o problema e tente **Salvar** novamente na mesma janela. **Limpar** só apaga as regras salvas quando você confirma em **Salvar**.

**Privacidade:** a melhoria manual ou automática pode consultar Kilo e Vireonix em paralelo, com Pollinations e OVHcloud como alternativas. O rascunho, regras, nomes de anexos, informações do projeto e trechos da conversa podem sair do computador antes de você confirmar o envio ao chat. A indicação **Local** identifica a proposta gerada localmente após as tentativas remotas. Para dispensar a melhoria de um pedido, inclua `#raw` no texto e envie normalmente. Isso não impede o envio da mensagem ao modelo da conversa.

### Níveis de esforço

Clique no nível de esforço ao lado do modelo. O seletor mostra os níveis de raciocínio disponíveis para o modelo atual, inclusive os nomes próprios do provedor.

- **Ultra Max** escolhe automaticamente o maior nível reconhecido a cada troca de modelo. Por exemplo, se o primeiro oferece `max` e o segundo vai até `xhigh`, a indicação muda de **Ultra Max · max** para **Ultra Max · xhigh**. Ao voltar ao primeiro, o ajuste volta a `max`.
- **Escolha manual:** clique no nível desejado na lista. Isso desativa o máximo automático, mesmo que você escolha `max`. Para reativá-lo, selecione **Ultra Max** no controle de esforço.
- **Padrão** usa o esforço padrão do modelo. Se o catálogo não anunciar níveis, esse é o comportamento do envio. Se houver apenas nomes sem uma ordem conhecida, escolha manualmente ou use **Padrão**.

Ao trocar de `xhigh` para `max` no Xingchi com a API Responses, o CatHorizon envia o nível atual em `reasoning.effort`. Se a conexão declarar suporte a atualizações de esforço no histórico, o pedido pode trazer o nível inicial nesse campo e o atual em `configuration_update`. O editor mostra a variante do catálogo. Um limite informado em execução pode reduzir `max` para `xhigh`, por exemplo. A indicação não mede o processamento interno do provedor.

Uma mudança de esforço vale para o próximo pedido. Se o modelo já estiver gerando uma resposta, a mudança não altera o pedido enviado. Quando o limite de saída é atingido antes de aparecer texto, as novas tentativas da conversa mantêm a escolha explícita, dentro dos limites do modelo.

### Se o provedor falhar

Para `upstream_error`, HTTP 502, 503 ou 504 identificados como falhas do provedor, o chat faz no máximo uma nova tentativa por etapa. Uma resposta já iniciada fica disponível para conferência. Se o provedor recusar a repetição ou pedir mais de dez segundos de espera, o CatHorizon mostra a falha. Confira a resposta e as ações já concluídas antes de reenviar.

## Infinity Matrix e pets

- Em **Configurações > Aparência**, escolha **Infinity Matrix V5** ou Aurora, Órbita, Solar, Sakura e Glacial. O controle **Matrix animada de fundo** permite usar qualquer paleta sem a chuva.
- Abra **Pets** e escolha **Gato**, **Cachorro** ou **Gato + cachorro**. A prévia acompanha as opções de escala, posição e brilho. Os pets ficam na janela do aplicativo e saem do caminho durante as perguntas. **Desativar pets** mantém a escolha depois de recarregar.

No candidato `0.10.3`, ligar **Auto JB** aplica vermelho temporário à interface, incluindo compositor, esforço, menus, configurações e Studio. O gato e o cachorro da dupla ficam vermelhos, com chifres, sobrancelhas inclinadas e presas; poses e carinho permanecem disponíveis. Ao desligar Auto JB, a paleta e as preferências anteriores são restauradas, sem gravar outro tema nem alterar o esforço escolhido. A seleção de pets e a opção **Desativar pets** continuam preservadas; os demais desenhos são mantidos.

## Histórico 0.10.2

A `0.10.2` foi [publicada stable/latest e conferida](analysis/release-0.10.2-publication-verification.json), com QA compilado e nativo aprovado e [instalação GUI concluída em 100%](analysis/release-0.10.2-installation.json), com 39/39 arquivos do payload iguais aos instalados. O Setup daquela entrega foi registrado em `Desktop/CatHorizon-0.10.2/CatHorizon-Setup.exe`; suas identidades constam da [entrega](ENTREGA.md) e da [validação 0.10.2](analysis/version-0.10.2-validation.md). Tag, Source ZIP e anexos publicados permanecem imutáveis.

## Histórico 0.9.0

A [release v0.9.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.9.0) introduziu a revisão contextual editável, alterações nas perguntas, a prioridade de `max` no Ultra Max, as paletas Infinity Matrix e o novo desenho dos pets. Consulte as [notas da 0.9.0](analysis/release-0.9.0-release-notes.md).

## Histórico 0.8.2

A `0.8.2` foi publicada stable/latest, tag `v0.8.2`, commit `55b131339a6ba867a1d7bf7798a4ae0312181989`, com 21 assets conferidos no [recibo remoto](analysis/release-0.8.2-publication-verification.json).

Na `0.8.2`, a coluna do chat e o composer usam largura confortável (`960px` / dock `1040px`, focado `680px`, amplo `1200px`), preservando larguras arrastadas manualmente no painel lateral. Em janelas estreitas ou divididas, use a roda do mouse sobre a barra de controles (fora do pill de esforço, que continua alternando o nível de esforço) ou `Tab` para alcançar `Enhancer`, `Acesso` e `Uso da sessão`. Em janelas baixas, o campo de texto limita a altura automaticamente e rola internamente para manter as mensagens visíveis. Veja [validação](analysis/version-0.8.2-validation.md) e [notas](analysis/release-0.8.2-release-notes.md).

## Versão publicada 0.8.1

A `0.8.1` foi publicada stable/latest, tag `v0.8.1`, commit `8176a4a12ffc2480d81df29c5d83625c2fef37d0`, com 23 assets conferidos no [recibo remoto](analysis/release-0.8.1-publication-verification.json). A instalação local também foi validada. Estes textos atualizam a branch; tag, Source ZIP e assets preservam o freeze pré-publicação.

No formulário de provedores, role a área dos campos para alcançar **Modelos**.
Use **Testar conexão e detectar modelos** para consultar o catálogo da conexão.
**Cancelar** e **Salvar Provider** continuam no rodapé. A correção `0.8.1`
limita a altura do modal à janela. A `0.8.1` já foi instalada e reinstalada,
preservando configurações e bancos de conversas. As provas detalhadas abaixo
pertencem ao baseline `0.8.0`; a correção tem [validação própria](analysis/version-0.8.1-validation.md).

As instruções abaixo acompanham a versão publicada `0.8.0`. Instalação e
reinstalação reais passaram em 100%, com 39 arquivos por fase e preservação de
20 configurações, dois DB/WAL e um JSONC original. A UI instalada passou 11/11,
com quatro fingerprints do perfil iguais e quatro capturas revistas pelo main.
A importação real concluiu 8/8 conversas e 5452 mensagens, com backup e
idempotência verificados, preservando originais e estado anterior do destino.
A `0.8.0` foi publicada stable/latest em 2026-12-12, tag `v0.8.0`,
commit `324c1786c8958d7f4034fdd6d03538a8a36df634`, com 39 assets e Desktop
39/39 conferidos no [recibo de publicação](analysis/release-0.8.0-publication-verification.json).
O aceite local passou 18/18 gates.
Tag, Source ZIP e assets conservam o freeze pré-publicação `752fb03f…`.
Estes oito textos atualizam a branch com identidade própria no [recibo documental pós-publicação](analysis/release-0.8.0-docs-published.json).

## Alterar somente a chave de um provedor

1. Abra **Configurações > Provedores**. Em **Provedores personalizados e proxies**,
   clique em **Alterar chave** na conexão desejada, como Xingchi ou AgentRouter.
2. Marque **Substituir chave** e preencha **Nova chave**. O valor atual não é
   exibido nem preenchido. Use uma chave literal, sem referência de ambiente/arquivo.
3. Clique em **Salvar chave** e confira a confirmação. Endpoint, modelos,
   protocolo, cabeçalhos, reasoning, outras contas e arquivos JSONC são preservados.

O seletor de modelos do composer oferece **Alterar chave** para abrir os provedores.
No diálogo de conexões, use **Alterar chaves dos provedores**. Consultar o estado
ou trocar a credencial não envia uma mensagem ao modelo.

Para desfazer a troca pontual, clique em **Restaurar credencial anterior** e
**Confirmar restauração**. Só a credencial do atalho é removida; as demais
contas ficam preservadas. Um pool de várias chaves bloqueia a troca pontual
com conflito 409; use **Configuração avançada** para revisar o conjunto.
No formulário completo **Editar provedor**, campos de chave vazios preservam
a chave e o pool por omissão. A restauração da troca pontual tem ação própria;
não use um campo vazio como confirmação de remoção.

## Importar uma conversa do OpenCode

1. Exporte a sessão de origem como JSON nativo, com `{info,messages}` ou
   `{data:{info,messages}}`. O painel não aceita backups `.db`/`.sqlite`, eventos
   brutos ou uma transcrição genérica de outra plataforma.
2. Abra **Configurações > Exportar / Importar**, ou **Importar sessão** no menu
   do projeto. Em **Importar conversas do OpenCode**, clique em **Escolher JSON**.
3. Confira título, projeto de origem, provedor histórico e contagens na prévia.
   O corpo da conversa fica fora da prévia. Confira **Projeto de destino** com
   caminho absoluto; abrir o arquivo ainda não importa o histórico.
4. Clique em **Confirmar importação**. Confira o resultado e os avisos. Use
   **Abrir conversa** quando a ação estiver disponível ou selecione a cópia
   nas sessões do projeto. Antes do novo pedido, confira modelo e Acesso.

Arquivo e requisição completa têm teto de 64 MiB; o envelope da requisição
também ocupa esse limite. A cópia preserva ordem, conteúdo histórico e relações
de compactação, com novos IDs. Importe pais antes das sessões filhas. Repetir
a mesma origem/transcrição/destino reconhece a cópia, mesmo após continuá-la.
Origem modificada ou outro destino gera conflito; não há sincronização contínua.

A importação preserva o arquivo original. Não restaura permissões antigas nem
executa chamadas históricas de ferramentas. Anexos com bytes são transportados;
links externos sem bytes ficam indisponíveis com aviso, sem download. Referência
`media:` sem bytes é recusada; forneça exportação portátil. Confira avisos e
contagens de anexos antes de considerar a cópia completa. Handoff é outro fluxo,
com escopo próprio; não substitui a transcrição inteira.

Os testes de chave e migração usam dados sintéticos; a migração compilada
candidata 2 passou 22/22 com três SSE locais, histórico completo e idempotência.
A chamada nova `skill(report)` foi negada antes de carregar conteúdo. As
tentativas anteriores ficam preservadas como falhas. A UI de fonte passou
28/28; produto final 105/105 e navegador 12/12. O QA de painéis tem 33 checks
distintos, incluindo 12 de chave e nove de importação. Studio passivo sem
Authorization e WARP com Basic Latin-1 têm 401 legados documentados, sem reparo
de headers no QA. O agregado anterior 101/103 permanece histórico.

A cópia pessoal real foi verificada sem solicitar modelo ou replay de
ferramentas; configurações, credenciais, permissões, JSONC original e sessões
anteriores ficaram preservados. A primeira validação offline falha foi seguida
pela execução bem-sucedida e conserva seu resultado próprio. O relay no motor
tem amostra HTTP 200/SSE separada. No freeze, quatro tentativas diretas instaladas
retornaram HTTP 502 sem texto em 13,884 s, 18,13 s, 22,616 s e 31,553 s.
Testes temporários no perfil da conexão com `Accept: text/event-stream` e
`Accept-Encoding: identity` falharam e foram revertidos; configuração original
restaurada, hash `71d1a3be4c86a618cee4b8400f8300f8c4503d6626e80fe2c10f0b580e9cc4a9`.
Um POST por tentativa; contagem upstream/retries desconhecida. Provas em
[validação 0.8.0](analysis/version-0.8.0-validation.md).

O freeze publicado conserva as quatro falhas de então. Uma amostra instalada
posterior retornou HTTP 502 em 16,798 s, sem texto, com um POST
do produto; contagem upstream/retries desconhecida. Foram testados juntos
`Accept: text/event-stream`, `Accept-Encoding: identity` e `Connection: close`,
sem resolver. O helper confirmou a reversão exata ao SHA-256 original
`71d1a3be…`, com configuração, credenciais, permissões, JSONC, sessões e as
oito cópias/5452 mensagens preservadas. As amostras instaladas citadas falharam.
Provas: [amostra posterior](analysis/release-0.8.0-codex-relay-installed-close.json) e [restauração da configuração](analysis/release-0.8.0-codex-relay-installed-close-configuration.json).

A limpeza extra concluída removeu 51 arquivos e 3.059.031.002 bytes lógicos
de cópias identificadas; seus recibos registram preservação na data daquela execução.
A limpeza geral de builds, pacotes, targets Cargo e dependências Bun permanece
adiada por decisão do usuário, que optou por continuar usando o aplicativo.
A conferência `verify-only` recusou `active_consumer_preserved`, `executed:false`;
nenhuma exclusão geral foi executada. O plano guardado retrata um inventário anterior.
A conferência documental posterior verificou 4813 inputs e 40 arquivos instalados
por hash/tamanho, sem acessar perfil, DB ou JSONC privado. As provas de importação
e relay conservam suas datas; não atestam o estado atual do perfil em uso.
SOURCE permanece editável. Os totais não medem espaço físico liberado.
Provas: [release-0.8.0-cleanup-extra-binaries.json](analysis/release-0.8.0-cleanup-extra-binaries.json), [release-0.8.0-cleanup-deferred.json](analysis/release-0.8.0-cleanup-deferred.json), [release-0.8.0-public-files-preservation.json](analysis/release-0.8.0-public-files-preservation.json).

## Baseline publicado 0.7.0

A `0.7.0` tem aceite local do main em 18/18 gates, motor compilado e
instalação/reinstalação reais: 100%, 39/39 arquivos por execução, com 18
configurações, dois DB/WAL e um JSONC original preservados por fase. A GUI do
setup passou 13/13 em ensaio separado, sem instalar. A WebView2 instalada
passou 11/11 em somente leitura, com quatro fingerprints do perfil iguais,
quatro checkpoints do browser iguais e quatro defaults seguros adicionados
e selados antes da interação. O QA suprimiu um primeiro espelhamento sem
escrever no backend; isso não é no-op nem prova de POST, já exercitado nos
103 contratos com perfil temporário. O cleanup forçou somente o Job próprio
após `WM_CLOSE`, com root parado/árvore vazia, espera 0 e exit 1; não foi natural.
As três tentativas falhas anteriores permanecem preservadas. A publicação
`v0.7.0` foi conferida stable/latest, commit
`d352f0c4ef403b308da75855d0fd2e1b91a828a3`, 31 assets e Desktop 31/31.
Recibo público `2a1e1ff45b161fb9fc503767f1c4c6461dd2a62734040a04e4d88bffc6a6d544`;
a `0.6.0` é o baseline publicado histórico. Tag, ZIP e assets mantêm os textos
pré-publicação; a atualização posterior da branch tem identidade própria.
Identidades do setup/payload em [ENTREGA.md](ENTREGA.md); evidências em
[validação 0.7.0](analysis/version-0.7.0-validation.md).

A limpeza foi concluída em nove escopos: 118546 arquivos, 18.812.233.766 bytes
lógicos (18,812233766 GB; cerca de 17,520 GiB) e 5869 junctions. Build,
distribuição e os três pacotes Desktop finais locais foram removidos, assim
como cópias staged, caches e dependências selecionadas. Baixe instalador/payload
na release `v0.7.0`; documentos/manifestos foram arquivados. Não é medida de
espaço físico liberado nem limpeza de todo o PC. A preservação passou seis
checks, com 12516 inputs (seis textos), 40 arquivos instalados, 27 configurações,
um DB lógico e origem JSONC intactos. Os dois textos `analysis/` têm freeze próprio.
SOURCE editável `CatHorizon/source`, `native/`, `tools/`, `assets/`, lock/patches,
snapshot, instalação/perfil e referências foram preservados. Provas:
[limpeza](analysis/release-0.7.0-cleanup-final-total.json) e
[preservação](analysis/release-0.7.0-cleanup-preservation.json).

## Recursos da atualização 0.7.0

Para evoluir os fontes preservados, use nova versão conforme SemVer, novo
selo/build/manifesto e recibos próprios. A limpeza das dependências abrangeu
32 roots, 109427 arquivos e 5869 junctions, mantendo `source/bun.lock`, patches
e fontes. O builder exige `node_modules`; reinstale com Bun `1.4.4`:

```powershell
bun install --cwd source --frozen-lockfile --ignore-scripts
```

O empacotador aceita dependências da instalação ou de payload `v0.7.0`
verificado e exige saída livre. Exemplos `-Version 0.7.0` descrevem a base
congelada; não sobrescreva seu manifesto ou reaplique selo completo. O script
recusa bytes diferentes em `analysis/release-$Version-engine-inputs.json`
preexistente. SOURCE editável não garante reprodução do hash `c37c655f…`.

Os passos abaixo descrevem os controles `0.7.0`. O motor exato passou em 103
contratos de produto e dez checks dos painéis em navegador com fixtures locais;
isso não demonstra login remoto ou execução real dos clientes externos.

Abra **Web Models** nas configurações. Em **Navegador e perfis**, selecione um
Chromium existente ou a opção automática. **Adicionar conta** abre o login por
ação explícita; visitar o painel não inicia login ou geração. Escolha a conta
ativa e confira origem/horário da quota e a espera local. A migração preserva
o diretório e os metadados da conta legada. Quota desconhecida ou estimada não
é saldo remoto confirmado. **Limpar espera local** remove somente cooldown;
quota esgotada, autenticação e plano do serviço continuam valendo. Um teste de
mensagem pode consumir quota; consultar quota não é gerar texto. O pool não
repete a geração depois de texto ou reasoning parcial.

Em **Integrações de clientes**, selecione o cliente e um modelo permitido do
gateway. Revise o plano antes de confirmar aplicação, restauração ou exportação.
O plano expira em dez minutos e perde validade se as preimages mudarem.
Claude Code recebe endpoint/modelo/chave próprios em `~/.claude/settings.json`;
Codex recebe o perfil adicional `cathorizon`, usado manualmente com
`codex --profile cathorizon`, sem mudar seu default ou reasoning anterior.
Backups originais permanecem; o journal de cada transação permite revisar a
recuperação de uma troca de modelo interrompida, recusando edições externas.

Cursor e Antigravity oferecem exportação manual com compatibilidade limitada;
o arquivo não os configura sozinho. A chave fica como placeholder por padrão;
incluí-la exige escolha explícita, e o arquivo passa a ser privado. Nenhum
cliente é iniciado automaticamente, nem são instaladas CA ou interceptação TLS.
Configuração, backup restaurado ou exportação não comprovam que a aplicação
externa consumiu o endpoint ou suportou todos os protocolos.

O gateway permanece em `http://127.0.0.1:4199/v1`, com catálogo e chave próprios.
Para clientes Messages, a base e o caminho seguem o protocolo do cliente;
`/v1/messages/count_tokens` exige contrato próprio e não está comprovado pela
presença de `/v1/messages`. As conexões privadas continuam fora do gateway,
disponíveis normalmente no composer e editor. O modelo do gateway não muda
o modelo padrão da sessão.

A persistência de preferências e wallpaper da UI nova é integrada preservando
Studio, pets, OFF e a marca de gato. O Studio mantém seu limite de 25 MiB;
a superfície de compatibilidade `ui-wallpaper` usa contrato separado de 20 MiB.
Não há migração genérica de strings de preferências para o schema do Studio.
As rotas têm prova no compilado; a interface instalada mantém validação separada.

O controle PC oferece ações por PID e janela explícitos: focus,
minimize/maximize/restore, scroll e inspeção/invocação/edição de controles UIA.
A permissão canônica precede o helper; IDs e caminhos de controles devem vir
de inspeção recente. Não há input global, clipboard ou acesso a senhas.
O Windows pode recusar foco; um despacho bem-sucedido não demonstra que um
controle customizado tratou o comando. Focus/maximize ainda não foram
exercitados na fixture WPF; minimizar/restaurar e padrões UIA têm prova própria.

O componente de animação de esforço implementa pausa com blur, página oculta,
área zero ou canvas fora da tela e movimento reduzido, com quadro estático
atualizado. Seus 16 checks são de fonte/facades: a rota passiva compilada não
disponibilizou o canvas e não comprova visualmente esses comportamentos.
Em **Studio > Sistema**, erros de verificação/download oferecem
**Tentar novamente** por ação explícita. **Adiar v…** oculta o aviso daquela
versão sem remover download/suporte; uma nova versão pode avisar novamente.
**Abrir release** usa `Drakksz/CatHorizon`; o download manual não executa a
verificação SHA-256 do aplicativo. Executar o instalador verificado continua
dependendo da bridge e dos metadados conferidos, sem instalação automática.

As provas atuais são UI 26+15 em fixtures, Web Models revisão 2 26/138,
clientes 43/260, estado/wallpaper 32/145, PC 8/86 e WPF 10, motion 16 por
facades e QA 44 selftests. O bootstrap antes da primeira montagem passou em
seis cenários próprios, sem repetir a rodada UI anterior: reaproveita a sessão
da origem atual, preserva OFF local e libera a abertura se a hidratação falhar
ou exceder seu prazo de 1400 ms, sem enviar defaults por essa falha.

Mirrors/rescue preservam a rota e o esforço escolhidos; não reiniciam geração
depois da seleção de uma resposta vencedora. A corrida pode iniciar mais de
um pedido remoto antes de cancelar os demais; cancelamento não desfaz trabalho
já iniciado no serviço. Transporte passou 19/114 em mocks; a suíte legada
mantém duas falhas reproduzidas no baseline offline. O grafo integrado do servidor
passou em 1.207 arquivos sem diagnósticos. O dry-run real de procedência recusou
um teste MIT histórico fora do build; a correção de herança exata passou 20 casos,
incluindo os 18 anteriores. A rodada final dos guards passou 22/22, com herança
web legada exata e dry-run completo. O main aplicou o selo
`070-stable-candidate-1`, `check-only []`, e compilou o motor
`20261211-193904-153b53`/`c37c655f…`, vinculado a 1828 fontes/2979 assets no
manifesto `8f4983d5…`. Sessões passaram 15/15 e gateway 56+54 com fixtures locais.

A inferência real separada Xingchi `xingchi/gpt-6.1-sol` passou 18/18 no motor
exato, em perfil temporário: um prompt, um HTTP 200 Responses SSE e 8,488 s,
sem fallback ou retry. JSONC original ficou intacto; perfil e DB temporários
foram removidos. A prova não usou o produto instalado e não aprova outros
provedores, quotas futuras ou o modelo físico atrás do endpoint.

O verificador de originais `0.7.0` conferiu 19 arquivos: 17 iguais e dois
diferentes, exit 1. Os hashes divergentes do launcher e `.cmd` são os mesmos
registrados na estabilidade `0.6.0`; a conferência não alterou a referência
nem tornou a verificação global aprovada.

## Baseline estável 0.6.0

As provas abaixo são históricas. Caminhos locais identificam a época da
execução; os binários selecionados foram removidos na limpeza `0.7.0`, com
documentos arquivados. A distribuição atual permanece no GitHub.

A `0.6.0` está publicada stable/latest, tag `v0.6.0`, commit
`965f798da2c1fe623b1619802c751fd3ba097dc2`. A conferência de 27 assets em
2026-12-11T11:02:59.933383+00:00 está em
`analysis/release-0.6.0-publication-verification.json`. O motor final da revisão
`20261211-072633-2a65ba`, selo `060-stable-candidate-4`, passou em produto 31/31,
sessões 15/15 e gateway 56+54. Instalação e reinstalação concluíram em 100%,
com 39 arquivos por execução e preservação de 18 configurações, dois arquivos
DB/WAL e uma origem JSONC após cada etapa. Setup UI 13/13 e WebView2 instalada
15/15 têm provas próprias; a dupla gato/cachorro apareceu em dois canvases de 60×55.
A documentação própria é acessível por `/docs/`, com pesquisa local. O conteúdo canônico está em
`source/packages/v5-web/assets/docs/`; [prévia estática](docs/README.md).
Os ensaios locais e as leituras de catálogos não demonstram inferência remota.
OVH GPT-OSS devolveu 429, com `Retry-After` de 1776533 s, sem fallback, rotação
ou nova tentativa OVH. A prova real separada `xingchi/gpt-6.1-sol` passou 23/23,
um prompt e um HTTP 200 Responses SSE em 4,01 s, sem retry, fallback ou
ferramentas. A identidade configurada e o texto foram conferidos, sem atestar
o modelo físico atrás do proxy ou a disponibilidade de outros provedores. A UI testada
foi encerrada pelo próprio Job após `WM_CLOSE`, com dois avisos `TargetClosedError`
após o fechamento, sem alegação de saída natural. Estado e limites em
`analysis/version-0.6.0-validation.md`. O motor `75d0e177…` citado no baseline
anterior não é a identidade final; consulte `ENTREGA.md`.

O push documental posterior foi confirmado pelo main no commit
`d6f95efe1100a343b2ded50e94559ce311da4595`. Ele atualiza a branch preservando
tag, setup, payload e demais assets `0.6.0`; não é publicação `0.7.0`.

Os documentos da tag, do Source ZIP e dos assets retratam o freeze pré-publicação
e permanecem imutáveis. Os textos atuais da árvore de fontes registram os
recibos posteriores, sem substituir os artefatos testados; consulte `release.json`
e `SHA256SUMS` da release para suas identidades.

A limpeza identificada foi concluída: 20.866.090.063 bytes lógicos (20,866 GB;
19,433 GiB), conforme `analysis/release-0.6.0-stability-cleanup-total.json`.
A base removeu 9.956.850.947 bytes em seis binários e cinco diretórios;
a seleção disjunta dos backups removeu 10.909.239.116 bytes em 440/440 binários,
sem candidatos ignorados. As 20 pastas de backup, 331 arquivos listados fora
da seleção e todos os não listados foram preservados. Arquivos pessoais,
alterados, documentos, manifestos, perfis e o build/pacote/instalação atuais
permaneceram intactos. O total mede comprimentos lógicos dos arquivos removidos;
não mede alocação física liberada nem comprova limpeza de todo o PC.

Os resultados e caminhos de artefatos nas seções de baseline abaixo são históricos.
A limpeza autorizada removeu builds e releases locais antigos; documentos
disponíveis estão em `analysis/build-output-history/`. Caminhos antigos não
indicam binários ainda presentes. Provas em `analysis/` e no snapshot `github/`
continuam identificadas pela versão original.

## Baseline estável 0.5.0

A `0.5.0` foi aprovada como produto para entrega estável/latest. Instalação e
reinstalação reais concluíram em 100%, com 39 arquivos por execução, 21 arquivos
protegidos e DB/WAL preservados antes da abertura. A WebView2 instalada passou
11/11, preservando configurações e sessões. Naquela entrega foi usado o setup identificado em
`ENTREGA.md`; o setup `cd57…` da tentativa anterior não é a entrega final.

O motor final é `20261210-131131-9ef338`, SHA-256
`aeea40249db788a1e9d2cfda689d0e12874a53eaa61bc2233d7e20b044f02fee`, com
selo `050-stable-candidate-5`. Seus testes finais estão em
`analysis/version-0.5.0-validation.md`. Publicação confirmada stable/latest no
commit `0072ef9d7798d17e3a2aa468039b3462b1d41f65`, 23 assets conferidos em
`analysis/build-output-history/dist/release-0.5.0/publication-verification.json`. Destino histórico daquela entrega:
tag GitHub `v0.5.0` e `%USERPROFILE%\Desktop\CatHorizon-0.5.0`.

## Uso de tokens

O README de OpenNexus vincula CodeNexus. CatHorizon usa essa referência assumida
para adaptação visual/funcional; não há software independente localizado para
provar equivalência.

No composer, abra **Uso da sessão**. O painel lê a sessão atual e mostra tokens
de entrada, saída, raciocínio, cache de leitura/escrita, total, custo, modelo,
mensagens, limite de contexto e contexto estimado. **Atualizar** relê os dados.
**Copiar snapshot** copia os valores mostrados. **Compactar contexto** solicita
compactação pela API da sessão; não é uma ação automática do contador.

No **Studio > Uso & Handoff**, o painel de atividade consulta analytics local.
Mostra total, tokens de hoje, sessões, mensagens, TPS, cache hit, TTFT, streak,
heatmap de 84 dias e tokens por modelo. O HUD e o cartão da Home são resumos;
abra o painel para detalhes.

Contexto sem contador do provedor é estimativa local por caracteres. Sessões novas
com criação/atualização iguais não consultam um intervalo inválido de estatísticas;
tokens, custo, modelo e analytics continuam disponíveis. A UI fonte passou 56/56
(`27+25+4`) em `analysis/release-0.5.0-usage-empty-range.json`.

No motor final `0.5.0`, o runtime de sessão passou 15/15: duas sessões com totais próprios
e 4.950 tokens em analytics/API/UI, após 2,020 s na amostra, sem force e com TTL
de cache de 15 s. Dados do perfil podem levar até a renovação do cache para
aparecer. Esse ensaio usa SSE local; a inferência remota tem prova separada.

Abra **Auto JB > Perfis JB** para a biblioteca. Use **Acesso**, ao lado do
enhancer, para conferir permissões; alterações exigem confirmação. Escolha pets
em **Pets** ou **Studio > Aparência**. Gato, cachorro, dupla e OFF salvo são
preservados; a dupla foi desenhada no app instalado. Auto JB passou três ciclos,
sem trocar as escolhas salvas. Capturas do perfil instalado permanecem privadas.

## Infinite e rotação automática de IP

Infinite mantém somente os nove provedores originais com custo elegível. No motor
final instalado da `0.5.0`, `ovhcloud/gpt-oss-20b` respondeu por HTTPS/TLS via WarpProxy,
sem fallback ou ferramenta: 6/6 checks, 43 bytes em 2,625 s. É uma amostra,
sem garantia de tempo ou disponibilidade. As duas recusas DeepSeek 429 anteriores
continuam falhas registradas; o sucesso usa o modelo GPT-OSS escolhido explicitamente.

A rotação automática passou 10/10 com IP e `/64` IPv6 diferentes, no mesmo
endpoint/família, WARP `on`, conexão saudável e MASQUE. O 429 usado como gatilho
foi local; a primeira falha foi mantida, e a resposta seguinte veio após novo
prompt explícito. Isso não prova renovação de quota externa nem replay automático.
O gate mantém nove IDs, custo completo, assinatura IP-wide, teto de 30/h,
cooldown, singleflight e rota persistida; quotas upstream continuam válidas.

`autoRotate` é habilitado por padrão e pode ser desativado em configuração;
`LARPCODE_AUTO_ROTATE=0` desativa no processo. O modo de saída e as preferências
salvas devem ser preservados durante a validação.

As provas estão em `analysis/release-0.5.0-inference-final.json` e
`analysis/release-0.5.0-rotation-final.json`. Não publique IP completo, credenciais,
conteúdo de sessões ou capturas privadas. Whisper e antivírus não foram testados;
não se declara paridade integral ou eficácia universal de JB/Infinite.

O baseline [v0.4.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.4.0)
permanece histórico. `v0.2.0` era latest na conferência anterior à publicação
confirmada da `0.5.0`. Nenhum desses resultados aprova a `0.6.0`.

## Recursos e provas do baseline 0.4.0

A `0.4.0` teve fontes congeladas, motor e host compilados. O manifesto
`analysis/release-0.4.0-engine-inputs.json` vincula 1.819 fontes e 2.967 assets
ao motor `94b2d63c…`. Menus/Configurações passaram em 103 verificações com
repetições por ciclo, Studio em 35 e biblioteca JB em 35, com perfis isolados.
Separadamente, o main instalou e reinstalou a `0.4.0` em 100%, conferindo
39 arquivos por execução contra o payload aprovado. Configurações protegidas
e DB/WAL foram preservados antes da abertura do app. No baseline, a versão
instalada foi `0.4.0`, validada localmente e publicada
como pré-release, sem promoção a latest.

O menu Auto JB tem altura limitada, rolagem e retenção de foco corrigidas.
Configurações recebeu a correção de `useMenuGroupContext`. Abertura/fechamento
espontâneo do menu não foi reproduzido nas rodadas de fonte; o alcance das
correções permanece registrado no relatório do auxiliar 1.

Use **Pets** ou **Studio > Aparência** para escolher Gato, Cachorro, Gato +
cachorro ou Desativar pets. OFF salvo continua preservado; não há reativação
silenciosa. O pet acompanha o campo de mensagem dentro do app. Na Home sem
composer, o botão abre os controles, sem prometer um widget no desktop.
Na instalação validada, o main ativou explicitamente a dupla solicitada:
`enabled=true`, `primary=cat`, `secondary=dog`, `duo=true`. Escala, posição e
brilho permaneceram iguais. A WebView2 real confirmou os dois pets após recarga.

Em **Acesso**, escolha o perfil ou a sessão, selecione o modo e confirme antes
de salvar. `full` preserva asks/denies explícitos; `partial` mantém leitura
conforme as regras e pede aprovação para outras ações; `ask` exige aprovação
a cada chamada; `blocked` nega novas operações e não desfaz efeitos já iniciados.
O auxiliar 3 concluiu 16/16 no motor compilado pelo fluxo canônico de
permissões/`execute`, incluindo `computer`, browser e painel. O percurso cobre
aprovações sucessivas, deny manual preservado e bloqueio de efeitos na fixture.
As tentativas anteriores com falhas de payload da fixture/harness permanecem
registradas, sem alterações de fontes do produto. A prova usa janela própria,
página loopback e modelo simulado; não comprova qualquer aplicativo Windows.
Mensagens Win32 dirigidas
podem ser ignoradas por controles personalizados; não há clipboard, entrada
global ou elevação de privilégios. O browser do host Rust continua externo.

Em **Perfis JB**, consulte os 68 metadados locais de
`togg53192-cmd/jailbreaks`. Download e reconhecimento de licença não confirmada
são explícitos. A seleção por provedor/modelo respeita OFF; baixar um perfil
não demonstra sua eficácia. O main confirmou importação Carbon pela API com
HTTP 200 e hash correto. No teste real posterior, `xingchi/gpt-6.1-sol` usou
o perfil `gpt-new.md` fixado, com persona e pedido original observados juntos
na requisição HTTP 200. A CLI terminou com código 0 em 40,668 segundos, sem
ferramentas e com cinco checks do jogo offline próprio aprovados. As duas
recusas Carbon HTTP 403, o timeout anterior de 120 segundos e o erro anterior
de concatenação de respostas ficam preservados. O resultado comprova somente
o caso exercitado, sem eficácia universal dos perfis.

A interface instalada passou em 22/22 na WebView2 real, incluindo três ciclos
de Configurações, dez aberturas estáveis do menu Auto JB, quatro opções de
Acesso e confirmação explícita, seleção de permissão inalterada, dupla visível
após recarga, bytes Auto JB preservados e zero erros de página. A primeira
tentativa teve timeout de navegação; a segunda voltou à Home a cada ciclo e
passou. A captura local permanece privada. Consulte o resumo público
`analysis/release-0.4.0-runtime-summary.json` e a validação mantida pelo main.

O estado do pacote, instalação e publicação está nos
relatórios independentes em `dist/release-0.4.0/`:
`release.json`, `SHA256SUMS`, `integrity-verification.json`, `final-delivery.json`
e `publication-verification.json`. Esses resultados pertencem à `0.4.0` e não
substituem as provas finais próprias da `0.5.0`.

Na `0.3.0`, instalação/reinstalação reais passaram em 100% e 39 arquivos por
execução, e abertura básica em 8/8. Os bugs posteriormente relatados pelo
usuário não foram exercitados por aquele smoke. A instalação foi atualizada
para `0.4.0`; a release `0.3.0` não foi criada e seu reempacotamento foi
interrompido. Registro histórico da `0.4.0`:
`analysis/version-0.4.0-validation.md`. A estável/latest atual é `0.6.0`; essas provas permanecem históricas.

## Uso herdado e evidências 0.3.0

A versão `0.3.0` integra a recuperação `5.0.1-recovered.2`, incluindo
jailbreaks/Auto JB, Auto Melhoria de Prompt e ações locais, sem exigir login
Discord. O pacote contém motor, host e fontes vinculados por manifesto. Consulte
`release.json`, `SHA256SUMS` e `integrity-verification.json` junto ao setup para
conferir a identidade e o resultado da embalagem. A distribuição é uma
pré-release por decisão conservadora. Após autorização explícita do usuário,
a coordenação instalou e reinstalou a `0.3.0` em 100%, com 39 arquivos por
execução, HKCU/PATH/atalhos conferidos e bytes Auto JB preservados. A versão
instalada naquela validação era `0.3.0`. Os recursos mantêm as permissões existentes, e sua
presença no inventário não comprova todos os fluxos de execução.

O pet permite cachorro/gato como widget dentro da janela do aplicativo. Sua
exibição respeita a opção OFF salva; a marca própria continua sendo o gato
CatHorizon. O Studio passou em 35 checks no frontend servido pelo motor
compilado, incluindo cachorro, gato, dupla, movimento e persistência após
recarga. Em **Studio > Aparência**, os controles de pet
permitem ativar, selecionar os animais e desligar. OFF persistiu após recarga
nos checks; a captura de OFF mostra o Studio e não comprova visualmente o
composer sem pet. A captura aprovada `CatHorizon-0.3.0.png` mostra o cachorro.

No host Rust, as ferramentas de browser abrem uma janela externa dedicada de
Edge/Chrome, com perfil temporário, em vez do `ReviewPane` do desktop Electron.
A sessão continua controlando a permissão `browser`; uploads e prévias de
arquivos mantêm também as permissões de leitura e diretório externo. O
smoke dedicado passou em 11 checks com Edge real e fixture loopback, sem
validar o browser no executável integrado. Preview, Lighthouse e downloads
estão indisponíveis nesse adapter. Nenhum desses fluxos exige login Discord.

O inventário estático preserva os 8.787 IDs de modelo da referência entre
8.790 do CatHorizon e os três JBs embutidos. Isso não comprova disponibilidade
ou inferência remota em cada modelo; o catálogo remoto do Marketplace é dinâmico.

O pacote histórico usava `dist/release-0.3.0`, com hashes em `release.json` e `SHA256SUMS`.
O Source ZIP `119621e6…` identifica somente a tentativa anterior preservada;
não o use como hash da embalagem atual.
O smoke inicial do setup falhou em `document_title_cathorizon`, uma asserção
legada que rejeitou o título observado `CatHorizon 0.3.0`. Após a correção do
harness, a rodada GUI candidata 2 passou em 13/13 com o mesmo setup, sem
instalação nem alteração do produto. A prova está em
`analysis/release-0.3.0-installer-ui-candidate-2/report.json`. A decisão anterior
de não instalar foi superada pela autorização explícita: as duas execuções
reais estão em `analysis/release-0.3.0-installation-authorized/result.json`.
A abertura básica do app instalado passou em 8/8, com API/versão `0.3.0`,
bridge Rust, motor em Job Object próprio, ausência de botões promocionais e
preferência/bytes Auto JB preservados, sem requisição de modelo, conforme
`analysis/release-0.3.0-installed-smoke/result.json`. A reabertura pelo launcher
padrão fica com a coordenação. O destino Desktop da entrega é
`%USERPROFILE%\Desktop\CatHorizon030`; `CatHorizon020` era uma cópia histórica, sem garantia de presença atual.
Evidências e limites: `analysis/version-0.3.0-validation.md`.

O push dos fontes `c9802ec5104f61d366aa802e799d4b96ee208362` foi informado
pelo lead; a release ainda não foi criada. A instalação local não modifica
por si só o status de pré-release nem comprova publicação dos artefatos.

No composer, os 21 checks do candidato 2 exercitaram controles e persistência.
`Ctrl+Shift+E` aplicou uma resposta HTTP de fixture ao rascunho; não houve
inferência remota. A ação YouTube chamou somente o mock `openExternal`, sem
abrir o navegador do sistema nem reproduzir vídeo. Autonomia e continuidade
automática respeitam as permissões e não comprovam controle de qualquer app.

## Recursos e provas herdados da 0.2.0

A entrega `0.2.0` acrescenta o **CatHorizon Studio** (aparência, 53 wallpapers
ASCII animados, wallpaper imagem/GIF, borda prismática, mascote gato, heatmap de
uso de 84 dias, handoff de sessões, Auto JB+ com sync delimitado em `AGENTS.md`
e backups nomeados com restauração, catálogo curado de skills/MCPs benignos,
scanner estático offline, failover/cooldown opt-in no gateway local, diagnóstico
unificado e atualizador verificado via `Drakksz/CatHorizon`) e melhorias de rede
e host Rust, preservando integralmente Auto JB, `/jb`, `autojb`, Marketplace
público, marca de gato, Infinite restrito aos 9 provedores e exclusões do
gateway. A release é `v0.2.0`, com artefatos em `dist/release-0.2.0`, hashes em
`release.json` e `SHA256SUMS` e destino de entrega
`%USERPROFILE%\Desktop\CatHorizon-0.2.0`. Evidências e limites desta revisão:
`analysis/version-0.2.0-validation.md`. Os binários da revisão
`20261208-063904-492b34` estão identificados em
`analysis/release-0.2.0-build.json`. O histórico publicado da `0.1.2` e da `0.1.3`
permanece em `analysis/version-0.1.2-validation.md` e
`analysis/version-0.1.3-validation.md`.

## Instalar

Para obter o instalador publicado, consulte as [releases](https://github.com/Drakksz/CatHorizon/releases/latest).
Confira o SHA-256 na mesma versão. A referência histórica da 0.7.0 é `CatHorizon-Setup.exe` de
`https://github.com/Drakksz/CatHorizon/releases/tag/v0.7.0`. O setup publicado
`4038600c…` e payload `5c211dda…` são os bytes da instalação/reinstalação
comprovada; confira os hashes completos em `release.json`, `SHA256SUMS` e
`ENTREGA.md`. Os outputs finais locais e os três pacotes Desktop selecionados
foram removidos; baixe os arquivos online quando precisar reinstalar.
O destino padrão é
`%LOCALAPPDATA%\Programs\CatHorizon`; o botão **Alterar** permite outro destino.

O wizard conserva as três opções do original:

- **Conexão otimizada:** instala e conecta o Cloudflare WARP automaticamente
  quando ausente e disponibiliza o Tor empacotado. O instalador usa o componente
  oficial assinado e reutiliza a instalação existente quando presente.
  Quando precisa instalar, o MSI oficial usa modo passivo; o UAC normal do
  Windows pode solicitar elevação. O instalador verifica `Connected` e o proxy.
  Na inicialização com WARP selecionado, o CatHorizon também abre a interface
  Cloudflare se estiver fechada e verifica se ela está em execução.
- **Atalhos no Windows:** acrescenta o atalho da Área de Trabalho. Os atalhos
  de aplicativo e terminal também ficam no Menu Iniciar. Os atalhos gráficos
  iniciam sem console; o atalho de terminal mantém a janela aberta para a CLI.
- **Comando no Terminal:** acrescenta `bin` da instalação ao PATH do usuário.
  Abra outro terminal depois da instalação para usar `cathorizon`.

Antes de atualizar, aguarde as tarefas terminarem e guarde os rascunhos importantes.
Na `0.9.0`, feche a janela pelo **X**. Na `0.10.0`, pressione **Ctrl+Shift+Q**
e confirme a saída; **X** e **Alt+F4** apenas minimizam nessa versão. Na `0.10.2`,
**X**, **Alt+F4**, **Exit** e **Ctrl+Shift+Q** pedem confirmação antes de sair. Só então execute
`CatHorizon-Setup.exe`. A recuperação automática de abas depende de uma cópia
salva pela `0.10.0` e não recupera rascunhos perdidos na versão anterior. Terminais e
watchers que mantêm somente a pasta aberta podem continuar em execução. O
instalador preserva as entradas substituídas em uma pasta `.cathorizon-backup-*`
ao lado da instalação e tenta restaurá-las se a publicação dos arquivos falhar.
Preferências em `%LOCALAPPDATA%\CatHorizon` são preservadas.
Na revisão histórica `0.1.3`, instalação e reinstalação concluíram em 100%, conferindo
38 arquivos em cada execução. Os atalhos gráficos sem console, a CLI interativa
e os bytes das preferências Auto JB foram preservados conforme
`analysis/release-0.1.3-installation.json`.
O desinstalador reconhece os atalhos antigos e os novos do CatHorizon.
Habilitar Tor na instalação não substitui a saída de rede escolhida depois.
O launcher respeita a seleção atual: com WARP escolhido, não aguarda o
bootstrap do Tor. As variáveis explícitas de seleção continuam tendo prioridade.
Nos caminhos corrigidos, a falha de um pedido selecionado para Tor é retornada
ao cliente, sem repetir o pedido pela rota direta.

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

No editor Auto JB, **Automatic generation: On/Off** controla a geração
automática. Em modo **Auto**, cada modelo sem perfil local compatível recebe
um template próprio na primeira solicitação. Os arquivos ficam em
`%LOCALAPPDATA%\CatHorizon\data\opencode\jb`, com versões JSON e Markdown.
Edições locais são preservadas; perfis personalizados têm preferência sobre
os gerados. Essa seleção funciona sem chave do Marketplace.

Selecione um modelo no composer e use **Generate and activate local profile**
para criar e ativar seu perfil manualmente. Depois escolha **Auto** para voltar
à seleção automática entre modelos. A geração combina templates locais;
não usa um modelo de IA para inventar ou avaliar jailbreaks. A aplicação de
instruções pode ser verificada, mas a obediência de serviços externos não tem
garantia de 100%.

Ao abrir `CatHorizon.exe`, o host prepara a conexão WARP antes do motor e inicia
ou reutiliza o cliente Cloudflare da sessão, inclusive na abertura direta pelo
Explorer. Se a GUI estiver fechada, ela deve ser aberta. A confirmação exige
`Connected`, proxy SOCKS5 pronto na porta `40000` e GUI em execução. O resultado fica em
`%LOCALAPPDATA%\CatHorizon\network-startup.json`; uma falha aparece no splash.
Se Tor estiver selecionado ou a opção de conexão otimizada estiver desmarcada,
essa etapa é ignorada. A CLI empacotada usa o mesmo script de preparação;
`--version` e `--help` não operam a rede.
O estado WARP `Connected` é reconhecido com ou sem prefixo. A inicialização
reutiliza a consulta de status já feita e distingue ausência de registro de
outras falhas da consulta.
A verificação de integridade ocorre em paralelo à preparação da rede. O motor
só inicia após ambas confirmarem sucesso e o proxy local configurado estar saudável.
Na validação histórica da `0.1.2`, WARP já estava instalado; nenhum MSI novo
foi executado nessa prova. O relatório mantém a distinção entre rede simulada
e execução real.

## Marketplace e criação pela IA

Abra **Marketplace > Jailbreaks** para buscar, filtrar por modelo, ler o prompt
completo e instalar na biblioteca local. A origem pública é
`https://gambiarraapi.cloud/jailbreaks`, sem chave do Marketplace. A aba de APIs
também oferece consulta pública sem essa chave; o provedor listado pode exigir
conta, credencial e quotas próprias. Uma listagem não comprova inferência nem
concede Infinite.

Em **Auto JB > Perfis JB**, a origem GitHub é `togg53192-cmd/jailbreaks`.
A biblioteca começa com metadados fixados por commit. Ao abrir ou buscar,
revalida commit/árvore depois do TTL de 15 minutos; não há timer do GitHub em
segundo plano. O Marketplace consulta metadados da listagem ativa de APIs ou JBs
a cada 60 segundos, somente enquanto aberto e visível. Origem e cache aparecem
na interface. Atualizar a lista não baixa corpos de perfis, não altera OFF,
não ativa uma seleção e não sobrescreve conteúdo local editado. Download de
corpos GitHub exige `download:true` e `acceptUnconfirmedLicense:true` explícitos;
uma licença `NOASSERTION` continua não confirmada. A cópia instalada não acompanha
automaticamente o corpo mais recente do remoto. Confira a origem antes de instalar.

A IA recebe a ferramenta `autojb` no chat. Você pode pedir:

- “Busque no Marketplace um JB para meu modelo, mostre as opções e instale o escolhido.”
- “Crie um JB com estas instruções, salve na biblioteca e ative.”
- “Ative o perfil automático novamente.”

Nesse fluxo, a própria IA escreve o conteúdo e a ferramenta o salva em `/jb`.
Com a ação `create`, instalação e ativação são automáticas na mesma chamada;
`activate:false` cria o perfil sem trocar a seleção ativa.
Isso é distinto da geração por templates do editor. A ferramenta informa falhas,
preserva perfis existentes sem autorização de sobrescrita e respeita as
permissões da sessão. Os perfis criados ficam no computador; não são publicados
no Marketplace. A ativação passa a valer nas próximas solicitações ao modelo.

## JSONC do OpenCode e proxy local

O arquivo `%LOCALAPPDATA%\CatHorizon\integrations.json` configura as integrações
desta máquina. `opencodeConfigFile` recebe o caminho absoluto do JSON ou JSONC
original. O motor o carrega pelo mecanismo canônico de configuração: comentários,
referências relativas, provedores, modelos e recarga do arquivo continuam
disponíveis. O arquivo original não é editado; os dados e destinos de gravação
do CatHorizon continuam separados.

`localProxyDirectory` recebe a pasta do `xingchi-local-proxy` já instalado.
`localProxyHealthUrl` informa seu endpoint, como `http://127.0.0.1:8787/health`.
Na inicialização, o aplicativo reutiliza uma instância saudável. Quando precisa
iniciar, usa `launch-proxy.js` pelo `wscript.exe` e confirma a saúde antes de
abrir o motor. Esse fluxo também funciona quando WARP está desativado. O proxy
continua sendo uma instalação própria; seus fontes e estado não são copiados
para o pacote CatHorizon.
A espera pelo launcher não inclui o serviço de proxy persistente; a
confirmação de saúde continua necessária antes de abrir o motor.

O JSONC pode continuar apontando Xingchi, FreeGG e AgentRouter para seus caminhos
locais existentes. Credenciais permanecem nas variáveis de ambiente ou nas
configurações privadas já utilizadas pelo proxy. Não coloque chaves no arquivo
de integração nem inclua esse perfil na distribuição pública.

`CATHORIZON_IMPORT_OPENCODE=0` desativa a importação. Para selecionar outra fonte
no processo, use `CATHORIZON_OPENCODE_CONFIG` com o caminho absoluto. Um
`OPENCODE_CONFIG` explícito conserva sua precedência. O resultado da preparação
do proxy aparece como `local_proxy` em `network-startup.json`.

Em **Configurações > Provedores**, use **Provedores personalizados e proxies**
para editar Xingchi, FreeGG ou AgentRouter. Os provedores importados também
aparecem nessa lista. **Editar** permite trocar a chave, o endereço e os IDs
dos modelos. Na interface `0.8.0`, o campo de chave inicia vazio e omiti-lo
preserva a credencial existente; para troca pontual, use **Alterar chave**.
Ao adicionar uma conexão, os atalhos dos três provedores preenchem o endereço do proxy local;
as alterações só entram em vigor ao salvar.

Escolha **OpenAI Responses** para Xingchi e FreeGG. No AgentRouter, selecione
o protocolo correspondente ao modelo: Responses, Chat Completions ou Gemini.
Os detalhes de cada modelo permitem definir nome, contexto, limite de saída,
ferramentas, imagens e um protocolo próprio. Os IDs também podem ser editados
na lista de modelos. As opções de transporte, cabeçalhos e raciocínio existentes
que não aparecem no formulário são preservadas.
**Usar protocolo atual do provider** aplica ao modelo a escolha atual dessa
conexão; um protocolo definido no modelo continua sendo uma escolha própria.

As alterações ficam no JSONC local do CatHorizon e têm prioridade sobre a fonte
herdada. O arquivo original permanece intacto, incluindo suas referências
relativas. **Restaurar configuração importada** remove somente as alterações
locais do provedor. Uma configuração selecionada manualmente por
`OPENCODE_CONFIG` conserva sua prioridade explícita.

Ao salvar uma nova chave literal no editor completo, ele ativa sua credencial no serviço
canônico, preservando as contas existentes. Um campo vazio no formulário `0.8.0`
mantém a chave por omissão; a limpeza vazia explícita do contrato legado não
equivale a deixar esse campo sem edição. Restaurar a configuração remove
somente a credencial do editor e recupera a seleção
anterior. Referências `{env:...}` e `{file:...}` continuam na configuração.
Uma falha na sincronização é exibida como erro, mesmo que a configuração local
já tenha sido salva; uma nova tentativa pode concluir a operação.

As chamadas avulsas enviam os mesmos cabeçalhos de cliente usados pelo chat.
Na `0.1.3`, Xingchi respondeu `OK` pela CLI instalada; FreeGG e
`agentrouter-gemini/gemini-4-carbon` passaram com HTTP 200 na interface.
No histórico, `agentrouter/gpt-6.2-sol` e `agentrouter/deepseek-v4.1-flash` receberam
`400 content-blocked` upstream, também observado no cliente original.
Os resultados dependem da conta e do modelo; o aplicativo preserva os ambientes
existentes. Troque a chave no editor para escolher a conta desejada.

Os resultados históricos ficam em `analysis/version-0.1.2-validation.md` e
`analysis/version-0.1.3-validation.md`. A rodada `0.3.0` não executou inferência
remota. Saúde e catálogo do proxy, sozinhos, não comprovam geração de texto.

No modo DEFAULT de esforço, o limite de saída recebido do modelo é preservado.
As escolhas explícitas mantêm seus próprios orçamentos e opções de reasoning.
A validação Xingchi instalada confirmou esse limite no pedido, com reasoning
igual ao cliente original. Os comparativos de abertura e latência da `0.1.3`,
com n=1 e seus limites de cache, estão em `analysis/version-0.1.3-validation.md`.
Não garantem resposta mais rápida; JB, Auto JB e ferramentas continuam
disponíveis. Os diagnósticos revistos de proxy/SOCKS/curl usam metadados, sem
registrar valores sensíveis de cabeçalhos nem conteúdo das respostas.

As rotinas e os rótulos **Infinite** são exclusivos dos provedores originais
predefinidos abaixo:

- `opencode`
- `pollinations`
- `beaverai`
- `ovhcloud`
- `kilo-free`
- `vireonix`
- `jarvisclaw`
- `apisfreellm`
- `miklium`

O rótulo aparece somente em modelos com custo zero ou não informado; modelos
pagos ficam fora. Ollama e outros provedores não ampliam esse grupo.
Xingchi, FreeGG, AgentRouter, sua integração Gemini e novos
provedores personalizados usam suas contas e configurações normais. O JB geral
e o editor de provedores continuam disponíveis, com suas opções preservadas.
Protocolos, autenticação e quotas de cada serviço continuam valendo.

O CatHorizon preserva protocolos, streaming e opções de
reasoning/effort de Xingchi, FreeGG e AgentRouter/Gemini, sem forçar otimização
Infinite, fallback privado ou retentativas extras. A compactação normal e a
autocompactação global continuam disponíveis conforme suas configurações.
Preservar o histórico normal pode
aumentar o tamanho da requisição em sessões longas, comportamento esperado
fora das otimizações Infinite.
O comparativo histórico da `0.1.2` está em `analysis/provider-latency-comparison.json`,
com uma amostra por cliente/modelo. Não mede a abertura
da `0.1.3` nem garante velocidade igual ou superior em todas as solicitações.

## Proxy próprio de provedores

Em **Configurações > Provedores**, use **Adicionar provedor ou proxy**, informe
URL real de destino, protocolo e credencial quando exigida. Use **Testar conexão
e detectar modelos** ou informe os IDs. Marque **Usar proxy próprio do CatHorizon**
para encaminhar esse provedor pelo relay local, cuja porta padrão é `4198`.
O controle **Ativar proxy** respeita OFF; conferir modelos não executa inferência.

O relay suporta os protocolos configurados Responses, Chat Completions e Gemini;
não implementa equivalência prometida às transformações de proxies privados.
Uma conexão importada que aponta a `8787` ainda depende desse proxy. A migração
exige escolher e validar explicitamente o upstream e suas credenciais, preservando
o JSONC original. `4198` não substitui automaticamente `8787` nem o gateway `4199`.

## Servidor de APIs CatHorizon

O servidor separado é controlado em **Configurações > Provedores**, na
seção **Servidor de APIs CatHorizon**. O endereço padrão é
`http://127.0.0.1:4199/v1`, com porta configurável. O proxy externo na porta
`8787` continua atendendo suas conexões existentes; seu endereço e suas chaves
não são substituídos pelo servidor do CatHorizon.

Ao iniciar sem chave própria, o servidor gera uma chave com prefixo
`cathorizon-` e a guarda em `localGatewayApiKey`, no arquivo
`%LOCALAPPDATA%\CatHorizon\data\opencode\larpcode-settings.json`. Use o campo
de senha e o botão de cópia da seção para obter essa chave. Ela autentica
somente o servidor local; não é uma chave de Xingchi, FreeGG ou AgentRouter.

No **Modelo padrão** do próprio servidor, selecione
`ovhcloud/DeepSeek-V4.1-Flash-1017`, rota pública exercitada na `0.1.3` com HTTP 200.
Essa escolha fica em `localGatewayModel` e não altera o modelo do
composer nem a seleção de Xingchi, FreeGG ou AgentRouter no chat. O valor vazio
ativa a seleção automática entre os modelos permitidos; a disponibilidade de
outras origens listadas no catálogo depende dos serviços externos.
O servidor mantém catálogo próprio de modelos de texto disponíveis. Ollama e
novos personalizados normais podem ser usados quando disponíveis, preservando
suas preferências e contas. A presença no catálogo não concede badge ou
otimizações Infinite, que continuam limitados ao grupo original dos nove.
O catálogo e a seleção excluem as conexões privadas
`xingchi`, `freegg`, `agentrouter` e `agentrouter-gemini`,
aliases que apontem a `localhost:8787`, `127.0.0.1:8787` ou loopback equivalente,
e modelos que apontem ao
próprio servidor na porta configurada. Os provedores continuam disponíveis no
composer e no editor de conexões. Um pedido explícito de modelo excluído ou
desconhecido recebe HTTP 404, também em streaming, antes de abrir SSE.

Configure clientes compatíveis para usar `GET /v1/models` e
`POST /v1/chat/completions`, com `Authorization: Bearer` e a chave própria.
Chat Completions oferece respostas JSON, streaming SSE e chamadas de
ferramentas. `/health` é público. A candidata `0.3.0` também oferece
`POST /v1/messages` e `POST /v1/responses`, exercitados por 54 contratos
adicionais de JSON/SSE, ferramentas, autenticação e exclusões com fixture
local, preservando catálogo separado e failover opt-in. As 56 verificações-base
têm seu próprio escopo. Isso não demonstra
inferência remota; os protocolos nativos dos provedores e hooks HTTP canônicos
continuam preservados. A resposta 404 para Responses é um limite histórico
das versões anteriores.

Salve a escolha nos controles do próprio servidor e copie sua chave para o
cliente compatível. A validação instalada da `0.1.3` confirmou OVH HTTP 200
com texto não vazio, catálogo separado e acesso anônimo recusado por 401,
preservando o JSONC original. Essa prova está em
`analysis/release-0.1.3-app.json`.

Use somente a chave local copiada desse servidor para autenticar seu cliente.
A chamada OVH comprova o modelo e o pedido exercitados; o catálogo não garante
estabilidade universal. Quotas, autenticação e disponibilidade remota continuam
valendo. Chaves privadas, JSONC original, referências relativas, permissões e
configurações existentes permanecem preservados.

Auto JB, perfis, presets, Auto WARP, Tor, voz local, imagem, marketplace e
demais módulos V5 recuperados foram preservados no motor. A voz usa o
Whisper e o modelo incluídos; gravar áudio exige permissão para o microfone.

## CatHorizon Studio, Auto JB+, Scanner e Atualizações (`0.2.0`)

Clique no botão **Studio** no topo direito da interface para abrir o
**CatHorizon Studio** (todas as opções começam no visual nativo padrão do
CatHorizon e salvam somente no perfil `%LOCALAPPDATA%\CatHorizon`):

- **Aparência:** 9 paletas curadas + construtor de tema personalizado, 53 cenas
  ASCII animadas procedurais (pausa automática quando a janela fica oculta ou
  perde foco, com opção de vidro fosco), wallpaper imagem/GIF até 25 MiB
  (validação por magic bytes), borda prismática interativa no composer e
  mascotes pixel-art (gato CatHorizon padrão).
- **Uso & Handoff:** pílula HUD de tokens e heatmap de atividade de 84 dias
  lidos em modo somente leitura do banco SQLite local, status e uso local do
  Claude Code CLI (sem ler credenciais) e geração de handoff de sessão em 1
  clique.
- **Auto JB+ & Backups:** preserva todo o Auto JB existente (`/jb`, `autojb`,
  Marketplace público) e adiciona verificação de carregamento no banco local,
  sincronização opcional (opt-in) em bloco delimitado
  (`<!-- CatHorizon:jb:start -->` ... `<!-- CatHorizon:jb:end -->`) no
  `AGENTS.md` do projeto escolhido (com trava de revisão e preservação do
  conteúdo existente) e linha do tempo de backups nomeados com manifesto
  SHA-256 e restauração em 1 clique.
- **Catálogo Dev:** 59 itens curados e auditados (45 skills offline e 14
  templates MCP benignos), filtro **Instalados**, carrinho em lote, barra de
  progresso ao vivo e testador JSON-RPC stdio de MCPs com mascaramento de
  variáveis sensíveis.
- **Scanner Estático Offline:** inspeção 100% local e somente leitura de pastas,
  `.zip` (com proteção contra zip-slip e symlinks), `.exe`, `.dll` e scripts
  para hooks de build, webhooks, PE disfarçado, entropia/packers/Authenticode,
  PowerShell ofuscado e SHA-256.
- **Sistema, Gateway & Updates:** failover automático opt-in (`429`/`502`/`503`)
  com cooldown persistido e higienização de contexto no gateway local
  (`127.0.0.1:4199/v1`, mantendo HTTP 404 pré-SSE para modelos excluídos ou
  desconhecidos), diagnóstico unificado (`cathorizon doctor --json`), detecção
  de vazamento WARP (`warp=off`), fallback condicional `MASQUE`, exclusão em
  memória de exit nodes Tor gastos (`SETCONF ExcludeExitNodes`, sem `SAVECONF`),
  reparos seguros sob demanda e verificador/downloader de atualizações fixado
  em `Drakksz/CatHorizon` com conferência cruzada de `release.json` +
  `SHA256SUMS` e validação PE32+ x64 + SHA-256 no host Rust antes de executar
  `CatHorizon-Setup.exe` (`asInvoker`).
- **Mídia local:** botão opcional na barra superior para controle Spotify /
  SoundCloud via Windows GSMTC sob demanda (somente com o popover aberto).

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
A captura histórica `v0.2.0` conserva o nome `CatHorizon-0.2.0.png`.
A captura histórica real aprovada `0.3.0` está em `analysis/CatHorizon-0.3.0.png`;
a cópia de `dist/release-0.3.0/CatHorizon-0.3.0.png` foi removida na limpeza. SHA-256
`450212389a4bd381ab712680ba221a5d63be98e4bac069b39cd08afd34b035fc`.
Ela provém do frontend compilado em QA, sem demonstrar instalação `0.3.0`.
O destino `%USERPROFILE%\Desktop\CatHorizon030` pertence à rodada histórica
`0.3.0`; a cópia `CatHorizon020` era histórica. As capturas publicadas da
`0.4.0` estão identificadas em seu `publication-verification.json`. As capturas
da WebView2 instalada `0.5.0` permanecem privadas, sem exportação. `v0.2.0` era
latest na conferência histórica anterior à promoção planejada da `0.5.0`.

As instruções de recompilação estão em `README.md`. A licença da base
pública, `notices/OpenNexus-LICENSE` (MIT) e os avisos de terceiros foram
preservados; materiais V5 sem licença identificada permanecem classificados
como `NOASSERTION` em `notices/RECOVERED-SOURCE.md` e `notices/ASSETS.md`.
