[CmdletBinding()]
param(
    [ValidateSet('Cli', 'Web', 'Desktop')]
    [string]$Target = 'Cli',
    [string]$BunPath,
    [string]$Version = '0.10.3',
    [string]$CliPackage,
    [ValidateSet('V5', 'SourceUi')]
    [string]$Variant = 'V5'
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$sourceRoot = Join-Path $projectRoot 'source'
$cachedBun = Join-Path $env:LOCALAPPDATA 'npm-cache\_npx\9ec17c29a94a501f\node_modules\bun\bin\bun.exe'
if (-not $BunPath) {
    if (Test-Path -LiteralPath $cachedBun) { $BunPath = $cachedBun }
    else { $BunPath = (Get-Command bun -ErrorAction Stop).Source }
}
$bunVersion = (& $BunPath --version | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $bunVersion -ne '1.4.4') {
    throw "This build requires Bun 1.4.4; found '$bunVersion'. Pass -BunPath explicitly."
}
if (-not (Test-Path -LiteralPath (Join-Path $sourceRoot 'node_modules'))) {
    throw 'Install the frozen dependencies with scripts disabled before building.'
}

$runID = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0, 6)
$runRoot = Join-Path $sourceRoot ('.cathorizon-build\' + $runID)
$isolation = Join-Path $runRoot 'environment'
$webRoot = Join-Path $sourceRoot 'packages\app\dist'
if ($Variant -eq 'V5') { $webRoot = Join-Path $sourceRoot 'packages\v5-web\assets' }
$ownership = Join-Path $sourceRoot 'packages\app\.cathorizon-dist-owned'
if ($Variant -eq 'SourceUi' -and (Test-Path -LiteralPath $webRoot) -and -not (Test-Path -LiteralPath $ownership)) {
    throw "Refusing to replace an existing unowned web output: $webRoot"
}
New-Item -ItemType Directory -Path $isolation -Force | Out-Null
if ($Variant -eq 'SourceUi') {
    Set-Content -LiteralPath $ownership -Value 'Output owned by tools/build_source.ps1' -Encoding UTF8
}
if ($Variant -eq 'V5' -and -not (Test-Path -LiteralPath (Join-Path $sourceRoot 'packages\v5-web\provenance.json'))) {
    throw 'V5 web inputs are missing from the source distribution; refusing a public-source fallback.'
}

# Build subprocesses receive isolated application roots and no inherited provider,
# signing, telemetry or publishing credentials. No product runtime is started here.
foreach ($item in @(Get-ChildItem Env:)) {
    if ($item.Name -match '(?i)(API_KEY|TOKEN|SECRET|PASSWORD|SENTRY|^OTEL_|^BUN_COMPILE_RELEASE$|^OPENCODE_MODELS_URL$|^OPENCODE_MODELS_SNAPSHOT$)') {
        Remove-Item ('Env:' + $item.Name) -ErrorAction SilentlyContinue
    }
}
foreach ($name in @('XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME', 'XDG_STATE_HOME', 'OPENCODE_CONFIG_DIR')) {
    $directory = Join-Path $isolation $name.ToLowerInvariant()
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
    Set-Item ('Env:' + $name) $directory
}
$env:OPENCODE_DB = Join-Path $isolation 'build-only.sqlite'
$env:OPENCODE_CHANNEL = 'local'
Remove-Item Env:LARPCODE_CLI_DISTRIBUTION -ErrorAction SilentlyContinue
$env:LARPCODE_DESKTOP_DISTRIBUTION = '1'
$env:OPENCODE_VERSION = $Version
$env:VITE_OPENCODE_VERSION = $Version
$env:VITE_OPENCODE_SERVER_MODE = 'origin'
$env:DO_NOT_TRACK = '1'
$env:CI = '1'
$env:PATH = (Split-Path -Parent $BunPath) + [IO.Path]::PathSeparator + $env:PATH
$log = Join-Path $runRoot 'build.log'
$started = Get-Date
$exitCode = -1
$failure = $null
function Invoke-ProductBuild([string[]]$BuildArguments, [string]$WorkingDirectory) {
    $stdout = Join-Path $runRoot 'stdout.log'
    $stderr = Join-Path $runRoot 'stderr.log'
    $quoted = @($BuildArguments | ForEach-Object { '"' + $_.Replace('"', '\"') + '"' })
    $process = Start-Process -FilePath $BunPath -ArgumentList $quoted -WorkingDirectory $WorkingDirectory `
        -NoNewWindow -Wait -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    @([IO.File]::ReadAllText($stdout), [IO.File]::ReadAllText($stderr)) | Set-Content -LiteralPath $log -Encoding UTF8
    return $process.ExitCode
}
Push-Location $sourceRoot
try {
    if ($Target -eq 'Cli') {
        $cliRoot = Join-Path $runRoot 'cli'
        # The upstream builder includes the complete production web app. Its
        # output directory is unique because upstream clears that directory.
        $webVariant = $(if ($Variant -eq 'V5') { 'v5' } else { 'source' })
        $exitCode = Invoke-ProductBuild @('run', 'packages/cli/script/build.ts', '--single', '--skip-install', "--web-assets=$webVariant", "--outdir=$cliRoot") $sourceRoot
    } elseif ($Target -eq 'Desktop') {
        if ($Variant -eq 'V5') { throw 'V5 desktop host integration must serve the verified CLI web assets; use the native host packager. Electron SourceUi is available explicitly.' }
        if (-not $CliPackage) { throw 'Desktop requires -CliPackage from a successful source build.' }
        $exitCode = Invoke-ProductBuild @('run', 'packages/desktop/script/build-cathorizon.ts', $CliPackage) $sourceRoot
    } else {
        if ($Variant -eq 'V5') {
            $webRoot = Join-Path $runRoot 'web'
            $exitCode = Invoke-ProductBuild @('run', 'packages/cli/script/v5-web-assets.ts', $webRoot) $sourceRoot
        } else {
            $exitCode = Invoke-ProductBuild @('run', 'build') (Join-Path $sourceRoot 'packages\app')
        }
    }
    if ($exitCode -ne 0) { throw "Product build exited with code $exitCode. See $log" }
    if ($Target -eq 'Cli') {
        $binary = Join-Path $cliRoot 'cli-windows-x64\bin\opencode.exe'
        if (-not (Test-Path -LiteralPath $binary)) { throw "Expected source-built Windows CLI: $binary" }
        Copy-Item -LiteralPath $binary -Destination (Join-Path (Split-Path -Parent $binary) 'cathorizon.exe')
    }
} catch {
    $failure = $_.Exception.Message
} finally {
    Pop-Location
    $artifacts = @()
    if ($Target -eq 'Cli' -and (Test-Path -LiteralPath $cliRoot)) {
        $artifacts = @(Get-ChildItem -LiteralPath $cliRoot -Filter '*.exe' -File -Recurse | ForEach-Object {
            @{ path = $_.FullName; bytes = $_.Length; sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash }
        })
    }
    $result = [ordered]@{
        source = 'ArthurSimin/GambiarraInfinite'
        baseCommit = '8a6028339bb8fe66312945ca4d6727fccd39cbc1'
        provenance = 'Public MIT base plus recovered V5 source integration; see sourceProvenance for per-file origins.'
        reconstruction = $(if ($Variant -eq 'V5') { 'V5 stored-source differences with verified reconstructed web assets; not the original binary.' } else { 'V5 engine with the public source UI variant; not frontend V5 parity.' })
        buildRevision = $runID
        variant = $Variant
        sourceProvenance = Join-Path $sourceRoot 'packages\v5-recovery\provenance.json'
        webProvenance = Join-Path $sourceRoot 'packages\v5-web\provenance.json'
        target = $Target
        version = $Version
        bun = $bunVersion
        started = $started.ToString('o')
        finished = (Get-Date).ToString('o')
        success = ($null -eq $failure -and $exitCode -eq 0)
        exitCode = $exitCode
        failure = $failure
        log = $log
        webOutput = $webRoot
        desktopOutput = $(if ($Target -eq 'Desktop') { Join-Path $sourceRoot 'packages\desktop\out' } else { $null })
        artifacts = $artifacts
        testsRun = $false
        productStarted = $false
        dependenciesInstalled = $false
    }
    $result | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $runRoot 'build-result.json') -Encoding UTF8
    $result | ConvertTo-Json -Depth 6
}
if ($failure) {
    if (Test-Path -LiteralPath $log) { Get-Content -LiteralPath $log -Tail 45 }
    throw $failure
}
