<#
.SYNOPSIS
Checks the real WARP GUI startup operation without connecting or rotating WARP.
.DESCRIPTION
Without -Execute, prints the contract and performs no checks or writes. The caller
must supply approved hashes for the startup script, installed network options and
the three official Cloudflare executables. Output must be a new JSON file.

The frozen production functions are loaded by AST; Invoke-WarpStartup -GuiOnly
uses real signature/service/process APIs. No desktop host or engine is started.
Existing GUI processes are never closed. -ReopenOwnedGui permits closing only a
GUI process returned by this test's Start-Process call, held by an open process
handle and checked again by PID, start time, executable path and session. If WARP
hands off to a different process, reopening is reported as unexercised.

Exit codes: 0 = requested coverage passed; 1 = failed; 2 = skipped/incomplete.
Raw exceptions, paths, configuration, IPs, headers and credentials are not logged.
#>
[CmdletBinding()]
param(
    [switch] $Execute,
    [string] $NetworkScriptPath,
    [string] $ExpectedNetworkScriptSha256,
    [string] $NetworkConfigPath,
    [string] $ExpectedNetworkConfigSha256,
    [string] $ProfileRoot,
    [string] $WarpDirectory,
    [string] $ExpectedWarpCliSha256,
    [string] $ExpectedWarpServiceSha256,
    [string] $ExpectedWarpGuiSha256,
    [string] $ReportPath,
    [switch] $ReopenOwnedGui
)

if (-not $Execute) {
    [ordered]@{
        status = 'not_executed'
        execute_required = $true
        required_paths = @('NetworkScriptPath','NetworkConfigPath','ProfileRoot','WarpDirectory','ReportPath')
        required_hashes = @('ExpectedNetworkScriptSha256','ExpectedNetworkConfigSha256','ExpectedWarpCliSha256','ExpectedWarpServiceSha256','ExpectedWarpGuiSha256')
        operation = 'Invoke-WarpStartup -GuiOnly'
        optional_owned_reopen = [bool]$ReopenOwnedGui
        network_commands_allowed = $false
        preexisting_gui_may_be_closed = $false
    } | ConvertTo-Json -Compress
    return
}

$ErrorActionPreference = 'Stop'
$script:Stage = 'validate_arguments'
$locks = New-Object 'Collections.Generic.List[object]'
$script:OwnedGui = New-Object 'Collections.Generic.List[object]'
$module = $null
$reportStream = $null
$snapshots = @()
$environmentBefore = @{}
$environmentSet = $false
$guiClosedByTest = $false
$reportWritten = $false
$exitCode = 1
$report = [ordered]@{
    schema_version = 1
    version = '0.6.0'
    started_at_utc = [DateTime]::UtcNow.ToString('o')
    status = 'failed'
    success = $false
    scope = 'Frozen production WARP GUI functions with real local OS dependencies; no host/engine execution.'
    operation = 'Invoke-WarpStartup -GuiOnly'
    hashes = [ordered]@{}
    signature_verified = [ordered]@{}
    preexisting_gui_count = 0
    opened_when_absent = $false
    reused_existing_gui = $false
    repeat_call_reused_gui = $false
    owned_reopen_requested = [bool]$ReopenOwnedGui
    owned_reopen_exercised = $false
    owned_reopen_not_exercised_reason = 'not_requested'
    preexisting_gui_close_attempted = $false
    final_gui_running = $false
    process = $null
    skipped_reason = $null
    preference_files_unchanged = $null
    inherited_network_environment_restored = $null
    error_stage = $null
    boundaries = [ordered]@{
        warp_cli_commands_executed = 0
        connection_or_rotation_requested = $false
        service_start_or_stop_requested = $false
        preferences_written = $false
        external_proxy_started = $false
        host_engine_build_or_model_executed = $false
    }
    limits = @(
        'Process/session/path/signature are checked; panel visibility, connectivity and new IPs are not proved.',
        'A preexisting GUI is only reused; its closing/reopening is deliberately unexercised.',
        'Owned reopening requires the same retained process identity; a single-instance handoff does not confer ownership.',
        'The approved script functions are exercised directly; compiled desktop, VBS and launcher integration require separate main QA.',
        'Cloudflare GUI internals may contact Cloudflare; this harness issues no HTTP requests or WARP commands.'
    )
}

function Require([bool] $Condition) {
    if (-not $Condition) { throw 'WARP startup check failed; only the fixed stage is retained.' }
}

function Assert-NoLinks([string] $Path) {
    $cursor = [IO.Path]::GetFullPath($Path)
    while ($cursor) {
        if (Test-Path -LiteralPath $cursor) {
            $item = Get-Item -LiteralPath $cursor -Force
            Require (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -eq 0)
        }
        $cursor = [IO.Path]::GetDirectoryName($cursor)
    }
}

function File-Identity([string] $Path) {
    Assert-NoLinks $Path
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        Require (-not (Test-Path -LiteralPath $Path))
        return [pscustomobject]@{ exists = $false; bytes = 0; sha256 = $null }
    }
    [pscustomobject]@{
        exists = $true
        bytes = (Get-Item -LiteralPath $Path).Length
        sha256 = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
    }
}

function Lock-ApprovedFile([string] $Label, [string] $Path, [string] $Expected) {
    Require ($Expected -cmatch '^[a-fA-F0-9]{64}$')
    Assert-NoLinks $Path
    Require (Test-Path -LiteralPath $Path -PathType Leaf)
    $locked = [IO.File]::Open($Path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
    $locks.Add($locked)
    $observed = File-Identity $Path
    Require ($observed.sha256 -eq $Expected.ToLowerInvariant())
    $report.hashes[$Label] = [ordered]@{ sha256 = $observed.sha256; bytes = $observed.bytes }
}

function Confirm-CloudflareFile([string] $Label, [string] $Path) {
    $signature = Microsoft.PowerShell.Security\Get-AuthenticodeSignature -LiteralPath $Path
    Require ($signature.Status -eq 'Valid' -and $null -ne $signature.SignerCertificate)
    $publisher = $signature.SignerCertificate.GetNameInfo([Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false)
    Require ($publisher -match '^Cloudflare(?:,? Inc\.?)?$')
    $report.signature_verified[$Label] = $true
}

function Current-Gui {
    @(Get-Process -Name 'Cloudflare WARP' -ErrorAction SilentlyContinue | Where-Object {
        $_.SessionId -eq $script:CurrentSession -and
        [IO.Path]::GetFullPath($_.Path).Equals($script:ExpectedGui, [StringComparison]::OrdinalIgnoreCase)
    })
}

function Check-GuiReport([object] $Value) {
    Require ($null -ne $Value -and $Value.skipped -is [bool])
    if ($Value.skipped) { return }
    Require ($Value.gui.running -is [bool] -and $Value.gui.running -and $Value.gui.reused -is [bool])
    Require ($null -eq $Value.connection -and $Value.local_proxy.skipped -eq $true)
    Require ($Value.gui.pid -is [int] -or $Value.gui.pid -is [long])
    $matching = @(Current-Gui | Where-Object { $_.Id -eq $Value.gui.pid })
    Require ($matching.Count -eq 1)
    Confirm-CloudflareFile 'warp_gui' $script:ExpectedGui
    foreach ($process in $matching) { $process.Dispose() }
}

function Invoke-GuiOperation {
    & $module { Invoke-WarpStartup -GuiOnly }
}

try {
    Require ($env:OS -eq 'Windows_NT')
    foreach ($value in @($NetworkScriptPath,$NetworkConfigPath,$ProfileRoot,$WarpDirectory,$ReportPath)) {
        Require (-not [string]::IsNullOrWhiteSpace($value) -and [IO.Path]::IsPathRooted($value))
        Require (-not $value.StartsWith('\\') -and $value -notmatch '^[\\/]{2}[?.]')
        Assert-NoLinks $value
    }
    $NetworkScriptPath = [IO.Path]::GetFullPath($NetworkScriptPath)
    $NetworkConfigPath = [IO.Path]::GetFullPath($NetworkConfigPath)
    $ProfileRoot = [IO.Path]::GetFullPath($ProfileRoot)
    $WarpDirectory = [IO.Path]::GetFullPath($WarpDirectory)
    $ReportPath = [IO.Path]::GetFullPath($ReportPath)
    foreach ($protectedRoot in @($ProfileRoot,$WarpDirectory)) {
        Require (-not $ReportPath.StartsWith($protectedRoot.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase))
    }
    Require (-not $ReportPath.Equals($NetworkScriptPath,[StringComparison]::OrdinalIgnoreCase) -and
        -not $ReportPath.Equals($NetworkConfigPath,[StringComparison]::OrdinalIgnoreCase))
    Require (Test-Path -LiteralPath $ProfileRoot -PathType Container)
    Require (Test-Path -LiteralPath ([IO.Path]::GetDirectoryName($ReportPath)) -PathType Container)
    Require ([IO.Path]::GetExtension($ReportPath) -eq '.json')
    $reportStream = [IO.File]::Open($ReportPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)

    $script:Stage = 'verify_script_and_installation_hashes'
    $toolIdentity = File-Identity $PSCommandPath
    $report.hashes['harness'] = [ordered]@{ sha256=$toolIdentity.sha256; bytes=$toolIdentity.bytes }
    Lock-ApprovedFile 'network_script' $NetworkScriptPath $ExpectedNetworkScriptSha256
    Lock-ApprovedFile 'network_options' $NetworkConfigPath $ExpectedNetworkConfigSha256
    $programFiles = if ($env:ProgramW6432) { $env:ProgramW6432 } else { $env:ProgramFiles }
    Require (-not [string]::IsNullOrWhiteSpace($programFiles))
    $official = [IO.Path]::GetFullPath((Join-Path $programFiles 'Cloudflare\Cloudflare WARP'))
    Require ($WarpDirectory.TrimEnd('\').Equals($official.TrimEnd('\'), [StringComparison]::OrdinalIgnoreCase))
    $script:ExpectedGui = Join-Path $official 'Cloudflare WARP.exe'
    $cli = Join-Path $official 'warp-cli.exe'
    $service = Join-Path $official 'warp-svc.exe'
    Lock-ApprovedFile 'warp_cli' $cli $ExpectedWarpCliSha256
    Lock-ApprovedFile 'warp_service' $service $ExpectedWarpServiceSha256
    Lock-ApprovedFile 'warp_gui' $script:ExpectedGui $ExpectedWarpGuiSha256
    $script:Stage = 'verify_cloudflare_signatures'
    Confirm-CloudflareFile 'warp_cli' $cli
    Confirm-CloudflareFile 'warp_service' $service
    Confirm-CloudflareFile 'warp_gui' $script:ExpectedGui

    $script:Stage = 'snapshot_preferences'
    foreach ($entry in @(
        @{ label='network_options'; path=$NetworkConfigPath },
        @{ label='egress_preferences'; path=(Join-Path $ProfileRoot 'data\opencode\larpcode-settings.json') },
        @{ label='integration_preferences'; path=(Join-Path $ProfileRoot 'integrations.json') }
    )) {
        $snapshots += [pscustomobject]@{ label=$entry.label; path=$entry.path; before=(File-Identity $entry.path) }
    }
    $script:CurrentSession = [Diagnostics.Process]::GetCurrentProcess().SessionId
    $preexisting = @(Get-Process -Name 'Cloudflare WARP' -ErrorAction SilentlyContinue)
    $script:PreexistingPids = @($preexisting | ForEach-Object { $_.Id })
    foreach ($process in $preexisting) { $process.Dispose() }
    $initial = @(Current-Gui)
    $initialGuiPids = @($initial | ForEach-Object { $_.Id })
    $report.preexisting_gui_count = $initial.Count
    foreach ($process in $initial) { $process.Dispose() }

    $script:Stage = 'load_frozen_gui_operation'
    $tokens = $null
    $parseErrors = $null
    $tree = [Management.Automation.Language.Parser]::ParseFile($NetworkScriptPath, [ref]$tokens, [ref]$parseErrors)
    Require ($parseErrors.Count -eq 0)
    $names = @('Assert-CloudflareSignature','Get-WarpService','Get-WarpInstallation','Start-WarpGui',
        'Get-NetworkEgress','Get-WarpStartupPolicy','Invoke-WarpStartup')
    $definitions = @()
    foreach ($name in $names) {
        $nodes = @($tree.FindAll({param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst]}, $false) | Where-Object { $_.Name -ceq $name })
        Require ($nodes.Count -eq 1)
        $definitions += $nodes[0].Extent.Text
    }
    $module = New-Module -ArgumentList ($definitions -join "`n"),$script:ExpectedGui,$script:CurrentSession,$script:PreexistingPids,$script:OwnedGui -ScriptBlock {
        param($Definitions,$ExpectedGui,$CurrentSession,$PreexistingPids,$OwnedGui)
        . ([scriptblock]::Create($Definitions))
        $script:AllowedGui=$ExpectedGui
        $script:AllowedSession=$CurrentSession
        $script:Preexisting=$PreexistingPids
        $script:Owned=$OwnedGui
        function Connect-Warp { throw 'Connection is forbidden in the GUI-only check.' }
        function Invoke-Warp { throw 'WARP commands are forbidden in the GUI-only check.' }
        function Invoke-LocalProxyStartup { throw 'External proxy startup is forbidden in the GUI-only check.' }
        function Start-Process {
            [CmdletBinding()]
            param([string] $FilePath, [string] $WorkingDirectory, [switch] $PassThru)
            if (-not $PassThru -or -not $FilePath.Equals($script:AllowedGui, [StringComparison]::OrdinalIgnoreCase) -or
                -not $WorkingDirectory.Equals([IO.Path]::GetDirectoryName($script:AllowedGui), [StringComparison]::OrdinalIgnoreCase)) {
                throw 'An unexpected process launch was refused.'
            }
            $started = Microsoft.PowerShell.Management\Start-Process -FilePath $FilePath -WorkingDirectory $WorkingDirectory -PassThru
            try {
                if ($script:Preexisting -notcontains $started.Id) {
                    $null = $started.Handle
                    $launchedTicks = $started.StartTime.ToUniversalTime().Ticks
                    $held = [Diagnostics.Process]::GetProcessById($started.Id)
                    try {
                        $null = $held.Handle
                        if (-not $held.HasExited -and $held.StartTime.ToUniversalTime().Ticks -eq $launchedTicks -and
                            $held.SessionId -eq $script:AllowedSession -and
                            $held.Path.Equals($script:AllowedGui, [StringComparison]::OrdinalIgnoreCase)) {
                            $script:Owned.Add([pscustomobject]@{ process=$held; id=$held.Id; start_ticks=$held.StartTime.ToUniversalTime().Ticks })
                            $held=$null
                        }
                    } finally { if ($null -ne $held) { $held.Dispose() } }
                }
            } catch {
                # A single-instance bootstrap may exit immediately. Never infer ownership of its replacement.
            }
            return $started
        }
    }
    foreach ($name in @('CATHORIZON_NETWORK_OPERATION','CATHORIZON_PROFILE_ROOT','CATHORIZON_NETWORK_CONFIG')) {
        $environmentBefore[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
    }
    $environmentSet = $true
    $env:CATHORIZON_NETWORK_OPERATION = 'startup-warp-gui'
    $env:CATHORIZON_PROFILE_ROOT = $ProfileRoot
    $env:CATHORIZON_NETWORK_CONFIG = $NetworkConfigPath

    $script:Stage = 'real_gui_startup'
    $first = Invoke-GuiOperation
    Check-GuiReport $first
    if ($first.skipped) {
        $knownReasons = @('autostart disabled','Tor selected','optimized connection disabled','WARP not installed')
        Require ($knownReasons -ccontains $first.reason)
        $report.skipped_reason = $first.reason
        $report.owned_reopen_not_exercised_reason = 'preferences_or_installation_skipped'
        $report.status = 'skipped_preferences_or_installation'
        $exitCode = 2
    } else {
        if ($initial.Count -gt 0) {
            Require ($first.gui.reused -and $initialGuiPids -contains $first.gui.pid)
        }
        $report.reused_existing_gui = $initial.Count -gt 0 -and $first.gui.reused
        $report.opened_when_absent = $initial.Count -eq 0 -and -not $first.gui.reused
        $script:Stage = 'real_gui_reuse'
        $again = Invoke-GuiOperation
        Check-GuiReport $again
        Require (-not $again.skipped -and $again.gui.reused -and $again.gui.pid -eq $first.gui.pid)
        $report.repeat_call_reused_gui = $true
        $report.status = if ($initial.Count -gt 0) { 'passed_preexisting_reuse_only' }
            elseif ($report.opened_when_absent) { 'passed_open_and_reuse' } else { 'passed_concurrent_reuse_only' }
        if ($initial.Count -gt 0) { $report.owned_reopen_not_exercised_reason='preexisting_gui_preserved' }
        $report.success = $true
        $exitCode = 0

        if ($ReopenOwnedGui -and $initial.Count -eq 0) {
            $script:Stage = 'verify_exclusive_gui_ownership'
            $owned = @($script:OwnedGui | Where-Object { $_.id -eq $first.gui.pid })
            if ($owned.Count -ne 1) {
                $report.status = 'incomplete_owned_reopen'
                $report.success = $false
                $report.owned_reopen_not_exercised_reason='single_instance_handoff_or_exit_without_owned_handle'
                $exitCode = 2
            } else {
                $held = $owned[0].process
                $held.Refresh()
                Require (-not $held.HasExited -and $script:PreexistingPids -notcontains $held.Id)
                Require ($held.StartTime.ToUniversalTime().Ticks -eq $owned[0].start_ticks -and
                    $held.SessionId -eq $script:CurrentSession -and $held.Path.Equals($script:ExpectedGui, [StringComparison]::OrdinalIgnoreCase))
                $current = @(Current-Gui)
                Require ($current.Count -eq 1 -and $current[0].Id -eq $held.Id)
                foreach ($process in $current) { $process.Dispose() }
                $script:Stage = 'close_only_retained_owned_gui'
                # The open handle identifies the launched process even if its PID is later recycled.
                $guiClosedByTest = $true
                $held.Kill()
                Require ($held.WaitForExit(5000))
                $remaining = @(Current-Gui)
                Require ($remaining.Count -eq 0)
                $script:Stage = 'real_owned_gui_reopen'
                $reopened = Invoke-GuiOperation
                Check-GuiReport $reopened
                Require (-not $reopened.skipped -and -not $reopened.gui.reused)
                $guiClosedByTest = $false
                $report.owned_reopen_exercised = $true
                $report.owned_reopen_not_exercised_reason = $null
                $report.status = 'passed_owned_open_reuse_and_reopen'
            }
        }
    }
} catch {
    $report.status = 'failed'
    $report.success = $false
    $report.error_stage = $script:Stage
    $exitCode = 1
} finally {
    if ($guiClosedByTest -and $null -ne $module) {
        try { $recovery = Invoke-GuiOperation; Check-GuiReport $recovery } catch { }
    }
    if ($null -ne $module) {
        try {
            $finalGui = @(Current-Gui)
            $report.final_gui_running = $finalGui.Count -gt 0
            if ($report.final_gui_running) {
                $report.process = [ordered]@{ pid=$finalGui[0].Id; current_session_verified=($finalGui[0].SessionId -eq $script:CurrentSession);
                    official_path_verified=$true; signature_verified=($report.signature_verified['warp_gui'] -eq $true) }
            }
            foreach ($process in $finalGui) { $process.Dispose() }
            if ($report.success -and -not $report.final_gui_running) { throw 'GUI did not remain running.' }
        } catch {
            $report.status='failed'; $report.success=$false; $report.error_stage='final_gui_observation'; $exitCode=1
        }
    }
    if ($snapshots.Count -gt 0) {
        try {
            $unchanged = $true
            foreach ($entry in $snapshots) {
                $after = File-Identity $entry.path
                if ($entry.before.exists -ne $after.exists -or $entry.before.bytes -ne $after.bytes -or $entry.before.sha256 -ne $after.sha256) { $unchanged=$false }
            }
            $report.preference_files_unchanged = $unchanged
            if (-not $unchanged) { throw 'Preference identity changed; do not overwrite or restore it.' }
        } catch {
            $report.status='failed'; $report.success=$false; $report.error_stage='preference_preservation'; $exitCode=1
        }
    }
    if ($environmentSet) {
        foreach ($name in $environmentBefore.Keys) { [Environment]::SetEnvironmentVariable($name,$environmentBefore[$name],'Process') }
        $report.inherited_network_environment_restored = $true
        foreach ($name in $environmentBefore.Keys) {
            if ([Environment]::GetEnvironmentVariable($name,'Process') -cne $environmentBefore[$name]) { $report.inherited_network_environment_restored=$false }
        }
        if (-not $report.inherited_network_environment_restored) {
            $report.status='failed'; $report.success=$false; $report.error_stage='environment_restoration'; $exitCode=1
        }
    }
    foreach ($ownedEntry in $script:OwnedGui) { $ownedEntry.process.Dispose() }
    if ($null -ne $module) { Remove-Module -ModuleInfo $module -Force -ErrorAction SilentlyContinue }
    foreach ($locked in $locks) { $locked.Dispose() }
    $report.finished_at_utc = [DateTime]::UtcNow.ToString('o')
    if ($null -ne $reportStream) {
        try {
            $encoding = New-Object Text.UTF8Encoding($false)
            $bytes = $encoding.GetBytes(($report | ConvertTo-Json -Depth 8) + "`n")
            $reportStream.Write($bytes,0,$bytes.Length)
            $reportStream.Flush()
            $reportWritten = $true
        } catch {
            $report.status='failed'; $report.success=$false; $report.error_stage='report_write_failed'; $exitCode=1
        } finally { $reportStream.Dispose() }
    }
}

[ordered]@{ status=$report.status; success=$report.success; error_stage=$report.error_stage;
    report_written=$reportWritten; final_gui_running=$report.final_gui_running;
    owned_reopen_exercised=$report.owned_reopen_exercised } | ConvertTo-Json -Compress
exit $exitCode
