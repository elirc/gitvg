# Share the main checkout's installed node_modules with an incident worktree via JUNCTIONS (no second install).
#   .\training\lab\worktree-links.ps1 -Worktree ..\relay-inc-001          # add
#   .\training\lab\worktree-links.ps1 -Worktree ..\relay-inc-001 -Remove  # remove (do this BEFORE `git worktree remove`)
#
# SAFETY: a junction is removed with .Delete() on the link itself, which never touches the target.
# NEVER use Remove-Item -Recurse / rm -rf / rmdir /s on these paths: they follow the junction and delete the
# real node_modules (and pnpm workspace links point back into real source folders).
# Note: @relay/* workspace links inside these node_modules point at the MAIN checkout's packages/. Only
# apps/engine/src and apps/api/src are loaded from the worktree, which is where every incident diff lives.
param(
  [Parameter(Mandatory = $true)][string]$Worktree,
  [switch]$Remove
)
$main = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$wt = (Resolve-Path $Worktree).Path
$dirs = @("node_modules") + (Get-ChildItem -Directory (Join-Path $main "apps"), (Join-Path $main "packages") |
  Where-Object { Test-Path (Join-Path $_.FullName "node_modules") } |
  ForEach-Object { $_.FullName.Substring($main.Length + 1) + "\node_modules" })

foreach ($d in $dirs) {
  $link = Join-Path $wt $d
  if ($Remove) {
    $item = Get-Item $link -ErrorAction SilentlyContinue
    if ($item -and $item.LinkType -eq "Junction") { $item.Delete(); "removed $d" }
    elseif ($item) { Write-Warning "$link is not a junction - left alone" }
  } else {
    if (-not (Test-Path $link)) {
      New-Item -ItemType Junction -Path $link -Target (Join-Path $main $d) | Out-Null
      "linked $d"
    }
  }
}
