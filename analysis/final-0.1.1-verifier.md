# Revisão final da entrega

6 contraexemplos novos; 0 falhas; 0 erros. Scripts preservados durante os testes: sim.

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

- `tools/verify_release.py`: `92c60231d8cfbc493fca813320dc07f46a34121c662092b13fe94b961f88dc5c`.
- `tools/build_release.ps1`: `486afd779d5370f1c731b3b7bb23482f7ea2278b672076cf838603326da46ba0`.

## Limitações

- Somente três contraexemplos novos foram executados, sem repetir a suíte sintética anterior de quatro contratos.
- Todas as entradas e saídas dos testes são temporárias. O carrier sintético contém o payload exato e não é um executável; nenhum programa de produto foi iniciado.
- Nenhum builder, packager, arquivo original, serviço, provedor, modelo ou rede externa foi executado ou alterado.
- A validação da entrega real e de seus componentes permanece fora desta execução: o build está em andamento e o sinal do ZIP final ainda não foi recebido. Não houve polling de arquivos.
- A leitura de build_release.ps1 foi estática; não houve execução do coordenador ou edição dos scripts revisados.
