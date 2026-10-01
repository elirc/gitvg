# Extend the catalog without breaking its boundaries

Exercise one: add a repository test for a category containing one product with variants and another with none. At the unit layer, inspect the filtered relation count query rather than inventing a separate counting function. Design a later database integration fixture that inserts both products and verifies that the category badge and listing total each report one. Explain which part your unit test proves and which part needs the provider.

Exercise two: extend the twelve-card service test with multiple positive-stock variants and an image-free product. Verify that stock uses an existential condition, image absence becomes null, and priceVaries reflects current variant prices. Assert that the returned item exposes neither relation arrays nor createdAt. Keep the repository call-count assertions so adding a display field cannot quietly reintroduce a per-card query.

Exercise three: add URL roundtrip cases. Parse a repeated page parameter whose first value is invalid, build a link from the result, and parse that link again. The default page should stay omitted. Repeat with a valid leading-zero number and a category containing spaces. Distinguish category trimming from URL encoding and confirm the deterministic category, sort, page parameter order.

Exercise four: propose a future variant-price write operation that maintains minPriceCents and maxPriceCents atomically. Identify where validation, authorization, variant mutation and summary recomputation belong under the existing layering rules. Explain why sorting only the twelve fetched products in JavaScript would not repair a stale global price ordering. This is a design exercise; the current catalog change does not implement an administration write path.

For every exercise, include a positive visible result and a rejection or absence case. Preserve integer cents and the single-store currency rule. Use source links and actual call sites when explaining your result, and record executed tests separately from future integration plans.

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
