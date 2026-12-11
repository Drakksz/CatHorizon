# CatHorizon 0.6.0

Documentação própria offline, proxy opcional de provedores e catálogos públicos
com atualização de metadados. Esta versão preserva sessões, preferências, perfis
editados e a escolha OFF do Auto JB.

- Docs em `/docs/`, com gato oficial, tema escuro e pesquisa local em português.
- Relay opcional `127.0.0.1:4198` para Responses, Chat Completions e Gemini,
  com autenticação própria e preservação de protocolo, cabeçalhos e streaming.
- JBs do GitHub `togg53192-cmd/jailbreaks` e do Marketplace público Gambiarra.
  Marketplace visível consulta a listagem a cada 60 segundos; GitHub revalida
  nas consultas após TTL de 15 minutos. Corpos locais não são sobrescritos.
- Catálogo público de APIs sem chave do Marketplace; credenciais e quotas do
  provedor continuam próprias. O gateway `4199` conserva catálogo e chave separados.
- Correções de concorrência e encerramento SSE, preservação de configuração,
  filtros e credenciais da UI, cache dos catálogos e reinstalação.
- Workspace sem corte, pets menores com gato frajola, Perfis JB dentro de
  Auto JB e Acesso junto ao Enhancer.
- WARP reconfirma sua GUI no fluxo de conexão; atalhos gráficos preservam a
  inicialização sem console e as preferências de rede salvas.

O motor final passou produto `31/31`, sessões `15/15` e gateway `56+54` com
fixtures locais. Setup WebView2: `13/13`; instalação e reinstalação reais:
`100%`, `39/39` arquivos por etapa, configurações e DB/WAL preservados.
UI instalada: `15/15`, incluindo Docs e dupla gato/cachorro.
Uma inferência real configurada `xingchi/gpt-6.1-sol` passou `23/23`, em
`4,01 s`, sem fallback, repetição ou ferramentas.

Uma requisição OVH GPT-OSS recebeu `429` e permanece registrada como falha.
Não há promessa de quota ilimitada, disponibilidade de todos os provedores
ou paridade integral. Não foram validados nesta rodada Whisper, antivírus,
instalação nova do WARP ou abertura de sua GUI quando ausente. Detalhes menores
de apresentação e limites de cleanup/procedência constam dos relatórios.

Baixe `CatHorizon-Setup.exe` para instalar. Confira os três artefatos em
`SHA256SUMS` e `release.json`. O payload e o ZIP de fontes também estão disponíveis.
Provas e limites: `version-0.6.0-validation.md` e
`release-0.6.0-stability-acceptance.json`. O recibo de publicação é gravado
separadamente após a conferência remota.
