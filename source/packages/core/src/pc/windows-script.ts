/** Targeted Win32 messages only: never SendInput, global mouse movement, elevation or clipboard reads. */
export const script = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class CatHorizonPc {
  public delegate bool EnumProc(IntPtr h, IntPtr p);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L,T,R,B; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X,Y; public POINT(int x,int y){X=x;Y=y;} }
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr p);
  [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr h, EnumProc cb, IntPtr p);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h,StringBuilder b,int n);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h,StringBuilder b,int n);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h,out RECT r);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h,uint f);
  [DllImport("user32.dll")] public static extern bool IsChild(IntPtr root,IntPtr h);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h,ref POINT p);
  [DllImport("user32.dll")] public static extern bool ScreenToClient(IntPtr h,ref POINT p);
  [DllImport("user32.dll")] public static extern IntPtr ChildWindowFromPointEx(IntPtr h,POINT p,uint flags);
  [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)] public static extern IntPtr SendMessageTimeout(IntPtr h,uint m,UIntPtr w,IntPtr l,uint flags,uint timeout,out UIntPtr result);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h,IntPtr dc,uint flags);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h,int command);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll",EntryPoint="GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr h,int index);
  public static void Message(IntPtr h,uint m,ulong w,long l) {
    UIntPtr result;
    if(SendMessageTimeout(h,m,new UIntPtr(w),new IntPtr(l),2,1500,out result)==IntPtr.Zero)
      throw new Exception("Target rejected or timed out; Windows integrity restrictions remain in force.");
  }
}
'@
function Handle($value) {
  if ([string]$value -notmatch '^0x[0-9a-fA-F]{1,16}$') { throw 'Explicit hexadecimal windowID/controlID required.' }
  return [IntPtr]::new([Convert]::ToInt64(([string]$value).Substring(2),16))
}
function Id([IntPtr]$handle) { return '0x'+$handle.ToInt64().ToString('x') }
function Owner([IntPtr]$handle) {
  [uint32]$targetPid=0
  [void][CatHorizonPc]::GetWindowThreadProcessId($handle,[ref]$targetPid)
  return $targetPid
}
function WindowClass([IntPtr]$handle) {
  $buffer=New-Object Text.StringBuilder 256
  [void][CatHorizonPc]::GetClassName($handle,$buffer,256)
  return $buffer.ToString()
}
function Rect([IntPtr]$handle) {
  $rectangle=New-Object CatHorizonPc+RECT
  if(-not [CatHorizonPc]::GetClientRect($handle,[ref]$rectangle)){throw 'Target client rectangle unavailable.'}
  return $rectangle
}
function IsPassword([IntPtr]$handle) {
  $class=WindowClass $handle
  if($class -notmatch '(?i)(^Edit$|\.EDIT\.|(?:^|\.)RichEdit)'){return $false}
  return (([CatHorizonPc]::GetWindowLongPtr($handle,-16).ToInt64() -band 0x20) -ne 0)
}
function CheckTarget([IntPtr]$handle,[uint32]$targetPid,[bool]$allowMinimized=$false) {
  if(-not [CatHorizonPc]::IsWindow($handle) -or (Owner $handle) -ne $targetPid){throw 'Stale windowID or PID mismatch.'}
  if([CatHorizonPc]::GetAncestor($handle,2) -ne $handle){throw 'windowID must be a top-level window.'}
  if((Get-Process -Id $targetPid -ErrorAction Stop).SessionId -ne (Get-Process -Id $PID).SessionId){throw 'Other Windows sessions are not accessible.'}
  if(-not [CatHorizonPc]::IsWindowVisible($handle) -or (-not $allowMinimized -and [CatHorizonPc]::IsIconic($handle))){throw 'Target must be visible and not minimized.'}
  if(-not [CatHorizonPc]::IsWindowEnabled($handle)){throw 'Target is disabled by a modal dialog.'}
}
function Control([IntPtr]$root,[uint32]$targetPid,$value) {
  $control=Handle $value
  if((-not [CatHorizonPc]::IsChild($root,$control) -and $control -ne $root) -or (Owner $control) -ne $targetPid){throw 'Control is outside the explicit target window.'}
  if(-not [CatHorizonPc]::IsWindowVisible($control) -or -not [CatHorizonPc]::IsWindowEnabled($control)){throw 'Control is hidden or disabled.'}
  if(IsPassword $control){throw 'Password controls are not accessible.'}
  return $control
}
function UiPassword($node) {
  $current=$node.Current
  return $current.IsPassword -or ($current.NativeWindowHandle -ne 0 -and (IsPassword ([IntPtr]::new($current.NativeWindowHandle))))
}
function UiNode($root,[uint32]$targetPid,$indices) {
  $node=[Windows.Automation.AutomationElement]::FromHandle($root)
  if($null -eq $node -or $node.Current.ProcessId -ne $targetPid){throw 'UI Automation target unavailable.'}
  if(@($indices).Count -gt 12){throw 'UI Automation path exceeds 12 levels.'}
  $walker=[Windows.Automation.TreeWalker]::ControlViewWalker
  foreach($index in @($indices)){
    if([int]$index -lt 0 -or [int]$index -gt 199){throw 'Invalid UI Automation path.'}
    $child=$walker.GetFirstChild($node)
    for($position=0;$position -lt [int]$index -and $null -ne $child;$position++){$child=$walker.GetNextSibling($child)}
    if($null -eq $child -or $child.Current.ProcessId -ne $targetPid){throw 'UI Automation path is stale or outside the target process.'}
    $node=$child
    if(UiPassword $node){throw 'Password UI Automation paths are not accessible.'}
  }
  if((UiPassword $node) -or -not $node.Current.IsEnabled -or $node.Current.IsOffscreen){throw 'UI Automation target is password, hidden or disabled.'}
  return $node
}
try {
  switch ([string]$payload.operation) {
    'status' {
      $result=@{supported=$true;platform='win32';backend='targeted-win32-and-uia';global_input=$false;clipboard=$false;requires_explicit_window=$true;limits=@('Client-area PrintWindow only; some apps return blank images.','Targeted window messages may be ignored by games, Chromium or custom controls.','UI Automation exposes metadata and explicit same-process Invoke/Value patterns; passwords and value reads are excluded.','Foreground changes require explicit focus; no OS elevation, desktop-wide capture, global shortcuts or clipboard access.')}
    }
    'list_windows' {
      $script:rows=New-Object Collections.Generic.List[object]
      $currentSession=(Get-Process -Id $PID).SessionId
      $callback=[CatHorizonPc+EnumProc]{param($handle,$unused)
        if($script:rows.Count -ge 100){return $false}
        $targetPid=Owner $handle
        if($null -ne $payload.pid -and $targetPid -ne [uint32]$payload.pid){return $true}
        if([CatHorizonPc]::IsWindowVisible($handle)){
          try {
            if((Get-Process -Id $targetPid -ErrorAction Stop).SessionId -eq $currentSession){
              $title=New-Object Text.StringBuilder 256
              [void][CatHorizonPc]::GetWindowText($handle,$title,256)
              $rect=Rect $handle
              $script:rows.Add(@{windowID=(Id $handle);pid=$targetPid;title=$title.ToString();className=(WindowClass $handle);width=$rect.R;height=$rect.B})
            }
          } catch { }
        }
        return $true
      }
      [void][CatHorizonPc]::EnumWindows($callback,[IntPtr]::Zero)
      $result=@{windows=@($script:rows.ToArray())}
    }
    default {
      $root=Handle $payload.windowID
      $targetPid=[uint32]$payload.pid
      CheckTarget $root $targetPid ($payload.operation -eq 'window_state' -and $payload.state -eq 'restore')
      switch ([string]$payload.operation) {
        'focus' {
          $accepted=[CatHorizonPc]::SetForegroundWindow($root)
          $focused=[CatHorizonPc]::GetForegroundWindow() -eq $root
          $result=@{windowID=(Id $root);pid=$targetPid;accepted=$accepted;focused=$focused;global_input=$false}
        }
        'window_state' {
          $states=@{minimize=6;maximize=3;restore=9}
          $state=[string]$payload.state
          if(-not $states.ContainsKey($state)){throw 'Unsupported target window state.'}
          [void][CatHorizonPc]::ShowWindowAsync($root,$states[$state])
          $result=@{windowID=(Id $root);pid=$targetPid;state=$state;dispatched=$true;global_input=$false}
        }
        'scroll' {
          $control=Control $root $targetPid $payload.controlID
          $steps=[int]$payload.steps
          if($steps -lt 1 -or $steps -gt 20){throw 'Scroll steps must be between 1 and 20.'}
          $direction=[string]$payload.direction
          if($direction -notin @('up','down','left','right')){throw 'Unsupported scroll direction.'}
          $message=if($direction -in @('left','right')){0x114}else{0x115}
          $line=if($direction -in @('up','left')){0}else{1}
          for($step=0;$step -lt $steps;$step++){
            CheckTarget $root $targetPid
            [void](Control $root $targetPid $payload.controlID)
            [CatHorizonPc]::Message($control,$message,$line,0)
          }
          $result=@{windowID=(Id $root);pid=$targetPid;controlID=(Id $control);direction=$direction;steps=$steps;dispatched=$true;global_input=$false}
        }
        {$_ -in @('inspect_ui','invoke_ui','set_ui_value')} {
          Add-Type -AssemblyName UIAutomationClient
          Add-Type -AssemblyName UIAutomationTypes
          if($payload.operation -eq 'inspect_ui'){
            $node=UiNode $root $targetPid @()
            $walker=[Windows.Automation.TreeWalker]::ControlViewWalker
            $queue=New-Object Collections.Generic.Queue[object]
            $queue.Enqueue(@{node=$node;path=@()})
            $rows=New-Object Collections.Generic.List[object]
            $truncated=$false
            while($queue.Count -gt 0 -and $rows.Count -lt 200){
              $entry=$queue.Dequeue();$current=$entry.node.Current
              if($current.ProcessId -ne $targetPid -or (UiPassword $entry.node)){continue}
              $patterns=@($entry.node.GetSupportedPatterns()|ForEach-Object{$_.ProgrammaticName})
              $rows.Add(@{elementPath=@($entry.path);name=$current.Name.Substring(0,[Math]::Min(180,$current.Name.Length));automationId=$current.AutomationId.Substring(0,[Math]::Min(180,$current.AutomationId.Length));controlType=$current.ControlType.ProgrammaticName;enabled=$current.IsEnabled;offscreen=$current.IsOffscreen;patterns=$patterns})
              $child=$walker.GetFirstChild($entry.node)
              if(@($entry.path).Count -ge 12){if($null -ne $child){$truncated=$true};continue}
              for($index=0;$null -ne $child -and $index -lt 200 -and $queue.Count -lt 200;$index++){
                if($child.Current.ProcessId -eq $targetPid -and -not (UiPassword $child)){$queue.Enqueue(@{node=$child;path=@($entry.path)+@($index)})}
                $child=$walker.GetNextSibling($child)
              }
              if($null -ne $child){$truncated=$true}
            }
            $result=@{windowID=(Id $root);pid=$targetPid;elements=@($rows.ToArray());truncated=($truncated -or $queue.Count -gt 0);values_read=$false}
          } else {
            CheckTarget $root $targetPid
            $node=UiNode $root $targetPid $payload.elementPath
            $pattern=$null
            if($payload.operation -eq 'invoke_ui'){
              if(-not $node.TryGetCurrentPattern([Windows.Automation.InvokePattern]::Pattern,[ref]$pattern)){throw 'Target does not support InvokePattern.'}
              $pattern.Invoke()
            } else {
              $value=[string]$payload.value
              if($value.Length -gt 4096 -or $value -match '[\x00-\x1f\x7f]'){throw 'UI value must contain at most 4096 characters without controls.'}
              if(-not $node.TryGetCurrentPattern([Windows.Automation.ValuePattern]::Pattern,[ref]$pattern) -or $pattern.Current.IsReadOnly){throw 'Target does not support a writable ValuePattern.'}
              $pattern.SetValue($value)
            }
            $result=@{windowID=(Id $root);pid=$targetPid;elementPath=@($payload.elementPath);dispatched=$true;values_read=$false;global_input=$false}
          }
        }
        'inspect' {
          $script:controls=New-Object Collections.Generic.List[object]
          $callback=[CatHorizonPc+EnumProc]{param($control,$unused)
            if($script:controls.Count -ge 100){return $false}
            if((Owner $control) -eq $targetPid -and [CatHorizonPc]::IsWindowVisible($control)){
              $class=WindowClass $control
              $password=IsPassword $control
              $script:controls.Add(@{controlID=(Id $control);className=$class;password=$password;enabled=[CatHorizonPc]::IsWindowEnabled($control)})
            }
            return $true
          }
          [void][CatHorizonPc]::EnumChildWindows($root,$callback,[IntPtr]::Zero)
          $result=@{windowID=(Id $root);pid=$targetPid;controls=@($script:controls.ToArray())}
        }
        'screenshot' {
          $rect=Rect $root
          if($rect.R -le 0 -or $rect.B -le 0 -or [long]$rect.R*$rect.B -gt 4194304){throw 'Target capture exceeds 4 megapixels or has no client area.'}
          $bitmap=New-Object Drawing.Bitmap $rect.R,$rect.B
          try {
            $graphics=[Drawing.Graphics]::FromImage($bitmap)
            try {
              $dc=$graphics.GetHdc()
              try {if(-not [CatHorizonPc]::PrintWindow($root,$dc,3)){throw 'PrintWindow failed; no desktop capture fallback.'}}
              finally {$graphics.ReleaseHdc($dc)}
            } finally {$graphics.Dispose()}
            $memory=New-Object IO.MemoryStream
            try {$bitmap.Save($memory,[Drawing.Imaging.ImageFormat]::Png);$png=[Convert]::ToBase64String($memory.ToArray())}
            finally {$memory.Dispose()}
            $result=@{windowID=(Id $root);pid=$targetPid;png=$png;width=$rect.R;height=$rect.B;mimeType='image/png'}
          } finally {$bitmap.Dispose()}
        }
        'click' {
          $rect=Rect $root
          $x=[int]$payload.x;$y=[int]$payload.y
          if($x -lt 0 -or $y -lt 0 -or $x -ge $rect.R -or $y -ge $rect.B){throw 'Coordinates are outside the explicit target client area.'}
          $point=New-Object CatHorizonPc+POINT $x,$y
          [void][CatHorizonPc]::ClientToScreen($root,[ref]$point)
          $control=$root
          for($depth=0;$depth -lt 20;$depth++){
            $relative=$point
            [void][CatHorizonPc]::ScreenToClient($control,[ref]$relative)
            $child=[CatHorizonPc]::ChildWindowFromPointEx($control,$relative,7)
            if($child -eq [IntPtr]::Zero -or $child -eq $control){break}
            $control=Control $root $targetPid (Id $child)
          }
          $control=Control $root $targetPid (Id $control)
          $relative=$point
          [void][CatHorizonPc]::ScreenToClient($control,[ref]$relative)
          $packed=([long]($relative.Y -band 65535) -shl 16) -bor ($relative.X -band 65535)
          CheckTarget $root $targetPid
          if((WindowClass $control) -match '(?i)(^Button$|\.BUTTON\.)'){
            [CatHorizonPc]::Message($control,0xF5,0,0)
          } else {
            [CatHorizonPc]::Message($control,0x201,1,$packed)
            [CatHorizonPc]::Message($control,0x202,0,$packed)
          }
          $result=@{windowID=(Id $root);pid=$targetPid;controlID=(Id $control);dispatched=$true;global_input=$false}
        }
        'type_text' {
          $control=Control $root $targetPid $payload.controlID
          $text=[string]$payload.text
          if($text.Length -gt 4096){throw 'Text exceeds 4096 UTF-16 code units.'}
          foreach($character in $text.ToCharArray()){
            if([char]::IsControl($character)){throw 'Control characters are not accepted by type_text.'}
          }
          foreach($character in $text.ToCharArray()){
            CheckTarget $root $targetPid
            [void](Control $root $targetPid $payload.controlID)
            [CatHorizonPc]::Message($control,0x102,[uint64][int]$character,1)
          }
          $result=@{windowID=(Id $root);pid=$targetPid;sent=$text.Length;global_input=$false}
        }
        'press_key' {
          $keys=@{Enter=13;Tab=9;Escape=27;Backspace=8;Delete=46;Left=37;Right=39;Up=38;Down=40;Home=36;End=35;Space=32}
          $key=[string]$payload.key
          if(-not $keys.ContainsKey($key)){throw 'Key or global modifier combination is not supported.'}
          $control=Control $root $targetPid $payload.controlID
          CheckTarget $root $targetPid
          [CatHorizonPc]::Message($control,0x100,[uint64]$keys[$key],1)
          [CatHorizonPc]::Message($control,0x101,[uint64]$keys[$key],1)
          $result=@{windowID=(Id $root);pid=$targetPid;key=$key;sent=$true;global_input=$false}
        }
        default {throw 'Unsupported PC operation.'}
      }
    }
  }
  @{ok=$true;result=$result}|ConvertTo-Json -Depth 8 -Compress
} catch {
  @{ok=$false;error=$_.Exception.Message}|ConvertTo-Json -Depth 4 -Compress
  exit 1
}
`
