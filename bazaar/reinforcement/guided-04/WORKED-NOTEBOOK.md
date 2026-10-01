# Runnable worked notebook: Read the next page across tied prices

This notebook adds three solved examples around the existing `pageCatalog` teaching reference. It preserves the earlier unfinished starter. Reading or running these solved examples is study, not an independent completion of that exercise.

## Contract and owner

Records are validated unique {id,price} objects with opaque string IDs and nonnegative safe integer price units. Cursor is null or a validated {id,price} pair; it need not identify an existing record. Limit must be a positive safe integer or throw RangeError. Order by price ascending then ID in code-unit order. Return {items,nextCursor}; select records strictly after cursor, then at most limit. nextCursor is the last returned pair only when further records remain, otherwise null. Do not mutate inputs. This is a snapshot exercise; concurrent price changes require a separate policy.

The [original coding exercise](../interview-03/coding/README.md) contains the complete practice workflow. The [reference source](../interview-03/_interviewer/reference.mjs) is deliberately separate from the starter. The new runner imports that reference and checks the literal expected values printed below; it does not call the live application.

## A slow walk through the main example

The snapshot sorts as A100,B100,C200,D200. The cursor A100 excludes A but keeps B because its ID follows A at the same price. The limit of2 returns B and C. D remains, so the next cursor is the pair C200. If no record remained beyond the returned page, nextCursor would be null.

**The distinction to retain:** The cursor uses the complete comparison pair; the presence of another page determines whether a next cursor is returned.

Before looking at code, draw the state after each meaningful step. If the operation maintains an index or a set, write what enters it and what its key means. If it makes a transition decision, write the branch order and the first branch that accepts or rejects the input. These two ways of tracing make hidden assumptions more visible than jumping straight from input to final output.

Do not change the expected result merely to match an implementation. When there is a disagreement, return to the written contract. Decide whether the input violates a stated precondition, the expectation misreads a policy, or the implementation fails the rule. Each possibility leads to different corrective work.

## Example 1: Equal-price tie survives the cursor

Arguments, in parameter order:

```json
[
  [
    {
      "id": "B",
      "price": 100
    },
    {
      "id": "C",
      "price": 200
    },
    {
      "id": "A",
      "price": 100
    },
    {
      "id": "D",
      "price": 200
    }
  ],
  {
    "id": "A",
    "price": 100
  },
  2
]
```

Expected returned value:

```json
{
  "items": [
    {
      "id": "B",
      "price": 100
    },
    {
      "id": "C",
      "price": 200
    }
  ],
  "nextCursor": {
    "id": "C",
    "price": 200
  }
}
```

Read the arguments before the result. Identify the entity identity, meaningful order, and boundary values. Then compare every result field, including preserved values and empty collections. A partial assertion can miss the exact distinction the example was chosen to expose.


## Example 2: Cursor need not identify an existing row

Arguments, in parameter order:

```json
[
  [
    {
      "id": "A",
      "price": 100
    },
    {
      "id": "C",
      "price": 200
    }
  ],
  {
    "id": "X",
    "price": 150
  },
  2
]
```

Expected returned value:

```json
{
  "items": [
    {
      "id": "C",
      "price": 200
    }
  ],
  "nextCursor": null
}
```

Read the arguments before the result. Identify the entity identity, meaningful order, and boundary values. Then compare every result field, including preserved values and empty collections. A partial assertion can miss the exact distinction the example was chosen to expose.


## Example 3: Last page does not advertise another page

Arguments, in parameter order:

```json
[
  [
    {
      "id": "A",
      "price": 100
    }
  ],
  null,
  1
]
```

Expected returned value:

```json
{
  "items": [
    {
      "id": "A",
      "price": 100
    }
  ],
  "nextCursor": null
}
```

Read the arguments before the result. Identify the entity identity, meaningful order, and boundary values. Then compare every result field, including preserved values and empty collections. A partial assertion can miss the exact distinction the example was chosen to expose.

## Run the worked examples

From this guided block's `examples` directory:

```powershell
node --test check.mjs
```

Three named checks compare complete returned values and confirm that the supplied argument values remain unchanged. The runner freezes input structures recursively, so accidental mutation is also exposed in these fixtures. It uses Node's built-in test and assertion modules and needs no install, server, database, account, or network call.

The reference function is imported from the preceding interview block. If you move this folder independently, preserve that relative relationship or update the import deliberately. The source link and import target are included in the local navigation checks. This runner does not alter or mark your earlier starter as solved.

## Read the implementation after the trace

The cursor uses the same comparison tuple as ordering, so tied prices do not disappear between pages. Filtering before sorting returns a snapshot after an arbitrary pair; no lookup of the cursor record is required. Runtime is O(n log n) in this in-memory version and working/output space is O(n). A database index can avoid sorting the whole collection per request, but its actual plan and concurrent-update semantics require separate evidence.

Now connect the explanation to actual lines in the reference. Mark input validation or assumed preconditions, identity construction, the main decision, output construction, and preservation of caller-owned state. Not every helper has every category. If a category is absent because the contract delegates it to the caller, write that rather than imagining hidden validation.

Compare the first example with each variation. Identify the changed dimension before looking at the new result. The empty or boundary case is not an afterthought: it reveals what the function means when ordinary work is absent or when a threshold is exactly reached. A deterministic tie or scope check can be decisive even when most fields look identical.

## From solved reading to independent practice

Close the reference and reconstruct the main decision in a separate practice file. Keep your first attempt, including its mistakes. Add a fourth fixture that rejects a plausible wrong implementation. Write the expected result before execution and explain why it follows from the contract.

If your code differs from the reference, compare behavior rather than spelling. Another loop, data structure, or decomposition can be valid. State its time and space costs and its effect on clarity. Do not add a framework or dependency merely to make the exercise look more advanced.

## Connect the model back to Bazaar

The project boundary to inspect is catalog service and cache key/invalidation contract. The model can explain a policy while omitting authorization, persistence, browser interaction, or concurrent execution. Locate the real caller and name the missing guarantee before proposing an application change.

An accurate learning journal can say that the three solved examples ran and matched their expected values. It cannot turn that result into a claim that the application was built, deployed, browser-tested, or verified against an external provider. Record your own source trace and integration evidence separately when you perform them.

## Explain it without the code

Use this speaking sequence: the user wants __; the input identifies __; the function preserves __; the surprising branch is __; the result is __; the real application still needs __. Then have a listener change one input. If you can predict the changed result and identify the decisive step, you have evidence of understanding beyond recognizing the reference.
