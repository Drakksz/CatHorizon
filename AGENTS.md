# CatHorizon — orientações para agentes

## Programa

CatHorizon é um aplicativo de programação com IA para Windows x64. A versão
própria do projeto começa em `0.1.0`; `5.0.0` identifica a referência de origem.
O produto inclui host Rust/Tao/Wry/WebView2, motor Bun/TypeScript, CLI, sessões,
agentes, Auto JB, Auto WARP/Tor, extensões, imagem e transcrição local Whisper.

## Comunicação e skills

- Responda em português brasileiro, salvo pedido explícito por outro idioma.
- Use sempre a skill `caveman`, quando disponível, para respostas curtas e
  precisas. Preserve comandos, caminhos, versões, números e negações. Respeite
  pedidos de linguagem normal. Escreva arquivos, código e documentação em estilo
  profissional, sem a voz telegráfica do chat.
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

## Estrutura

- `source/`: motor, CLI, UI fonte alternativa e recursos web V5 reconstruídos.
- `source/packages/v5-web/assets/`: interface incorporada na release padrão.
- `source/packages/v5-web/provenance.json`: inventário e hashes dos assets.
- `source/packages/v5-recovery/`: procedência dos módulos, recursos e adaptações.
- `native/desktop/` e `native/installer/`: host Windows e instalador.
- `assets/`: marca própria de gato; `tools/`: builds, empacotamento e validações.
- `analysis/`: evidências e relatórios; `notices/`: origens e licenças.
- `dist/release-0.1.0/`: saída local da release. Builds e perfis não entram no Git.

## Alterações e validação

Leia também o `AGENTS.md` do componente alterado. Preserve recursos existentes
e preferências salvas. Auto JB inicia ON/auto em perfil novo; reinstalação não
deve sobrescrever a escolha do usuário. O fluxo WARP mantém o UAC do Windows.
Os botões promocionais Discord e GambiarraAPI foram removidos do rodapé; não os
reintroduza sem solicitação.

O instalador aceita uma pasta mantida aberta por terminais ou watchers. Nesse
caso, preserva a raiz e move as entradas anteriores para backup antes de publicar
as novas. Preserve a reversão em caso de falha e não encerre processos alheios.

Ao alterar um asset incorporado, atualize seu hash e tamanho no manifesto web.
Ao alterar uma adaptação inventariada, atualize seu hash de integração. A versão
de produto deve coincidir entre CLI, interface, hosts, payload e release.
Preserve versões históricas, atribuições, licenças e originais de referência.
Material recuperado com licença `NOASSERTION` não passa a ser MIT por renomeação.

Use Bun `1.4.4`, dependências do lockfile e Rust/MSVC x64. A partir da raiz:

```powershell
bun install --cwd source --frozen-lockfile --ignore-scripts
powershell -NoProfile -File tools\build_source.ps1 -Target Cli -Version 0.1.0
powershell -NoProfile -File tools\build_native_desktop.ps1 -Configuration Release
powershell -NoProfile -File tools\build_release.ps1 -Version 0.1.0 -EngineDependencies .\runtime\engine\deps -OutputDirectory .\dist\release-0.1.0
python -B tools\verify_release.py dist\release-0.1.0
```

O comando de release exige os helpers de runtime, disponíveis no payload da
release; consulte `README.md` e `USO.md`. Rode verificações proporcionais à
mudança e valide alterações visuais na interface executada. Registre o que foi
realmente testado e seus limites. Não publique perfis, credenciais, caches ou
arquivos originais de referência; não descarte trabalho alheio.
