# CatHorizon 0.1.0

<p align="center"><img src="assets/cathorizon-cat.png" width="220" alt="Gato CatHorizon com óculos pixelados" /></p>

Aplicativo de programação com IA para Windows x64, com CLI, Auto JB, Auto WARP,
sessões, agentes, extensões, imagem e transcrição local Whisper.

**[Baixar instalador](https://github.com/Drakksz/CatHorizon/releases/latest/download/CatHorizon-Setup.exe)**
· **[Todas as releases](https://github.com/Drakksz/CatHorizon/releases)**

Reconstrução de GambiarraInfinite 5.0.0 a partir da base pública, dos textos
armazenados no motor e de recursos recuperados. Os hosts Windows são
implementações independentes. A equivalência integral de comportamento com
o V5 original ainda não foi demonstrada.

Uso do instalador, pacote sem instalação e opções de rede: `USO.md`.
Orientações para agentes e uso de skills: `AGENTS.md`.

Entrega com a nova marca de gato: `dist/release-0.1.0`. Inclui o wizard
corrigido e o fluxo automático WARP/Auto JB, descritos em `ENTREGA.md`.

## Instalar e testar

Execute `CatHorizon-Setup.exe`. O destino padrão é
`%LOCALAPPDATA%\Programs\CatHorizon`; abra o aplicativo pelo Menu Iniciar ou
pelo executável nessa pasta. O comando `cathorizon` fica disponível em um novo
terminal após instalar com a opção de PATH.

Com **Conexão otimizada** marcada, o setup instala WARP quando ausente ou
reutiliza a instalação assinada, conecta e verifica o proxy. O UAC normal do
Windows permanece. Auto JB inicia ON/auto em perfis novos e preserva escolhas
anteriores. CLI e interface usam `%LOCALAPPDATA%\CatHorizon` para os dados.

Windows 10/11 x64 e WebView2 Runtime são necessários. Os módulos Whisper usam
Visual C++ x64/OpenMP. Para testar sem instalar, extraia o payload da release e
abra `CatHorizon.exe` mantendo a pasta `engine` ao lado.

## Diretórios

- `source/` — base pública ArthurSimin/GambiarraInfinite, MIT; commit
  `8a6028339bb8fe66312945ca4d6727fccd39cbc1`, cujo arquivo `VERSION` original
  declara `1.0.2`; o fork CatHorizon inicia em `0.1.0`. As diferenças V5
  integradas têm procedência própria; esse commit
  isolado não corresponde à revisão-fonte completa do binário local.
- `native/` — aplicativo Windows e instalador em reconstrução independente.
- `assets/` — nova arte vetorial de gato, PNGs e ícones Windows sob MIT.
- `analysis/` — relatórios, evidências e manifesto de integridade dos originais.
- `tools/` — ferramentas de análise, extração e verificação de integridade.
- `dist/` — artefatos reconstruídos, após build e validação.

## Escopo funcional

O objetivo é preservar todos os recursos encontrados no original, incluindo
Auto JB, perfis de instruções, Auto WARP, Tor, sessões, agentes, ferramentas,
temas, voz, integrações e opções do instalador. Um recurso ainda não implementado
ou validado deve constar como pendente, sem remoção silenciosa ou sucesso simulado.

O payload `GMBV5VLT` foi recuperado e autenticado por análise estática. Seu
`opencode-cli.exe` armazena sourcemaps e módulos Bun: foram recuperados 3.860
textos e 660 módulos JavaScript. A interface forneceu 2.878 assets, sem sua
árvore TSX original. `analysis/engine-recovery.md` identifica as transformações
de build, os hashes e os componentes que continuam pré-compilados. Recuperar
esses arquivos não demonstra, por si só, recompilação ou paridade do produto.

A cobertura e os limites de validação estão registrados em `ENTREGA.md` e nos
relatórios de `analysis/`. A nova marca foi aplicada às janelas, executáveis,
wizard, favicons, logos e variante ativa de Auto JB.

## Integridade dos arquivos fornecidos

Original de referência: `..\GambiarraInfinite\` e
`..\GambiarraInfinite-V5-Setup.exe`. Verifique sem modificá-los:

```powershell
python tools\verify_originals.py verify
```

Manifesto: `analysis/original-files.json`. Relatórios disponíveis incluem
`analysis/STATUS.md`, `analysis/ui.json` e `analysis/rea/pe-overlay.json`.

## Compilação e empacotamento

Os scripts ficam em `tools/`. O fluxo integrado compila o motor com as
diferenças V5, o host Rust e um instalador com payload real, além do arquivo de
fontes. Em uma sessão PowerShell separada, a partir desta pasta:

```powershell
powershell -NoProfile -File tools\build_release.ps1
```

No checkout público, obtenha o payload da release e forneça os helpers
identificados nele. A partir da raiz, com Bun 1.4.4, Rust e MSVC disponíveis:

```powershell
bun install --cwd source --frozen-lockfile --ignore-scripts
Expand-Archive .\CatHorizon-Payload.zip .\runtime
powershell -NoProfile -File tools\build_release.ps1 -BunPath C:\caminho\bun.exe -EngineDependencies .\runtime\engine\deps
```

O runtime Bun, as bibliotecas nativas e o modelo Whisper continuam dependências
compiladas. O build dos hosts e do motor recompila o código distribuído e não
precisa do executável original do GambiarraInfinite.

O build do motor exige Bun 1.4.4 e dependências do lockfile já instaladas. Se
essa versão não estiver no cache conhecido, passe `-BunPath` com o caminho do
executável correspondente. Os hosts exigem Rust e MSVC x64. Componentes
Whisper e helpers de rede são copiados dos diretórios explicitamente
identificados; não são instalados ou conectados pelo build.

`dist/release-<identificador>/` recebe payload, instalador, arquivo de fontes,
`release.json` e `SHA256SUMS` quando todas as etapas concluem. Uma falha interrompe
o fluxo e preserva resultados anteriores para diagnóstico. Gerar esses
arquivos não declara paridade funcional com o V5; consulte os relatórios de
validação e suas limitações.

CLI e desktop usam o mesmo perfil em `%LOCALAPPDATA%\CatHorizon`. O comando
`cathorizon` aponta ao launcher em `bin`, separado do executável gráfico.

Para recompilar em outra pasta, instale as dependências com Bun 1.4.4 usando
`bun install --frozen-lockfile --ignore-scripts` em `source/`. Extraia o payload
distribuído e forneça sua pasta `engine/deps` a `-EngineDependencies`. Essa
pasta já inclui Whisper; o script evita adicioná-lo novamente. Os fontes dos
hosts e do motor são recompilados; os helpers nativos e o modelo de voz
continuam sendo dependências de runtime identificadas pelos manifestos.

## Licenças e atribuição

Preserve `source/LICENSE`, avisos de direitos autorais e licenças de
dependências. A licença do fork público não comprova licença do binário V5,
de recursos recuperados ou de qualquer terceiro. `notices/RECOVERED-SOURCE.md`
e `notices/ASSETS.md` identificam o material cuja licença não foi comprovada.
