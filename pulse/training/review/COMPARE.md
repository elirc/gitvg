# Compare your review against the model's

Fill this in AFTER you've written your own findings and only then opened `training/_answers/review.md`.

## 1. What did the model find that you missed?
List each finding you missed, and — this is the important part — **why you missed it**. Was it:
- a file you didn't open at all?
- a file you opened but skimmed past the relevant line?
- something you saw but didn't think was worth flagging (miscalibrated severity)?
- a pattern you don't have a mental trigger for yet (e.g. "await in a for-loop = N round trips")?

| Finding (from _answers/review.md) | Why you missed it |
|---|---|
| | |

## 2. What did you find that the model didn't?
Real findings the sealed answer doesn't list are worth more than matches — they mean you're reading the code,
not pattern-matching a checklist. Note them here regardless.

## 3. Severity calibration
For findings you both caught: did you rank severity the same way? Where you differed, whose reasoning holds up
under "what actually happens in production if this ships"?

## 4. The pattern behind the miss
One paragraph: across everything you missed, is there a single review habit that would have caught 2+ of them?
(e.g. "I don't trace what happens inside a loop that awaits" or "I don't check whether a comment's claim — 'X or
Y' — is actually implemented, just X.") Write the habit down. That's the actual lesson, not the individual bugs.
