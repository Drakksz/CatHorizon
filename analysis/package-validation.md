# Validação do empacotador

Arquivo revisado: `tools/package_release.py`; SHA-256: `07918651dc81c0980eff1fab6ec3f52fef37eaaa47a5638624a8873b6da4a097`.
Arquivo preservado: sim.
Execução: 25 testes, 0 falhas, 0 erros, 0 ignorados.

## Falhas reproduzidas

## Reprodução

```powershell
python -B -I tools/test_package_release.py --report-json analysis/package-validation.json --report-md analysis/package-validation.md
```

## Limitações

- Foram usados apenas PEs e dependências sintéticos temporários; nenhum executável de produto foi iniciado.
- O teste de referência substitui somente a constante de hash em memória; não usa nem altera o motor original.
- A disputa de publicação é reproduzida por um hook em write_zip; não depende de temporização probabilística.
- Colisões com manifestos gerados são injetadas na fronteira build_mapping/stage.
- A compilação Python grava o .pyc somente no diretório temporário; não foram repetidos testes do manifesto dos originais.
