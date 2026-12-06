[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$CliPath,
    [ValidateSet('Version', 'Help', 'Serve')]
    [string]$Mode = 'Version'
)

# Run in a separate PowerShell process. This changes only that process's environment.
$ErrorActionPreference = 'Stop'
$CliPath = (Resolve-Path -LiteralPath $CliPath).Path
$leasePassword = $env:OPENCODE_PASSWORD
$sourceRoot = Split-Path -Parent $PSScriptRoot
$smokeRoot = Join-Path $sourceRoot ('.cathorizon-build\smoke-v5-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $smokeRoot | Out-Null
foreach ($item in @(Get-ChildItem Env:)) {
    if ($item.Name -notmatch '^(?i:SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|NUMBER_OF_PROCESSORS|PROCESSOR_ARCHITECTURE|SYSTEMDRIVE)$') {
        Remove-Item ('Env:' + $item.Name) -ErrorAction SilentlyContinue
    }
}
foreach ($name in @('XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME', 'XDG_STATE_HOME', 'OPENCODE_CONFIG_DIR', 'OPENCODE_TEST_HOME', 'TEMP', 'TMP', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA')) {
    $directory = Join-Path $smokeRoot $name.ToLowerInvariant()
    New-Item -ItemType Directory -Path $directory | Out-Null
    Set-Item ('Env:' + $name) $directory
}
$env:PATH = Join-Path $env:SystemRoot 'System32'
$env:OPENCODE_DB = Join-Path $smokeRoot 'smoke.sqlite'
$env:OPENCODE_DISABLE_MODELS_FETCH = '1'
$env:OPENCODE_DISABLE_AUTOUPDATE = '1'
$env:OPENCODE_CONFIG_PROJECT_DISABLE = '1'
$env:OPENCODE_DISABLE_CLAUDE_CODE = '1'
$env:OPENCODE_DISABLE_FILEWATCHER = '1'
$env:OPENCODE_DISABLE_FFF = '1'
$env:LARPCODE_AUTO_ROTATE = '0'
$env:LARPCODE_WARP_ROTATE = '0'
$env:LARPCODE_FREE_FALLBACK = '0'
$env:LARPCODE_FORCE_TOR = '0'
$env:LARPCODE_CURL_IMPERSONATE = 'none'
$env:LARPCODE_REQUIRE_PROXY = '0'
$env:LARPCODE_RICH_PRESENCE = '0'
$env:GAMBIARRA_GATEWAY_ENABLED = '0'
$env:GAMBIARRA_WHISPER_DIR = Join-Path $smokeRoot 'no-whisper'
$env:OPENCODE_CONFIG_CONTENT = '{"plugins":["-larpcode.spoof.user-agent","-gambiarra.provider.beaverai","-larpcode.provider.puter","-opencode.provider.ollama","-opencode.provider.lmstudio","-opencode.provider.vllm"]}'
$env:NO_PROXY = '127.0.0.1,localhost,::1'
$env:DO_NOT_TRACK = '1'
$env:CI = '1'

Push-Location $smokeRoot
try {
    if ($Mode -eq 'Serve') {
        # Keep the CLI away from installed helper executables. The app's ordinary
        # feature defaults remain intact; only this disposable smoke copy is isolated.
        $bin = Join-Path $smokeRoot 'bin'
        New-Item -ItemType Directory -Path $bin | Out-Null
        $isolatedCli = Join-Path $bin 'cathorizon.exe'
        Copy-Item -LiteralPath $CliPath -Destination $isolatedCli
        if (-not $leasePassword) {
            $random = New-Object byte[] 32
            $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
            try { $generator.GetBytes($random) }
            finally { $generator.Dispose() }
            $leasePassword = [Convert]::ToBase64String($random)
        }
        $env:OPENCODE_PASSWORD = $leasePassword
        Write-Host ('Smoke data: ' + $smokeRoot)
        Write-Host 'HTTP Basic user: opencode. Password is held only in OPENCODE_PASSWORD.'
        & $isolatedCli serve --hostname 127.0.0.1 --port 0
    } elseif ($Mode -eq 'Help') {
        & $CliPath --help
    } else {
        & $CliPath --version
    }
    $status = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $status
