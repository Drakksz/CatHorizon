# Validação da entrega

Snapshot dos fontes públicos do fork, das modificações locais e dos fontes próprios CatHorizon; não é a fonte exata confirmada do V5.

Execução: 17 testes; 0 falhas; 0 erros; 0 ignorados.
Scripts preservados durante os testes: sim.

## Falhas reproduzidas

## Integração observada sem builds

A AST confirma três invocações de `$powershell`, sem dot-sourcing: build_source.ps1, build_native_desktop.ps1 e build_installer.ps1. Cada chamada é seguida por teste de `$LASTEXITCODE` e `throw`.

O snapshot sintético incluiu a versão modificada de fonte rastreada, fonte nova, avisos, recursos recuperados sintéticos e código próprio. Os manifestos conferiram tamanho e SHA-256. A publicação com os.link preservou saída preexistente e saída criada entre a checagem e a publicação.

## Reprodução

```powershell
python -B -I tools/test_delivery.py --report-json analysis/delivery-validation.json --report-md analysis/delivery-validation.md
```

## Hashes dos scripts revisados

- `tools/make_source_archive.py`: `8584ecbeda62facae058fa81e1b285c8a861435dc3c4fd4920bdeb2afb0c896e`.
- `tools/build_release.ps1`: `d7ae7c52bb8d8949990583e84fe6cecdb6181e9d11542f8ea7440062274d4ff7`.

## Limitações

- O arquivador foi executado somente como cópia em repositórios Git locais temporários; nenhum acesso de rede foi necessário.
- build_release.ps1 e os builders foram lidos; somente a AST de build_release.ps1 foi analisada por PowerShell, sem executar qualquer builder.
- A recusa de publicação concorrente foi testada com criação determinística da saída imediatamente antes de os.link.
- O teste de erro de leitura injeta PermissionError em os.scandir para um único diretório temporário; não altera permissões de arquivos reais.
- A verificação dos originais e a bateria do empacotador anterior não foram repetidas; recovered/source/native reais não foram modificados.
- Hash inicial de build_release.ps1 durante a primeira leitura: f728fcea9491339604e5cbb6eff0452af7d1a3044bc141a1f3e47765c5637525. Uma atualização externa adicionou --notices antes dos testes; a análise AST usa a revisão indicada nos hashes deste relatório.
