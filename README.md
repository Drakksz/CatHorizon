<p align="center">
  <img src="assets/cathorizon-cat.png" width="180" alt="Gato do CatHorizon com óculos pixelados e as patas sobre o losango estrelado">
</p>
<h1 align="center">CatHorizon</h1>
<p align="center">Programe com IA no terminal ou na janela do Windows.</p>
<p align="center">
  <a href="https://github.com/Drakksz/CatHorizon/releases/latest"><strong>Baixar para Windows x64</strong></a> ·
  <a href="https://github.com/Drakksz/CatHorizon/releases">Releases</a> ·
  <a href="USO.md">Guia de uso</a> ·
  <a href="docs/README.md">Documentação</a>
</p>

Peça a um agente para explicar o código do seu projeto, corrigir um erro ou escrever testes. Você escolhe o modelo, define as permissões das ferramentas e pode retomar uma conversa depois. No **CatHorizon Studio**, acompanhe o consumo de tokens e personalize a interface.

Versão estável: [0.10.3 para Windows x64](https://github.com/Drakksz/CatHorizon/releases/tag/v0.10.3). Publicação e instalação local verificadas; consulte a [entrega](ENTREGA.md). Corrigido o ciclo de atualização que provocava lag; Auto JB aplica vermelho à interface e à dupla gato/cachorro com chifres e expressão má.

## Primeiros passos

1. No Windows 10 ou 11 x64 com WebView2 Runtime, baixe `CatHorizon-Setup.exe` na [página de download](https://github.com/Drakksz/CatHorizon/releases/latest). [Confira o SHA-256](ENTREGA.md#conferir-o-download) antes de executar o instalador. Para usar o terminal, marque **Comando no Terminal**.
2. Abra **CatHorizon** pelo menu Iniciar. Em **Configurações > Provedores**, configure uma conexão e selecione o modelo no editor.
3. Escolha a pasta do projeto e experimente: **“Onde começa a execução deste projeto e como rodo os testes?”**

**Na janela gráfica da 0.10.2**, o **X** nativo do Windows e **Alt+F4** pedem confirmação, salvam o estado da janela e encerram o CatHorizon. Para manter tarefas em execução, use o botão **Minimizar**. **Exit** no menu do ícone da barra de tarefas e **Ctrl+Shift+Q** usam a mesma confirmação. Cancelar mantém o rascunho e a janela abertos.

**No terminal**, abra um novo PowerShell na pasta do projeto e execute:

```powershell
cathorizon
```

O comando abre a conversa no próprio terminal. Veja também [como abrir a janela pelo PowerShell](USO.md#abrir-pelo-powershell) e [como usar o aplicativo sem instalar](USO.md#abrir-sem-instalar).

## Compilação e licenças

Para compilar, use Bun 1.4.4, Rust e MSVC x64. O empacotamento usa `engine/deps` da instalação ou do `CatHorizon-Payload.zip` verificado. Consulte as [instruções de compilação e verificação](AGENTS.md#compilação-e-verificações).

A [licença MIT](LICENSE) cobre as implementações originais do CatHorizon. A [base pública](source/LICENSE) e os componentes de terceiros mantêm seus próprios avisos. Materiais recuperados sem licença confirmada permanecem `NOASSERTION`. Consulte [licenças e procedência](notices/README.md).
