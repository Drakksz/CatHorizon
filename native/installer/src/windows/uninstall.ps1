$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\')
$prefix = $root + '\'
$uninstallKey = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\CatHorizon'
$settingsKey = 'Software\CatHorizon'

function Assert-LocalPath([string] $Path) {
    $full = [IO.Path]::GetFullPath($Path)
    if ($full -ne $root -and -not $full.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Inventário de desinstalação contém caminho fora da instalação.'
    }
    $cursor = $full
    while ($cursor) {
        if (Test-Path -LiteralPath $cursor) {
            $item = Get-Item -LiteralPath $cursor -Force
            if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Link/junction recusado na desinstalação.' }
        }
        $parent = [IO.Path]::GetDirectoryName($cursor)
        if ($parent -eq $cursor) { break }
        $cursor = $parent
    }
    return $full
}

try {
    $null = Assert-LocalPath $root
    $owned = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'owned.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($owned.schema_version -ne 1 -or $owned.installer -ne 'cathorizon-rust' -or -not $owned.files) {
        throw 'Marcador de propriedade da instalação ausente ou inválido.'
    }
    $files = @()
    foreach ($relative in $owned.files) {
        if ([IO.Path]::IsPathRooted($relative) -or $relative -match '(^|[\/])\.\.?([\/]|$)|:') {
            throw 'Caminho relativo inválido no inventário da instalação.'
        }
        $files += Assert-LocalPath (Join-Path $root $relative)
    }
    $answer = [Windows.MessageBox]::Show(
        "Remover os arquivos registrados do CatHorizon em $root, seus atalhos e o segmento exato $root\bin do PATH do usuário?`n`nArquivos não registrados, dados pessoais e Cloudflare WARP serão preservados.",
        'Desinstalar CatHorizon', 'YesNo', 'Question', 'No')
    if ($answer -ne 'Yes') { exit 0 }

    # Apenas consulta caminhos; não encerra processos por nome nem acessa credenciais.
    foreach ($process in Get-CimInstance Win32_Process -Property ExecutablePath -ErrorAction Stop) {
        if ($process.ExecutablePath -and $process.ExecutablePath.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) {
            throw 'Há processos desta instalação em execução. Feche CatHorizon e sua CLI e tente novamente.'
        }
    }
    $uninstall = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey($uninstallKey)
    if ($null -eq $uninstall) { throw 'Registro de desinstalação ausente. Os arquivos não foram removidos.' }
    try { $registered = [string]$uninstall.GetValue('InstallLocation', '') } finally { $uninstall.Dispose() }
    if (-not $registered.TrimEnd('\').Equals($root, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Registro pertence a outra instalação. Os arquivos não foram removidos.'
    }

    $shell = New-Object -ComObject WScript.Shell
    foreach ($shortcutPath in $owned.shortcuts) {
        if (-not (Test-Path -LiteralPath $shortcutPath -PathType Leaf)) { continue }
        $shortcut = $shell.CreateShortcut($shortcutPath)
        $arguments = $shortcut.Arguments.Replace('/', '\')
        foreach ($launcherName in @('launch.ps1', 'launch.vbs')) {
            $launcher = Join-Path $root ('installer\' + $launcherName)
            if ($arguments.IndexOf('"' + $launcher + '"', [StringComparison]::OrdinalIgnoreCase) -ge 0) {
                Remove-Item -LiteralPath $shortcutPath -Force
                break
            }
        }
    }
    foreach ($file in $files | Where-Object { $_ -ne (Join-Path $PSScriptRoot 'owned.json') -and $_ -ne $PSCommandPath }) {
        if (Test-Path -LiteralPath $file -PathType Leaf) { Remove-Item -LiteralPath $file -Force }
    }

    $environment = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
    if ($null -ne $environment) {
        try {
            $old = $environment.GetValue('Path', $null, [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
            if ($null -ne $old) {
                $kind = $environment.GetValueKind('Path')
                $exact = Join-Path $root 'bin'
                $parts = @(([string]$old).Split(';') | Where-Object { -not $_.Trim().TrimEnd('\').Equals($exact, [StringComparison]::OrdinalIgnoreCase) })
                $environment.SetValue('Path', ($parts -join ';'), $kind)
            }
        } finally { $environment.Dispose() }
        try {
            if (-not ('CatHorizon.EnvBroadcast' -as [type])) {
                Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
namespace CatHorizon {
    public static class EnvBroadcast {
        [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam, uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);
    }
}
'@ -ErrorAction Stop
            }
            $broadcastResult = [UIntPtr]::Zero
            $null = [CatHorizon.EnvBroadcast]::SendMessageTimeout([IntPtr]0xffff, 0x001a, [UIntPtr]::Zero, 'Environment', 2, 1000, [ref]$broadcastResult)
        } catch {}
    }
    [Microsoft.Win32.Registry]::CurrentUser.DeleteSubKeyTree($uninstallKey, $false)
    # Remove somente os valores que este instalador escreveu no namespace próprio.
    $settings = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey($settingsKey, $true)
    if ($null -ne $settings) {
        try {
            $location = [string]$settings.GetValue('InstallLocation', '')
            if ($location.TrimEnd('\').Equals($root, [StringComparison]::OrdinalIgnoreCase)) {
                foreach ($value in @('InstallWarp', 'ConnectWarp', 'EnableTorAuto', 'InstallLocation')) { $settings.DeleteValue($value, $false) }
            }
        } finally { $settings.Dispose() }
    }
    Remove-Item -LiteralPath (Join-Path $PSScriptRoot 'owned.json') -Force
    Remove-Item -LiteralPath $PSCommandPath -Force
    $directories = @($files | ForEach-Object { [IO.Path]::GetDirectoryName($_) } | Sort-Object -Unique)
    foreach ($directory in $directories | Sort-Object Length -Descending) {
        $cursor = $directory
        while ($cursor -and ($cursor -eq $root -or $cursor.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase))) {
            if ((Test-Path -LiteralPath $cursor -PathType Container) -and -not (Get-ChildItem -LiteralPath $cursor -Force | Select-Object -First 1)) {
                Remove-Item -LiteralPath $cursor -Force
            } else { break }
            $cursor = [IO.Path]::GetDirectoryName($cursor)
        }
    }
    [Windows.MessageBox]::Show('CatHorizon removido. Dados pessoais, arquivos não registrados e WARP preservados. O PATH foi atualizado no registro do usuário para as próximas sessões.', 'CatHorizon', 'OK', 'Information') | Out-Null
} catch {
    [Windows.MessageBox]::Show($_.Exception.Message, 'CatHorizon — desinstalação incompleta', 'OK', 'Error') | Out-Null
    exit 1
}
