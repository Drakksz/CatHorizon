param([string] $Project = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = 'Stop'
$source = Join-Path $Project 'native\installer\src\windows\launch.ps1'
$tokens = $null
$parseErrors = $null
$tree = [Management.Automation.Language.Parser]::ParseFile($source, [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count) { throw 'launch.ps1 syntax failed' }
$selection = $tree.FindAll({param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Get-LaunchEgress'}, $true)[0]
. ([ScriptBlock]::Create($selection.Extent.Text))
$try = $tree.EndBlock.Statements | Where-Object {$_ -is [Management.Automation.Language.TryStatementAst]} | Select-Object -First 1
$branch = $try.Body.Statements | Where-Object {$_ -is [Management.Automation.Language.IfStatementAst] -and $_.Extent.Text -like '*Get-LaunchEgress*'} | Select-Object -First 1
if (-not $branch) { throw 'Tor startup guard not found' }
$prior = @{}
foreach ($name in @('LARPCODE_EGRESS','LARPCODE_FORCE_TOR','XDG_DATA_HOME','CATHORIZON_TOR_AUTO','CATHORIZON_TOR_PROXY','LARPCODE_TOR_BIN','LARPCODE_TOR_GEOIP')) {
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
} finally {
    foreach ($name in $prior.Keys) { [Environment]::SetEnvironmentVariable($name, $prior[$name], 'Process') }
}
foreach ($name in $prior.Keys) {
    if ([Environment]::GetEnvironmentVariable($name, 'Process') -cne $prior[$name]) { throw 'Fixture environment not restored' }
}
[ordered]@{success=$true;syntax='PASS';cases=$count;selection_cases=$rows.Count;guarded_tor_branch_cases=3;environment_restored=$true;real_processes_started=0;real_profile_read_or_written=$false;network_requests=0} | ConvertTo-Json -Compress
