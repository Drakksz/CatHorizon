[CmdletBinding()]
param(
    [string]$EngineCli,
    [string]$NativeDesktop,
    [string]$BunPath,
    [string]$EngineDependencies,
    [string]$WhisperDirectory,
    [string]$SourceBuildReport,
    [string]$SourceBuildInputs,
    [string]$InstallerPath,
    [string]$InstallerSha256,
    [string]$Version = '0.10.2',
    [string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$powershell = Join-Path $PSHOME 'powershell.exe'
if (-not (Test-Path -LiteralPath $powershell)) { $powershell = (Get-Command pwsh -ErrorAction Stop).Source }
$python = (Get-Command python -ErrorAction Stop).Source
if (-not $EngineDependencies) { $EngineDependencies = Join-Path $projectRoot 'recovered\vault\deps' }
if (-not $WhisperDirectory -and -not (Test-Path -LiteralPath (Join-Path $EngineDependencies 'whisper') -PathType Container)) {
    $WhisperDirectory = Join-Path (Split-Path -Parent $projectRoot) 'GambiarraInfinite\deps\whisper'
}
foreach ($requiredDirectory in @($EngineDependencies, $WhisperDirectory) | Where-Object { $_ }) {
    if (-not (Test-Path -LiteralPath $requiredDirectory -PathType Container)) {
        throw "Dependências necessárias ausentes: $requiredDirectory"
    }
}
if (-not $OutputDirectory) {
    $runID = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0, 6)
    $OutputDirectory = Join-Path $projectRoot "dist\release-$runID"
}
$OutputDirectory = [IO.Path]::GetFullPath($OutputDirectory)
if (Test-Path -LiteralPath $OutputDirectory) { throw "A saída já existe: $OutputDirectory" }
$null = New-Item -ItemType Directory -Path $OutputDirectory
$sourceEvidence = $null

# Cada build roda em processo próprio. Diretórios XDG e variáveis de compilação
# não substituem o perfil da sessão que invocou este script.
if (-not $EngineCli) {
    $sourceArguments = @('-NoProfile', '-File', (Join-Path $PSScriptRoot 'build_source.ps1'), '-Target', 'Cli', '-Version', $Version)
    if ($BunPath) { $sourceArguments += @('-BunPath', $BunPath) }
    $sourceOutput = & $powershell @sourceArguments
    if ($LASTEXITCODE -ne 0) { throw 'O build dos fontes falhou; consulte o resultado e o log em source\.cathorizon-build.' }
    $sourceResult = ($sourceOutput | Out-String) | ConvertFrom-Json
    if (-not $sourceResult.success) { throw 'O build dos fontes não confirmou sucesso.' }
    $candidate = @($sourceResult.artifacts | Where-Object { [IO.Path]::GetFileName($_.path) -eq 'opencode.exe' })
    if ($candidate.Count -ne 1) { throw 'O relatório deve identificar exatamente um motor opencode.exe.' }
    $EngineCli = $candidate[0].path
    $sourceEvidence = $sourceResult
}
if ($SourceBuildReport) {
    $SourceBuildReport = [IO.Path]::GetFullPath($SourceBuildReport)
    $sourceEvidence = Get-Content -LiteralPath $SourceBuildReport -Raw -Encoding UTF8 | ConvertFrom-Json
    if (-not $sourceEvidence.success) { throw 'O relatório de compilação fornecido não confirma sucesso.' }
    $engineDigest = (Get-FileHash -LiteralPath $EngineCli -Algorithm SHA256).Hash
    $matchingArtifacts = @($sourceEvidence.artifacts | Where-Object { $_.sha256 -and $_.sha256 -eq $engineDigest })
    if ($matchingArtifacts.Count -eq 0) { throw 'O hash do motor não aparece entre os artefatos do relatório de compilação.' }
}
$sourceBuildInputEvidence = $null
if ([version]$Version -ge [version]'0.3.0') {
    if (-not $SourceBuildInputs) {
        $cliPackageRoot = Split-Path -Parent (Split-Path -Parent ([IO.Path]::GetFullPath($EngineCli)))
        $SourceBuildInputs = Join-Path $cliPackageRoot 'cathorizon-source-inputs.json'
    }
    $SourceBuildInputs = [IO.Path]::GetFullPath($SourceBuildInputs)
    $inputVerification = & $python -B (Join-Path $PSScriptRoot 'verify_release.py') `
        --source-build-inputs $SourceBuildInputs --engine $EngineCli `
        --source-root (Join-Path $projectRoot 'source') --expected-version $Version
    if ($LASTEXITCODE -ne 0) { throw 'Motor, fontes ou assets divergem do manifesto de compilação; release interrompida.' }
    $sourceBuildInputEvidence = ($inputVerification | Out-String) | ConvertFrom-Json
    if (-not $sourceBuildInputEvidence.success) { throw 'Manifesto de inputs compilados não confirmou sucesso.' }
    $selectedInputRelative = "analysis/release-$Version-engine-inputs.json"
    if ($sourceBuildInputEvidence.path -ne $selectedInputRelative) { throw 'O manifesto validado não declara o caminho da versão selecionada.' }
    $selectedInputPath = Join-Path $projectRoot $selectedInputRelative
    $inputBytes = [IO.File]::ReadAllBytes($SourceBuildInputs)
    if (Test-Path -LiteralPath $selectedInputPath) {
        $existingDigest = (Get-FileHash -LiteralPath $selectedInputPath -Algorithm SHA256).Hash
        if ($existingDigest -ne $sourceBuildInputEvidence.sha256) {
            throw "Manifesto de outro build já existe em $selectedInputRelative; preserve-o antes de selecionar outro candidato."
        }
    } else {
        $inputStream = [IO.File]::Open($selectedInputPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
        try { $inputStream.Write($inputBytes, 0, $inputBytes.Length) } finally { $inputStream.Dispose() }
    }
    if ((Get-FileHash -LiteralPath $selectedInputPath -Algorithm SHA256).Hash -ne $sourceBuildInputEvidence.sha256) {
        throw 'A cópia do manifesto de compilação diverge dos bytes validados.'
    }
}
if (-not $NativeDesktop) {
    & $powershell -NoProfile -File (Join-Path $PSScriptRoot 'build_native_desktop.ps1') -Configuration Release
    if ($LASTEXITCODE -ne 0) { throw 'O build do host desktop falhou.' }
    $NativeDesktop = Join-Path $projectRoot 'dist\native\CatHorizon.exe'
}

$payloadDirectory = Join-Path $OutputDirectory 'package'
$payloadZip = Join-Path $OutputDirectory 'CatHorizon-Payload.zip'
$packageArguments = @(
    '-B', (Join-Path $PSScriptRoot 'package_release.py'),
    '--native', $NativeDesktop, '--engine-cli', $EngineCli,
    '--stage', $payloadDirectory, '--output', $payloadZip, '--version', $Version,
    '--notices', (Join-Path $projectRoot 'notices')
)
if ($EngineDependencies) { $packageArguments += @('--engine-deps', $EngineDependencies) }
if ($WhisperDirectory) { $packageArguments += @('--whisper', $WhisperDirectory) }
$packageOutput = & $python @packageArguments
if ($LASTEXITCODE -ne 0) { throw 'O empacotamento falhou; o instalador não será compilado.' }
$packageResult = ($packageOutput | Out-String) | ConvertFrom-Json

$setup = Join-Path $OutputDirectory 'CatHorizon-Setup.exe'
if ($InstallerPath) {
    # Permite promover exatamente o binário que passou no smoke da WebView.
    # A verificação final também exige os bytes exatos deste novo payload nele.
    if ($InstallerSha256 -notmatch '^[0-9a-fA-F]{64}$') { throw 'Informe o SHA-256 do instalador já validado.' }
    $InstallerPath = [IO.Path]::GetFullPath($InstallerPath)
    $installerDigest = (Get-FileHash -LiteralPath $InstallerPath -Algorithm SHA256).Hash
    if ($installerDigest -ne $InstallerSha256) { throw 'O instalador fornecido diverge do hash validado.' }
    Copy-Item -LiteralPath $InstallerPath -Destination $setup
    if ((Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash -ne $InstallerSha256) { throw 'A cópia do instalador diverge do hash validado.' }
} else {
    if ($InstallerSha256) { throw 'InstallerSha256 exige InstallerPath.' }
    & $powershell -NoProfile -File (Join-Path $PSScriptRoot 'build_installer.ps1') -PayloadPath $payloadZip -OutputPath $setup
    if ($LASTEXITCODE -ne 0) { throw 'O build do instalador falhou. O payload separado foi preservado para diagnóstico.' }
}

$sources = Join-Path $OutputDirectory 'CatHorizon-Source.zip'
& $python -B (Join-Path $PSScriptRoot 'make_source_archive.py') --output $sources
if ($LASTEXITCODE -ne 0) { throw 'A criação do arquivo de fontes falhou.' }

$artifacts = @($payloadZip, $setup, $sources) | ForEach-Object {
    $item = Get-Item -LiteralPath $_ -ErrorAction Stop
    [ordered]@{
        path = $item.FullName
        size = $item.Length
        sha256 = (Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    }
}
$result = [ordered]@{
    name = 'CatHorizon'
    version = $Version
    payload = $packageResult
    engine = [IO.Path]::GetFullPath($EngineCli)
    desktop = [IO.Path]::GetFullPath($NativeDesktop)
    sourceBuildEvidence = $sourceEvidence
    sourceBuildReport = $SourceBuildReport
    sourceBuildInputs = $sourceBuildInputEvidence
    validatedInstallerInput = $InstallerPath
    validatedInstallerSha256 = $InstallerSha256
    artifacts = @($artifacts)
    runtimeParityVerified = $false
    networkComponentsInstalledDuringBuild = $false
}
# The caller can use the full local paths returned on stdout. The downloadable
# manifest contains only distribution names, build facts and verified identities.
function Write-DistributionManifest {
    $build = $null
    if ($sourceEvidence) {
        $build = $sourceEvidence | Select-Object source, baseCommit, buildRevision, variant, target, version, bun, started, finished, success, exitCode, testsRun, productStarted, dependenciesInstalled
        $buildArtifacts = @($sourceEvidence.artifacts | ForEach-Object {
            [ordered]@{ path = [IO.Path]::GetFileName($_.path); bytes = $_.bytes; sha256 = $_.sha256 }
        })
        $build | Add-Member -NotePropertyName artifacts -NotePropertyValue $buildArtifacts
    }
    $manifest = [ordered]@{
        name = $result.name
        version = $result.version
        payload = $packageResult | Select-Object status, artifact_type, file_count, sha256, parity_verified, @{Name='archive'; Expression={ [IO.Path]::GetFileName($_.archive) }}
        sourceBuildEvidence = $build
        sourceBuildInputs = $sourceBuildInputEvidence
        validatedInstallerSha256 = $InstallerSha256
        artifacts = @($artifacts | ForEach-Object {
            [ordered]@{ path = [IO.Path]::GetFileName($_.path); size = $_.size; sha256 = $_.sha256 }
        })
        runtimeParityVerified = $result.runtimeParityVerified
        networkComponentsInstalledDuringBuild = $result.networkComponentsInstalledDuringBuild
        integrityVerified = ($result.integrityVerified -eq $true)
    }
    if ($manifest.integrityVerified) { $manifest['integrityReport'] = 'integrity-verification.json' }
    $json = $manifest | ConvertTo-Json -Depth 8
    [IO.File]::WriteAllText((Join-Path $OutputDirectory 'release.json'), $json + "`n", [Text.UTF8Encoding]::new($false))
}
Write-DistributionManifest
$artifacts | ForEach-Object { $_.sha256 + '  ' + [IO.Path]::GetFileName($_.path) } |
    Set-Content -LiteralPath (Join-Path $OutputDirectory 'SHA256SUMS') -Encoding ASCII
$verificationReport = Join-Path $OutputDirectory 'integrity-verification.json'
$verificationOutput = & $python -B (Join-Path $PSScriptRoot 'verify_release.py') $OutputDirectory --report $verificationReport
if ($LASTEXITCODE -ne 0) { throw 'A verificação dos artefatos finais falhou; a entrega não foi aprovada.' }
$verification = ($verificationOutput | Out-String) | ConvertFrom-Json
if (-not $verification.success) { throw 'A verificação não confirmou a integridade dos artefatos.' }
foreach ($document in @('USO.md', 'ENTREGA.md')) {
    $documentPath = Join-Path $projectRoot $document
    if (Test-Path -LiteralPath $documentPath -PathType Leaf) {
        Copy-Item -LiteralPath $documentPath -Destination (Join-Path $OutputDirectory $document)
    }
}
$result['integrityVerified'] = $true
$result['integrityReport'] = $verificationReport
Write-DistributionManifest
$result | ConvertTo-Json -Depth 8
