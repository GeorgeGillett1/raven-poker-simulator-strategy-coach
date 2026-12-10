import test from 'node:test';
import assert from 'node:assert/strict';
import { createTable, createDeck, evaluate, observeSeat, estimateObservationEquity, estimateObservationOutcomes } from '../src/poker/engine.js';
import { decisionMaths, getAdvice } from '../src/coach.js';

function rng(seed = 12345) {
  return () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
}
function spot(hole, board, count = 2) {
  const state = createTable({ players: count });
  Object.assign(state, { actor: 0, button: 0, board, street: board.length === 5 ? 'river' : board.length === 4 ? 'turn' : board.length === 3 ? 'flop' : 'preflop', currentBet: 200, pot: 100 + 200 * (count - 1) });
  state.players.forEach((p, i) => Object.assign(p, { hole: i ? [] : hole, totalBet: i ? 200 : 100, streetBet: i ? 200 : 100, stack: 9800, folded: false, allIn: false, actedAt: i ? 200 : null }));
  return state;
}
function estimate(state, samples = 300) {
  const outcomes = estimateObservationOutcomes(observeSeat(state, 0), samples, rng());
  return { range: outcomes.equity, samples, outcomes };
}

test('river outcome probabilities match an exhaustive uniform range, keeping ties distinct from losses', () => {
  const state = spot(['As', 'Kd'], ['6s', '7h', '8c', '9d', 'Ts']);
  const known = new Set([...state.board, ...state.players[0].hole]);
  const cards = createDeck().filter(c => !known.has(c));
  const score = evaluate([...state.board, ...state.players[0].hole]).score;
  let wins = 0, ties = 0, losses = 0, total = 0;
  for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
    const rival = evaluate([...state.board, cards[i], cards[j]]).score;
    if (rival > score) losses++; else if (rival === score) ties++; else wins++;
    total++;
  }
  let step = 0;
  const result = estimateObservationOutcomes({ ...observeSeat(state, 0), actions: [], randomRanges: true }, total, () => (step++ + 0.5) / total);
  assert.equal(result.winAtShowdown, wins / total);
  assert.equal(result.tieAtShowdown, ties / total);
  assert.equal(result.loseAtShowdown, losses / total);
  assert.equal(result.behindNow, losses / total);
  assert.equal(result.equity, (wins + ties / 2) / total);
  assert.notEqual(result.loseAtShowdown, 1 - result.equity);
  assert.equal(result.canBeBehindNow, true);
  assert(evaluate([...state.board, ...result.betterExample.cards]).score > score);
});

test('a shared royal flush has zero losing probability but only a split share in a multiway pot', () => {
  const state = spot(['2c', '3d'], ['As', 'Ks', 'Qs', 'Js', 'Ts'], 5);
  const eq = estimate(state, 20), result = eq.outcomes;
  assert.equal(result.behindNow, 0);
  assert.equal(result.canBeBehindNow, false);
  assert.equal(result.betterExample, null);
  assert.equal(result.loseAtShowdown, 0);
  assert.equal(result.tieAtShowdown, 1);
  assert(Math.abs(result.equity - 0.2) < 1e-12);
  const maths = decisionMaths(state, eq, getAdvice(state, eq));
  assert.match(maths.rows.find(r => r.label === 'Opponents').value, /No possible hand/);
  assert.match(maths.verdict, /ties/);
});

test('being unbeatable on the flop does not imply being unbeatable at showdown', () => {
  const state = spot(['Ah', 'Ad'], ['Ac', '7s', '2d']);
  const eq = estimate(state);
  assert.equal(eq.outcomes.canBeBehindNow, false);
  assert.equal(eq.outcomes.behindNow, 0);
  assert(eq.outcomes.loseAtShowdown > 0);
  assert.match(decisionMaths(state, eq, getAdvice(state)).rows.find(r => r.label === 'Opponents').detail, /later cards may change/);
});

test('preflop reports future outcomes rather than comparing incomplete poker hands', () => {
  const state = spot(['5h', '2h'], [], 3);
  const eq = estimate(state);
  assert.equal(eq.outcomes.behindNow, null);
  assert.equal(eq.outcomes.canBeBehindNow, null);
  const advice = getAdvice(state, eq), maths = decisionMaths(state, eq, advice);
  assert.equal(advice.action, 'fold');
  assert.match(maths.rows.find(r => r.label === 'Opponents').value, /finishes ahead/);
  assert.match(maths.verdictTitle, /Fold/);
  assert.notEqual(maths.verdict, advice.text);
  assert(!maths.rows.some(r => r.label === 'Reference'));
});

test('detailed outcomes preserve equity and never inspect the real deck or rival cards', () => {
  const state = spot(['As', 'Kd'], ['Ah', '7c', '2d']);
  Object.defineProperty(state, 'deck', { get() { throw new Error('hidden deck read'); } });
  Object.defineProperty(state.players[1], 'hole', { get() { throw new Error('hidden hand read'); } });
  const view = observeSeat(state, 0);
  const result = estimateObservationOutcomes(view, 200, rng());
  assert.equal(result.equity, estimateObservationEquity(view, 200, rng()));
  assert(Math.abs(result.winAtShowdown + result.tieAtShowdown + result.loseAtShowdown - 1) < 1e-12);
});

test('a clearly overpriced final call updates both verdicts, while random equity alone cannot', () => {
  const state = spot(['As', 'Kd'], ['Ah', '7c', '2d', '9s', '3c']);
  const eq = { range: 0.05, samples: 800, outcomes: { samples: 800, behindNow: 0.95, canBeBehindNow: true } };
  assert.equal(getAdvice(state).action, 'call');
  assert.equal(getAdvice(state, 0.05).action, 'call');
  const advice = getAdvice(state, eq);
  assert.equal(advice.action, 'fold');
  assert.match(decisionMaths(state, eq, advice).verdictTitle, /Fold/);
});

test('separate side-pot eligibility blocks an overall-equity price comparison', () => {
  const state = spot(['As', 'Kd'], ['Ah', '7c', '2d', '9s', '3c'], 3);
  Object.assign(state.players[2], { stack: 0, totalBet: 50, streetBet: 50, allIn: true });
  state.pot = 350;
  const eq = { range: 0.01, samples: 800, outcomes: { samples: 800, behindNow: 0.99, canBeBehindNow: true } };
  assert.equal(getAdvice(state, eq).action, getAdvice(state).action);
  const maths = decisionMaths(state, eq, getAdvice(state, eq));
  assert.equal(maths.rows.find(r => r.label === 'Equity').bar.required, null);
  assert.match(maths.verdict, /side pots need separate chances/);
});
