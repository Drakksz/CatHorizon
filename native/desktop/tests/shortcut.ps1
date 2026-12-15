# Run with powershell -NoProfile -NonInteractive -File native/desktop/tests/shortcut.ps1.
# Exercise the actual launcher's early return, without launching programs or reading settings.
$ErrorActionPreference = 'Stop'
$launcher = Join-Path $PSScriptRoot '..\..\installer\src\windows\launch.ps1'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\installer\src'))
$fakeLocal = 'C:\fixture shortcut\' + [Guid]::NewGuid().ToString('N')
$cases = @(
    @{cli=$false; result=0; trace='probe,dispose'; outcome='restored'},
    @{cli=$false; result=3; trace='probe,dispose,config'; outcome='cold'},
    @{cli=$false; result=1; trace='probe,dispose'; outcome='error'},
    @{cli=$true; result=0; trace='config'; outcome='cold'}
)

function Start-Process {
    param($FilePath, $ArgumentList, $WorkingDirectory, [switch] $Wait, [switch] $PassThru)
    if ($FilePath -ne (Join-Path $root 'CatHorizon.exe') -or $WorkingDirectory -ne $root -or
        $ArgumentList -cne '--activate-existing' -or -not $Wait -or -not $PassThru) {
        throw 'Unexpected shortcut invocation'
    }
    $trace.Add('probe')
    $mock = [pscustomobject]@{ ExitCode=$case.result; Trace=$trace }
    $mock | Add-Member ScriptMethod Dispose { $this.Trace.Add('dispose') }
    return $mock
}
function Get-Content {
    # Stop at the first configuration access. No network or Tor code can run.
    $trace.Add('config')
    throw 'fixture boundary'
}
function Add-Type { throw 'fixture dialog' }

$prior = @{}
foreach ($key in @('LOCALAPPDATA','XDG_CONFIG_HOME','XDG_DATA_HOME','XDG_CACHE_HOME','XDG_STATE_HOME','OPENCODE_CONFIG_DIR')) {
    $prior[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
}
try {
    $env:LOCALAPPDATA = $fakeLocal
    foreach ($case in $cases) {
        $trace = [Collections.Generic.List[string]]::new()
        $outcome = 'unexpected'
        try {
            & $launcher -Cli:($case.cli)
            if ($LASTEXITCODE -eq 0) { $outcome = 'restored' }
        } catch {
            if ($_.Exception.Message -ne 'fixture dialog') { throw }
            $outcome = if ($trace.Contains('config')) { 'cold' } else { 'error' }
        }
        if ($case.cli -and $LASTEXITCODE -eq 1) { $outcome = 'cold' }
        if (($trace -join ',') -cne $case.trace -or $outcome -cne $case.outcome) {
            throw "Unexpected shortcut branch: $outcome, trace $($trace -join ',')"
        }
    }
} finally {
    foreach ($key in $prior.Keys) { [Environment]::SetEnvironmentVariable($key, $prior[$key], 'Process') }
}
Write-Output "PASS: $($cases.Count) shortcut branches (mock host, stopped before settings and network)."
