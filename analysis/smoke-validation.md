# Validação do harness HTTP

Revisão de `tools/smoke_engine.py`; SHA-256 `0d1f36270688d104737483855175eebed688dee21f864c29192754b9a1e10757`. Arquivo preservado: sim.
Execução: 8 contraexemplos; 0 falhas; 0 erros.

## Falhas reproduzidas

## Alcance da evidência existente

runtime-public-01/result.json registra quatro contratos aprovados e owned_process_stopped=true no baseline público. O arquivo foi apenas lido e permaneceu preservado. Os testes demonstram limites do harness; não demonstram ocorrência dessas falhas no baseline e não estabelecem paridade ou identidade com o V5.

## Reprodução

```powershell
python -B -I tools/test_smoke_engine.py --report-json analysis/smoke-validation.json --report-md analysis/smoke-validation.md
```

## Limitações

- Popen foi substituído em todos os testes por um objeto Python; nenhum produto, builder ou script do fork foi executado e o smoke real não foi relançado.
- Somente fixtures HTTP stdlib em 127.0.0.1 foram iniciadas e encerradas; conexões fora da origem temporária foram bloqueadas antes da abertura.
- O cleanup normal dos contraexemplos HTTP usa um stub que atinge uma única vez o objeto criado. O teste de timeout usa stop_owned_process real com taskkill substituído por TimeoutExpired.
- Senha, Authorization, cookie e código de pareamento são marcadores sintéticos; corpos, cabeçalhos e tokens não são incluídos no relatório.
- Logs privados e perfis do baseline não foram lidos. Não houve acesso aos originais, source, native, recovered, builders ou ao arquivador corrigido.
