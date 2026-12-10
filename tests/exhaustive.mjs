// Optional slower audit: node tests/exhaustive.mjs
// Canonical counts over every unordered five-card hand, excluding jokers.
import assert from 'node:assert/strict';
import { createDeck, evaluate } from '../src/poker/engine.js';
const deck = createDeck();
const counts = Array(9).fill(0);
const started = performance.now();
for (let a = 0; a < 48; a++)
  for (let b = a + 1; b < 49; b++)
    for (let c = b + 1; c < 50; c++)
      for (let d = c + 1; d < 51; d++)
        for (let e = d + 1; e < 52; e++)
          counts[evaluate([deck[a], deck[b], deck[c], deck[d], deck[e]]).category]++;
const expected = [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40];
assert.deepEqual(counts, expected);
console.log(`PASS: all 2,598,960 five-card hands; ${((performance.now() - started) / 1000).toFixed(2)}s.`);
console.log(counts);
