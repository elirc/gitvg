# Types, runtime values, and compatibility

Model PublicCatalogKeyInput separately from a personalized request. Do not let an optional customerId disappear merely because a public-key helper does not know about it. A type can make two key families distinct, while runtime validation still checks values arriving from a URL.

Define a generation token containing key and generation, not just an integer. Explain why a token for product A cannot authorize filling product B even if both happen to have generation 2. A token’s type can reduce accidental misuse; it does not make it unforgeable across an untrusted boundary.

Describe key-version migration. If normalization changes, choose a new namespace or a controlled invalidation strategy so old and new processes do not disagree about the same key's meaning. Write an old/new fixture comparison before declaring a key refactor behavior-preserving.

## Contract worksheet

Write five concrete examples before coding: valid input, missing input, explicitly empty input, wrong primitive type, and a value valid yesterday but stale now. Record whether each is rejected, normalized, ignored, or accepted with a distinct outcome. “TypeScript catches it” is insufficient for JSON, browser storage, events, or a database row returned through an unchecked cast.

Use a discriminated union for outcomes that require different UI behavior. In a TypeScript practice file, make a consumer switch exhaustive and demonstrate which new variant should force a review. In GitJira, use its JSDoc and schema conventions rather than converting the project. Keep proposed type snippets in your practice work until you have verified the actual application contract.

Choose one backwards-compatibility risk: an old caller omits a new field, a saved object has an older shape, or an older client interprets a new outcome as success. Describe a migration or fallback and a test using an old fixture. A renamed property is a contract change even when all currently compiled callers are updated.
