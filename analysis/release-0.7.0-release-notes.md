# CatHorizon 0.7.0

CatHorizon `0.7.0` reúne contas Web Models, integrações com o gateway próprio e
melhorias de preferências, controle por janela e atualização, preservando a
marca de gato, Auto JB, Studio, sessões e opções existentes.

A [release v0.7.0](https://github.com/Drakksz/CatHorizon/releases/tag/v0.7.0)
foi publicada stable/latest com 31 assets conferidos. Use `release.json` e
`SHA256SUMS` para validar os downloads; os artefatos publicados são imutáveis.

## Novidades

- Web Models com múltiplas contas por provedor, conta ativa, escolha de
  navegador e quota/cooldown por conta, preservando o registro legado.
- Integrações de Claude Code e Codex com plano revisável, chave/modelo do
  gateway, backup e restauração. Cursor e Antigravity oferecem exportação
  manual com compatibilidade limitada; configuração não comprova consumo real.
- Preferências e wallpaper persistentes com hidratação antes da montagem,
  preservando escolhas locais e OFF. Studio mantém seu schema e limite de
  25 MiB; a superfície de compatibilidade usa 20 MiB.
- Controles PC por PID/janela e UIA com permissão explícita, sem input global,
  clipboard ou acesso a senhas. O Windows pode recusar foco, e controles
  personalizados podem não tratar todos os comandos.
- Correções de pausa e movimento reduzido no componente de animação de
  esforço. Os 16 checks usam facades de fonte; o canvas não estava disponível
  na rota passiva do ensaio compilado.
- Updater com **Tentar novamente** e **Adiar v…**, mantendo verificação do
  instalador e ação explícita para executá-lo.
- Guias incorporados de Web Models, integrações e ações por janela, com
  pesquisa local e marca de gato CatHorizon.

## Instalação e validação

O setup `0.7.0` foi instalado e reinstalado pela GUI real em 100%, com
39 arquivos conferidos por execução. Configurações, DB/WAL, JSONC original e
backups protegidos mantiveram seus bytes; HKCU, PATH, atalhos e scripts foram
conferidos. A prova da GUI do setup, 13/13 sem instalar, permanece distinta
dessas execuções.

A WebView2 instalada passou 11 verificações em somente leitura, incluindo
Auto JB, Acesso, contador/foco e gato+cachorro desenhados em canvases 60×55.
Quatro fingerprints do perfil permaneceram iguais; a aparência do browser
teve quatro checkpoints iguais, com quatro defaults seguros selados antes
da interação. O QA suprimiu um espelhamento inicial sem gravar no backend;
essa supressão não é no-op nem prova de POST. O ensaio terminou por
encerramento forçado do Job próprio após `WM_CLOSE`. A aprovação local reuniu
18 verificações; as três tentativas falhas anteriores foram preservadas.

O motor próprio passou em 103 contratos de produto, com provas separadas de
sessões, gateway e painéis em navegador usando fixtures locais. Três capturas
compiladas foram revistas sem achados P2 no recorte observado. Xingchi
`xingchi/gpt-6.1-sol` teve uma resposta real HTTP 200 Responses SSE em 8,488 s,
sem fallback ou retry, com JSONC preservado e perfil temporário removido.
Essa amostra do endpoint configurado não atesta o modelo físico ou outros serviços.

## Limites e preservação

Quota desconhecida, estimada e observada são distintas. Limpar cooldown não
renova saldo remoto. O gateway mantém catálogo/chave próprios e exclusões
privadas; Infinite continua restrito aos nove provedores elegíveis, sem
promessa de quota ilimitada. Não há quotas/assinaturas falsas, CA ou
interceptação TLS nas integrações.

Protocolos, reasoning/effort, sessões, Auto JB, Studio, pets e escolhas OFF
continuam preservados. Login remoto de Web Models, clientes externos, Whisper
e antivírus não têm nova aprovação por estes ensaios. Duas falhas legadas de
transporte e duas divergências externas de originais permanecem registradas.
As origens `5.0.1`/`5.6.0` e os avisos `NOASSERTION` continuam identificados;
derivados não são apresentados como TS/TSX autorais recuperados.

Após a publicação, a limpeza identificada removeu 118546 arquivos e
18.812.233.766 bytes lógicos (18,812233766 GB; 17,520 GiB) em nove escopos,
além de 5869 junctions. A SOURCE editável, fontes nativos, tools/assets,
lock/patches, instalação, preferências, sessões, JSONC original e evidências
foram preservados. As cópias locais de build/distribuição e pacotes Desktop
selecionados foram removidas; instalador e payload continuam na release online.
O total não mede espaço físico liberado nem limpeza de todo o PC. Os recibos
de [limpeza](https://github.com/Drakksz/CatHorizon/blob/main/analysis/release-0.7.0-cleanup-final-total.json)
e [preservação](https://github.com/Drakksz/CatHorizon/blob/main/analysis/release-0.7.0-cleanup-preservation.json)
identificam o escopo. Esta atualização documental da branch não altera os
textos pré-publicação da tag, Source ZIP ou assets.

Identidades e evidências:
[entrega](https://github.com/Drakksz/CatHorizon/blob/main/ENTREGA.md) e
[validação 0.7.0](https://github.com/Drakksz/CatHorizon/blob/main/analysis/version-0.7.0-validation.md).
Consulte `release.json` e `SHA256SUMS` para conferir os artefatos.
