# Stop the backend listening on -Port, start this repo's backend detached (WMI, survives Orca restarts),
# and wait until http://127.0.0.1:<Port>/ answers 200. Called by scripts/restart-backend.sh.
param(
  [Parameter(Mandatory = $true)][string]$BackendDir,
  [Parameter(Mandatory = $true)][string]$LogFile,
  [Parameter(Mandatory = $true)][string]$JavaHome,
  [int]$Port = 8080,
  [int]$TimeoutSec = 300,
  [switch]$DryRun,
  [switch]$StopOnly
)
$ErrorActionPreference = 'Stop'
$runner = Join-Path $PSScriptRoot 'run-backend.ps1'

function Get-Proc([int]$id) { Get-CimInstance Win32_Process -Filter "ProcessId=$id" -ErrorAction SilentlyContinue }
function Test-BackendProc($p) {
  # Only processes that belong to the backend chain: app java, maven java, runner powershell.
  $p -and $p.Name -in @('java.exe', 'powershell.exe', 'pwsh.exe', 'cmd.exe') -and
    $p.CommandLine -match 'spring-boot|plexus-classworlds|start-backend\.ps1|run-backend\.ps1|egovframework|\\backend\\target\\classes'
}

# 1. Find the listener and walk up its backend parent chain (app java -> maven java -> runner powershell).
$targets = @()
$listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) {
  $p = Get-Proc $listener.OwningProcess
  if (-not $p -or $p.Name -ne 'java.exe') {
    throw "Port $Port is held by $($p.Name) (pid $($listener.OwningProcess)), not the backend java. Not touching it (SentinelEMS/UnicornPro?)."
  }
  while (Test-BackendProc $p) { $targets += $p; $p = Get-Proc $p.ParentProcessId }
}
if ($targets.Count -eq 0) { Write-Output "stop: nothing listening on $Port" }
foreach ($t in $targets) {
  $cmd = $t.CommandLine; if ($cmd.Length -gt 160) { $cmd = $cmd.Substring(0, 160) + '...' }
  Write-Output ("stop: pid {0} {1} :: {2}" -f $t.ProcessId, $t.Name, $cmd)
}

$startCmd = "powershell.exe -NoProfile -NoExit -ExecutionPolicy Bypass -File `"$runner`" -BackendDir `"$BackendDir`" -LogFile `"$LogFile`" -JavaHome `"$JavaHome`""
Write-Output "start: $startCmd"
Write-Output "health: GET http://127.0.0.1:$Port/ -> 200 within ${TimeoutSec}s"
if ($DryRun) { Write-Output 'dry-run: nothing stopped or started'; exit 0 }

# 2. Stop (top of chain first so the runner cannot respawn anything).
[array]::Reverse($targets)
foreach ($t in $targets) { Stop-Process -Id $t.ProcessId -Force -ErrorAction SilentlyContinue }
$deadline = (Get-Date).AddSeconds(30)
while ((Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 500 }
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { throw "Port $Port still in use after stop." }
if ($StopOnly) { Write-Output 'stopped'; exit 0 }

# 3. Start detached via WMI (same way as today's sessions).
$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $startCmd; CurrentDirectory = $BackendDir }
if ($r.ReturnValue -ne 0) { throw "Win32_Process.Create failed: $($r.ReturnValue)" }
Write-Output "started runner pid $($r.ProcessId), log $LogFile"

# 4. Wait for health.
$deadline = (Get-Date).AddSeconds($TimeoutSec)
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 3
  if (-not (Get-Proc $r.ProcessId)) { break }
  try {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 3
    if ($resp.StatusCode -eq 200) { Write-Output "healthy: http://127.0.0.1:$Port/ 200"; exit 0 }
  } catch { }
}
Write-Output "NOT healthy within ${TimeoutSec}s. Last log lines:"
if (Test-Path $LogFile) { Get-Content $LogFile -Tail 40 -Encoding Unicode }
exit 1
