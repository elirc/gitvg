# Relay durable-execution lab (real worker, real Postgres/Redis, the fake vendor farm)

Everything here was run on this laptop on 2026-09-24 (Docker Desktop, Node 22, pnpm 9.12). PowerShell from the repo root.

| File | What |
|---|---|
| `docker-compose.yml` | Postgres 16 on **:55442**, Redis 7 on **:56392** (`noeviction`). Project name `relay-training`. |
| `lab.ps1` | `up`, `farm [-Chaos json]`, `worker [-Root checkout]`, `kill-worker` (hard kill = SIGKILL-like), `stop`, `down` |
| `farm.mts` | The repo's MailPost/SheetLite/ChatBox/CalendarLite fakes on :4400. Chaos via `LAB_CHAOS` (`latencyMs`, `rate429`, `retryAfterSec`, `rate5xx`, `rateMalformed`). |
| `worker.mts` | Starts `apps/engine/src/worker.ts` of a checkout against the lab env. |
| `seed.mts` | Org + real OAuth connections + a published relay (`presets.mts`) + runs, enqueued like `POST /api/relays/:id/run`. |
| `inspect.mts` | Run/StepRun/RunEvent **and** what each vendor actually received. |
| `worktree-links.ps1` | Share this checkout's `node_modules` with an incident worktree via junctions (and remove them safely). |

## Setup (once, about 10 min)
```powershell
pnpm install --frozen-lockfile                      # done 2026-09-24 (private store); if @prisma/client "did not initialize": pnpm --filter @relay/db generate
.\training\lab\lab.ps1 up                           # containers + prisma db push
$tsx = ".\apps\engine\node_modules\.bin\tsx.cmd"
```

## Your first run (and your first bug)
```powershell
.\training\lab\lab.ps1 farm
.\training\lab\lab.ps1 worker; Get-Content training\lab\worker.log.err     # on main: it crashes. That's ladder J1.
& $tsx training/lab/seed.mts --runs 1                                        # on main: the Run is created, then the enqueue throws
```
To see a working engine before you've done J1, use the base branch in a worktree:
```powershell
git worktree add ..\relay-base training/base/engine-boots
.\training\lab\worktree-links.ps1 -Worktree ..\relay-base
.\training\lab\lab.ps1 worker -Root ..\relay-base
& $tsx training/lab/seed.mts --reset --runs 2 --root ..\relay-base
& $tsx training/lab/inspect.mts --verbose
```

## Incident worktrees
```powershell
git worktree add ..\relay-inc-003 training/incidents/003-checkpoint-read-skipped
.\training\lab\worktree-links.ps1 -Worktree ..\relay-inc-003
# … run the scenario in the brief, with -Root ..\relay-inc-003 on `worker` and --root on `seed.mts` …
# unit tests inside a worktree: use its own binary, not npx (npx picks up a global vitest):
#   cd ..\relay-inc-003\apps\engine; .\node_modules\.bin\vitest run
.\training\lab\worktree-links.ps1 -Worktree ..\relay-inc-003 -Remove          # FIRST remove the junctions…
git worktree remove ..\relay-inc-003                                          # …then the worktree
```
**Never** `Remove-Item -Recurse`, `rm -rf` or `rmdir /s` a worktree or a `node_modules`. A recursive delete follows the junction into the real `node_modules`, and pnpm links
point back into real source. `worktree-links.ps1 -Remove` deletes only the link itself.

## Useful probes
```powershell
docker exec relay-training-redis-1 redis-cli ZCARD bull:relay-runs:delayed
docker exec relay-training-redis-1 redis-cli HMGET bull:relay-runs:<jobId> stc atm ats data
docker exec relay-training-postgres-1 psql -U relay -c 'select status, count(*) from "Run" group by 1'
```
Redelivery after `kill-worker` takes ~30 to 60 s (BullMQ `lockDuration` 30 s + `stalledInterval` 30 s). That's why the scenarios wait 75 to 90 s.

## Clean up
`.\training\lab\lab.ps1 stop` then `.\training\lab\lab.ps1 down` (removes containers and the volume). The farm's data is in memory, so restarting it forgets tokens: re-run `seed.mts`.
