$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Assert-CloudflareSignature([string] $Path) {
    $signature = Microsoft.PowerShell.Security\Get-AuthenticodeSignature -LiteralPath $Path
    if ($signature.Status -ne 'Valid' -or $null -eq $signature.SignerCertificate) {
        throw 'Assinatura Authenticode ausente ou inválida. O componente Cloudflare não será executado.'
    }
    $name = $signature.SignerCertificate.GetNameInfo([Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false)
    if ($name -notmatch '^Cloudflare(?:,? Inc\.?)?$') {
        throw "Publicador inesperado: $name. Esperado: Cloudflare."
    }
}

function Assert-OfficialUri([Uri] $Uri) {
    $hostName = $Uri.DnsSafeHost.ToLowerInvariant()
    if ($Uri.Scheme -ne 'https' -or -not $Uri.IsDefaultPort -or $Uri.UserInfo -or
        -not ($hostName -eq 'downloads.cloudflareclient.com' -or $hostName.EndsWith('.cloudflareclient.com') -or
              $hostName -eq 'cloudflare.com' -or $hostName.EndsWith('.cloudflare.com'))) {
        throw 'Download ou redirecionamento fora dos domínios HTTPS oficiais permitidos da Cloudflare.'
    }
}

function Get-WarpService {
    Get-CimInstance -ClassName Win32_Service -Filter "Name='CloudflareWARP'" -Property Name,PathName,State -ErrorAction Stop
}

function Get-WarpInstallation {
    $programFiles = $env:ProgramW6432
    if (-not $programFiles) { $programFiles = $env:ProgramFiles }
    $directory = Join-Path $programFiles 'Cloudflare\Cloudflare WARP'
    $cli = Join-Path $directory 'warp-cli.exe'
    $serviceExe = Join-Path $directory 'warp-svc.exe'
    $service = Get-WarpService
    $cliExists = Test-Path -LiteralPath $cli -PathType Leaf
    $serviceExists = Test-Path -LiteralPath $serviceExe -PathType Leaf
    if (-not $cliExists -and -not $serviceExists -and $null -eq $service) { return $null }
    if (-not $cliExists -or -not $serviceExists -or $null -eq $service) {
        throw 'WARP existente incompleto: CLI/serviço ausente. Repare a instalação Cloudflare; não será reinstalada automaticamente.'
    }
    $servicePath = [string]$service.PathName
    if ($servicePath -notmatch '^\s*(?:"([^"]+\.exe)"|(.+?\.exe))(?:\s|$)') { throw 'Caminho do serviço WARP inválido.' }
    $configured = if ($matches[1]) { $matches[1] } else { $matches[2] }
    if (-not [IO.Path]::GetFullPath($configured).Equals([IO.Path]::GetFullPath($serviceExe), [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Serviço CloudflareWARP aponta para outro executável. Configuração preservada; instalação bloqueada.'
    }
    foreach ($file in @($cli, $serviceExe)) {
        $cursor = $file
        while ($cursor) {
            if (((Get-Item -LiteralPath $cursor -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Link/junction recusado no WARP instalado.' }
            $cursor = [IO.Path]::GetDirectoryName($cursor)
        }
        $locked = [IO.File]::Open($file, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
        try { Assert-CloudflareSignature $file } finally { $locked.Dispose() }
    }
    [pscustomobject]@{ cli = $cli; service_exe = $serviceExe; service_state = [string]$service.State }
}

function Save-WarpMsi([string] $Msi) {
    Add-Type -AssemblyName System.Net.Http
    $handler = New-Object Net.Http.HttpClientHandler
    $handler.AllowAutoRedirect = $false
    $client = New-Object Net.Http.HttpClient($handler)
    $client.Timeout = [TimeSpan]::FromMinutes(10)
    $uri = [Uri]'https://downloads.cloudflareclient.com/v1/download/windows/ga'
    $response = $null
    try {
        for ($redirect = 0; $redirect -le 8; $redirect++) {
            Assert-OfficialUri $uri
            $response = $client.GetAsync($uri, [Net.Http.HttpCompletionOption]::ResponseHeadersRead).GetAwaiter().GetResult()
            if ([int]$response.StatusCode -in @(301,302,303,307,308)) {
                if ($null -eq $response.Headers.Location) { throw 'Redirecionamento Cloudflare sem destino.' }
                $uri = New-Object Uri($uri, $response.Headers.Location)
                $response.Dispose()
                $response = $null
                continue
            }
            $null = $response.EnsureSuccessStatusCode()
            break
        }
        if ($null -eq $response -or -not $response.IsSuccessStatusCode) { throw 'Redirecionamentos Cloudflare demais.' }
        if ($response.Content.Headers.ContentLength -gt 536870912) { throw 'MSI maior que 512 MiB.' }
        $source = $response.Content.ReadAsStreamAsync().GetAwaiter().GetResult()
        $target = [IO.File]::Open($Msi, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
        try {
            $buffer = New-Object byte[] 65536
            [long]$size = 0
            while (($count = $source.Read($buffer, 0, $buffer.Length)) -gt 0) {
                $size += $count
                if ($size -gt 536870912) { throw 'MSI maior que 512 MiB.' }
                $target.Write($buffer, 0, $count)
            }
            if ($size -lt 1000000) { throw 'Download MSI incompleto.' }
        } finally { $target.Dispose(); $source.Dispose() }
    } finally {
        if ($null -ne $response) { $response.Dispose() }
        $client.Dispose()
        $handler.Dispose()
    }
}

function Invoke-WarpMsi([string] $Msi) {
    # Este handle impede alteração/exclusão entre Authenticode e msiexec.
    $locked = [IO.File]::Open($Msi, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
    try {
        $magic = New-Object byte[] 8
        if ($locked.Read($magic, 0, 8) -ne 8 -or [BitConverter]::ToString($magic) -ne 'D0-CF-11-E0-A1-B1-1A-E1') { throw 'Download oficial não contém um MSI Compound File válido.' }
        Assert-CloudflareSignature $Msi
        $msiexec = Join-Path $env:SystemRoot 'System32\msiexec.exe'
        # A opção do wizard autoriza instalação automática; a elevação UAC permanece normal.
        $arguments = '/i "' + $Msi + '" /passive /norestart'
        $process = Start-Process -FilePath $msiexec -ArgumentList $arguments -Verb RunAs -Wait -PassThru
        try { return [int]$process.ExitCode } finally { $process.Dispose() }
    } finally { $locked.Dispose() }
}

function Install-Warp {
    $existing = Get-WarpInstallation
    if ($null -ne $existing) {
        return [pscustomobject]@{ installed = $true; reused = $true; reboot_required = $false; msi_exit_code = $null }
    }
    $msi = Join-Path $env:CATHORIZON_WORK_DIR 'Cloudflare-WARP.msi'
    try {
        Save-WarpMsi $msi
        $code = Invoke-WarpMsi $msi
        if ($code -eq 3010) {
            return [pscustomobject]@{ installed = $true; reused = $false; reboot_required = $true; msi_exit_code = 3010 }
        }
        if ($code -notin @(0, 1638)) { throw "Instalação WARP cancelada ou falhou. MSI exit=$code." }
        # 1638 não é sucesso sem um CLI e serviço Cloudflare verificáveis após o MSI.
        $verified = Get-WarpInstallation
        if ($null -eq $verified) { throw "MSI exit=$code, mas CLI/serviço assinado não foi encontrado. Nenhum sucesso será informado." }
        [pscustomobject]@{ installed = $true; reused = ($code -eq 1638); reboot_required = $false; msi_exit_code = $code }
    } finally {
        if (Test-Path -LiteralPath $msi) { Remove-Item -LiteralPath $msi -Force }
    }
}

function Invoke-Warp([string] $Cli, [string[]] $Arguments) {
    $process = New-Object Diagnostics.Process
    $process.StartInfo.FileName = $Cli
    $process.StartInfo.Arguments = '--accept-tos ' + ($Arguments -join ' ')
    $process.StartInfo.UseShellExecute = $false
    $process.StartInfo.CreateNoWindow = $true
    $process.StartInfo.RedirectStandardOutput = $true
    $process.StartInfo.RedirectStandardError = $true
    try {
        if (-not $process.Start()) { throw 'Não foi possível iniciar warp-cli.' }
        $stdout = $process.StandardOutput.ReadToEndAsync()
        $stderr = $process.StandardError.ReadToEndAsync()
        if (-not $process.WaitForExit(60000)) {
            $process.Kill()
            $process.WaitForExit()
            throw 'warp-cli excedeu 60 segundos. Somente o processo iniciado foi encerrado.'
        }
        return [pscustomobject]@{ ExitCode = $process.ExitCode; Text = ($stdout.GetAwaiter().GetResult() + $stderr.GetAwaiter().GetResult()) }
    } finally { $process.Dispose() }
}

function Test-WarpProxySettings([string] $Text) {
    # warp-cli inclui a origem da preferência, como "(user set)", antes do campo.
    $Text = $Text -replace '(?m)^\s*\([^\r\n)]*\)[\t ]*', ''
    $inline = $Text -match '(?im)^\s*(?:Service\s+mode|Mode):\s*WarpProxy\s+on\s+port\s+40000\s*$'
    $separate = $Text -match '(?im)^\s*(?:Service\s+mode|Mode):\s*(?:WarpProxy|Proxy)\s*$' -and $Text -match '(?im)^\s*Proxy\s+port:\s*40000\s*$'
    return ($inline -or $separate)
}

function Test-WarpProxy {
    # Somente loopback. O cumprimento SOCKS não abre conexão a um destino externo.
    $client = New-Object Net.Sockets.TcpClient
    try {
        $pending = $client.ConnectAsync('127.0.0.1', 40000)
        if (-not $pending.Wait(1000)) { throw 'Proxy WARP TCP 40000 indisponível.' }
        $pending.GetAwaiter().GetResult()
        $stream = $client.GetStream()
        $stream.ReadTimeout = 1000
        $stream.WriteTimeout = 1000
        $hello = [byte[]]@(5, 1, 0)
        $stream.Write($hello, 0, $hello.Length)
        $first = $stream.ReadByte()
        $second = $stream.ReadByte()
        if ($first -ne 5 -or $second -ne 0) { throw 'Porta 40000 não confirmou proxy SOCKS5 sem autenticação.' }
        [pscustomobject]@{ ready = $true; protocol = 'socks5'; address = '127.0.0.1:40000' }
    } finally { $client.Dispose() }
}

function Connect-Warp {
    $installed = Get-WarpInstallation
    if ($null -eq $installed) { throw 'warp-cli.exe/serviço assinado ausente. Selecione instalar WARP.' }
    if ($installed.service_state -ne 'Running') {
        $sc = Join-Path $env:SystemRoot 'System32\sc.exe'
        $started = Start-Process -FilePath $sc -ArgumentList 'start CloudflareWARP' -Verb RunAs -Wait -PassThru
        try { if ($started.ExitCode -notin @(0, 1056)) { throw "Serviço WARP não iniciou (exit=$($started.ExitCode))." } } finally { $started.Dispose() }
        $service = $null
        for ($attempt = 0; $attempt -lt 75; $attempt++) {
            $service = Get-WarpService
            if ($null -ne $service -and $service.State -eq 'Running') { break }
            if ($null -eq $service -or $service.State -ne 'Start Pending') { break }
            Start-Sleep -Milliseconds 200
        }
        if ($null -eq $service -or $service.State -ne 'Running') { throw 'Serviço WARP ainda não está Running.' }
    }
    $cli = $installed.cli
    $lock = [IO.File]::Open($cli, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
    try {
        Assert-CloudflareSignature $cli
        # O checkbox do wizard seleciona essas operações; registro existente nunca é apagado.
        $version = Invoke-Warp $cli @('--version')
        if ($version.ExitCode -ne 0 -or $version.Text -notmatch '\d+\.\d+\.\d+') { throw 'warp-cli instalado incompatível: versão não pôde ser confirmada.' }
        $registration = Invoke-Warp $cli @('registration', 'show')
        $created = $false
        if ($registration.ExitCode -ne 0) {
            if ($registration.Text -notmatch '(?i)missing registration|not registered|no (?:existing )?registration|registration (?:is )?(?:missing|not found|does not exist)') {
                throw "Consulta de registro WARP falhou (exit=$($registration.ExitCode)); registro existente preservado."
            }
            $new = Invoke-Warp $cli @('registration', 'new')
            if ($new.ExitCode -ne 0) { throw "Não foi possível registrar WARP (exit=$($new.ExitCode))." }
            $registration = Invoke-Warp $cli @('registration', 'show')
            if ($registration.ExitCode -ne 0) { throw 'WARP não confirmou o registro criado.' }
            $created = $true
        }
        $settings = Invoke-Warp $cli @('settings')
        if ($settings.ExitCode -ne 0) { throw 'warp-cli settings indisponível; não é possível confirmar compatibilidade do modo proxy.' }
        if (-not (Test-WarpProxySettings $settings.Text)) {
            $modeResult = Invoke-Warp $cli @('mode', 'proxy')
            if ($modeResult.ExitCode -ne 0 -and $modeResult.Text -match '(?i)MASQUE|WireGuard|protocol') {
                $protoResult = Invoke-Warp $cli @('tunnel', 'protocol', 'set', 'MASQUE')
                if ($protoResult.ExitCode -ne 0) { throw "warp-cli tunnel protocol set MASQUE falhou (exit=$($protoResult.ExitCode)); registro preservado." }
                $modeResult = Invoke-Warp $cli @('mode', 'proxy')
            }
            if ($modeResult.ExitCode -ne 0) { throw "warp-cli mode proxy falhou (exit=$($modeResult.ExitCode)); registro preservado." }
            $portResult = Invoke-Warp $cli @('proxy', 'port', '40000')
            if ($portResult.ExitCode -ne 0) { throw "warp-cli proxy port 40000 falhou (exit=$($portResult.ExitCode)); registro preservado." }
            $settings = Invoke-Warp $cli @('settings')
            if ($settings.ExitCode -ne 0 -or -not (Test-WarpProxySettings $settings.Text)) { throw 'WARP não confirmou WarpProxy na porta 40000; política existente preservada.' }
        }
        $status = Invoke-Warp $cli @('status')
        if ($status.ExitCode -ne 0) { throw "warp-cli status falhou (exit=$($status.ExitCode))." }
        if ($status.Text -notmatch '(?im)^\s*(?:Status update:\s*)?Connected\s*$') {
            $result = Invoke-Warp $cli @('connect')
            if ($result.ExitCode -ne 0) { throw "warp-cli connect falhou (exit=$($result.ExitCode))." }
        }
        $lastProxyError = 'Status ainda não é Connected.'
        for ($attempt = 0; $attempt -lt 30; $attempt++) {
            $status = Invoke-Warp $cli @('status')
            if ($status.ExitCode -ne 0) { throw "warp-cli status falhou (exit=$($status.ExitCode))." }
            if ($status.ExitCode -eq 0 -and $status.Text -match '(?im)^\s*(?:Status update:\s*)?Connected\s*$') {
                try {
                    $proxy = Test-WarpProxy
                    if ($proxy.ready -ne $true -or $proxy.protocol -ne 'socks5') { throw 'Proxy não confirmou SOCKS5.' }
                    return [pscustomobject]@{ connected = $true; mode_verified = $true; proxy_ready = $true; proxy = '127.0.0.1:40000'; proxy_protocol = 'socks5'; registration_created = $created }
                } catch { $lastProxyError = $_.Exception.Message }
            }
            Start-Sleep -Seconds 1
        }
        throw "WARP não confirmou Connected e proxy SOCKS5 40000 após 30 verificações. $lastProxyError Nenhum sucesso será informado."
    } finally { $lock.Dispose() }
}

function Invoke-WarpSetup([bool] $Install, [bool] $Connect) {
    $installation = $null
    $connection = $null
    if ($Install) {
        $installation = Install-Warp
        if ($installation.reboot_required) { return [pscustomobject]@{ installation = $installation; connection = $null; reboot_required = $true } }
    }
    if ($Connect) { $connection = Connect-Warp }
    [pscustomobject]@{ installation = $installation; connection = $connection; reboot_required = $false }
}

function Start-WarpGui([string] $Cli) {
    $gui = Join-Path (Split-Path -Parent $Cli) 'Cloudflare WARP.exe'
    if (-not (Test-Path -LiteralPath $gui -PathType Leaf)) { throw 'Interface Cloudflare WARP ausente. Repare a instalação Cloudflare.' }
    if (((Get-Item -LiteralPath $gui -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Link recusado na interface WARP.' }
    $locked = [IO.File]::Open($gui, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
    $mutex = $null
    $acquired = $false
    try {
        Assert-CloudflareSignature $gui
        $session = [Diagnostics.Process]::GetCurrentProcess().SessionId
        # Launcher and direct host may start together in the same desktop session.
        $mutex = New-Object Threading.Mutex($false, ('Local\CatHorizon-WarpGui-' + $session))
        try { $acquired = $mutex.WaitOne(10000) }
        catch [Threading.AbandonedMutexException] { $acquired = $true }
        if (-not $acquired) { throw 'Outra inicialização da interface WARP não terminou em 10 segundos.' }
        $resolveImagePath = {
            param($proc)
            $path = $null
            try { $path = $proc.Path } catch { $path = $null }
            if (-not [string]::IsNullOrEmpty($path)) { return $path }
            if ($null -eq $proc.Id) { return $null }
            try {
                if (-not ('CatHorizon.NativeProcessPath' -as [type])) {
                    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
namespace CatHorizon {
    public static class NativeProcessPath {
        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern IntPtr OpenProcess(uint access, bool inheritHandle, int processId);
        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        public static extern bool QueryFullProcessImageName(IntPtr hProcess, int flags, StringBuilder exeName, ref int size);
        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool CloseHandle(IntPtr hObject);
        public static string GetPath(int pid) {
            IntPtr h = OpenProcess(0x1000u, false, pid);
            if (h == IntPtr.Zero) return null;
            try {
                int cap = 1024;
                StringBuilder sb = new StringBuilder(cap);
                if (QueryFullProcessImageName(h, 0, sb, ref cap)) return sb.ToString(0, cap);
                return null;
            } finally { CloseHandle(h); }
        }
    }
}
'@ -ErrorAction Stop
                }
                return [CatHorizon.NativeProcessPath]::GetPath([int]$proc.Id)
            } catch { return $null }
        }
        $existing = @(Get-Process -Name 'Cloudflare WARP' -ErrorAction SilentlyContinue | Where-Object {
            $_.SessionId -eq $session -and (& $resolveImagePath $_) -eq $gui
        })
        if ($existing.Count -gt 0) { return [pscustomobject]@{ running = $true; reused = $true; pid = $existing[0].Id } }
        $process = Start-Process -FilePath $gui -WorkingDirectory (Split-Path -Parent $gui) -PassThru
        try {
            # O cliente pode transferir a janela à sua instância única e sair.
            for ($attempt = 0; $attempt -lt 25; $attempt++) {
                Start-Sleep -Milliseconds 200
                $running = @(Get-Process -Name 'Cloudflare WARP' -ErrorAction SilentlyContinue | Where-Object {
                    $_.SessionId -eq $session -and (& $resolveImagePath $_) -eq $gui
                })
                if ($running.Count -gt 0) { return [pscustomobject]@{ running = $true; reused = $false; pid = $running[0].Id } }
            }
            throw 'A interface WARP encerrou durante a inicialização ou não confirmou execução em 5 segundos.'
        } finally { $process.Dispose() }
    } finally {
        if ($acquired) { $mutex.ReleaseMutex() }
        if ($null -ne $mutex) { $mutex.Dispose() }
        $locked.Dispose()
    }
}

function Get-LocalProxyHealth([Uri] $Uri) {
    $request = [Net.HttpWebRequest]::Create($Uri)
    $request.Proxy = $null
    $request.AllowAutoRedirect = $false
    $request.Timeout = 1500
    $request.ReadWriteTimeout = 1500
    $response = $null
    try {
        $response = $request.GetResponse()
        if ([int]$response.StatusCode -ne 200) { return $false }
        $reader = New-Object IO.StreamReader($response.GetResponseStream())
        try { $data = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
        return $data.ok -eq $true -and $data.service -eq 'xingchi-local-proxy'
    } catch { return $false }
    finally { if ($null -ne $response) { $response.Dispose() } }
}

function Start-LocalProxyLauncher([string] $Launcher, [int] $Port) {
    $wscript = Join-Path $env:SystemRoot 'System32\wscript.exe'
    $previousPort = $env:PORT
    try {
        $env:PORT = [string]$Port
        # Reutiliza o launcher zero-window do repositório informado pelo usuário.
        # Start-Process -Wait também espera os descendentes, incluindo o proxy persistente.
        # Aguarde somente o launcher; o health check abaixo confirma o serviço.
        $process = Start-Process -FilePath $wscript -ArgumentList ('//B //NoLogo "' + $Launcher + '"') -WorkingDirectory (Split-Path -Parent $Launcher) -PassThru
        try {
            if (-not $process.WaitForExit(15000)) { throw 'O launcher do proxy local não encerrou em 15 segundos. Nenhum processo foi encerrado.' }
            if ($process.ExitCode -ne 0) { throw 'O launcher do proxy local informou falha.' }
        }
        finally { $process.Dispose() }
    } finally { $env:PORT = $previousPort }
}

function Invoke-LocalProxyStartup {
    $file = Join-Path $env:CATHORIZON_PROFILE_ROOT 'integrations.json'
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { return [pscustomobject]@{ skipped = $true } }
    $config = Get-Content -LiteralPath $file -Raw -Encoding UTF8 | ConvertFrom-Json
    if (-not $config.localProxyDirectory -or $env:CATHORIZON_LOCAL_PROXY_AUTOSTART -eq '0') {
        return [pscustomobject]@{ skipped = $true }
    }
    $uri = [Uri]$config.localProxyHealthUrl
    if ($uri.Scheme -ne 'http' -or $uri.Host -ne '127.0.0.1' -or $uri.AbsolutePath -ne '/health' -or $uri.UserInfo -or $uri.Query -or $uri.Fragment) {
        throw 'O health check do proxy deve usar http://127.0.0.1:PORT/health.'
    }
    $reused = Get-LocalProxyHealth $uri
    if (-not $reused) {
        $directory = [IO.Path]::GetFullPath([string]$config.localProxyDirectory)
        $launcher = Join-Path $directory 'launch-proxy.js'
        foreach ($path in @($directory, $launcher, (Join-Path $directory 'start-proxy.ps1'), (Join-Path $directory 'proxy.mjs'))) {
            if (-not (Test-Path -LiteralPath $path)) { throw 'Arquivos do proxy local configurado estão ausentes.' }
            if (((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Link recusado no proxy local configurado.' }
        }
        Start-LocalProxyLauncher $launcher $uri.Port
        for ($attempt = 0; $attempt -lt 20; $attempt++) {
            if (Get-LocalProxyHealth $uri) { break }
            if ($attempt -eq 19) { throw 'O proxy local não confirmou health saudável após a inicialização.' }
            Start-Sleep -Milliseconds 200
        }
    }
    [pscustomobject]@{ skipped = $false; healthy = $true; reused = [bool]$reused; address = $uri.GetLeftPart([UriPartial]::Authority) }
}

function Get-NetworkEgress([object] $Settings) {
    # Keep precedence and accepted values identical to the engine's resolved().egress.
    $selected = ([string]$env:LARPCODE_EGRESS).Trim().ToLowerInvariant()
    if ($selected -in @('warp', 'tor')) { return $selected }
    $forced = ([string]$env:LARPCODE_FORCE_TOR).Trim().ToLowerInvariant()
    if ($forced -in @('1', 'true', 'yes', 'on')) { return 'tor' }
    if ($forced -in @('0', 'false', 'no', 'off')) { return 'warp' }
    if ($Settings.egress -is [string] -and $Settings.egress -cin @('warp', 'tor')) { return $Settings.egress }
    if ($Settings.forceTor -is [bool] -and $Settings.forceTor) { return 'tor' }
    return 'warp'
}

function Get-WarpStartupPolicy {
    if (([string]$env:CATHORIZON_WARP_AUTOSTART).Trim().ToLowerInvariant() -in @('0','false','no','off')) {
        return [pscustomobject]@{ skipped = $true; reason = 'autostart disabled' }
    }
    $settings = $null
    $settingsPath = Join-Path $env:CATHORIZON_PROFILE_ROOT 'data\opencode\larpcode-settings.json'
    try {
        if (Test-Path -LiteralPath $settingsPath -PathType Leaf) {
            $settings = Get-Content -LiteralPath $settingsPath -Raw -Encoding UTF8 | ConvertFrom-Json
        }
    } catch { $settings = $null }
    if ((Get-NetworkEgress $settings) -eq 'tor') { return [pscustomobject]@{ skipped = $true; reason = 'Tor selected' } }
    $configured = $false
    if ($env:CATHORIZON_NETWORK_CONFIG -and (Test-Path -LiteralPath $env:CATHORIZON_NETWORK_CONFIG -PathType Leaf)) {
        $config = Get-Content -LiteralPath $env:CATHORIZON_NETWORK_CONFIG -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($config.connect_warp -ne $true) { return [pscustomobject]@{ skipped = $true; reason = 'optimized connection disabled' } }
        $configured = $true
    }
    [pscustomobject]@{ skipped = $false; configured = $configured }
}

function Invoke-WarpStartup([switch] $GuiOnly) {
    $policy = Get-WarpStartupPolicy
    $gui = $null
    $connection = $null
    if (-not $policy.skipped) {
        $installed = Get-WarpInstallation
        if ($null -eq $installed) {
            if ($policy.configured) { throw 'WARP configurado, mas ausente. Execute o instalador com Conexão otimizada.' }
            $policy = [pscustomobject]@{ skipped = $true; reason = 'WARP not installed' }
        } else {
            # GUI is independent of connection progress and must also run on a reused engine launch.
            $gui = Start-WarpGui $installed.cli
            if (-not $GuiOnly) { $connection = Connect-Warp }
        }
    }
    $localProxy = if ($GuiOnly) { [pscustomobject]@{ skipped = $true } } else { Invoke-LocalProxyStartup }
    if ($null -ne $gui -and -not $GuiOnly) {
        # Connection/proxy setup can take time or restart the UI. Confirm its current state before success.
        $previouslyReused = $gui.reused
        $gui = Start-WarpGui $installed.cli
        $gui.reused = [bool]($previouslyReused -and $gui.reused)
    }
    [pscustomobject]@{ skipped = $policy.skipped; reason = $policy.reason; connection = $connection; gui = $gui; local_proxy = $localProxy }
}

try {
    switch ($env:CATHORIZON_NETWORK_OPERATION) {
        'setup-warp' { Invoke-WarpSetup ($env:CATHORIZON_INSTALL_WARP -eq '1') ($env:CATHORIZON_CONNECT_WARP -eq '1') | ConvertTo-Json -Depth 4 -Compress }
        'startup-warp' { Invoke-WarpStartup | ConvertTo-Json -Depth 4 -Compress }
        'startup-warp-gui' { Invoke-WarpStartup -GuiOnly | ConvertTo-Json -Depth 4 -Compress }
        default { throw 'Operação de rede inválida.' }
    }
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
}
