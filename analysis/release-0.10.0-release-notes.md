# CatHorizon 0.10.0 para Windows x64

Baixe **CatHorizon-Setup.exe**. O instalador já inclui o conteúdo de `CatHorizon-Payload.zip`. Confira o SHA-256 em `SHA256SUMS` antes de abrir o arquivo.

**Se ainda usa a 0.9.0**, termine as tarefas, copie os rascunhos importantes e feche a janela pelo **X** antes de atualizar. A recuperação começa com o que a 0.10.0 salvar.

## Continue de onde parou

- Com a janela carregada, **X** e **Alt+F4** minimizam o programa na barra de tarefas. Abra o atalho outra vez para restaurar a mesma janela. As tarefas continuam enquanto a janela está minimizada.
- **Sair** ou **Ctrl+Shift+Q** pedem confirmação. Sair de fato interrompe as tarefas. Na próxima abertura, o aplicativo tenta recuperar as abas locais, a aba ativa e os rascunhos, sem reiniciar tarefas interrompidas.
- A cópia de recuperação no perfil pode conter textos não enviados e anexos. O limite é de **8 MiB no total**. Se o aplicativo avisar que não conseguiu salvar, cancele a saída e guarde o texto importante.
- O guia de boas-vindas só abre por solicitação, inclusive no primeiro uso. Acesse **Studio > Uso & Handoff > Reabrir guia**.

## Escolha o esforço do modelo

Em **Níveis do modelo**, veja os níveis habilitados. **Ultra Max** escolhe o maior nível reconhecido a cada troca: `max` quando disponível, `xhigh` se esse for o teto, e assim por diante. Uma escolha manual desativa o ajuste até você selecionar **Ultra Max** novamente.

No Xingchi com Responses, a troca de `xhigh` para `max` passa a usar o nível atual no campo principal do pedido por padrão. Uma resposta em andamento mantém o esforço com que foi iniciada. O provedor pode impor limites próprios.

O ciclo hospedado do Windows confirmou minimização, ativação na mesma janela,
recuperação de rascunho em nova origem, saída natural e limpeza das regras
temporárias. A prova usa binários fixados e perfil descartável; não é instalação
real nem garantia de disponibilidade dos provedores externos.

## Abrir pelo PowerShell

Para a interface de terminal, marque **Comando no Terminal** na instalação. Em um novo PowerShell, execute `cathorizon`.

Para abrir a janela gráfica na instalação padrão:

```powershell
Start-Process "$env:LOCALAPPDATA\Programs\CatHorizon\CatHorizon.exe"
```
