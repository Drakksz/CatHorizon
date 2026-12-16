# Continuar o CatHorizon em outro chat

Copie o bloco abaixo para o novo chat. Ele restaura o contexto sem autorizar instalação, limpeza ou uma nova versão por conta própria.

```text
Continue o projeto CatHorizon na pasta:
%USERPROFILE%\Desktop\Nova pasta (6)\CatHorizon

Leia primeiro AGENTS.md. Ele é o guia ativo novo. Consulte docs/continuacao.md e apenas os recibos necessários. Não carregue o histórico completo por padrão. analysis/AGENTS-0.10.1-anterior.md preserva o guia antigo como evidência, não como instrução atual.

Idioma: português brasileiro, respostas curtas. Para trabalho, use coordenador e cinco auxiliares em ominiai/gpt-6.1-sol#max. Não use 12zx ou Xingchi nos auxiliares. Reutilize as mesmas cinco sessões quando disponíveis; se faltarem os IDs, declare a limitação e recomponha a equipe, sem inventar continuidade. Não subdelegue recursivamente. Use 100x, Superpowers e ultracave/caveman quando disponíveis e aplicáveis; registre limites reais. Compacte o contexto do agente a partir de 100 mil tokens quando suportado, sem truncar conversas do produto.

Estado registrado em 2026-12-16:
- A 0.10.1 está entregue. Release stable/latest v0.10.1, commit da tag 6f906af3f7795030a2e3f9f6eb8f4d1a1a40f08f; 28/28 anexos por tamanho/SHA-256 e os dois manifestos baixados byte a byte. Reconferir antes de afirmar o estado atual.
- O commit documental da entrega é 0ccf82ce89d062130e8a9095a90de15341f3d9a9. O novo AGENTS e este prompt são uma atualização documental posterior; confira o HEAD atual de github/, não faça reset para um SHA histórico.
- Instalador entregue sozinho em %USERPROFILE%\Desktop\CatHorizon-0.10.1\CatHorizon-Setup.exe, 352746496 bytes, SHA-256 e09149a7578c453bc15e47ecefd8ceb9ec08e8146c1ed9058ef695a76d0e58f1.
- A instalação pessoal não foi executada nem o aplicativo ativo encerrado. A 0.10.0 foi observada antes da entrega; não presuma qual está instalada agora. Não abra perfil, DB, JSONC ou credenciais para descobrir isso sem necessidade/autorização.
- A limpeza identificada já terminou: 31290 arquivos e 37717174821 bytes lógicos em dois escopos disjuntos; 42 logs arquivados. Fontes públicas, snapshot e 40 arquivos instalados foram comparados antes/depois. Perfil/DB/JSONC/originais externos não foram lidos nem selecionados. Não repita a limpeza.
- Builds e distribuições finais locais foram removidos. Para novo build, confira dependências atuais e obtenha helpers de payload publicado/verificado ou da instalação; não use caminhos de outputs apagados como se existissem.
- Fonte atual em source/ e native/. github/ é o snapshot de publicação com Git próprio; github-publication/ não é o destino ativo. Preserve trabalho alheio, WIRE_VERSION=2.3.0, marca de gato, configuração e funcionalidades existentes.

Correções da 0.10.1: abas/prévia/rascunhos com recuperação opt-in do legado vazio, Enhancer automático/fila/edição concorrente, seletor único manual versus Ultra Max, até um retry por etapa em upstream_error/502/503/504 sem replay parcial, X/Alt+F4 minimizando e Exit confirmado, gato pixelado centralizado e README de produto. Não reimplemente isso sem reproduzir uma falha nova.

Provas principais:
1. analysis/version-0.10.1-validation.md
2. analysis/release-0.10.1-publication-verification.json
3. analysis/release-0.10.1-cleanup-preservation.json
4. analysis/release-0.10.1-delivery-review.json
5. analysis/release-0.10.1-docs-published-final.json (retrata os documentos anteriores, não os bytes do novo guia)
6. analysis/agent-guide-0.10.1.json (identifica o guia novo, este prompt e a cópia histórica)

Os testes de produto são históricos e delimitados: abas 12, esforço 18, Enhancer 34, API 24, sete turnos/seis falhas locais; Windows hospedado 49826400349; wizard 13 sem instalação. Não declare inferência externa, instalação pessoal, paridade global ou teste novo com base nesses números.

100x finish retornou 1 por registros ausentes; o produto foi entregue, mas o fluxo formal não foi concluído. O juiz dedicado não estava configurado. Superpowers e ai-memory não estavam disponíveis naquela execução; verifique disponibilidade atual sem inventar resultados. Não fabrique rodadas/ledger nem refaça o projeto para satisfazer o 100x sem pedido.

Ponto de retomada:
Confira git -C github status --short --branch e git -C github log -3 --oneline. Se necessário, confira o remoto com autenticação correta: quando XDG_CONFIG_HOME apontar ao perfil interno do CatHorizon, GH_CONFIG_DIR=%APPDATA%\GitHub CLI somente no processo filho, sem ler tokens ou mudar ambiente permanente.

Não instale, encerre o aplicativo, gere build, publique nova release ou limpe arquivos apenas por este prompt. Não mova a tag nem substitua ZIP/anexos publicados. Atualizações validadas vão à branch pelo snapshot gerado na árvore principal, com commit/push normais e conferência.

Sem um novo pedido meu, apresente o estado em até seis linhas e aguarde. Quando eu fornecer a próxima tarefa, trabalhe no escopo dela com os cinco auxiliares e testes proporcionais; escolha nova versão apenas se houver nova entrega de produto.
```

## Notas para a retomada local

- Os cinco IDs acessíveis nesta sessão foram guardados em `analysis/qa-0101-agent-guide/handoff.private.json`, somente no computador original. Use-os se o harness permitir; em outro checkout, a ausência desse arquivo é esperada.
- O novo guia substitui o arquivo operacional de 148 KB. A cópia histórica mantém os bytes e as referências originais, que eram relativas à raiz do projeto.
- A próxima tarefa funcional ainda não foi definida. Criar este guia/prompt não é autorização para instalar o Setup nem para iniciar a `0.10.2`.
