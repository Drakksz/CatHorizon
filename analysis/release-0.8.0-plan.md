# CatHorizon 0.8.0 — chaves e histórico local

Escopo solicitado: facilitar a troca de chaves de Xingchi, AgentRouter e outros
provedores e copiar conversas deste projeto para continuar no CatHorizon.
A versão minor foi definida pelo main. Este plano registra investigação de
fonte; não comprova instalação, migração pessoal, inferência ou publicação.

## Fluxos existentes e ajustes necessários

- `USO.md:589` orienta abrir **Custom Providers (OpenCode Config)**, enquanto o
  painel principal atual usa **Provedores personalizados e proxies** em
  `source/packages/v5-web/assets/_assets/shell-LvijhyD3.js:713`. O botão Editar
  já abre chave, endpoint e modelos. A orientação deve acompanhar o contrato
  final de acesso simplificado, mantendo protocolo, conta e demais opções.
- O editor grava overrides no perfil CatHorizon e usa credencial própria em
  `source/packages/core/src/cathorizon-provider-credentials.ts`. A troca de
  chave não deve reconfigurar o proxy privado nem ampliar o gateway/Infinite.
  O handler legado em `server/src/handlers/gambiarra-marketplace.ts:613`
  devolve o registro de configuração; o handler novo de provider-proxy já
  remove chaves e valores de cabeçalhos das respostas. Conferir a exposição
  dos dois caminhos com fixtures, sem valores pessoais.
- A UI já possui importação de JSON pelo menu do projeto, condicionada ao
  suporte do host ao seletor de arquivos. CLI e servidor aceitam o contrato
  `{info, messages}`. Isso não estabelece conversão automática de qualquer
  exportação de conversa ou leitura do histórico deste ambiente.
- A importação TUI em `tui/src/util/opencode-import.ts:322` lê a origem em
  modo somente leitura, mas exige `session_v2`/`session_message`; a existência
  de um DB OpenCode não demonstra compatibilidade com sua versão legada.
  Handoff é uma função separada e não equivale à cópia integral do histórico.

## Responsabilidades dos mesmos cinco auxiliares

1. Auxiliar 1: backend de chaves e credenciais; preservar opções e seleção,
   distinguir manter, substituir e remover chave e conferir respostas públicas.
2. Auxiliar 2: acesso simples à edição e importação pela interface; estados de
   erro/cancelamento explícitos e texto curto para começar a usar o aplicativo.
3. Auxiliar 3: compatibilidade e transferência de sessões, IDs/referências,
   ordem de mensagens, duplicatas e continuidade sem reexecutar ferramentas.
4. Auxiliar 4: seleção/exportação privada e revisão independente da migração;
   apenas metadados sanitizados podem sair do contexto privado.
5. Auxiliar 5: helpers novos `sync_080`/`test_080`, procedência e documentação
   após os contratos definidos. Os oito textos existentes aguardam essa etapa.

O main mantém versões, rotas compartilhadas, inventários, build serial,
instalação, migração pessoal efetiva e publicação. Não há subdelegação.

## Verificações para a entrega

Testar em fixtures a troca/restauração de chave sem alterar JSONC original,
cabeçalhos, protocolo, reasoning, modelos ou outras contas. Exercitar importação
por formatos suportados, mensagens extensas, falha parcial e reimportação,
preservando origem e histórico existente. Tratar chamadas antigas de ferramentas
como dados, sem executar comandos ou restaurar permissões a partir delas.

Chaves, conversas, DBs e capturas pessoais ficam somente no fluxo local privado,
fora de docs, repositório, assets e relatórios públicos. Preservar SOURCE,
instalação, sessões, escolhas OFF e provas publicadas `0.7.0`. Como haverá
mudança funcional, a aceitação exige novo selo/build, manifesto e QA do artefato
exato `0.8.0`; os resultados `0.7.0` conservam suas próprias identidades.
