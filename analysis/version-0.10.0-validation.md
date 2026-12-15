# Validação do CatHorizon 0.10.0 para Windows x64

## Escopo

`0.10.0` é uma atualização minor sobre a `0.9.0`. Mantém `WIRE_VERSION=2.3.0`.
O host usa uma instância gráfica por perfil: **X** e **Alt+F4** minimizam depois
da carga; **Sair** e **Ctrl+Shift+Q** confirmam a saída. Abas, seleção ativa,
rascunhos e documentos são gravados localmente em `state/desktop-workspace.json`,
com limite total de 8 MiB. O guia é manual em **Studio > Uso & Handoff > Reabrir guia**.

## Procedência e build

O selo `0100-stable-candidate-8` identifica o build `20261214-204815-8a9c5a`
com Bun 1.4.4. O motor `415c8060…` tem 310.216.192 bytes. O manifesto selecionado
`analysis/release-0.10.0-engine-inputs.json` (`611ee8d1…`) vincula 1.830 fontes e 2.986
assets web ao executável exato. O motor é uma reconstrução CatHorizon compilada
dos fontes V5, não o binário original. A autoria independente do módulo de fila
está em `release-0.10.0-independent-authorship.json`; material recuperado mantém
`NOASSERTION`.

## Testes de fonte

- `cathorizon-queue-effort.test.ts`: 8 testes e 34 asserções; cobre seleção
  explícita, fila durante turno ativo, retries por saída vazia, níveis estrangeiros
  ou desativados e retomada sem reaplicar metadados antigos.
- Quatro suítes core de esforço, normalização, variantes e resolver: 146 testes,
  1.250 asserções, zero falhas, Bun 1.4.4, perfil temporário e sem rede externa.
- `tools/check_0100_queue.py`: duas entradas V5, confirmação assíncrona, edição
  `max`→`xhigh`, preservação de provider/model, metadados e reordenação; fixture
  loopback, sem motor ou provedor real.
- `node --test tools/test_0100_effort.cjs`: 9/9 testes do seletor, incluindo
  navegação pelo teclado.

## Interface compilada

O QA Playwright passou em 10/10 cenários do editor (26 capturas, 200 assets distintos)
e 4/4 cenários de abas. Usa o motor exato, APIs sintéticas loopback e Chromium local.
Os cenários cobrem primeira visita, níveis completos, Ultra Max, níveis
desativados, seleção manual, viewport pequeno e recuperação de abas/prévias.
O QA não prova inferência externa, instalação nem equivalência integral do runtime.

## Esforço no transporte

O catálogo do `xingchi/gpt-6.3-astra` anuncia `low`, `medium`, `high`, `xhigh`,
`max`, `ultra` e `persistent`. O resolver prioriza `max` no Ultra Max quando
habilitado. Para Xingchi Responses, o caminho padrão envia o esforço atual em
`reasoning.effort`; `configuration_update` só é usado quando o suporte é
declarado explicitamente. Uma resposta já em andamento não muda de esforço.
Tentativas após saída vazia preservam escolhas explícitas; o modo Padrão pode
usar recuperação mais leve. O fixture local verifica o corpo HTTP e a resposta,
mas não mede o processamento interno do provedor. O motor passou nas 24 verificações
da API e em sete turnos Responses SSE, incluindo `max` enfileirado durante um turno
ativo. O nível do pedido coincidiu com o gravado no assistente em todos os turnos.

## Host e instalação

Passaram 15 testes da bridge, 37 de Rust no desktop, 12 da biblioteca do
instalador e o `--self-test` do host. O wizard WebView2 passou em 13/13 verificações
com instalação interceptada. O Setup `b4dc22ae…` e o payload `5c563128…` foram
revalidados contra o host e o motor selecionados por hash, sem recompilar o Setup.
A validação nativa final exige o host, o
motor e as dependências exatos, monitor TCP ativo durante o encerramento, janela
minimizada, restauração da mesma janela/documento/motor e recuperação em outra
origem. A máquina local não é usada para aplicar bloqueios de rede.

Na VM, a execução `49420151048` não obteve o endpoint do WebView2 e `49422304887`
falhou ao identificar o listener. O teste passou a guardar a porta antes de isolar
o ambiente do Playwright e a conferir a política existente sem tentar recriá-la.
Na execução `49424256962`, a minimização e as duas reativações passaram, mas o
monitor perdeu a identificação de um processo ao sair. O teste agora exige que
o Windows confirme o encerramento ou a saída do grupo de processos se a imagem
deixar de estar disponível nessa fase. As amostras TCP continuam sendo analisadas.
Na execução corrigida `49425019417`, o ciclo completo passou: saída natural,
minimização, duas ativações na mesma janela, recuperação do rascunho em nova
origem, monitor TCP, regras de firewall conferidas/removidas e limpeza descartável.
O recibo público é `analysis/release-0.10.0-native-smoke.json`. As tentativas
anteriores permanecem registradas como falhas históricas.

## Limites e estado

Fixtures HTTP/SSE, health checks, catálogos e telas não provam disponibilidade de
serviços externos. O monitor TCP é amostrado e não é auditoria OS-wide de DNS/UDP.
As divergências históricas de originais permanecem preservadas. O aceite nativo
hospedado passou no escopo delimitado; a instalação real e a publicação estável
continuam dependendo dos recibos próprios, hashes finais e conferência remota dos
anexos.
