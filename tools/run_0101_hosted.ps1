# Use the same reviewed Windows VM containment rules with a distinct branch gate.
param(
    [Parameter(Mandatory)][ValidateSet('Apply','Verify','Remove')][string]$Mode,
    [Parameter(Mandatory)][ValidatePattern('^ch0100-[0-9a-f]{32}$')][string]$GroupId,
    [Parameter(Mandatory)][string]$DesktopExe,
    [Parameter(Mandatory)][string]$EngineExe
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:GITHUB_REPOSITORY -ne 'Drakksz/CatHorizon' -or
    $env:GITHUB_REF -ne 'refs/heads/qa/desktop-0101' -or $env:QA_RUNNER -ne 'github-hosted' -or
    $env:RUNNER_OS -ne 'Windows' -or $env:GITHUB_EVENT_NAME -ne 'push' -or $env:GITHUB_ACTOR -ne 'Drakksz') {
    throw 'Only the disposable Windows 2025 Actions QA job is allowed.'
}
$base = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'Temp'))
$pattern = '^' + [regex]::Escape($base) + '\\(?:opencode\\)?ch0100-[a-z0-9_]+\\sandbox\\stage\\app\\CatHorizon\.exe$'
if ($DesktopExe -notmatch $pattern -or $EngineExe -ne (Join-Path (Split-Path $DesktopExe) 'engine\opencode-cli.exe')) {
    throw 'Expected staged copies only.'
}
$policyPath = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
$policyName = 'CatHorizon.Desktop'
$policyValue = '--remote-debugging-port=49222'
$marker = Join-Path $env:RUNNER_TEMP "$GroupId.policy"
if ($Mode -eq 'Remove') {
    if (Test-Path -LiteralPath $marker -PathType Leaf) {
        $value = (Get-ItemProperty -LiteralPath $policyPath -Name $policyName -ErrorAction SilentlyContinue).$policyName
        if ($null -ne $value -and $value -ne $policyValue) { throw 'Unexpected WebView2 policy' }
        if ($null -ne $value) { Remove-ItemProperty -LiteralPath $policyPath -Name $policyName -ErrorAction Stop }
        Remove-Item -LiteralPath $marker
    }
    $rules = @(Get-NetFirewallRule -PolicyStore PersistentStore -ErrorAction Stop | Where-Object Group -eq $GroupId)
    foreach ($rule in $rules) {
        if ($rule.Name -notlike "$GroupId-*") { throw 'Unexpected firewall rule' }
        Remove-NetFirewallRule -PolicyStore PersistentStore -Name $rule.Name
    }
    foreach ($store in @('PersistentStore','ActiveStore')) {
        if (Get-NetFirewallRule -PolicyStore $store -ErrorAction Stop | Where-Object Group -eq $GroupId) {
            throw 'A test rule is still present.'
        }
    }
    return
}
$profiles = @(Get-NetFirewallProfile -PolicyStore ActiveStore)
if ($profiles.Count -ne 3 -or @($profiles | Where-Object { $_.Enabled -ne 'True' -or $_.AllowLocalFirewallRules -eq 'False' }).Count) {
    throw 'A Windows Firewall profile is disabled or local rules are forbidden.'
}
$browsers = @(foreach ($root in @(${env:ProgramFiles(x86)}, $env:ProgramFiles, $env:LOCALAPPDATA)) {
    $app = Join-Path $root 'Microsoft\EdgeWebView\Application'
    if (Test-Path -LiteralPath $app) {
        Get-ChildItem -Path "$app\*\msedgewebview2.exe" -File | ForEach-Object { $_.FullName }
    }
})
if (!$browsers.Count) { throw 'WebView2 Runtime missing.' }
if ($Mode -eq 'Apply') {
    $existingPolicy = (Get-ItemProperty -LiteralPath $policyPath -Name $policyName -ErrorAction SilentlyContinue).$policyName
    if ($null -ne $existingPolicy) { throw 'WebView2 policy slot is already occupied.' }
    if (!(Test-Path -LiteralPath $policyPath)) { New-Item -ItemType Directory -Path $policyPath -Force | Out-Null }
    New-Item -ItemType File -Path $marker -ErrorAction Stop | Out-Null
    New-ItemProperty -LiteralPath $policyPath -Name $policyName -PropertyType String -Value $policyValue -ErrorAction Stop | Out-Null
}
$programs = @($DesktopExe, $EngineExe, "$env:SystemRoot\System32\conhost.exe",
    "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe") + $browsers
$programs = @($programs | Sort-Object -Unique)
$ranges = @('0.0.0.1-126.255.255.255','128.0.0.0-255.255.255.255','::2-ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')
for ($i=0; $i -lt $programs.Count; $i++) {
    $program = $programs[$i]
    if (!(Test-Path -LiteralPath $program -PathType Leaf)) { throw 'Missing test executable' }
    $name = "$GroupId-$i"
    if ($Mode -eq 'Apply') {
        New-NetFirewallRule -PolicyStore PersistentStore -Name $name -Group $GroupId -DisplayName $name `
            -Direction Outbound -Action Block -Profile Any -Enabled True -Protocol Any `
            -Program $program -RemoteAddress $ranges | Out-Null
    }
    $policy = (Get-ItemProperty -LiteralPath $policyPath -Name $policyName -ErrorAction Stop).$policyName
    if ($policy -ne $policyValue) { throw 'WebView2 CDP policy changed.' }
    $rule = Get-NetFirewallRule -PolicyStore ActiveStore -Name $name
    $image = [Environment]::ExpandEnvironmentVariables(($rule | Get-NetFirewallApplicationFilter).Program)
    $remote = @(($rule | Get-NetFirewallAddressFilter).RemoteAddress)
    if ($image -ne $program -or $rule.Group -ne $GroupId -or $rule.Enabled -ne 'True' -or
        $rule.Action -ne 'Block' -or $rule.Direction -ne 'Outbound' -or $rule.Profile -ne 'Any' -or
        ($rule | Get-NetFirewallPortFilter).Protocol -ne 'Any' -or (Compare-Object $ranges $remote)) {
        throw 'Active per-program block differs from the requested test rules.'
    }
}
ConvertTo-Json -InputObject $programs -Compress
