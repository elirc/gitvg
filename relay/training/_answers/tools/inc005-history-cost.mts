/**
 * INC-005 measurement: how much does run history cost the read path?
 * Creates one synthetic run per size, fills RunEvent with heartbeat-shaped rows, and times the EXACT query
 * GET /api/runs/:id runs (apps/api/src/routes/runs.ts) plus the engine's `seq = count(*)` start-up query.
 *   tsx training/_answers/tools/inc005-history-cost.mts           (lab Postgres from training/lab/_env.mts)
 */
import "../../lab/_env.mts";
import { prisma } from "../../../packages/db/src/index.ts";

const SIZES = [10, 1_000, 10_000, 50_000];

async function time<T>(fn: () => Promise<T>, reps = 5): Promise<number> {
  const ms: number[] = [];
  for (let i = 0; i < reps; i++) {
    const t = performance.now();
    await fn();
    ms.push(performance.now() - t);
  }
  ms.sort((a, b) => a - b);
  return Math.round(ms[Math.floor(ms.length / 2)]);
}

async function main() {
  await prisma.organization.upsert({ where: { id: "lab-org" }, update: {}, create: { id: "lab-org", name: "Lab Org" } });
  const relay = await prisma.relay.create({ data: { orgId: "lab-org", name: "INC-005 history cost" } });
  for (const n of SIZES) {
    const run = await prisma.run.create({ data: { relayId: relay.id, status: "succeeded", trigger: {} } });
    for (let off = 0; off < n; off += 5_000) {
      const batch = Array.from({ length: Math.min(5_000, n - off) }, (_, i) => ({
        runId: run.id,
        seq: off + i,
        type: "step.heartbeat",
        stepId: "s0",
        data: { stepId: "s0", attempt: 1, elapsedMs: (off + i) * 1000 },
      }));
      await prisma.runEvent.createMany({ data: batch });
    }
    const detail = await time(() =>
      prisma.run.findUnique({
        where: { id: run.id },
        include: { relay: true, steps: { orderBy: { createdAt: "asc" } }, events: { orderBy: { seq: "asc" } } },
      }),
    );
    const bytes = JSON.stringify(
      await prisma.run.findUnique({ where: { id: run.id }, include: { events: { orderBy: { seq: "asc" } } } }),
    ).length;
    const count = await time(() => prisma.runEvent.count({ where: { runId: run.id } }));
    console.log(`events=${String(n).padStart(6)}  GET /api/runs/:id query p50=${String(detail).padStart(5)} ms  payload=${(bytes / 1024).toFixed(0).padStart(6)} KiB  count(*)=${count} ms`);
  }
  await prisma.relay.delete({ where: { id: relay.id } }); // cascades runs + events
  await prisma.$disconnect();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
