import test from 'node:test';
import assert from 'node:assert/strict';
import { createTable, startHand, act, observeSeat, chooseFromObservation } from '../src/poker/engine.js';
import { analyseImportedHand, EXAMPLE_HAND } from '../src/hand-import.js';
import { compactReview, reviewDecision } from '../src/decision-review.js';
import { getAdvice } from '../src/coach.js';

function blindView(depth = 100, size = 250) {
  let s = startHand(createTable({ players: 2, buyIn: depth * 100 }));
  s = act(s, { type: 'raise', amount: size });
  const v = observeSeat(s); v.players[v.actor].profile = 'owl';
  return v;
}
const choice = (view, random = () => .9) => chooseFromObservation(view, { difficulty: 5, random });

test('big blind defends suited connected hands at a small price, not any price', () => {
  const cheap = blindView(), expensive = blindView(100, 600);
  cheap.hole = expensive.hole = ['8s', '7s'];
  assert.equal(choice(cheap).type, 'call');
  assert.equal(choice(expensive).type, 'fold');
});

test('small pairs need enough money behind for speculative calls', () => {
  const deep = blindView(100, 300), shallow = blindView(25, 300);
  deep.hole = shallow.hole = ['2s', '2d'];
  assert.equal(choice(deep).type, 'call');
  assert.equal(choice(shallow).type, 'fold');
});

test('ace king re-raises and aces do not fold to a huge three-bet', () => {
  const v = blindView(); v.hole = ['As', 'Kd'];
  const a = choice(v, () => .2);
  assert.equal(a.type, 'raise'); assert(a.amount >= v.legal.minRaiseTo);
  let s = startHand(createTable({ players: 2 }));
  s = act(s, { type: 'raise', amount: 300 });
  s = act(s, { type: 'raise', amount: 10000 });
  const huge = observeSeat(s); huge.hole = ['Ac', 'Ad'];
  assert.equal(choice(huge).type, 'call');
});

test('the same marginal hand opens heads-up and folds first at a full table', () => {
  const short = observeSeat(startHand(createTable({ players: 2 })));
  const full = observeSeat(startHand(createTable({ players: 9 })));
  for (const v of [short, full]) { v.hole = ['Kh', '8h']; v.players[v.actor].profile = 'owl'; }
  assert.equal(choice(short).type, 'raise');
  assert.equal(choice(full).type, 'fold');
});

test('review recognises a reasonable top-pair value bet and a free-check mistake', () => {
  const r = analyseImportedHand(EXAMPLE_HAND).decisions[1].review;
  assert.equal(compactReview(r).title, 'Sound bet');
  assert.match(compactReview(r).reason, /weaker pairs or draws/);
  const fold = reviewDecision(r.snapshot, { type: 'fold' });
  assert.equal(fold.compact.title, 'Avoidable mistake');
  assert.match(fold.compact.reason, /Check instead/);
  assert.equal(fold.nextTime, undefined);
});

test('a final call above the modelled break-even price is not rejected just for hand category', () => {
  const s = analyseImportedHand(EXAMPLE_HAND).decisions.at(-1).review.snapshot;
  const estimate = { range: .65, outcomes: { samples: 800 }, samples: 800 };
  assert.equal(getAdvice(s, estimate).action, 'call');
  const call = reviewDecision(s, { type: 'call' }, { equity: estimate });
  assert.equal(call.compact.title, 'Sound call');
  assert.match(call.compact.reason, /65%.*29.4%/);
  const fold = reviewDecision(s, { type: 'fold' }, { equity: estimate });
  assert.equal(fold.compact.title, 'Fold may give up too much');
  // Random-hand percentages alone cannot change the advice.
  assert.equal(getAdvice(s, { random: .99 }).action, getAdvice(s).action);
});
