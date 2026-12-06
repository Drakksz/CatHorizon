# Revisão final da entrega

3 contraexemplos novos; 3 falhas; 0 erros. Scripts preservados durante os testes: sim.

Este é o registro da revisão inicial. As três falhas do verificador foram
corrigidas posteriormente, com cinco regressões aprovadas em
`release-final-validation.json`; esse resultado não altera os bytes dos
artefatos compilados que foram conferidos abaixo.

## Falhas reproduzidas

### FIN-001 — P2: O manifesto interno do engine não é validado.

`tools/verify_release.py`, linhas 63, 66, 67, 69, 115.

engine/manifest.json declarava SHA-256 de zeros para opencode-cli.exe. O manifesto externo e os hashes da entrega foram atualizados corretamente; verify retornou success=True e inventory_verified=True.

Verificação: `test_manifesto_interno_engine_divergente_nao_aprova`.

### FIN-002 — P2: Um payload sem o executável desktop recebe aprovação final.

`tools/verify_release.py`, linhas 43, 44, 69, 115, 120.

CatHorizon.exe foi removido do ZIP e do manifesto; os hashes e o embedding foram recalculados. verify retornou success=True pois só exige engine/opencode-cli.exe na lista do payload.

Verificação: `test_payload_sem_desktop_nao_aprova`.

### FIN-003 — P2: Um arquivo de fontes sem componentes de reconstrução recebe aprovação final.

`tools/verify_release.py`, linhas 43, 44, 52, 66, 116, 120.

CatHorizon-Source.zip ficou somente com README.md e LICENSE. Código público, desktop, instalador, ferramentas e recursos necessários foram omitidos do ZIP e do manifesto. verify retornou success=True e sources.inventory_verified=True.

Verificação: `test_fontes_sem_codigo_publico_proprio_e_recursos_nao_aprovam`.

## Origem e alcance

Snapshot dos inputs próprios, da base pública e de fontes/JavaScript recuperados com origem por arquivo; frontend TSX e fontes nativos originais não recuperados. Não comprova identidade integral com os fontes V5 nem licença aberta sobre todo material recuperado.

verify_release retorna runtime_parity_verified=False; build_release grava runtimeParityVerified=False. O coordenador vincula SourceBuildReport ao hash do engine fornecido e exige sucesso do verificador antes de integrityVerified=True.

Os contraexemplos mostram limites da aprovação por hashes e manifestos. A conferência posterior da entrega concluída está registrada abaixo.

## Reprodução

```powershell
python -B -I tools/test_verify_release.py --report-json analysis/final-review.json --report-md analysis/final-review.md
```

## Hashes revisados

- `tools/verify_release.py`: `6b4d02c35abc0c8f3e090bd019bc44930c269c6f584545fc27a8d830b654b8f0`.
- `tools/build_release.ps1`: `7f73a2be7b97531632d589ae6cece1c82e561428ad054d2c53e027616652dbef`.

Após os testes, uma atualização externa do coordenador acrescentou cópia de `USO.md` e `ENTREGA.md` depois da verificação. A revisão estática final conferiu o SHA-256 `37926158664733076ce751772165e47b168f2d1387ebcf9570f147aae7b1928a`; encadeamento, vínculo ao hash do engine e flags de paridade permanecem iguais. O coordenador não foi executado nesta revisão.

## Limitações

- Somente três contraexemplos novos foram executados, sem repetir a suíte sintética anterior de quatro contratos.
- Todas as entradas e saídas dos testes são temporárias. O carrier sintético contém o payload exato e não é um executável; nenhum programa de produto foi iniciado.
- Nenhum builder, packager, arquivo original, serviço, provedor, modelo ou rede externa foi executado ou alterado.
- A leitura de build_release.ps1 foi estática; não houve execução do coordenador ou edição dos scripts revisados.

## Entrega real concluída: release-5.0.0

Conferência de inventários: aprovada, sem omissões materiais identificadas. Versão 5.0.0; 37 arquivos de payload e 12253 de fontes.

Os 3004 inputs necessários estão no snapshot. As 2999 comparações de hashes/tamanhos entre manifestos de procedência e inventário não apresentaram divergências. Isso compara rótulos de hash; não recompila nem recalcula os hashes dos conteúdos grandes.

Manifesto interno do engine: 23 registros compatíveis com o externo. Whisper: 16 arquivos compatíveis com o manifesto original já validado. Tor, licença e avisos necessários presentes. Engine e host correspondem aos hashes registrados nos respectivos builds; engine também corresponde ao smoke V5 concluído.

Snapshot dos inputs próprios, da base pública e de fontes/JavaScript recuperados com origem por arquivo; frontend TSX e fontes nativos originais não recuperados. Não comprova identidade integral com os fontes V5 nem licença aberta sobre todo material recuperado.

Todas as flags de paridade conferidas permanecem False. Os três limites sintéticos não foram observados nos inventários desta entrega.

Leitura das tabelas ZIP, manifestos, quatro JSONs de procedência e avisos pequenos; hashes de grandes arquivos e embedding não foram repetidos. Os hashes de artefatos e bytes exatos embutidos são evidência do integrity-verification.json já existente.


```powershell
python -B -I tools/test_verify_release.py --inspect-release-only dist/release-5.0.0 --report-json analysis/final-review.json --report-md analysis/final-review.md
```
