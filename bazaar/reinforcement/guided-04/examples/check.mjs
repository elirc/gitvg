import test from 'node:test';
import assert from 'node:assert/strict';
import { pageCatalog as subject } from '../../interview-03/_interviewer/reference.mjs';
const examples=[
  {
    "label": "Equal-price tie survives the cursor",
    "args": [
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
    ],
    "expected": {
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
  },
  {
    "label": "Cursor need not identify an existing row",
    "args": [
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
    ],
    "expected": {
      "items": [
        {
          "id": "C",
          "price": 200
        }
      ],
      "nextCursor": null
    }
  },
  {
    "label": "Last page does not advertise another page",
    "args": [
      [
        {
          "id": "A",
          "price": 100
        }
      ],
      null,
      1
    ],
    "expected": {
      "items": [
        {
          "id": "A",
          "price": 100
        }
      ],
      "nextCursor": null
    }
  }
];
function freeze(value) {
  if(value && typeof value==='object') {
    for(const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
for(const example of examples) {
  test(example.label,()=>{
    const args=structuredClone(example.args);
    const before=structuredClone(args);
    freeze(args);
    assert.deepEqual(subject(...args),example.expected);
    assert.deepEqual(args,before);
  });
}
