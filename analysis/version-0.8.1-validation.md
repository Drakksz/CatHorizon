# CatHorizon 0.8.1 — correção do formulário de provedores

A `0.8.1` foi publicada stable/latest, tag `v0.8.1`, commit `8176a4a12ffc2480d81df29c5d83625c2fef37d0`, com 23 assets conferidos no [recibo remoto](release-0.8.1-publication-verification.json). A instalação local também foi validada. Estes textos atualizam a branch; tag, Source ZIP e assets preservam o freeze pré-publicação.

Escopo: acesso à seção **Modelos** e ao botão **Detectar modelos** em janelas
pequenas. O modal limita sua altura ao viewport; o formulário tem rolagem própria
e os controles conservam seus valores. Não altera protocolo, credenciais ou
catálogo remoto.

Os mesmos cinco auxiliares são reutilizados: catálogo/contratos, implementação
UI, entrega, QA visual e procedência. A coordenação mantém versões e integração.
O QA de fonte passou seis cenários de adicionar/editar em 626×481, 320×480
e 1280×800. Cada cenário alcançou Modelos/Detectar pela rolagem e os botões
Salvar/Cancelar. Foram registradas 24 capturas privadas, zero erros JavaScript
e detecção somente por fixture local. A coordenação reviu os recortes
626×481 e 320×480. Não houve acesso ao perfil/DB instalado ou chamada upstream.

O host `0.8.1+local` foi compilado e passou no self-test, sem iniciar o motor
ou alterar perfil. As suítes nativas anteriores não foram repetidas nesta
compilação de metadados.

O motor `20261212-145748-8ef192` tem 310000640 bytes, SHA-256
`37d45cb4618b7fe71b9ffac3dbce9b1a710733715ed01b7b268e7c4b54760822`.
Seu manifesto `release-0.8.1-engine-inputs.json`, SHA-256
`ed8a0d7d3ec24491cf9a703b29859ab78aaca16d92b28bf78d1787c4bc181cbb`,
vincula 1830 fontes e 2983 assets. Os seis cenários visuais também passaram
com os assets servidos pelo motor exato, incluindo 12/12 conferências dos dois
arquivos alterados e 24 capturas privadas. O catálogo desse ensaio é uma
fixture local; não prova disponibilidade de modelos remotos. O primeiro ensaio
compilado parou com `KeyError` antes dos cenários porque o harness esperava
`paths.data`; o contrato usa `paths.tmp`. Somente o harness foi corrigido;
a falha anterior permanece preservada.

O setup tem SHA-256 `1c5a95a1671ca384c136099517ca0c8c87777fe59490ff74dd340c73774cafe5`;
payload `8890ebd63d54c2a65b5bfa60f3e1e2375323f0b44dd5b25b76671ae759bfff64`,
39 arquivos, conferidos e incorporados byte a byte ao setup. O wizard real
passou 13/13 em perfil descartável, sem instalar. O cleanup encerrou somente
seu Job próprio, com root parado e exit 1 após fechamento forçado.

Recibos: [motor](release-0.8.1-engine-build.json),
[UI compilada](release-0.8.1-compiled-ui.json),
[wizard](release-0.8.1-setup-ui.json) e
[selo pré-build](release-0.8.1-provenance.json).
Instalação e reinstalação reais concluíram em 100%, com 39 arquivos conferidos
em cada fase. Foram preservados 20 arquivos de configuração, dois arquivos
DB/WAL e uma origem JSONC por fase. A comparação protegeu o armazenamento
das conversas existentes, sem recontar mensagens ou ler seus corpos.
A [instalação](release-0.8.1-installation.json) registra os hashes aprovados.

A [UI instalada](release-0.8.1-installed-ui.json) passou 11/11 no host/motor
exatos, sem modelo, com quatro fingerprints iguais do perfil e quatro capturas
privadas revistas sem blocker ou achado maior nos recortes. Não houve prova
separada de preservação do armazenamento do navegador. O Job próprio foi
encerrado de forma forçada, árvore encerrada, espera 0 e root exit 1.
O [aceite local](release-0.8.1-acceptance.json) vincula essas provas ao patch;
a publicação remota tem recibo independente.

O baseline `0.8.0` tem publicação e instalação comprovadas em recibos próprios.
Seus assets e tag são preservados. A limpeza geral permanece adiada; o aplicativo
em uso e seu perfil não são alvo da verificação visual isolada.
