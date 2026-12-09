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
function CheckTarget([IntPtr]$handle,[uint32]$targetPid) {
  if(-not [CatHorizonPc]::IsWindow($handle) -or (Owner $handle) -ne $targetPid){throw 'Stale windowID or PID mismatch.'}
  if([CatHorizonPc]::GetAncestor($handle,2) -ne $handle){throw 'windowID must be a top-level window.'}
  if((Get-Process -Id $targetPid -ErrorAction Stop).SessionId -ne (Get-Process -Id $PID).SessionId){throw 'Other Windows sessions are not accessible.'}
  if(-not [CatHorizonPc]::IsWindowVisible($handle) -or [CatHorizonPc]::IsIconic($handle)){throw 'Target must be visible and not minimized.'}
  if(-not [CatHorizonPc]::IsWindowEnabled($handle)){throw 'Target is disabled by a modal dialog.'}
}
function Control([IntPtr]$root,[uint32]$targetPid,$value) {
  $control=Handle $value
  if((-not [CatHorizonPc]::IsChild($root,$control) -and $control -ne $root) -or (Owner $control) -ne $targetPid){throw 'Control is outside the explicit target window.'}
  if(-not [CatHorizonPc]::IsWindowVisible($control) -or -not [CatHorizonPc]::IsWindowEnabled($control)){throw 'Control is hidden or disabled.'}
  if(IsPassword $control){throw 'Password controls are not accessible.'}
  return $control
}
try {
  switch ([string]$payload.operation) {
    'status' {
      $result=@{supported=$true;platform='win32';backend='targeted-win32-messages';global_input=$false;clipboard=$false;requires_explicit_window=$true;limits=@('Client-area PrintWindow only; some apps return blank images.','Targeted window messages may be ignored by games, Chromium or custom controls.','No OS elevation, desktop-wide capture, global shortcuts or clipboard access.')}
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
      CheckTarget $root $targetPid
      switch ([string]$payload.operation) {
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
