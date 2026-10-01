# Lab process control (PowerShell). Logs + PIDs go to training\lab\*.log / .pids (gitignored).
#   .\training\lab\lab.ps1 up                         # docker: Postgres :55442 + Redis :56392, then prisma db push
#   .\training\lab\lab.ps1 farm  [-Chaos '{"mailpost":{"latencyMs":4000}}']
#   .\training\lab\lab.ps1 worker [-Root ..\relay-inc-003]   # engine from a checkout (default: this one)
#   .\training\lab\lab.ps1 kill-worker                # SIGKILL-equivalent: no drain, no finally blocks
#   .\training\lab\lab.ps1 stop                       # stop farm + worker
#   .\training\lab\lab.ps1 down                       # remove the lab containers and their volume
param(
  [Parameter(Position = 0, Mandatory = $true)][ValidateSet("up", "farm", "worker", "kill-worker", "stop", "down")][string]$Cmd,
  [string]$Root,
  [string]$Chaos = ""
)
$lab = $PSScriptRoot
$main = (Resolve-Path (Join-Path $lab "..\..")).Path
$tsx = Join-Path $main "apps\engine\node_modules\.bin\tsx.cmd"
$compose = Join-Path $lab "docker-compose.yml"

function Stop-Tree([int]$procId) {
  Get-CimInstance Win32_Process -Filter "ParentProcessId=$procId" | ForEach-Object { Stop-Tree $_.ProcessId }
  Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
}
function Start-Lab([string]$name, [string[]]$argv) {
  $log = Join-Path $lab "$name.log"
  $p = Start-Process -FilePath $tsx -ArgumentList $argv -WorkingDirectory $main -PassThru -WindowStyle Hidden `
    -RedirectStandardOutput $log -RedirectStandardError "$log.err"
  Set-Content -Path (Join-Path $lab "$name.pids") -Value $p.Id
  "$name started (pid $($p.Id)); log: $log"
}
function Stop-Lab([string]$name) {
  $f = Join-Path $lab "$name.pids"
  if (Test-Path $f) { Stop-Tree ([int](Get-Content $f)); Remove-Item $f; "$name stopped" }
}

switch ($Cmd) {
  "up" {
    docker compose -p relay-training -f $compose up -d --wait
    Push-Location (Join-Path $main "packages\db")
    $env:DATABASE_URL = "postgresql://relay:relay@localhost:55442/relay?schema=public"
    npx prisma db push --skip-generate
    Pop-Location
  }
  "farm" { $env:LAB_CHAOS = $Chaos; Start-Lab "farm" @("training/lab/farm.mts") }
  "worker" {
    $argv = @("training/lab/worker.mts"); if ($Root) { $argv += (Resolve-Path $Root).Path }
    Start-Lab "worker" $argv
  }
  "kill-worker" { Stop-Lab "worker" }
  "stop" { Stop-Lab "worker"; Stop-Lab "farm" }
  "down" { docker compose -p relay-training -f $compose down -v }
}
