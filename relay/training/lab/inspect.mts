/**
 * What happened? Postgres (truth) and the vendors' own records (the side effects), side by side.
 *   tsx training/lab/inspect.mts            # every lab run + vendor totals
 *   tsx training/lab/inspect.mts <runId>    # one run: steps, checkpoints, last events
 */
import "./_env.mts";
import { prisma } from "../../packages/db/src/index.ts";
import { orgCipher } from "../../apps/engine/src/secrets.ts";

const FARM = process.env.VENDOR_FARM_URL!;
const HEADERS: Record<string, (t: string) => Record<string, string>> = {
  mailpost: (t) => ({ authorization: `Bearer ${t}` }),
  sheetlite: (t) => ({ "x-sheetlite-key": t }),
  chatbox: (t) => ({ authorization: `Token ${t}` }),
  calendarlite: (t) => ({ authorization: `Bearer ${t}` }),
};

async function vendorSide(): Promise<Record<string, unknown[]>> {
  const cipher = await orgCipher("lab-org");
  const conns = await prisma.connection.findMany({ where: { orgId: "lab-org" } });
  const out: Record<string, unknown[]> = {};
  for (const c of conns) {
    const h = HEADERS[c.vendor](cipher.open(c.accessTokenEnc!));
    try {
      if (c.vendor === "mailpost") {
        const all: unknown[] = [];
        for (let p = 1; ; p++) {
          const b = (await (await fetch(`${FARM}/mailpost/v1/emails?page=${p}`, { headers: h })).json()) as { data: unknown[]; has_more: boolean };
          all.push(...b.data);
          if (!b.has_more) break;
        }
        out.emails = all;
      } else if (c.vendor === "chatbox") {
        out.chat = ((await (await fetch(`${FARM}/chatbox/api/messages`, { headers: h })).json()) as { messages: unknown[] }).messages;
      } else if (c.vendor === "calendarlite") {
        out.calendar = ((await (await fetch(`${FARM}/calendarlite/events`, { headers: h })).json()) as { events: unknown[] }).events;
      } else {
        const all: unknown[] = [];
        let cursor: number | null = 0;
        while (cursor !== null) {
          const b = (await (await fetch(`${FARM}/sheetlite/rows?cursor=${cursor}&limit=50`, { headers: h })).json()) as { rows: unknown[]; next_cursor: number | null };
          all.push(...b.rows);
          cursor = b.next_cursor;
        }
        out.rows = all;
      }
    } catch {
      out[c.vendor] = ["<farm unreachable>"];
    }
  }
  return out;
}

async function main() {
  const runId = process.argv[2]?.startsWith("--") ? undefined : process.argv[2];
  if (runId) {
    const run = await prisma.run.findUniqueOrThrow({
      where: { id: runId },
      include: { version: true, steps: { orderBy: { createdAt: "asc" } } },
    });
    const events = await prisma.runEvent.findMany({ where: { runId }, orderBy: { seq: "asc" } });
    console.log(`run ${run.id} status=${run.status} version=v${run.version?.version} started=${run.startedAt?.toISOString()} finished=${run.finishedAt?.toISOString()}`);
    console.table(
      run.steps.map((s) => ({
        stepId: s.stepId,
        status: s.status,
        key: s.idempotencyKey,
        committedAt: s.committedAt?.toISOString(),
        output: JSON.stringify(s.output)?.slice(0, 60),
      })),
    );
    console.log(`${events.length} events; last 12:`);
    for (const e of events.slice(-12)) {
      console.log(`  #${e.seq} ${e.at.toISOString()} ${e.type} ${e.stepId ?? ""} ${e.data ? JSON.stringify(e.data) : ""}`);
    }
  } else {
    const runs = await prisma.run.groupBy({ by: ["status"], _count: true, where: { relay: { orgId: "lab-org" } } });
    const events = await prisma.runEvent.count({ where: { run: { relay: { orgId: "lab-org" } } } });
    console.log("runs by status:", Object.fromEntries(runs.map((r) => [r.status, r._count])), `| run events: ${events}`);
  }
  const v = await vendorSide();
  console.log(`vendor side: emails=${v.emails?.length ?? "?"} chat=${v.chat?.length ?? "?"} rows=${v.rows?.length ?? "?"} calendar=${v.calendar?.length ?? "?"}`);
  if (process.argv.includes("--verbose") || runId) {
    for (const [k, list] of Object.entries(v)) console.log(`  ${k}:`, JSON.stringify(list).slice(0, 700));
  }
  await prisma.$disconnect();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
