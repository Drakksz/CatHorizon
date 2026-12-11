param([string] $Project = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = 'Stop'
$source = Join-Path $Project 'native\installer\src\windows\launch.ps1'
$tokens = $null
$parseErrors = $null
$tree = [Management.Automation.Language.Parser]::ParseFile($source, [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count) { throw 'launch.ps1 syntax failed' }
$selection = $tree.FindAll({param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Get-LaunchEgress'}, $true)[0]
. ([ScriptBlock]::Create($selection.Extent.Text))
$networkSource = Join-Path $Project 'native\installer\src\windows\network.ps1'
$networkTree = [Management.Automation.Language.Parser]::ParseFile($networkSource, [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count) { throw 'network.ps1 syntax failed' }
$networkSelection = $networkTree.FindAll({param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Get-NetworkEgress'}, $true)[0]
if (-not $networkSelection) { throw 'Network egress resolver not found' }
. ([ScriptBlock]::Create($networkSelection.Extent.Text))
$guiStartup = $tree.FindAll({param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Invoke-LaunchWarpGui'}, $true)[0]
if (-not $guiStartup) { throw 'Launcher WARP GUI startup not found' }
$try = $tree.EndBlock.Statements | Where-Object {$_ -is [Management.Automation.Language.TryStatementAst]} | Select-Object -First 1
$branch = $try.Body.Statements | Where-Object {$_ -is [Management.Automation.Language.IfStatementAst] -and $_.Extent.Text -like '*Get-LaunchEgress*'} | Select-Object -First 1
if (-not $branch) { throw 'Tor startup guard not found' }
$prior = @{}
foreach ($name in @('LARPCODE_EGRESS','LARPCODE_FORCE_TOR','XDG_DATA_HOME','CATHORIZON_TOR_AUTO','CATHORIZON_TOR_PROXY','LARPCODE_TOR_BIN','LARPCODE_TOR_GEOIP','CATHORIZON_NETWORK_OPERATION','CATHORIZON_PROFILE_ROOT','CATHORIZON_NETWORK_CONFIG')) {
    $prior[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}
$rows = @(
    @{egress=$null;force=$null;settings=$null;expected='warp'},
    @{egress='warp';force='true';settings=@{egress='tor';forceTor=$true};expected='warp'},
    @{egress=' ToR ';force='false';settings=@{egress='warp';forceTor=$false};expected='tor'},
    @{egress='invalid';force='true';settings=@{egress='warp'};expected='tor'},
    @{egress='invalid';force=' FALSE ';settings=@{egress='tor'};expected='warp'},
    @{egress='';force='';settings=@{egress='tor';forceTor=$false};expected='tor'},
    @{egress=$null;force='invalid';settings=@{egress='warp';forceTor=$true};expected='warp'},
    @{egress=$null;force='on';settings=@{egress='warp'};expected='tor'},
    @{egress=$null;force='yes';settings=@{egress='warp'};expected='tor'},
    @{egress=$null;force='1';settings=@{egress='warp'};expected='tor'},
    @{egress=$null;force='off';settings=@{egress='tor'};expected='warp'},
    @{egress=$null;force='no';settings=@{egress='tor'};expected='warp'},
    @{egress=$null;force='0';settings=@{egress='tor'};expected='warp'},
    @{egress=$null;force=$null;settings=@{egress='TOR';forceTor=$false};expected='warp'},
    @{egress=$null;force=$null;settings=@{egress=' tor ';forceTor=$true};expected='tor'},
    @{egress=$null;force=$null;settings=@{egress=1;forceTor='true'};expected='warp'},
    @{egress=$null;force=$null;settings=@{forceTor=$true};expected='tor'},
    @{egress=$null;force=$null;settings=@{forceTor=$false};expected='warp'},
    @{egress=$null;force=$null;settings=@{forceTor='false'};expected='warp'}
)
$count = 0
try {
    foreach ($row in $rows) {
        [Environment]::SetEnvironmentVariable('LARPCODE_EGRESS', $row.egress, 'Process')
        [Environment]::SetEnvironmentVariable('LARPCODE_FORCE_TOR', $row.force, 'Process')
        if ((Get-LaunchEgress $row.settings) -cne $row.expected) { throw ('Selection mismatch: '+$count) }
        if ((Get-NetworkEgress $row.settings) -cne $row.expected) { throw ('Network/launcher selection mismatch: '+$count) }
        $count++
    }
    $fixtureModule = New-Module -ScriptBlock {
        function Get-FileHash { [pscustomobject]@{Hash='fixture-hash'} }
        function New-Object {
            param($TypeName)
            if ($TypeName -ne 'Net.Sockets.TcpListener') { throw 'Unexpected fixture constructor' }
            $listener = [pscustomobject]@{}
            $listener | Add-Member ScriptMethod Start {}
            $listener | Add-Member ScriptMethod Stop {}
            return $listener
        }
        function New-Item {}
        function Start-Process {
            $script:Boots++
            $value = [pscustomobject]@{HasExited=$false}
            $value | Add-Member ScriptMethod Refresh {}
            return $value
        }
        function Test-Path { return $true }
        function Select-String { return $true }
        function Start-Sleep { $script:Waits++ }
    }
    foreach ($case in @(@{mode='warp';capability=$true;boots=0}, @{mode='tor';capability=$false;boots=0}, @{mode='tor';capability=$true;boots=1})) {
        & $fixtureModule {
            param($Definition,$TorBlock,$Case)
            . ([ScriptBlock]::Create($Definition))
            $script:Boots=0
            $script:Waits=0
            $root='C:\fixture-only'
            $fixtureSupportRoot='C:\fixture-only\installer'
            $env:XDG_DATA_HOME='C:\fixture-only\data'
            $env:LARPCODE_EGRESS=$null
            $env:LARPCODE_FORCE_TOR=$null
            $settings=@{egress=$Case.mode;forceTor=$false}
            $config=@{enable_tor_auto=$Case.capability;tor_relative='engine\deps\tor\tor.exe';tor_sha256='fixture-hash'}
            # PSScriptRoot belongs to the source file; supply its synthetic location for this extracted block.
            . ([ScriptBlock]::Create($TorBlock.Replace('$PSScriptRoot', '$fixtureSupportRoot')))
            if ($script:Boots -ne $Case.boots -or $script:Waits -ne 0) { throw 'Tor startup branch regression' }
        } $selection.Extent.Text $branch.Extent.Text $case
        $count++
    }
    $launchCalls = @($try.Body.Statements | Where-Object { $_.Extent.Text -match '^Invoke-LaunchWarpGui\b' })
    $targetBranch = @($try.Body.Statements | Where-Object { $_ -is [Management.Automation.Language.IfStatementAst] -and $_.Extent.Text -match '^if \(\$Cli\)' })
    if ($launchCalls.Count -ne 1 -or $targetBranch.Count -ne 1 -or $launchCalls[0].Extent.StartOffset -ge $targetBranch[0].Extent.StartOffset) {
        throw 'GUI startup must run before launching CLI or desktop, including a reused engine'
    }
    $count++
    $launcherModule = New-Module -ScriptBlock {
        function Test-Path { return -not $script:Case.missing }
        function Invoke-LaunchNetworkScript([string] $Script) {
            $script:Calls++
            if ($Script -cne 'C:\fixture only (060)\network\start-warp.ps1') { throw 'Wrong bundled network startup path' }
            if ($env:CATHORIZON_NETWORK_OPERATION -cne 'startup-warp-gui' -or
                $env:CATHORIZON_PROFILE_ROOT -cne 'C:\fixture profile (060)' -or
                $env:CATHORIZON_NETWORK_CONFIG -cne 'C:\fixture only (060)\installer\network.json') { throw 'Launcher network contract mismatch' }
            if ($script:Case.error) { throw 'mock network failure' }
            return $script:Case.report
        }
    }
    $launcherCases = @(
        @{report=@{skipped=$false;gui=@{running=$true}};calls=1;ok=$true},
        @{report=@{skipped=$true;reason='Tor selected'};calls=1;ok=$true},
        @{report=@{skipped=$true;reason='autostart disabled'};calls=1;ok=$true},
        @{report=@{skipped=$false;gui=@{running=$false}};calls=1;ok=$false},
        @{report=@{skipped=$false};calls=1;ok=$false},
        @{report=@{skipped='true'};calls=1;ok=$false},
        @{report=@{skipped=$false;gui=@{running='true'}};calls=1;ok=$false},
        @{report=@{};calls=1;ok=$false},
        @{error=$true;calls=1;ok=$false},
        @{missing=$true;calls=0;ok=$false}
    )
    foreach ($case in $launcherCases) {
        & $launcherModule {
            param($Definition,$Case)
            . ([ScriptBlock]::Create($Definition))
            $script:Case=$Case
            $script:Calls=0
            $env:CATHORIZON_NETWORK_OPERATION='fixture-prior-operation'
            $env:CATHORIZON_PROFILE_ROOT='fixture-prior-profile'
            $env:CATHORIZON_NETWORK_CONFIG='fixture-prior-config'
            $failed=$false
            try { Invoke-LaunchWarpGui 'C:\fixture only (060)' 'C:\fixture profile (060)' 'C:\fixture only (060)\installer\network.json' }
            catch { $failed=$true }
            if ($failed -eq $Case.ok -or $script:Calls -ne $Case.calls) { throw 'Launcher result/error propagation differs' }
            if ($env:CATHORIZON_NETWORK_OPERATION -cne 'fixture-prior-operation' -or
                $env:CATHORIZON_PROFILE_ROOT -cne 'fixture-prior-profile' -or
                $env:CATHORIZON_NETWORK_CONFIG -cne 'fixture-prior-config') { throw 'Launcher changed inherited network environment' }
        } $guiStartup.Extent.Text $case
        $count++
    }
} finally {
    if ($launcherModule) { Remove-Module -ModuleInfo $launcherModule -Force }
    if ($fixtureModule) { Remove-Module -ModuleInfo $fixtureModule -Force }
    foreach ($name in $prior.Keys) { [Environment]::SetEnvironmentVariable($name, $prior[$name], 'Process') }
}
foreach ($name in $prior.Keys) {
    if ([Environment]::GetEnvironmentVariable($name, 'Process') -cne $prior[$name]) { throw 'Fixture environment not restored' }
}
[ordered]@{success=$true;syntax='PASS';cases=$count;selection_cases=$rows.Count;network_selection_parity=$true;guarded_tor_branch_cases=3;warp_gui_launcher_cases=$launcherCases.Count;gui_before_target_branch=$true;environment_restored=$true;real_processes_started=0;real_profile_read_or_written=$false;network_requests=0} | ConvertTo-Json -Compress
