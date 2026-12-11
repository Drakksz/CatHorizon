[CmdletBinding()]
param([string] $SourcePath, [string] $ReportDirectory)
$ErrorActionPreference = 'Stop'
if (-not $SourcePath) { $SourcePath = Join-Path (Split-Path -Parent $PSScriptRoot) 'native\installer\src\windows\network.ps1' }
if (-not $ReportDirectory) { $ReportDirectory = Join-Path (Split-Path -Parent $PSScriptRoot) 'analysis' }
$script:Cases = New-Object 'Collections.Generic.List[object]'

function Assert-Check([bool] $Condition, [string] $Message) { if (-not $Condition) { throw $Message } }
function Get-BytesHash([byte[]] $Bytes) {
    $algorithm = [Security.Cryptography.SHA256]::Create()
    try { ([BitConverter]::ToString($algorithm.ComputeHash($Bytes))).Replace('-', '').ToLowerInvariant() } finally { $algorithm.Dispose() }
}
function Assert-Throws([scriptblock] $Action, [string] $Expected) {
    $message = $null
    try { & $Action | Out-Null } catch { $message = $_.Exception.Message }
    Assert-Check ($null -ne $message -and $message.Contains($Expected)) "Erro esperado ausente: $message"
    return $message
}
function Test-Case([string] $Id, [scriptblock] $Body) {
    try { $evidence = & $Body; $script:Cases.Add([ordered]@{id=$Id;passed=$true;evidence=$evidence}) }
    catch { $script:Cases.Add([ordered]@{id=$Id;passed=$false;error=$_.Exception.Message}) }
}

function Invoke-Scenario([string] $Operation, [hashtable] $Options = @{}, [hashtable] $Replies = @{}) {
    $config = @{ Installed=$true; AfterMsi=$true; MsiExit=0; RejectSignature=''; DownloadFailure=$false; ProxyFailure=$false; ServiceState='Running'; ForeignService=$false; GuiRunning=$false; GuiExit=$false; GuiStartFailure=$false; GuiExitOnConnect=$false; GuiRestartFailure=$false; GuiDelay=0; GuiOtherSession=$false; GuiOtherPath=$false; Autostart='1'; Egress='warp'; ForceTor=$null; Settings=$null; CorruptSettings=$false; Network=$true; LocalProxy=$false; LocalProxyHealthy=$true; LocalProxyMissing=$false; LocalProxyForeignUrl=$false }
    foreach ($key in $Options.Keys) { $config[$key] = $Options[$key] }
    $state = [pscustomobject]@{ Steps=(New-Object 'Collections.Generic.List[string]'); Commands=(New-Object 'Collections.Generic.List[string]'); Output=(New-Object 'Collections.Generic.List[object]'); Counts=@{}; Downloads=0; MsiCalls=0; SleepCalls=0; ProxyCalls=0; Error=$null; Present=$config.Installed; ServiceState=$config.ServiceState }
    $state | Add-Member -NotePropertyName GuiRunning -NotePropertyValue $config.GuiRunning
    $state | Add-Member -NotePropertyName GuiLaunches -NotePropertyValue 0
    $state | Add-Member -NotePropertyName GuiQueries -NotePropertyValue 0
    $state | Add-Member -NotePropertyName LocalProxyHealthy -NotePropertyValue $config.LocalProxyHealthy
    $state | Add-Member -NotePropertyName LocalProxyLaunches -NotePropertyValue 0
    $root = Join-Path $script:TemporaryRoot ([Guid]::NewGuid().ToString('N'))
    $directory = Join-Path $root 'ProgramFiles\Cloudflare\Cloudflare WARP'
    $null = [IO.Directory]::CreateDirectory($directory)
    $cli = Join-Path $directory 'warp-cli.exe'
    if ($config.Installed) {
        [IO.File]::WriteAllText($cli, 'NON EXECUTABLE offline CLI fixture')
        [IO.File]::WriteAllText((Join-Path $directory 'warp-svc.exe'), 'NON EXECUTABLE service fixture')
        [IO.File]::WriteAllText((Join-Path $directory 'Cloudflare WARP.exe'), 'NON EXECUTABLE GUI fixture')
    }
    $prior = @{}
    foreach ($key in @('ProgramFiles','ProgramW6432','CATHORIZON_WORK_DIR','CATHORIZON_PROFILE_ROOT','CATHORIZON_NETWORK_CONFIG','CATHORIZON_WARP_AUTOSTART','LARPCODE_EGRESS','LARPCODE_FORCE_TOR')) { $prior[$key]=[Environment]::GetEnvironmentVariable($key,'Process') }
    $module = $null
    try {
        $env:ProgramFiles = Join-Path $root 'ProgramFiles'
        $env:ProgramW6432 = $env:ProgramFiles
        $env:CATHORIZON_WORK_DIR = $root
        $env:CATHORIZON_PROFILE_ROOT = $root
        if ($config.LocalProxy) {
            $proxyRoot=Join-Path $root 'local-proxy'
            $null=[IO.Directory]::CreateDirectory($proxyRoot)
            if (-not $config.LocalProxyMissing) {
                foreach ($name in @('launch-proxy.js','start-proxy.ps1','proxy.mjs')) { [IO.File]::WriteAllText((Join-Path $proxyRoot $name),'NON EXECUTABLE offline fixture') }
            }
            $health=if ($config.LocalProxyForeignUrl) { 'https://example.invalid/health' } else { 'http://127.0.0.1:8787/health' }
            [IO.File]::WriteAllText((Join-Path $root 'integrations.json'),(@{localProxyDirectory=$proxyRoot;localProxyHealthUrl=$health}|ConvertTo-Json -Compress))
        }
        $env:CATHORIZON_NETWORK_CONFIG = Join-Path $root 'network.json'
        [IO.File]::WriteAllText($env:CATHORIZON_NETWORK_CONFIG, ('{"connect_warp":'+$config.Network.ToString().ToLowerInvariant()+'}'))
        $env:CATHORIZON_WARP_AUTOSTART = $config.Autostart
        $env:LARPCODE_EGRESS = $config.Egress
        $env:LARPCODE_FORCE_TOR = $config.ForceTor
        if ($config.Settings -or $config.CorruptSettings) {
            $settingsDirectory = Join-Path $root 'data\opencode'
            $null = [IO.Directory]::CreateDirectory($settingsDirectory)
            $settingsText = if ($config.CorruptSettings) { '{invalid-json' } else { $config.Settings | ConvertTo-Json -Compress }
            [IO.File]::WriteAllText((Join-Path $settingsDirectory 'larpcode-settings.json'), $settingsText)
        }
        $module = New-Module -Name ('CatHorizonOffline_'+[Guid]::NewGuid().ToString('N')) -ArgumentList $script:Definitions,$state,$config,$Replies,$cli -ScriptBlock {
            param($Definitions,$State,$Config,$Replies,$Cli)
            . ([scriptblock]::Create($Definitions))
            $script:State=$State; $script:Config=$Config; $script:Cli=$Cli
            $replyOverrides=$Replies.Clone()
            $script:Replies=@{
                '--version'=@{ExitCode=0;Text='warp-cli 2026.1.150.0'}
                'registration show'=@{ExitCode=0;Text='Account type: Team (existing registration)'}
                'registration new'=@{ExitCode=0;Text='Success'}
                'settings'=@(@{ExitCode=0;Text='Mode: Warp'},@{ExitCode=0;Text='Mode: WarpProxy on port 40000'})
                'mode proxy'=@{ExitCode=0;Text='Success'}
                'tunnel protocol set MASQUE'=@{ExitCode=0;Text='Success'}
                'proxy port 40000'=@{ExitCode=0;Text='Success'}
                'connect'=@{ExitCode=0;Text='Success'}
                'status'=@(@{ExitCode=0;Text='Status update: Disconnected'},@{ExitCode=0;Text='Status update: Connected'})
            }
            foreach ($key in @($replyOverrides.Keys)) { $script:Replies[$key]=$replyOverrides[$key] }
            # Esses adaptadores são as únicas dependências externas simuladas.
            function Get-WarpService {
                if (-not $script:State.Present) { return $null }
                $path=Join-Path (Split-Path -Parent $script:Cli) 'warp-svc.exe'
                if ($script:Config.ForeignService) { $path=Join-Path $env:CATHORIZON_WORK_DIR 'foreign.exe' }
                [pscustomobject]@{Name='CloudflareWARP';PathName=('"'+$path+'"');State=$script:State.ServiceState}
            }
            function Assert-CloudflareSignature([string] $Path) {
                if (-not $Path.StartsWith($env:CATHORIZON_WORK_DIR,[StringComparison]::OrdinalIgnoreCase)) { throw 'Assinatura fora da fixture bloqueada.' }
                $script:State.Steps.Add('signature:'+[IO.Path]::GetFileName($Path))
                if ($script:Config.RejectSignature -and $Path.EndsWith($script:Config.RejectSignature)) { throw 'Assinatura simulada inválida.' }
            }
            function Save-WarpMsi([string] $Msi) {
                $script:State.Downloads++; $script:State.Steps.Add('download-official-mock')
                if ($script:Config.DownloadFailure) { throw 'Download simulado falhou.' }
                $bytes=New-Object byte[] 128
                $magic=[byte[]]@(0xD0,0xCF,0x11,0xE0,0xA1,0xB1,0x1A,0xE1)
                $magic.CopyTo($bytes,0)
                [IO.File]::WriteAllBytes($Msi,$bytes)
            }
            function Get-Process([string] $Name) {
                if ($Name -ne 'Cloudflare WARP') { throw 'Consulta de processo inesperada.' }
                $script:State.GuiQueries++
                if ($script:State.GuiLaunches -eq 0 -and ($script:Config.GuiOtherSession -or $script:Config.GuiOtherPath)) {
                    [pscustomobject]@{SessionId=([Diagnostics.Process]::GetCurrentProcess().SessionId + [int]$script:Config.GuiOtherSession);Path=$(if ($script:Config.GuiOtherPath) { 'C:\fixture-foreign\Cloudflare WARP.exe' } else { Join-Path (Split-Path -Parent $script:Cli) 'Cloudflare WARP.exe' });Id=54321}
                }
                if ($script:State.GuiRunning -and $script:State.GuiQueries -gt $script:Config.GuiDelay) { [pscustomobject]@{SessionId=[Diagnostics.Process]::GetCurrentProcess().SessionId;Path=(Join-Path (Split-Path -Parent $script:Cli) 'Cloudflare WARP.exe');Id=12345} }
            }
            function Get-LocalProxyHealth([Uri] $Uri) {
                if ($Uri.Host -ne '127.0.0.1') { throw 'Health externo recusado pelo mock.' }
                return $script:State.LocalProxyHealthy
            }
            function Start-LocalProxyLauncher([string] $Launcher,[int] $Port) {
                if (-not $Launcher.StartsWith($env:CATHORIZON_WORK_DIR) -or $Port -ne 8787) { throw 'Launcher real recusado pelo mock.' }
                $script:State.LocalProxyLaunches++
                $script:State.LocalProxyHealthy=$true
            }
            function Start-Process([string] $FilePath,[string] $ArgumentList,[string] $Verb,[string] $WorkingDirectory,[switch] $Wait,[switch] $PassThru) {
                if ($FilePath -eq (Join-Path (Split-Path -Parent $script:Cli) 'Cloudflare WARP.exe')) {
                    if ($script:Config.GuiStartFailure -or ($script:Config.GuiRestartFailure -and $script:State.GuiLaunches -gt 0)) { throw 'Falha simulada ao abrir interface WARP.' }
                    $script:State.Steps.Add('gui-start-mock')
                    $script:State.GuiLaunches++
                    $script:State.GuiRunning = -not $script:Config.GuiExit
                    $result=[pscustomobject]@{Id=12345}
                    $result | Add-Member -MemberType ScriptMethod -Name Dispose -Value {}
                    return $result
                }
                if ($FilePath -notlike '*\System32\msiexec.exe' -and $FilePath -notlike '*\System32\sc.exe') { throw 'Processo não autorizado pelo mock.' }
                if ($Verb -ne 'RunAs' -or -not $Wait -or -not $PassThru) { throw 'Elevação UAC/espera ausente.' }
                if ($FilePath -like '*\msiexec.exe') {
                    if ($ArgumentList -notlike '*/passive /norestart' -or $ArgumentList -like '*/quiet*') { throw 'Argumentos MSI inesperados.' }
                    $lockedPath=Join-Path $env:CATHORIZON_WORK_DIR 'Cloudflare-WARP.msi'
                    $writer=$null
                    try { $writer=[IO.File]::Open($lockedPath,[IO.FileMode]::Open,[IO.FileAccess]::Write,[IO.FileShare]::ReadWrite) }
                    catch [IO.IOException] { $script:State.Steps.Add('msi-write-race-blocked') }
                    if ($null -ne $writer) { $writer.Dispose(); throw 'MSI não está protegido contra escrita durante execução.' }
                    $script:State.MsiCalls++; $script:State.Steps.Add('msi-runas-passive-mock')
                    if ($script:Config.AfterMsi -and $script:Config.MsiExit -in @(0,1638)) {
                        $script:State.Present=$true
                        [IO.File]::WriteAllText($script:Cli,'NON EXECUTABLE newly installed fixture')
                        [IO.File]::WriteAllText((Join-Path (Split-Path -Parent $script:Cli) 'warp-svc.exe'),'NON EXECUTABLE service fixture')
                    }
                    $result=[pscustomobject]@{ExitCode=$script:Config.MsiExit}
                } else {
                    $script:State.Steps.Add('service-start-runas-mock'); $script:State.ServiceState='Running'
                    $result=[pscustomobject]@{ExitCode=0}
                }
                $result | Add-Member -MemberType ScriptMethod -Name Dispose -Value {}
                return $result
            }
            function Invoke-Warp([string] $Cli,[string[]] $Arguments) {
                if ($Cli -ne $script:Cli) { throw 'warp-cli real bloqueado.' }
                $key=$Arguments -join ' '
                if ($key -eq 'connect' -and $script:Config.GuiExitOnConnect) { $script:State.GuiRunning=$false }
                $script:State.Commands.Add($key); $script:State.Steps.Add($key)
                if (-not $script:Replies.ContainsKey($key)) { throw "Comando não permitido pelo mock: $key" }
                $index=0
                if ($script:State.Counts.ContainsKey($key)) { $index=$script:State.Counts[$key] }
                $script:State.Counts[$key]=$index+1
                $reply=$script:Replies[$key]
                if ($reply -is [array]) { $reply=$reply[[Math]::Min($index,$reply.Length-1)] }
                [pscustomobject]@{ExitCode=$reply.ExitCode;Text=$reply.Text}
            }
            function Test-WarpProxy {
                $script:State.ProxyCalls++; $script:State.Steps.Add('socks5-probe-mock')
                if ($script:Config.ProxyFailure) { throw 'Porta 40000 não é proxy SOCKS5.' }
                [pscustomobject]@{ready=$true;protocol='socks5';address='127.0.0.1:40000'}
            }
            function Start-Sleep([int] $Seconds,[int] $Milliseconds) { if ($Seconds -ne 1 -and $Milliseconds -ne 200) { throw 'Espera inesperada.' }; $script:State.SleepCalls++ }
            function Invoke-WebRequest { throw 'HTTP real bloqueado.' }
            function Invoke-RestMethod { throw 'HTTP real bloqueado.' }
        }
        try {
            & $module { param($Operation) switch ($Operation) {
                'connect' { Connect-Warp }
                'install' { Install-Warp }
                'detect' { Get-WarpInstallation }
                'auto' { Invoke-WarpSetup $true $true }
                'off' { Invoke-WarpSetup $false $false }
                'install-only' { Invoke-WarpSetup $true $false }
                'connect-only' { Invoke-WarpSetup $false $true }
                'startup' { Invoke-WarpStartup }
                'gui-only' { Invoke-WarpStartup -GuiOnly }
                'gui-repeated' { Invoke-WarpStartup -GuiOnly; Invoke-WarpStartup -GuiOnly }
                'gui-reopened' { Invoke-WarpStartup -GuiOnly; $script:State.GuiRunning=$false; Invoke-WarpStartup -GuiOnly }
                'local-proxy' { Invoke-LocalProxyStartup }
            } } $Operation | ForEach-Object { $state.Output.Add($_) }
        } catch { $state.Error=$_.Exception.Message }
    } finally {
        if ($module) { Remove-Module -ModuleInfo $module -Force -ErrorAction SilentlyContinue }
        foreach ($key in $prior.Keys) { [Environment]::SetEnvironmentVariable($key,$prior[$key],'Process') }
    }
    return $state
}

function Assert-Scenario($Result,[string[]] $Commands,[string] $Error='',[int] $Downloads=0,[int] $MsiCalls=0) {
    Assert-Check (($Result.Commands -join '|') -eq ($Commands -join '|')) ('Ordem divergente: '+($Result.Commands -join ' / '))
    Assert-Check ($Result.Downloads -eq $Downloads -and $Result.MsiCalls -eq $MsiCalls) 'Download/MSI inesperado.'
    if ($Error) {
        Assert-Check ($Result.Error -and $Result.Error.Contains($Error) -and $Result.Output.Count -eq 0) "Falha esperada sem sucesso: $($Result.Error)"
    } else { Assert-Check (-not $Result.Error -and $Result.Output.Count -eq 1) "Fluxo retornou erro/saída inesperados: $($Result.Error)" }
    [ordered]@{commands=@($Result.Commands.ToArray());steps=@($Result.Steps.ToArray());downloads_mocked=$Result.Downloads;msi_mocked=$Result.MsiCalls;proxy_probes_mocked=$Result.ProxyCalls;sleeps_without_wait=$Result.SleepCalls;output_count=$Result.Output.Count;error=$Result.Error}
}

$sourceFullPath=(Resolve-Path -LiteralPath $SourcePath).Path
$sourceBytes=[IO.File]::ReadAllBytes($sourceFullPath)
$sourceHash=Get-BytesHash $sourceBytes
$tokens=$null; $errors=$null
$ast=[Management.Automation.Language.Parser]::ParseInput([Text.Encoding]::UTF8.GetString($sourceBytes).TrimStart([char]0xfeff),$sourceFullPath,[ref]$tokens,[ref]$errors)
Assert-Check ($errors.Count -eq 0) 'network.ps1 inválido; nada carregado.'
$names=@('Assert-OfficialUri','Assert-CloudflareSignature','Get-WarpInstallation','Install-Warp','Invoke-WarpMsi','Test-WarpProxySettings','Connect-Warp','Invoke-WarpSetup','Start-WarpGui','Get-NetworkEgress','Get-WarpStartupPolicy','Invoke-WarpStartup','Get-LocalProxyHealth','Start-LocalProxyLauncher','Invoke-LocalProxyStartup')
$nodes=@($ast.FindAll({param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst]},$false))
$definitions=@(); $records=@()
foreach ($name in $names) {
    $node=@($nodes | Where-Object {$_.Name -ceq $name})
    Assert-Check ($node.Count -eq 1) "Definição ausente/ambígua: $name"
    $definitions += $node[0].Extent.Text
    $records += @{name=$name;sha256_utf8=(Get-BytesHash ([Text.Encoding]::UTF8.GetBytes($node[0].Extent.Text)))}
}
$script:Definitions=$definitions -join "`n"
$script:TemporaryRoot=Join-Path ([IO.Path]::GetTempPath()) ('opencode\cathorizon-network-offline-'+[Guid]::NewGuid().ToString('N'))
$null=[IO.Directory]::CreateDirectory($script:TemporaryRoot)
$unsigned=Join-Path $script:TemporaryRoot 'unsigned.ps1'
[IO.File]::WriteAllText($unsigned,'# unsigned fixture, never executed')
$stopwatch=[Diagnostics.Stopwatch]::StartNew()
$realModule=$null
try {
    $realModule=New-Module -Name ('CatHorizonReal_'+[Guid]::NewGuid().ToString('N')) -ArgumentList $script:Definitions -ScriptBlock {param($Definitions) . ([scriptblock]::Create($Definitions))}
    foreach ($case in @(
        @{id='uri-official';url='https://downloads.cloudflareclient.com/v1/download/windows/ga';ok=$true}
        @{id='uri-cloudflare';url='https://developers.cloudflare.com/warp-client/';ok=$true}
        @{id='uri-443';url='https://downloads.cloudflareclient.com:443/warp.msi';ok=$true}
        @{id='uri-http-rejected';url='http://downloads.cloudflareclient.com/warp.msi';ok=$false}
        @{id='uri-foreign-rejected';url='https://example.invalid/warp.msi';ok=$false}
        @{id='uri-suffix-rejected';url='https://downloads.cloudflareclient.com.example.invalid/';ok=$false}
        @{id='uri-prefix-rejected';url='https://evilcloudflare.com/';ok=$false}
        @{id='uri-credentials-rejected';url='https://fixture:fixture@downloads.cloudflareclient.com/';ok=$false}
        @{id='uri-port-rejected';url='https://downloads.cloudflareclient.com:8443/';ok=$false}
    )) {
        Test-Case $case.id {
            $action={ & $realModule {param($Url) Assert-OfficialUri ([Uri]$Url)} $case.url }
            if ($case.ok) { & $action } else { $null=Assert-Throws $action 'fora dos domínios HTTPS' }
            @{uri=$case.url;accepted=$case.ok;http_requested=$false}
        }
    }
    Test-Case 'authenticode-real-unsigned-rejected' {
        $signature=Microsoft.PowerShell.Security\Get-AuthenticodeSignature -LiteralPath $unsigned
        Assert-Check ($signature.Status.ToString() -eq 'NotSigned') 'Fixture não é NotSigned.'
        $message=Assert-Throws { & $realModule {param($Path) Assert-CloudflareSignature $Path} $unsigned } 'Assinatura Authenticode ausente ou inválida'
        @{status='NotSigned';error=$message}
    }
    foreach ($case in @(
        @{text='Mode: WarpProxy on port 40000';ok=$true}
        @{text='Service mode: WarpProxy on port 40000';ok=$true}
        @{text="(user set)`tMode: WarpProxy on port 40000`r`r`n";ok=$true}
        @{text="(user set)`tMode: WarpProxy on port 40001`r`r`n";ok=$false}
        @{text="Mode: Proxy`nProxy port: 40000";ok=$true}
        @{text='Mode: Warp';ok=$false}
        @{text='Mode: WarpProxy on port 400000';ok=$false}
        @{text='Mode: WarpProxy on port 40001';ok=$false}
    )) {
        Test-Case ('settings-'+$case.text.Replace("`n",'-')) {
            $actual=& $realModule {param($Text) Test-WarpProxySettings $Text} $case.text
            Assert-Check ($actual -eq $case.ok) 'Parser de modo/porta divergente.'
            @{text=$case.text;accepted=$actual}
        }
    }
    $order=@('--version','registration show','settings','mode proxy','proxy port 40000','settings','status','connect','status')
    Test-Case 'local-proxy-unconfigured-does-nothing' {
        $result=Invoke-Scenario 'local-proxy'
        $evidence=Assert-Scenario $result @()
        Assert-Check ($result.Output[0].skipped -and $result.LocalProxyLaunches -eq 0) 'Proxy não configurado foi iniciado.'
        $evidence
    }
    Test-Case 'local-proxy-reuses-healthy-instance' {
        $result=Invoke-Scenario 'local-proxy' @{LocalProxy=$true}
        $evidence=Assert-Scenario $result @()
        Assert-Check ($result.Output[0].healthy -and $result.Output[0].reused -and $result.LocalProxyLaunches -eq 0) 'Instância saudável não foi reutilizada.'
        $evidence
    }
    Test-Case 'local-proxy-starts-independently-of-warp' {
        $result=Invoke-Scenario 'startup' @{LocalProxy=$true;LocalProxyHealthy=$false;Autostart='0'}
        $evidence=Assert-Scenario $result @()
        Assert-Check ($result.Output[0].local_proxy.healthy -and $result.LocalProxyLaunches -eq 1) 'Proxy local não iniciou sem WARP.'
        $evidence
    }
    Test-Case 'local-proxy-rejects-foreign-health-url' {
        Assert-Scenario (Invoke-Scenario 'local-proxy' @{LocalProxy=$true;LocalProxyForeignUrl=$true}) @() 'health check do proxy'
    }
    Test-Case 'local-proxy-missing-launcher-reports-failure' {
        Assert-Scenario (Invoke-Scenario 'local-proxy' @{LocalProxy=$true;LocalProxyHealthy=$false;LocalProxyMissing=$true}) @() 'Arquivos do proxy local'
    }
    Test-Case 'startup-reconnects-and-launches-signed-gui-without-msi' {
        $result=Invoke-Scenario 'startup'
        $evidence=Assert-Scenario $result $order
        Assert-Check ($result.Output[0].connection.connected -and $result.Output[0].gui.running -and $result.GuiLaunches -eq 1 -and -not $result.Output[0].gui.reused) 'Startup não confirmou GUI nova e conexão.'
        Assert-Check ($result.Steps.IndexOf('gui-start-mock') -lt $result.Steps.IndexOf('--version')) 'Conexão tentou iniciar antes da GUI.'
        $evidence
    }
    Test-Case 'startup-reuses-existing-gui' {
        $result=Invoke-Scenario 'startup' @{GuiRunning=$true}
        $evidence=Assert-Scenario $result $order
        Assert-Check ($result.GuiLaunches -eq 0 -and $result.Output[0].gui.reused) 'Interface duplicada.'
        $evidence
    }
    Test-Case 'startup-reopens-gui-that-exited-while-connecting' {
        $result=Invoke-Scenario 'startup' @{GuiExitOnConnect=$true}
        $evidence=Assert-Scenario $result $order
        Assert-Check ($result.GuiLaunches -eq 2 -and $result.GuiRunning -and $result.Output[0].gui.running -and -not $result.Output[0].gui.reused) 'Startup aceitou o estado antigo da GUI, encerrada durante connect.'
        $evidence
    }
    Test-Case 'startup-fails-if-gui-cannot-reopen-after-connect' {
        $result=Invoke-Scenario 'startup' @{GuiExitOnConnect=$true;GuiRestartFailure=$true}
        Assert-Scenario $result $order 'Falha simulada ao abrir interface WARP.'
    }
    foreach ($option in @(@{Autostart='0'},@{Egress='tor'},@{Network=$false})) {
        Test-Case ('startup-skips-'+($option.Keys -join '-')) {
            $result=Invoke-Scenario 'startup' $option
            $evidence=Assert-Scenario $result @()
            Assert-Check ($result.Output[0].skipped -and $result.GuiLaunches -eq 0) 'Startup não respeitou preferência.'
            $evidence
        }
    }
    Test-Case 'startup-absent-does-not-download-or-install' {
        Assert-Scenario (Invoke-Scenario 'startup' @{Installed=$false}) @() 'WARP configurado, mas ausente'
    }
    Test-Case 'startup-rejects-unsigned-gui' {
        Assert-Scenario (Invoke-Scenario 'startup' @{RejectSignature='Cloudflare WARP.exe'}) @() 'Assinatura simulada inválida'
    }
    Test-Case 'startup-reports-gui-exit-as-failure' {
        Assert-Scenario (Invoke-Scenario 'startup' @{GuiExit=$true}) @() 'interface WARP encerrou'
    }
    Test-Case 'startup-gui-opens-before-a-connection-failure' {
        $result=Invoke-Scenario 'startup' @{} @{'connect'=@{ExitCode=5;Text='Denied'}}
        $evidence=Assert-Scenario $result $order[0..7] 'connect falhou'
        Assert-Check ($result.GuiLaunches -eq 1 -and $result.GuiRunning) 'GUI não abriu antes da conexão falhar.'
        $evidence
    }
    Test-Case 'startup-gui-start-error-is-detectable' {
        Assert-Scenario (Invoke-Scenario 'startup' @{GuiStartFailure=$true}) @() 'Falha simulada ao abrir interface'
    }
    Test-Case 'gui-only-does-not-connect-or-start-external-proxy' {
        $result=Invoke-Scenario 'gui-only' @{LocalProxy=$true;LocalProxyHealthy=$false;LocalProxyMissing=$true}
        $evidence=Assert-Scenario $result @()
        Assert-Check ($result.GuiLaunches -eq 1 -and $result.Output[0].gui.running -and $null -eq $result.Output[0].connection -and $result.LocalProxyLaunches -eq 0) 'Fase GUI alterou transporte ou dependeu do proxy externo.'
        $evidence
    }
    Test-Case 'gui-only-repeated-launch-reuses-gui' {
        $result=Invoke-Scenario 'gui-repeated'
        Assert-Check (-not $result.Error -and $result.Output.Count -eq 2 -and $result.Commands.Count -eq 0 -and $result.GuiLaunches -eq 1 -and $result.Output[1].gui.reused) 'Duas aberturas duplicaram a interface WARP.'
    }
    Test-Case 'gui-only-reopens-after-user-closed-it-with-engine-alive' {
        $result=Invoke-Scenario 'gui-reopened'
        Assert-Check (-not $result.Error -and $result.Output.Count -eq 2 -and $result.Commands.Count -eq 0 -and $result.GuiLaunches -eq 2 -and $result.Output[1].gui.running) 'Reabertura não restaurou a GUI ausente.'
    }
    Test-Case 'gui-only-allows-delayed-single-instance-handoff' {
        $result=Invoke-Scenario 'gui-only' @{GuiDelay=6}
        $evidence=Assert-Scenario $result @()
        Assert-Check ($result.GuiLaunches -eq 1 -and $result.SleepCalls -eq 6 -and $result.Output[0].gui.running) 'Handoff lento gerou duplicação ou falso erro.'
        $evidence
    }
    Test-Case 'gui-concurrent-callers-launch-only-one-instance' {
        $guiDirectory=Join-Path $script:TemporaryRoot 'concurrent-gui'
        $null=[IO.Directory]::CreateDirectory($guiDirectory)
        [IO.File]::WriteAllText((Join-Path $guiDirectory 'Cloudflare WARP.exe'), 'NON EXECUTABLE GUI fixture')
        $shared=[hashtable]::Synchronized(@{running=$false;launches=0})
        $gate=New-Object Threading.CountdownEvent(2)
        $workers=New-Object 'Collections.Generic.List[object]'
        $guiDefinition=($nodes | Where-Object {$_.Name -ceq 'Start-WarpGui'}).Extent.Text
        $workerScript={
            param($Definition,$Shared,$Gate,$Cli)
            $ErrorActionPreference='Stop'
            . ([scriptblock]::Create($Definition))
            $script:GuiFixture=$Shared
            $script:GuiPath=Join-Path (Split-Path -Parent $Cli) 'Cloudflare WARP.exe'
            function Assert-CloudflareSignature([string] $Path) { if ($Path -cne $script:GuiPath) { throw 'Unexpected signature fixture path' } }
            function Get-Process([string] $Name) {
                if ($Name -cne 'Cloudflare WARP') { throw 'Unexpected process lookup' }
                if ($script:GuiFixture.running) { [pscustomobject]@{SessionId=[Diagnostics.Process]::GetCurrentProcess().SessionId;Path=$script:GuiPath;Id=12345} }
            }
            function Start-Process([string] $FilePath,[string] $WorkingDirectory,[switch] $PassThru) {
                if ($FilePath -cne $script:GuiPath -or -not $PassThru) { throw 'Real process blocked by fixture' }
                $script:GuiFixture.launches++
                $script:GuiFixture.running=$true
                $result=[pscustomobject]@{Id=12345}
                $result | Add-Member ScriptMethod Dispose {}
                return $result
            }
            function Start-Sleep([int] $Milliseconds) { if ($Milliseconds -ne 200) { throw 'Unexpected fixture wait' } }
            $null=$Gate.Signal()
            if (-not $Gate.Wait(5000)) { throw 'Concurrent fixture did not synchronize' }
            Start-WarpGui $Cli
        }
        try {
            foreach ($index in 1..2) {
                $shell=[PowerShell]::Create()
                $null=$shell.AddScript($workerScript.ToString()).AddArgument($guiDefinition).AddArgument($shared).AddArgument($gate).AddArgument((Join-Path $guiDirectory 'warp-cli.exe'))
                $workers.Add([pscustomobject]@{shell=$shell;pending=$shell.BeginInvoke()})
            }
            $outputs=@(foreach ($worker in $workers) {
                Assert-Check ($worker.pending.AsyncWaitHandle.WaitOne(15000)) 'Concurrent GUI fixture timed out.'
                $worker.shell.EndInvoke($worker.pending)
                Assert-Check (-not $worker.shell.HadErrors) 'Concurrent GUI fixture failed.'
            })
            Assert-Check ($shared.launches -eq 1 -and $outputs.Count -eq 2 -and @($outputs | Where-Object {$_.running -eq $true}).Count -eq 2 -and @($outputs | Where-Object {$_.reused -eq $true}).Count -eq 1) 'Concurrent callers duplicated or lost the GUI.'
            @{concurrent_callers=2;gui_launches_mocked=$shared.launches;running_reports=$outputs.Count;real_processes_started=0}
        } finally {
            foreach ($worker in $workers) { $worker.shell.Dispose() }
            $gate.Dispose()
        }
    }
    foreach ($option in @(@{GuiOtherSession=$true},@{GuiOtherPath=$true})) {
        Test-Case ('gui-only-does-not-reuse-'+($option.Keys -join '-')) {
            $result=Invoke-Scenario 'gui-only' $option
            $evidence=Assert-Scenario $result @()
            Assert-Check ($result.GuiLaunches -eq 1 -and -not $result.Output[0].gui.reused) 'GUI de outra sessão ou caminho foi aceita.'
            $evidence
        }
    }
    foreach ($option in @(@{Autostart='0'},@{Autostart=' FALSE '},@{Autostart='off'},@{Autostart='No'},@{Egress=' ToR '},@{Egress='';Settings=@{egress='tor';forceTor=$false}},@{Egress='invalid';ForceTor=' Yes ';Settings=@{egress='warp'}},@{Network=$false})) {
        Test-Case ('gui-only-skips-preference-'+($option | ConvertTo-Json -Compress)) {
            $result=Invoke-Scenario 'gui-only' $option
            $evidence=Assert-Scenario $result @()
            Assert-Check ($result.Output[0].skipped -and $result.GuiLaunches -eq 0 -and $result.LocalProxyLaunches -eq 0) 'Preferência OFF/Tor ignorada.'
            $evidence
        }
    }
    foreach ($option in @(@{Egress='warp';ForceTor='true';Settings=@{egress='tor'}},@{Egress='invalid';ForceTor=' OFF ';Settings=@{egress='tor'}},@{Egress='';Settings=@{egress='warp';forceTor=$true}},@{Egress='';CorruptSettings=$true})) {
        Test-Case ('gui-only-canonical-egress-'+($option | ConvertTo-Json -Compress)) {
            $result=Invoke-Scenario 'gui-only' $option
            $evidence=Assert-Scenario $result @()
            Assert-Check (-not $result.Output[0].skipped -and $result.GuiLaunches -eq 1) 'Precedência canônica WARP divergente.'
            $evidence
        }
    }
    Test-Case 'auto-existing-signed-no-download-no-msi-no-new-registration' {
        $result=Invoke-Scenario 'auto'
        $evidence=Assert-Scenario $result $order
        Assert-Check ($result.Output[0].installation.reused -and $result.Output[0].connection.proxy_ready) 'Reutilização/conexão não confirmadas.'
        $evidence
    }
    Test-Case 'auto-absent-download-signed-msi-and-connect' {
        $result=Invoke-Scenario 'auto' @{Installed=$false}
        Assert-Scenario $result $order '' 1 1
    }
    Test-Case 'off-no-external-operation' { Assert-Scenario (Invoke-Scenario 'off') @() }
    Test-Case 'install-only-reuse-without-connect' { Assert-Scenario (Invoke-Scenario 'install-only') @() }
    Test-Case 'connect-only-does-not-download' { Assert-Scenario (Invoke-Scenario 'connect-only') $order }
    Test-Case 'stopped-existing-service-runas-without-reinstall' {
        $result=Invoke-Scenario 'auto' @{ServiceState='Stopped'}
        $evidence=Assert-Scenario $result $order
        Assert-Check ($result.Steps.Contains('service-start-runas-mock')) 'Serviço parado não foi iniciado com RunAs.'
        $evidence
    }
    Test-Case 'proxy-policy-not-applied-blocks-done' {
        $result=Invoke-Scenario 'connect' @{} @{'settings'=@{ExitCode=0;Text='Mode: Warp'}}
        Assert-Scenario $result $order[0..5] 'não confirmou WarpProxy'
    }
    Test-Case 'already-connected-proxy-compatible-no-reconfigure' {
        $result=Invoke-Scenario 'connect' @{} @{'settings'=@{ExitCode=0;Text='Mode: WarpProxy on port 40000'};'status'=@{ExitCode=0;Text='Status update: Connected'}}
        Assert-Scenario $result @('--version','registration show','settings','status','status')
    }
    Test-Case 'installed-version-user-set-prefix-reused-without-reconfigure' {
        $result=Invoke-Scenario 'connect' @{} @{'settings'=@{ExitCode=0;Text="(user set)`tMode: WarpProxy on port 40000`r`r`n"};'status'=@{ExitCode=0;Text="Status update: Connected`r`nNetwork: healthy"}}
        Assert-Scenario $result @('--version','registration show','settings','status','status')
    }
    Test-Case 'missing-registration-create-once-then-confirm' {
        $result=Invoke-Scenario 'connect' @{} @{'registration show'=@(@{ExitCode=1;Text='Missing Registration. Try running: warp-cli registration new'},@{ExitCode=0;Text='Account type: Free'})}
        Assert-Check $result.Output[0].registration_created 'Registro novo não confirmado.'
        Assert-Scenario $result (@('--version','registration show','registration new','registration show')+$order[2..8])
    }
    Test-Case 'registration-unknown-error-preserves-external-registration' {
        Assert-Scenario (Invoke-Scenario 'connect' @{} @{'registration show'=@{ExitCode=7;Text='Service unavailable'}}) @('--version','registration show') 'registro existente preservado'
    }
    foreach ($name in @('warp-cli.exe','warp-svc.exe')) {
        Test-Case ('existing-invalid-signature-'+$name) { Assert-Scenario (Invoke-Scenario 'auto' @{RejectSignature=$name}) @() 'Assinatura simulada inválida' }
    }
    Test-Case 'foreign-service-path-no-overwrite' { Assert-Scenario (Invoke-Scenario 'auto' @{ForeignService=$true}) @() 'outro executável' }
    Test-Case 'download-failure-no-msi-no-connect' { Assert-Scenario (Invoke-Scenario 'auto' @{Installed=$false;DownloadFailure=$true}) @() 'Download simulado falhou' 1 0 }
    Test-Case 'downloaded-msi-signature-rejection-before-runas' { Assert-Scenario (Invoke-Scenario 'auto' @{Installed=$false;RejectSignature='Cloudflare-WARP.msi'}) @() 'Assinatura simulada inválida' 1 0 }
    Test-Case 'msi-error-no-connect-or-success' { Assert-Scenario (Invoke-Scenario 'auto' @{Installed=$false;MsiExit=1603}) @() 'MSI exit=1603' 1 1 }
    Test-Case 'msi-1638-requires-installed-signed-binaries' { Assert-Scenario (Invoke-Scenario 'auto' @{Installed=$false;MsiExit=1638}) $order '' 1 1 }
    Test-Case 'msi-1638-without-binaries-is-error' { Assert-Scenario (Invoke-Scenario 'auto' @{Installed=$false;MsiExit=1638;AfterMsi=$false}) @() 'CLI/serviço assinado não foi encontrado' 1 1 }
    Test-Case 'msi-3010-reports-reboot-without-connect' {
        $result=Invoke-Scenario 'auto' @{Installed=$false;MsiExit=3010}
        $evidence=Assert-Scenario $result @() '' 1 1
        Assert-Check ($result.Output[0].reboot_required -and $null -eq $result.Output[0].connection) '3010 anunciado como conectado.'
        $evidence
    }
    foreach ($failure in @(
        @{cmd='--version';expected=@('--version');error='incompatível'}
        @{cmd='mode proxy';expected=$order[0..3];error='mode proxy falhou'}
        @{cmd='proxy port 40000';expected=$order[0..4];error='proxy port 40000 falhou'}
        @{cmd='connect';expected=$order[0..7];error='connect falhou'}
        @{cmd='status';expected=$order[0..6];error='status falhou'}
    )) {
        Test-Case ('exit-error-'+$failure.cmd) {
            $replies=@{}; $replies[$failure.cmd]=@{ExitCode=19;Text='Simulated error'}
            Assert-Scenario (Invoke-Scenario 'connect' @{} $replies) $failure.expected $failure.error
        }
    }
    Test-Case 'disconnected-no-success-after-30-immediate-replies' {
        $result=Invoke-Scenario 'connect' @{} @{'status'=@{ExitCode=0;Text='Status update: Disconnected'}}
        $evidence=Assert-Scenario $result ($order[0..7]+@(1..30|ForEach-Object{'status'})) 'Nenhum sucesso será informado'
        Assert-Check ($result.SleepCalls -eq 30 -and $result.ProxyCalls -eq 0) 'Polling/proxy divergente.'
        $evidence
    }
    Test-Case 'connected-with-nonproxy-port-blocks-success' {
        $result=Invoke-Scenario 'connect' @{ProxyFailure=$true}
        $evidence=Assert-Scenario $result ($order[0..7]+@(1..30|ForEach-Object{'status'})) 'Porta 40000 não é proxy SOCKS5'
        Assert-Check ($result.ProxyCalls -eq 30 -and $result.SleepCalls -eq 30) 'Probe não foi exigido.'
        $evidence
    }
    Test-Case 'mode-proxy-masque-fallback-succeeds' {
        $masqueOrder=@('--version','registration show','settings','mode proxy','tunnel protocol set MASQUE','mode proxy','proxy port 40000','settings','status','connect','status')
        $result=Invoke-Scenario 'connect' @{} @{'mode proxy'=@(@{ExitCode=1;Text='Error: Proxy mode only supports MASQUE (currently WireGuard)'},@{ExitCode=0;Text='Success'})}
        $evidence=Assert-Scenario $result $masqueOrder
        Assert-Check ($result.Output[0].connected -and $result.Output[0].proxy_ready) 'Fallback MASQUE não confirmou conexão.'
        $evidence
    }
    Test-Case 'mode-proxy-masque-fallback-protocol-failure-blocks' {
        $result=Invoke-Scenario 'connect' @{} @{'mode proxy'=@{ExitCode=1;Text='Proxy mode only supports MASQUE'};'tunnel protocol set MASQUE'=@{ExitCode=5;Text='Denied'}}
        Assert-Scenario $result @('--version','registration show','settings','mode proxy','tunnel protocol set MASQUE') 'tunnel protocol set MASQUE falhou'
    }
    Test-Case 'mode-proxy-masque-fallback-retry-still-fails' {
        $result=Invoke-Scenario 'connect' @{} @{'mode proxy'=@(@{ExitCode=1;Text='WireGuard protocol not supported in proxy mode'},@{ExitCode=2;Text='Still rejected'})}
        Assert-Scenario $result @('--version','registration show','settings','mode proxy','tunnel protocol set MASQUE','mode proxy') 'mode proxy falhou'
    }
} finally {
    $stopwatch.Stop()
    if ($realModule) { Remove-Module -ModuleInfo $realModule -Force -ErrorAction SilentlyContinue }
    Remove-Item -LiteralPath $script:TemporaryRoot -Recurse -Force
}
$passed=@($script:Cases|Where-Object{$_.passed}).Count; $failed=@($script:Cases|Where-Object{-not $_.passed}).Count
$unchanged=(Get-BytesHash ([IO.File]::ReadAllBytes($sourceFullPath))) -eq $sourceHash
$report=[ordered]@{schema_version=2;observed_at=[DateTime]::UtcNow.ToString('o');status=$(if($failed -eq 0 -and $unchanged){'offline_validation_passed'}else{'offline_validation_failed'});source=@{path=$sourceFullPath;sha256=$sourceHash;unchanged_during_run=$unchanged;functions=$records};summary=@{passed=$passed;failed=$failed;elapsed_ms=$stopwatch.ElapsedMilliseconds};cases=@($script:Cases.ToArray());loading=@{method='FunctionDefinitionAst only';top_level_switch_executed=$false;production_http_downloader_loaded=$false;production_process_runner_loaded=$false};simulation=@{real_algorithms=$names;mocked_dependencies=@('Get-WarpService','Save-WarpMsi','Assert-CloudflareSignature for workflow cases','Start-Process','Invoke-Warp','Test-WarpProxy','Start-Sleep');real_authenticode='Unsigned temporary file rejected with NotSigned';live_connection_proven=$false};boundaries=@{http_requests_made=$false;msi_executed=$false;warp_installed=$false;warp_connected=$false;engine_executed=$false;real_profile_modified=$false;registry_modified=$false;temporary_fixtures_removed=$true};limits=@('CLI/MSI/service/HTTP/proxy results in workflow cases are mocks.','Real unsigned-file Authenticode rejection and URI/settings parsers executed.','No real MSI, UAC, signed Cloudflare certificate, TCP proxy probe or warp-cli process executed in this suite.','Separate main transport evidence: analysis/warp-real-validation.json; it does not prove a fresh MSI install.')}
$null=[IO.Directory]::CreateDirectory([IO.Path]::GetFullPath($ReportDirectory))
$utf8=New-Object Text.UTF8Encoding($false)
[IO.File]::WriteAllText((Join-Path $ReportDirectory 'warp-validation.json'),($report|ConvertTo-Json -Depth 12),$utf8)
$lines=@('# Auto WARP — regressão offline do fluxo automático','',"Resultado: **$passed passaram; $failed falharam**. Tempo: $($stopwatch.ElapsedMilliseconds) ms.",'','Nenhum WARP, MSI, engine ou HTTP externo foi executado. Perfil real e registro não foram alterados.','',('Fonte SHA-256: `'+$sourceHash+'`.'),'','Os algoritmos de detecção, reutilização, MSI, registro, modo/porta e orquestração são carregados por FunctionDefinitionAst. Dependências externas são mocks em temporários. A verificação Authenticode real usa somente arquivo temporário sem assinatura. O switch final, downloader HTTP e runner de processos de produção não são carregados.','','## Casos','')
foreach($case in $script:Cases){$lines+='- `'+$case.id+'`: '+$(if($case.passed){'passou'}else{'FALHOU: '+$case.error})+'.'}
$lines+=@('','## Limites','','Reutilização instalada, registro preservado, criação somente na ausência, /passive com RunAs, erros 1603/1638/3010, status e probe são testados com dependências simuladas. Não demonstram download, assinatura Cloudflare real, UAC/MSI ou conexão real. As 30 verificações de erro não esperam segundos reais.','','O main registrou transporte real separado em analysis/warp-real-validation.json. Nenhuma reconexão foi feita por esta suíte. MSI real continua não testado. Detalhes em warp-validation.json.')
[IO.File]::WriteAllText((Join-Path $ReportDirectory 'warp-validation.md'),($lines -join "`n")+"`n",$utf8)
[pscustomobject]@{status=$report.status;passed=$passed;failed=$failed;elapsed_ms=$stopwatch.ElapsedMilliseconds;source_unchanged=$unchanged;live_warp_connected=$false}|ConvertTo-Json -Compress
if($failed -ne 0 -or -not $unchanged){throw 'Regressão offline falhou; consulte warp-validation.json.'}
