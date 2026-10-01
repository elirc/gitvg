# Compare your review against the sealed answer

1. Paste your findings list here (or keep it in your own notes) and open `training/_answers/review.md`.
2. For each of my findings you missed, write one line: *why did I miss it?* Pick one:
   - Didn't look at that file at all
   - Looked at the file, didn't trace the caller/invalidator
   - Assumed a comment/docstring was accurate without checking for evidence
   - Ran out of the 60-minute budget before reaching it
3. For each finding you have that I don't, decide: is it a real production issue with evidence, or a style
   preference? Keep the real ones — they're valid, my list isn't exhaustive.
4. Write one paragraph: what's the *pattern* behind what you missed? (e.g. "I check call sites for
   correctness but not for whether a library is called at all", or "I don't check whether a cache
   read-side tag and a write-side invalidation identifier are literally the same value.")

This last step matters more than the score. The goal is to notice the pattern, not the individual finding.
