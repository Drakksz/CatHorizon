# Revisão final da entrega

5 contraexemplos novos; 0 falhas; 0 erros. Scripts preservados durante os testes: sim.

## Falhas reproduzidas

## Origem e alcance

Snapshot dos fontes públicos do fork e dos fontes próprios CatHorizon; não é fonte exata V5 confirmada.

verify_release retorna runtime_parity_verified=False; build_release grava runtimeParityVerified=False. O coordenador vincula SourceBuildReport ao hash do engine fornecido e exige sucesso do verificador antes de integrityVerified=True.

Os contraexemplos mostram limites da aprovação por hashes e manifestos, sem demonstrar ocorrência dessas omissões na entrega real ainda em compilação.

## Reprodução

```powershell
python -B -I tools/test_verify_release.py --report-json analysis/final-review.json --report-md analysis/final-review.md
```

## Hashes revisados

- `tools/verify_release.py`: `b75bf2f063d1c53bb987a64f297b366d234b2ccf85d0fdb0efa1c601779cdc63`.
- `tools/build_release.ps1`: `2737e4431b7a263e37a1e6f173dfd9ba4402ae22d0def23dc87600fe7860be75`.

## Limitações

- Somente três contraexemplos novos foram executados, sem repetir a suíte sintética anterior de quatro contratos.
- Todas as entradas e saídas dos testes são temporárias. O carrier sintético contém o payload exato e não é um executável; nenhum programa de produto foi iniciado.
- Nenhum builder, packager, arquivo original, serviço, provedor, modelo ou rede externa foi executado ou alterado.
- A validação da entrega real e de seus componentes permanece fora desta execução: o build está em andamento e o sinal do ZIP final ainda não foi recebido. Não houve polling de arquivos.
- A leitura de build_release.ps1 foi estática; não houve execução do coordenador ou edição dos scripts revisados.
