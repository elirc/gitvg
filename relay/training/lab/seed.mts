/**
 * Seed a lab org + OAuth connections (real code flow against the lab farm) + a published relay version,
 * then create runs and enqueue them exactly like POST /api/relays/:id/run does (truth first, then work).
 *
 *   tsx training/lab/seed.mts --runs 3                     # first call also publishes "welcome" as v1
 *   tsx training/lab/seed.mts --reset --preset welcome-sheet --runs 2   # new relay from another preset
 *   tsx training/lab/seed.mts --publish welcome-v2         # new published version on the SAME relay, no runs
 *   tsx training/lab/seed.mts --runs 1 --trigger "{\"email\":\"not-an-email\",\"name\":\"Bob\"}"
 *
 *   --root <checkout>   enqueue through THAT checkout's apps/api/src/queue.ts (e.g. an incident worktree).
 *                       Default: this checkout. On unfixed main this fails until you do ladder J1.
 *
 * Writes training/lab/.state.json (org/relay ids) so later calls reuse the same relay.
 */
import "./_env.mts";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { prisma, Prisma } from "../../packages/db/src/index.ts";
import { orgCipher } from "../../apps/engine/src/secrets.ts";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { presets } from "./presets.mts";

const STATE = new URL("./.state.json", import.meta.url);
const FARM = process.env.VENDOR_FARM_URL!;
const CLIENTS: Record<string, [string, string]> = {
  mailpost: ["relay-mailpost", "mailpost-secret"],
  sheetlite: ["relay-sheetlite", "sheetlite-secret"],
  chatbox: ["relay-chatbox", "chatbox-secret"],
  calendarlite: ["relay-calendarlite", "calendarlite-secret"],
};

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

async function oauthToken(vendor: string): Promise<string> {
  const [clientId, secret] = CLIENTS[vendor];
  const redirect = "http://lab.invalid/cb";
  const auth = await fetch(
    `${FARM}/${vendor}/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirect)}&scope=all&state=lab`,
    { redirect: "manual" },
  );
  const code = new URL(auth.headers.get("location")!).searchParams.get("code");
  const tok = await fetch(`${FARM}/${vendor}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ grant_type: "authorization_code", code, client_id: clientId, client_secret: secret, redirect_uri: redirect }),
  });
  const body = (await tok.json()) as { access_token?: string };
  if (!body.access_token) throw new Error(`oauth failed for ${vendor}: ${JSON.stringify(body)} (is farm.mts running?)`);
  return body.access_token;
}

async function main() {
  const root = resolve(arg("root") ?? process.env.LAB_ROOT ?? new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  const { enqueueRun, runQueue } = await import(pathToFileURL(resolve(root, "apps/api/src/queue.ts")).href);
  const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {};
  const orgId = "lab-org";
  await prisma.organization.upsert({ where: { id: orgId }, update: {}, create: { id: orgId, name: "Lab Org" } });

  // Fresh connections every seed (the farm forgets tokens when it restarts).
  const cipher = await orgCipher(orgId);
  await prisma.connection.deleteMany({ where: { orgId } });
  for (const vendor of Object.keys(CLIENTS)) {
    const token = await oauthToken(vendor);
    await prisma.connection.create({ data: { orgId, vendor, scopes: ["all"], accessTokenEnc: cipher.seal(token) } });
  }

  let relayId: string | undefined = state.relayId;
  let fresh = false;
  if (process.argv.includes("--reset") || !relayId || !(await prisma.relay.findUnique({ where: { id: relayId } }))) {
    relayId = (await prisma.relay.create({ data: { orgId, name: "Lab: signup welcome" } })).id;
    fresh = true;
  }
  const publish = arg("publish") ?? (fresh ? (arg("preset") ?? "welcome") : undefined);
  if (publish) {
    const last = await prisma.relayVersion.findFirst({ where: { relayId }, orderBy: { version: "desc" } });
    const v = await prisma.relayVersion.create({
      data: { relayId, version: (last?.version ?? 0) + 1, status: "published", definition: presets[publish] as Prisma.InputJsonValue },
    });
    console.log(`published ${publish} as v${v.version} (${v.id})`);
  }
  writeFileSync(STATE, JSON.stringify({ orgId, relayId }, null, 2));

  const runs = Number(arg("runs") ?? (arg("publish") ? 0 : 1));
  const version = await prisma.relayVersion.findFirst({ where: { relayId, status: "published" }, orderBy: { version: "desc" } });
  for (let i = 0; i < runs; i++) {
    const trigger = arg("trigger")
      ? JSON.parse(arg("trigger")!)
      : { email: `user${Date.now() % 100000}_${i}@example.com`, name: `User ${i}` };
    const run = await prisma.run.create({ data: { relayId, versionId: version!.id, status: "pending", trigger } });
    await enqueueRun(run.id);
    console.log(`run ${run.id} enqueued on v${version!.version} trigger=${JSON.stringify(trigger)}`);
  }
  await runQueue().close();
  await prisma.$disconnect();
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
