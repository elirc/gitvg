# Sealed reasoning guide

Attempt both labs and write the investigation hypotheses before reading. These answers concern only this expansion, not the existing Opus incidents.

## Canonical public keys

The lab trims store ID but preserves case. Locale is lowercased and restricted; currency is uppercased and restricted; query text is trimmed, whitespace-collapsed, and lowercased. JSON serialization of a versioned tuple preserves field boundaries. Different currencies and stores must produce different keys even if the product text matches.

These normalization decisions are part of the teaching contract. If real search is case-sensitive or locale-sensitive in a different way, the helper must change. Unknown tracking parameters can be ignored only because they are explicitly outside this model’s output dependencies.

## Revoking a pending fill

Capture returns a key/generation token. Invalidate increments that key’s generation and removes any stored value. Fill compares the captured generation to the current one and refuses if they differ. Invalidation must advance even for a missing value because a pending loader may exist.

Two invalidations simply move the current generation further away; the old token remains invalid. A token for one key does not fill another because fill uses its embedded key. The reference permits multiple fills within one unchanged generation; if ordering between those loads matters, this model alone is insufficient.

## Application limits

The map is local, unbounded, and synchronous. It has no TTL, remote atomic operation, or cross-process invalidation. Combining it with the first block’s TTL model still would not prove distributed cache correctness. Use it to explain the race, then locate the real adapter and authoritative revision boundary.

## Compare mechanisms, not spelling

For each difference from the reference, classify it as another valid implementation, a violated contract, or an assumption absent from the exercise. Show a concrete input for the second category. If you cannot produce one, do not call a stylistic preference a correctness defect.

Return to the application source before adopting a model. The reference deliberately omits infrastructure guarantees that would require browser, database, or provider evidence. It is an executable explanation, not a production patch.
