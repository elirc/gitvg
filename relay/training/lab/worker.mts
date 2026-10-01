/**
 * Start the REAL engine worker (apps/engine/src/worker.ts) against the lab infra.
 *   tsx training/lab/worker.mts                 # this checkout's engine
 *   tsx training/lab/worker.mts ..\relay-inc-002  # an incident worktree's engine (see README "Incident worktrees")
 * Stop it with Ctrl+C (graceful drain) or kill the process hard to simulate a crash.
 */
import "./_env.mts";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const root = resolve(process.argv[2] ?? new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
console.log(`lab: starting engine from ${root}`);
await import(pathToFileURL(resolve(root, "apps/engine/src/worker.ts")).href);
