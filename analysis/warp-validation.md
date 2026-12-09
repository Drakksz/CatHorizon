# Auto WARP — regressão offline do fluxo automático

Resultado: **61 passaram; 0 falharam**. Tempo: 2050 ms.

Nenhum WARP, MSI, engine ou HTTP externo foi executado. Perfil real e registro não foram alterados.

Fonte SHA-256: `8e02a2c97c08efaf788d3f43e108a6df85a3870c95cd218cafcebd5dd071a93a`.

Os algoritmos de detecção, reutilização, MSI, registro, modo/porta e orquestração são carregados por FunctionDefinitionAst. Dependências externas são mocks em temporários. A verificação Authenticode real usa somente arquivo temporário sem assinatura. O switch final, downloader HTTP e runner de processos de produção não são carregados.

## Casos

- `uri-official`: passou.
- `uri-cloudflare`: passou.
- `uri-443`: passou.
- `uri-http-rejected`: passou.
- `uri-foreign-rejected`: passou.
- `uri-suffix-rejected`: passou.
- `uri-prefix-rejected`: passou.
- `uri-credentials-rejected`: passou.
- `uri-port-rejected`: passou.
- `authenticode-real-unsigned-rejected`: passou.
- `settings-Mode: WarpProxy on port 40000`: passou.
- `settings-Service mode: WarpProxy on port 40000`: passou.
- `settings-(user set)	Mode: WarpProxy on port 40000-`: passou.
- `settings-(user set)	Mode: WarpProxy on port 40001-`: passou.
- `settings-Mode: Proxy-Proxy port: 40000`: passou.
- `settings-Mode: Warp`: passou.
- `settings-Mode: WarpProxy on port 400000`: passou.
- `settings-Mode: WarpProxy on port 40001`: passou.
- `local-proxy-unconfigured-does-nothing`: passou.
- `local-proxy-reuses-healthy-instance`: passou.
- `local-proxy-starts-independently-of-warp`: passou.
- `local-proxy-rejects-foreign-health-url`: passou.
- `local-proxy-missing-launcher-reports-failure`: passou.
- `startup-reconnects-and-launches-signed-gui-without-msi`: passou.
- `startup-reuses-existing-gui`: passou.
- `startup-skips-Autostart`: passou.
- `startup-skips-Egress`: passou.
- `startup-skips-Network`: passou.
- `startup-absent-does-not-download-or-install`: passou.
- `startup-rejects-unsigned-gui`: passou.
- `startup-reports-gui-exit-as-failure`: passou.
- `auto-existing-signed-no-download-no-msi-no-new-registration`: passou.
- `auto-absent-download-signed-msi-and-connect`: passou.
- `off-no-external-operation`: passou.
- `install-only-reuse-without-connect`: passou.
- `connect-only-does-not-download`: passou.
- `stopped-existing-service-runas-without-reinstall`: passou.
- `proxy-policy-not-applied-blocks-done`: passou.
- `already-connected-proxy-compatible-no-reconfigure`: passou.
- `installed-version-user-set-prefix-reused-without-reconfigure`: passou.
- `missing-registration-create-once-then-confirm`: passou.
- `registration-unknown-error-preserves-external-registration`: passou.
- `existing-invalid-signature-warp-cli.exe`: passou.
- `existing-invalid-signature-warp-svc.exe`: passou.
- `foreign-service-path-no-overwrite`: passou.
- `download-failure-no-msi-no-connect`: passou.
- `downloaded-msi-signature-rejection-before-runas`: passou.
- `msi-error-no-connect-or-success`: passou.
- `msi-1638-requires-installed-signed-binaries`: passou.
- `msi-1638-without-binaries-is-error`: passou.
- `msi-3010-reports-reboot-without-connect`: passou.
- `exit-error---version`: passou.
- `exit-error-mode proxy`: passou.
- `exit-error-proxy port 40000`: passou.
- `exit-error-connect`: passou.
- `exit-error-status`: passou.
- `disconnected-no-success-after-30-immediate-replies`: passou.
- `connected-with-nonproxy-port-blocks-success`: passou.
- `mode-proxy-masque-fallback-succeeds`: passou.
- `mode-proxy-masque-fallback-protocol-failure-blocks`: passou.
- `mode-proxy-masque-fallback-retry-still-fails`: passou.

## Limites

Reutilização instalada, registro preservado, criação somente na ausência, /passive com RunAs, erros 1603/1638/3010, status e probe são testados com dependências simuladas. Não demonstram download, assinatura Cloudflare real, UAC/MSI ou conexão real. As 30 verificações de erro não esperam segundos reais.

O main registrou transporte real separado em analysis/warp-real-validation.json. Nenhuma reconexão foi feita por esta suíte. MSI real continua não testado. Detalhes em warp-validation.json.
