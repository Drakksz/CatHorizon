Option Explicit

Dim files, shell, support, powershell, command, exitCode
Set files = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
support = files.GetParentFolderName(WScript.ScriptFullName)
powershell = files.BuildPath(shell.ExpandEnvironmentStrings("%SystemRoot%"), "System32\WindowsPowerShell\v1.0\powershell.exe")
command = """" & powershell & """ -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & files.BuildPath(support, "launch.ps1") & """"

' WScript has no console. Keep the existing Tor lifetime and error handling in PowerShell.
exitCode = shell.Run(command, 0, True)
WScript.Quit exitCode
