param([switch] $Cli)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$configPath = Join-Path $PSScriptRoot 'network.json'
$tor = $null
try {
    $profileRoot = Join-Path $env:LOCALAPPDATA 'CatHorizon'
    $env:XDG_CONFIG_HOME = Join-Path $profileRoot 'config'
    $env:XDG_DATA_HOME = Join-Path $profileRoot 'data'
    $env:XDG_STATE_HOME = Join-Path $profileRoot 'state'
    $env:XDG_CACHE_HOME = Join-Path $profileRoot 'cache'
    $env:OPENCODE_CONFIG_DIR = Join-Path $env:XDG_CONFIG_HOME 'opencode'
    $config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($config.enable_tor_auto) {
        $exe = [IO.Path]::GetFullPath((Join-Path $root $config.tor_relative))
        if (-not $exe.StartsWith($root.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Caminho Tor fora da instalação.' }
        $actual = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
        if ($actual -ne $config.tor_sha256) { throw 'SHA-256 do Tor empacotado diverge. Reinstale o produto.' }
        $torConfig = Join-Path $PSScriptRoot 'torrc'
        foreach ($port in @(9150, 9151)) {
            $probe = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, $port)
            try { $probe.Start() } catch { throw "Porta local Tor $port ocupada. Feche a instância CatHorizon anterior e tente novamente." }
            finally { $probe.Stop() }
        }
        $logs = Join-Path $env:XDG_DATA_HOME 'opencode\tor'
        $null = New-Item -ItemType Directory -Path $logs -Force
        $nonce = [Guid]::NewGuid().ToString('N')
        $stdout = Join-Path $logs ($nonce + '.log')
        $stderr = Join-Path $logs ($nonce + '.err')
        # A configuração e o DataDirectory pertencem somente a esta instalação.
        $tor = Start-Process -FilePath $exe -ArgumentList ('-f "' + $torConfig + '"') -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
        $ready = $false
        for ($attempt = 0; $attempt -lt 60; $attempt++) {
            $tor.Refresh()
            if ($tor.HasExited) { throw "Tor empacotado não iniciou. Consulte $stderr." }
            if ((Test-Path -LiteralPath $stdout) -and (Select-String -LiteralPath $stdout -Pattern 'Bootstrapped 100%' -Quiet)) { $ready = $true; break }
            Start-Sleep -Seconds 1
        }
        if (-not $ready) { throw "Tor não confirmou bootstrap em 60 segundos. Consulte $stdout." }
        $env:CATHORIZON_TOR_AUTO = '1'
        $env:CATHORIZON_TOR_PROXY = 'socks5h://127.0.0.1:9150'
        $env:LARPCODE_TOR_BIN = $exe
        $env:LARPCODE_TOR_GEOIP = Join-Path (Split-Path -Parent $exe) 'geoip'
    }
    foreach ($relative in @('engine\deps\impersonate\curl-impersonate.exe', 'deps\impersonate\curl-impersonate.exe')) {
        $impersonate = Join-Path $root $relative
        if (Test-Path -LiteralPath $impersonate -PathType Leaf) { $env:LARPCODE_CURL_IMPERSONATE = $impersonate; break }
    }
    if ($config.connect_warp) { $env:CATHORIZON_WARP_PROXY = $config.warp_proxy_url }
    $env:CATHORIZON_NETWORK_CONFIG = $configPath
    if ($Cli) {
        # A CLI declarada pelo packager permanece intacta; este wrapper fornece apenas o ambiente do processo.
        & (Join-Path $root 'CatHorizon-CLI.cmd') @args
        $code = $LASTEXITCODE
    } else {
        $app = Start-Process -FilePath (Join-Path $root 'CatHorizon.exe') -WorkingDirectory $root -PassThru
        $app.WaitForExit()
        $code = $app.ExitCode
    }
    exit $code
} catch {
    Add-Type -AssemblyName PresentationFramework
    [Windows.MessageBox]::Show($_.Exception.Message, 'CatHorizon — inicialização', 'OK', 'Error') | Out-Null
    exit 1
} finally {
    # Nunca encerra electron, opencode-cli ou um Tor que este wrapper não criou.
    if ($null -ne $tor) {
        $tor.Refresh()
        if (-not $tor.HasExited) { $tor.Kill(); $tor.WaitForExit() }
        $tor.Dispose()
    }
}
