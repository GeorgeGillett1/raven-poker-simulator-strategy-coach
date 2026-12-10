import test from 'node:test';
import assert from 'node:assert/strict';
import { createTable, startHand, act, legalActions, observeSeat, chooseFromObservation, estimateObservationOutcomes } from '../src/poker/engine.js';
import { decisionContext, continuationThreshold, geometricBetFraction } from '../src/poker/decision-context.js';
import { getAdvice, decisionMaths, callMath } from '../src/coach.js';

function rng(seed = 71831) {
  return () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 2 ** 32; };
}
function flop(n = 2) {
  let s = startHand(createTable({ players: n }));
  while (s.street === 'preflop') s = act(s, { type: legalActions(s).check ? 'check' : 'call' });
  return s;
}
function estimate(s) {
  const outcomes = estimateObservationOutcomes(observeSeat(s, 0), 800, rng());
  return { range: outcomes.equity, samples: 800, outcomes };
}

test('closing the call and having postflop position are distinct public facts', () => {
  let s = act(startHand(createTable({ players: 2 })), { type: 'raise', amount: 200 });
  let c = decisionContext(observeSeat(s));
  assert.equal(c.closesAction, true);
  assert.equal(c.inPosition, false, 'the big blind still acts first after the flop');
  s = act(s, { type: 'call' });
  assert.equal(decisionContext(observeSeat(s)).closesAction, false);
  s = act(s, { type: 'check' });
  c = decisionContext(observeSeat(s));
  assert.equal(c.inPosition, true);
  assert.equal(c.closesAction, true);
  assert.equal(c.checkedTo, true);
  assert.equal(s.actions.at(-1).context.closesAction, false, 'history stores the context before the check');
});

test('a folded button leaves the last remaining active seat in position', () => {
  let s = startHand(createTable({ players: 5 }));
  while (s.street === 'preflop') s = act(s, { type: s.actor === 0 ? 'fold' : legalActions(s).check ? 'check' : 'call' });
  while (s.actor !== 4) s = act(s, { type: 'check' });
  const c = decisionContext(observeSeat(s));
  assert.equal(c.inPosition, true);
  assert.equal(c.checkedTo, true);
  assert.equal(c.opponents, 3);
  assert.equal(c.folded, 1);
  assert.equal(c.pending, 0);
});

test('folded seats do not contest equity; all-in seats still do, and folded chips remain in the price', () => {
  const s = flop(4);
  Object.assign(s, { actor: 0, board: ['As', 'Kd', '8c', '4h', '2s'], street: 'river', currentBet: 100, pot: 700 });
  s.players.forEach((p, i) => Object.assign(p, { hole: i ? [] : ['Ah', 'Qh'], totalBet: [100,200,200,200][i], streetBet: i ? 100 : 0, actedAt: i ? 100 : null, folded: i >= 2, allIn: i === 1, stack: i === 1 ? 0 : 9900 }));
  for (const p of s.players.slice(1)) Object.defineProperty(p, 'hole', { get() { throw new Error('private cards read'); } });
  const c = decisionContext(observeSeat(s));
  assert.equal(c.opponents, 1); assert.equal(c.responders, 0); assert.equal(c.allIn, 1);
  assert.equal(callMath(s).finalPot, 800);
  const eq = estimate(s);
  assert.equal(eq.outcomes.opponents, 1);
  assert(eq.range > .5 && eq.range < 1);
  assert.match(decisionMaths(s, eq, getAdvice(s, eq)).rows.find(r => r.label === 'Equity').detail, /folded players excluded/);
});

test('calling with another live player behind requires a larger margin, not an invented known hand', () => {
  const closed = { inPosition: true, spr: 8, opponents: 2, pending: 0, closesAction: true };
  const open = { ...closed, pending: 1, closesAction: false };
  assert(continuationThreshold(open, .25) > continuationThreshold(closed, .25));
  assert.equal(continuationThreshold(open, .25, true), .25, 'an all-in call cannot be forced to pay later');
});

test('the closing big blind defends a cheap late open but not the same hand at any price', () => {
  function spot(size) {
    const t = createTable({ players: 3 }); t.button = 0;
    let s = startHand(t); // button 1, small blind 2, learner big blind 0
    s = act(s, { type: 'raise', amount: size }); s = act(s, { type: 'fold' });
    s.players[0].hole = ['Qh', '8d'];
    return s;
  }
  const cheap = spot(200), normal = spot(300);
  const choose = s => chooseFromObservation(observeSeat(s), { difficulty: 5, random: () => .9 });
  assert.equal(choose(cheap).type, 'call'); assert.equal(choose(normal).type, 'fold');
  assert.equal(getAdvice(cheap).action, 'call');
  assert.match(getAdvice(cheap).text, /calling closes/);
});

test('public bet size and a re-raise change the inferred range without exposing cards', () => {
  let s = act(startHand(createTable({ players: 2 })), { type: 'raise', amount: 300 });
  s = act(s, { type: 'call' });
  s.board = ['Ah', '7c', '2d']; s.players[0].hole = ['As', '9d'];
  const small = act(s, { type: 'raise', amount: 200 }); // one-third pot
  const big = act(s, { type: 'raise', amount: 600 }); // full pot
  const smallEq = estimate(small), bigEq = estimate(big);
  assert(smallEq.range > bigEq.range, 'this top pair fares better against the small-bet range');
  assert(bigEq.outcomes.behindNow > smallEq.outcomes.behindNow + .03);
  const checked = act(s, { type: 'check' });
  const bet = act(checked, { type: 'raise', amount: 200 });
  const raised = act(bet, { type: 'raise', amount: 600 });
  assert(estimate(raised).range < estimate(checked).range, 'a check-raise must update an earlier checking range');
});

test('a modest made hand can call a small earlier-street bet against a sufficiently weak range', () => {
  let s = flop(); s.board = ['Ks', '8d', '2c']; s.players[0].hole = ['8h', '7h'];
  s = act(s, { type: 'raise', amount: 100 });
  assert.equal(getAdvice(s).action, 'fold');
  const eq = { range: .54, samples: 800, outcomes: { samples: 800, behindNow: .3, canBeBehindNow: true } };
  const advice = getAdvice(s, eq);
  assert.equal(advice.action, 'call');
  assert.match(advice.text, /later streets/);
  assert.match(decisionMaths(s, eq, advice).verdict, /Calling closes/);
  assert.equal(getAdvice(s, { ...eq, range: .08 }).action, 'fold');
});

test('a river call with a player still to respond is not labelled the final payment', () => {
  const s = flop(3);
  Object.assign(s, { actor: 0, board: ['Ks','8d','2c','4h','Tc'], street: 'river', currentBet: 100, pot: 400 });
  s.players[0].hole = ['8h','7h'];
  Object.assign(s.players[2], { streetBet: 100, totalBet: 200, actedAt: 100 });
  const advice = getAdvice(s, { range: .65, outcomes: { samples: 800 }, samples: 800 });
  assert.equal(advice.action, 'call');
  assert.match(advice.text, /players still to respond/);
  assert(!advice.reasoningSteps.includes('No later bet can make you pay again.'));
});

test('strong value hands can plan pot growth, capped at the opponent’s callable stack', () => {
  assert(Math.abs(geometricBetFraction(100, 1300, 3) - 1) < 1e-12);
  let s = flop(); s.board = ['Kh','7c','2d']; s.players[0].hole = ['Ks','Kd'];
  s = act(s, { type: 'check' });
  const eq = { range: .95, outcomes: { samples: 800 }, samples: 800 };
  const advice = getAdvice(s, eq);
  assert.equal(advice.action, 'raise'); assert.equal(advice.plan.geometric, true);
  assert(advice.plan.size >= s.pot, 'a strong hand can build toward a stack over several streets');
  const v = observeSeat(s); v.players[0].profile = 'owl';
  const choice = chooseFromObservation(v, { difficulty: 5, random: rng() });
  assert.equal(choice.type, 'raise'); assert(choice.amount >= s.pot);
  s.players[1].stack = 80;
  assert(getAdvice(s, eq).plan.size <= legalActions(s).minRaiseTo, 'only the legal minimum can exceed a shorter callable stack');
});
