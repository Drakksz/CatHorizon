param(
    [ValidateSet('Debug', 'Release')][string]$Configuration = 'Release',
    [switch]$SkipTests,
    [string]$OutputDirectory
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root 'native\desktop'
$cargo = Join-Path $env:USERPROFILE '.cargo\bin\cargo.exe'
if (-not (Test-Path $cargo)) { throw 'Rust Cargo was not found in USERPROFILE\.cargo\bin' }
$vs = 'C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\Common7\Tools\VsDevCmd.bat'
if (-not (Get-Command cl.exe -ErrorAction SilentlyContinue) -or -not (Get-Command rc.exe -ErrorAction SilentlyContinue)) {
    if (-not (Test-Path $vs)) { throw 'MSVC BuildTools were not found; open a VS x64 developer shell' }
    $environment = & $env:ComSpec /d /c "call `"$vs`" -no_logo -arch=x64 -host_arch=x64 >nul && set"
    if ($LASTEXITCODE -ne 0) { throw 'VsDevCmd failed' }
    foreach ($line in $environment) {
        if ($line -match '^([^=]+)=(.*)$') { [Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process') }
    }
}
Push-Location $project
try {
    & $cargo fmt --check
    if ($LASTEXITCODE -ne 0) { throw 'Rust formatting check failed' }
    if (-not $SkipTests) {
        $node = Get-Command node.exe -ErrorAction Stop
        & $node.Source --test tests\bridge.cjs
        if ($LASTEXITCODE -ne 0) { throw 'Native bridge protocol tests failed' }
        & $cargo test --locked
        if ($LASTEXITCODE -ne 0) { throw 'Native desktop tests failed' }
    }
    $buildArgs = @('build', '--locked')
    $profile = 'debug'
    if ($Configuration -eq 'Release') { $buildArgs += '--release'; $profile = 'release' }
    & $cargo @buildArgs
    if ($LASTEXITCODE -ne 0) { throw 'Native desktop build failed' }
    $targetRoot = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { Join-Path $project 'target' }
    $binary = Join-Path $targetRoot "$profile\CatHorizon.exe"
    # Windows GUI subsystem applications require an explicit wait and captured pipes.
    $smoke = New-Object System.Diagnostics.Process
    $smoke.StartInfo.FileName = $binary
    $smoke.StartInfo.Arguments = '--self-test'
    $smoke.StartInfo.UseShellExecute = $false
    $smoke.StartInfo.RedirectStandardOutput = $true
    $smoke.StartInfo.RedirectStandardError = $true
    try {
        if (-not $smoke.Start()) { throw 'Could not start native desktop self-test' }
        if (-not $smoke.WaitForExit(10000)) { $smoke.Kill(); throw 'Native desktop self-test timed out' }
        $selfTestOutput = $smoke.StandardOutput.ReadToEnd()
        $selfTestError = $smoke.StandardError.ReadToEnd()
        if ($smoke.ExitCode -ne 0) { throw "Native desktop self-test failed: $selfTestError" }
        $selfTest = $selfTestOutput | ConvertFrom-Json
        if (-not $selfTest.ok -or $selfTest.engine_started -or $selfTest.profile_modified) { throw 'Invalid native desktop self-test result' }
        Write-Output $selfTestOutput.Trim()
    } finally { $smoke.Dispose() }
    $output = if ($OutputDirectory) { [IO.Path]::GetFullPath($OutputDirectory) } else { Join-Path $root 'dist\native' }
    New-Item -ItemType Directory -Force $output | Out-Null
    Copy-Item -LiteralPath $binary -Destination (Join-Path $output 'CatHorizon.exe') -Force
    Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $output 'CatHorizon.exe') | Select-Object Path, Hash
} finally { Pop-Location }
