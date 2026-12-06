[CmdletBinding()]
param(
    [string] $PayloadPath = $env:CATHORIZON_INSTALLER_PAYLOAD,
    [string] $OutputPath,
    [switch] $DebugBuild
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$crate = Join-Path $projectRoot 'native\installer'
if (-not $PayloadPath) {
    throw 'Payload real ausente. Use -PayloadPath dist/package (diretório) ou ZIP com package-manifest.json na raiz. Nenhum setup será produzido.'
}
$payload = Get-Item -LiteralPath $PayloadPath -ErrorAction Stop
if (($payload.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Payload não pode ser link/junction.' }
if ($payload.PSIsContainer -and -not (Test-Path -LiteralPath (Join-Path $payload.FullName 'package-manifest.json') -PathType Leaf)) {
    throw 'Diretório de payload não contém package-manifest.json na raiz.'
}
if (-not $OutputPath) { $OutputPath = Join-Path $projectRoot 'dist\CatHorizon-Setup.exe' }
$outputAbsolute = [IO.Path]::GetFullPath($OutputPath)
if ($outputAbsolute.Equals($payload.FullName, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'A saída do setup não pode sobrescrever o payload de entrada.'
}
$payloadPrefix = $payload.FullName.TrimEnd('\') + '\'
if ($payload.PSIsContainer -and $outputAbsolute.StartsWith($payloadPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'O próprio setup não pode ser gravado dentro do payload.'
}
$cargo = (Get-Command cargo -ErrorAction Stop).Source
$vs = 'C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\Common7\Tools\VsDevCmd.bat'
if (-not (Get-Command cl.exe -ErrorAction SilentlyContinue) -or -not (Get-Command link.exe -ErrorAction SilentlyContinue) -or -not (Get-Command rc.exe -ErrorAction SilentlyContinue)) {
    if (-not (Test-Path -LiteralPath $vs -PathType Leaf)) {
        throw 'MSVC x64 BuildTools/Windows SDK ausente. Abra uma sessão Developer PowerShell x64 com rc.exe disponível.'
    }
    $environment = & $env:ComSpec /d /c "call `"$vs`" -no_logo -arch=x64 -host_arch=x64 >nul && set"
    if ($LASTEXITCODE -ne 0) { throw 'VsDevCmd falhou ao importar o ambiente MSVC x64.' }
    foreach ($line in $environment) {
        if ($line -match '^([^=]+)=(.*)$') { [Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process') }
    }
}
if (-not (Get-Command rc.exe -ErrorAction SilentlyContinue)) { throw 'Windows SDK rc.exe não foi encontrado após importar MSVC.' }
$previous = $env:CATHORIZON_INSTALLER_PAYLOAD
Push-Location -LiteralPath $crate
try {
    $env:CATHORIZON_INSTALLER_PAYLOAD = $payload.FullName
    $arguments = @('build', '--manifest-path', (Join-Path $crate 'Cargo.toml'), '--bin', 'CatHorizon-Setup')
    if (Test-Path -LiteralPath (Join-Path $crate 'Cargo.lock')) { $arguments += '--locked' }
    if (-not $DebugBuild) { $arguments += '--release' }
    & $cargo @arguments
    if ($LASTEXITCODE -ne 0) { throw 'Build do instalador falhou. O destino de distribuição não foi atualizado.' }
    $profile = if ($DebugBuild) { 'debug' } else { 'release' }
    $targetRoot = if ($env:CARGO_TARGET_DIR) {
        if ([IO.Path]::IsPathRooted($env:CARGO_TARGET_DIR)) { $env:CARGO_TARGET_DIR } else { Join-Path $crate $env:CARGO_TARGET_DIR }
    } else { Join-Path $crate 'target' }
    $source = Join-Path $targetRoot "$profile\CatHorizon-Setup.exe"
    if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw "Artefato compilado ausente: $source" }
    $parent = Split-Path -Parent $outputAbsolute
    $null = New-Item -ItemType Directory -Path $parent -Force
    Copy-Item -LiteralPath $source -Destination $outputAbsolute -Force
    $result = Get-Item -LiteralPath $outputAbsolute
    [pscustomobject]@{ path = $result.FullName; size = $result.Length; sha256 = (Get-FileHash -LiteralPath $outputAbsolute -Algorithm SHA256).Hash.ToLowerInvariant(); payload = $payload.FullName; executed = $false } | ConvertTo-Json
} finally {
    Pop-Location
    if ($null -eq $previous) { Remove-Item Env:CATHORIZON_INSTALLER_PAYLOAD -ErrorAction SilentlyContinue }
    else { $env:CATHORIZON_INSTALLER_PAYLOAD = $previous }
}
