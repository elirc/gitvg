# Sealed: M1 reference (verified 2026-09-24)

## The bug, precisely
- `Provider.startSync` (`provider.ts:43-47`) **detaches** the local relay and sends `sync1`. `finishSync` (`:60-66`) re-attaches it
  after `sync2`. Any local update emitted in between is never sent. While offline, the relay is attached but
  `wsSend` drops frames on a closed socket (`collab.ts:69-71`).
- The server never sends `sync1` (no `writeSyncStep1` in `apps/api`), so the handshake only **pulls** server → client.
  Nothing ever asks the client for what it has.
- The client's next live update depends on the dropped structs (the same client's earlier clocks), so the server parks it in
  `store.pendingStructs` (probe: `pending: true`). Other clients never see it. `encodeStateAsUpdate` includes pending structs, so it's
  persisted in limbo. From then on, that client's edits are invisible to everyone until something delivers the missing range.
- A second route to the same outcome: the first `sync1` is dropped when it arrives before `rooms.join` resolves (`ws.ts:45-54`,
  `yroom.ts:102-103`). Then there's no `sync2`, `synced` stays false, and the relay is never attached for that session. It's in scope for the
  property test (the harness can model "message before join"). The fix belongs in `ws.ts` (buffer until joined).

## Measured
Property test (3 clients, random edit/toggle/pump steps, fast-check, 200 runs) through the real `Provider` and `YRooms`:
- `main`: **fails on the first generated case**. Shrunk counterexample: `[{c:0, kind:"edit", at:0, text:"a"}]`, i.e. a single edit
  typed before the first handshake round trip is delivered.
- With the fix below: **200/200 converge**.

## Fix (O(delta), backward-compatible)
```ts
// apps/api/src/yroom.ts, end of join(): ask the client for what WE lack.
this.sendTo(socket, writeSyncStep1(room.doc));

// packages/collab/src/provider.ts: keep the relay attached across handshakes (don't detach in startSync).
private startSync(): void {
  this.synced = false;
  if (!this.localListener) this.attachLocal(); // edits typed during the handshake go out live
  this.transport.send(writeSyncStep1(this.doc));
}
private finishSync(): void {
  for (const b of this.gapBuffer) readSyncMessage(this.doc, b, "remote");
  this.gapBuffer = [];
  this.synced = true;
}
```
The client already answers a `sync1` with `sync2 = diffUpdate(doc, serverSV)` (`protocol.ts:72-73`, `provider.ts:55-56`). That's
**exactly** the offline delta. The server already applies `sync2` if `canEdit` (`yroom.ts:112-120`). Old clients against the new
server: they reply to `sync1` too (same code), so the server change can ship first. That's the right order.
`ws.ts`: queue messages per socket until `join` resolves, then replay them (or register `on('message')` after join and buffer at the socket level).

**Already-affected users:** their IndexedDB holds the edits. On next open, IDB loads them into the Y.Doc, the server's `sync1` pulls the
delta, and they're recovered automatically. Add a test: build the client from a stored state that the server lacks, connect, and assert the server has it.

## Reference property test (sketch; place in `apps/api/src/sync.property.test.ts`)
```ts
type Step = { c: number; kind: "edit" | "toggle" | "pump"; at: number; text: string };
class Sock { OPEN = 1; readyState = 1; inbox: string[] = []; send(d: string) { if (this.readyState === 1) this.inbox.push(d); } }
// each client: new Y.Doc + Provider whose transport pushes into `outbox` only while its socket is open
// pump(c): outbox → rooms.handle(sock, m); sock.inbox → provider onMessage (skip awareness)
// toggle: online → sock.readyState=3, rooms.leave(sock), outbox cleared  |  offline → new Sock, await rooms.join, open()
// end: reconnect everyone, pump 6 rounds, compare server (from persisted state) + all clients' getText("t")
fc.assert(fc.asyncProperty(fc.array(stepArb, { minLength: 1, maxLength: 30 }), async (steps) => {
  const finals = await run(steps);
  for (const f of finals) expect(f).toBe(finals[0]);
}), { numRuns: 200 });
```
The persistence stub must be real (`Map` of docId → state). With `async () => null` the room forgets everything on `leave`, and
you'll chase a phantom bug.

## Explain-before-touching answers (short)
3. The server parks it in `pendingStructs`, and other clients receive the relayed update but park it too. Nobody renders it.
4. Server `sync1` → client `sync2(diff)`. `diffUpdate`/`diffReconnectPayload` already compute it.
6. It never instantiates `Provider` or `YRooms`. It exchanges `Y.Doc` updates directly and even does a final full-state exchange
   "to be certain", which hides every transport bug by construction.

## Rubric
Pass: a red test first, an O(delta) fix, a property test through the real classes, docs updated, recovery of already-affected users addressed.
Strong: noticed the `ws.ts` early-message race; shipped the server half first for compatibility; kept shrunk counterexamples as examples.
Fail: sends `encodeStateAsUpdate(doc)` on reconnect (incident 004), or tests with bare `Y.Doc`s again.
