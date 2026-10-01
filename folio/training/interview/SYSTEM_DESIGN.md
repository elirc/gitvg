# System design: take Folio to 50×, multi-region, enterprise tenants

**Prompt (45 min):** "Folio today is one Node process holding every live document in memory, Postgres storing one blob per doc, and
browsers with IndexedDB. Design it for 50× the users, EU + US regions with data residency, and enterprise tenants with SSO and audit."

Start from the real code: `apps/api/src/yroom.ts` (rooms), `ws.ts` (gateway + persistence), `packages/collab/src/provider.ts` (client
protocol), `schema.prisma` (DocState, VersionSnapshot). Your ladder S1/S2/S3 docs are your notes.

## Pressure points the interviewer will push on
1. **Where does document X live?** Sticky routing by docId vs leases vs pub/sub. What happens during rebalancing: two owners at once? Why is that survivable
   for a CRDT, and what does it cost?
2. **Multi-region:** a doc edited from Frankfurt and Virginia at the same time. One home region per doc (by tenant residency) with cross-region clients
   paying latency? Or active-active rooms exchanging updates? Residency says EU tenant data must not be *stored* in the US: does a US
   relay that holds the doc in memory count?
3. **Durability contract:** what is "acknowledged" (today there's no ack at all)? What's lost if a region fails mid-flush?
4. **Tenant isolation:** a noisy tenant's 5,000-person all-hands doc. Per-tenant admission limits, per-room awareness coalescing, and room size caps.
5. **Audit:** "who changed paragraph 3 on Tuesday?" Yjs `clientID` isn't identity (incident 002). What do you record, where, and at what write cost?
6. **Schema evolution across a fleet** of tabs that live for days (incident 005): versions in the handshake, expand/contract for bundles.
7. **Cost:** per-update CPU is O(document) today (review R10). What does 50× do to that, and what's your write path instead?
8. **Search** at 50×: `searchText` extraction on the socket path → an outbox + worker + per-tenant index.

## Follow-ups to expect
- "A region is down for 20 minutes. Clients keep typing offline. What happens on recovery, message by message?"
- "Your lease store (Redis) is partitioned from half the instances. Walk me through it."
- "A customer demands a hard delete of a document (GDPR). What about the copies in 800 IndexedDBs?"
- "Why not OT like Google Docs?"

Scoring: see `MOCK_DEFENSE.md`. Strong answers name a mechanism and a number for each point, and admit which parts would need a spike.
