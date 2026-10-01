# Compare: my review vs the model review

Fill this in **after** writing your own table. Open `training/_answers/review.md` only then.

## 1. Matches
| Model # | My # | Did I rank severity the same? If not, whose reasoning is better and why? |
|---|---|---|
| | | |

## 2. Misses (model found, I didn't)
| Model # | Why I missed it (didn't look there / looked but didn't see / saw but misjudged severity) | The pattern behind the miss |
|---|---|---|
| | | |

Patterns worth naming: *trusted a comment or ADR over the code* · *read the happy path only* ·
*didn't ask "what at 25k workers?"* · *didn't ask "what with 3 replicas?"* · *treated green tests as proof without
reading what they assert* · *didn't check what's registered in DI vs what exists*.

## 3. My extras (I found, model didn't)
| My # | Is it real? (evidence re-checked) | Severity after a second look |
|---|---|---|
| | | |

## 4. False positives
Findings I'd withdraw after comparing, and what I misread.

## 5. One habit to change
One sentence: the review habit that would have caught my most expensive miss. Next time, test it on INC-002
or INC-004's diff.
