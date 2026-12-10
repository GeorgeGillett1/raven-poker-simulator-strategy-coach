import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDeck, shuffleDeck, randomInt, createTable, startHand, act, rebuy,
  legalActions, evaluate, estimateEquity, chooseBotAction, observeSeat, buildPots,
} from '../src/poker/engine.js';

const sum = xs => xs.reduce((a, b) => a + b, 0);
const chips = s => sum(s.players.map(p => p.stack)) + s.pot;
function invariant(s) {
  assert.equal(chips(s), s.totalDeposited, 'chips conserved including automatic buy-ins');
  assert.equal(s.pot, sum(s.players.map(p => p.totalBet)), 'pot equals committed chips');
  for (const p of s.players) {
    assert(Number.isSafeInteger(p.stack) && p.stack >= 0);
    assert(Number.isSafeInteger(p.totalBet) && p.totalBet >= 0);
    assert(p.streetBet <= p.totalBet);
  }
  const allCards = [...s.deck, ...s.burns, ...s.board, ...s.players.flatMap(p => p.hole)];
  assert.equal(allCards.length, 52);
  assert.equal(new Set(allCards).size, 52);
}
function checkDown(s) {
  for (let actions = 0; s.actor !== null; actions++) {
    assert(actions < 100);
    const legal = legalActions(s);
    s = act(s, { type: legal.check ? 'check' : 'call' });
    invariant(s);
  }
  return s;
}
// Deliberate scenario fixture. Rebuilds a complete distinct deck and chip ledger.
function scenario({ holes, stacks, bets, board = ['2c', '3d', '7h', '9s', 'Jc'], actor = 0, button = 0, currentBet = Math.max(...bets), minRaise = 100, actedAt, folded = [], street = 'river' }) {
  let s = startHand(createTable({ players: holes.length }));
  s.board = board; s.burns = []; s.button = button; s.actor = actor;
  s.street = street; s.currentBet = currentBet; s.minRaise = minRaise;
  s.actions = []; s.log = []; s.history = [];
  s.players.forEach((p, i) => Object.assign(p, { hole: holes[i], stack: stacks[i], totalBet: bets[i], streetBet: bets[i], folded: folded.includes(i), allIn: stacks[i] === 0, actedAt: actedAt?.[i] ?? null, lastAction: '' }));
  s.deck = createDeck().filter(c => ![...board, ...holes.flat()].includes(c));
  s.pot = sum(bets); s.totalDeposited = sum(stacks) + s.pot;
  s.startStacks = stacks.map((stack, i) => stack + bets[i]);
  return s;
}

test('52-card deck, rejection random bounds and shuffle permutation', () => {
  const deck = createDeck();
  assert.equal(deck.length, 52); assert.equal(new Set(deck).size, 52);
  assert.deepEqual([...shuffleDeck()].sort(), [...deck].sort());
  assert.equal(randomInt(1), 0);
  for (let i = 0; i < 500; i++) assert(randomInt(52) >= 0 && randomInt(52) < 52);
  assert.throws(() => randomInt(0)); assert.throws(() => randomInt(1.5));
});

test('cryptographic rejection discards biased tail and Fisher Yates deals round-robin', () => {
  const original = crypto.getRandomValues;
  let calls = 0;
  crypto.getRandomValues = array => { array[0] = calls++ === 0 ? 0xffffffff : 0; return array; };
  try { assert.equal(randomInt(3), 0); assert.equal(calls, 2); }
  finally { crypto.getRandomValues = original; }
  crypto.getRandomValues = array => { array[0] = 0; return array; };
  try {
    const deck = shuffleDeck(); const table = startHand(createTable({ players: 3 }));
    const order = [1, 2, 0, 1, 2, 0]; const dealt = [[], [], []];
    for (const seat of order) dealt[seat].push(deck.pop());
    assert.deepEqual(table.players.map(p => p.hole), dealt);
  } finally { crypto.getRandomValues = original; }
});

test('all nine hand classes, wheel, kickers, board plays and best-five selection', () => {
  const hands = [
    ['As', 'Kd', '8h', '5c', '3d'], ['As', 'Ad', '8h', '5c', '3d'],
    ['As', 'Ad', '8h', '8c', '3d'], ['As', 'Ad', 'Ah', '5c', '3d'],
    ['As', '2d', '3h', '4c', '5d'], ['As', 'Js', '8s', '5s', '3s'],
    ['As', 'Ad', 'Ah', '5c', '5d'], ['As', 'Ad', 'Ah', 'Ac', '3d'],
    ['9s', 'Ts', 'Js', 'Qs', 'Ks'],
  ];
  const scores = hands.map((h, i) => { const result = evaluate(h); assert.equal(result.category, i); return result.score; });
  assert.deepEqual([...scores].sort((a, b) => a - b), scores);
  assert(evaluate(['2s', '3d', '4h', '5c', '6d']).score > evaluate(hands[4]).score);
  assert(evaluate(['As', 'Ad', 'Kh', 'Qc', 'Jd']).score > evaluate(['Ah', 'Ac', 'Kd', 'Qh', 'Ts']).score);
  const board = ['As', 'Ks', 'Qs', 'Js', 'Ts'];
  assert.equal(evaluate([...board, '2c', '2d']).score, evaluate([...board, 'Ac', 'Ad']).score);
  assert.equal(evaluate([...board, 'Ac', 'Ad']).name, 'Royal flush');
  assert.deepEqual(evaluate(['As', 'Ad', 'Ah', 'Ks', 'Kd', 'Kh', '2c']).kickers, [14, 13]);
  assert.deepEqual(evaluate(['As', 'Ad', 'Ks', 'Kd', 'Qs', 'Qd', 'Jc']).kickers, [14, 13, 12]);
  assert.equal(evaluate(['As', 'Ks', 'Js', '9s', '7s', '5s', '2d']).cards.length, 5);
  assert.throws(() => evaluate(['As', 'As', 'Ks', 'Qs', 'Js']));
  assert.throws(() => evaluate(['As', 'Ks']));
});

test('two to nine seats, blind/action order and three burns', () => {
  for (let count = 2; count <= 9; count++) {
    const idle = createTable({ players: count }); const s = startHand(idle);
    assert.equal(idle.street, 'idle'); assert.deepEqual(idle.players[0].hole, []);
    assert.equal(s.button, 0);
    assert.equal(s.smallBlindSeat, count === 2 ? 0 : 1);
    assert.equal(s.bigBlindSeat, count === 2 ? 1 : 2);
    assert.equal(s.actor, count === 2 ? 0 : 3 % count);
    let flop = s;
    while (flop.street === 'preflop') flop = act(flop, { type: legalActions(flop).check ? 'check' : 'call' });
    assert.equal(flop.actor, 1); assert.equal(flop.board.length, 3);
    const done = checkDown(flop);
    assert.equal(done.board.length, 5); assert.equal(done.burns.length, 3);
    assert.equal(done.street, 'showdown'); assert.equal(done.pot, 0);
    const next = startHand(done); assert.equal(next.button, 1);
  }
});

test('big blind gets an option after calls; action closes after check', () => {
  let s = startHand(createTable({ players: 3 }));
  s = act(s, { type: 'call' }); s = act(s, { type: 'call' });
  assert.equal(s.actor, s.bigBlindSeat); assert.equal(legalActions(s).check, true);
  assert.equal(legalActions(s).raise, true);
  s = act(s, { type: 'check' }); assert.equal(s.street, 'flop');
});

test('every seat, including the human, posts both blinds once per orbit', () => {
  for (let count = 2; count <= 9; count++) {
    let s = createTable({ players: count, buyIn: 100000 });
    const buttons = [], smalls = [], bigs = [];
    for (let hand = 0; hand < count * 2; hand++) {
      const before = s.players.map(p => p.stack);
      s = startHand(s);
      buttons.push(s.button); smalls.push(s.smallBlindSeat); bigs.push(s.bigBlindSeat);
      for (const [seat, amount] of [[s.smallBlindSeat, 50], [s.bigBlindSeat, 100]]) {
        assert.equal(s.players[seat].stack, before[seat] - amount);
        assert.equal(s.players[seat].streetBet, amount);
        assert(s.log.some(entry => entry.type === 'blind' && entry.id === seat && entry.amount === amount));
      }
      while (s.street === 'preflop') {
        if (s.actor === s.bigBlindSeat) {
          assert.equal(legalActions(s).check, true, 'the big blind still gets to act');
          assert.equal(legalActions(s).raise, true);
        }
        s = act(s, { type: legalActions(s).check ? 'check' : 'call' });
      }
      s = checkDown(s);
      // Restore from saved JSON between hands, as happens on a browser reload.
      s = JSON.parse(JSON.stringify(s));
    }
    for (let seat = 0; seat < count; seat++) {
      for (const positions of [buttons, smalls, bigs]) {
        assert.equal(positions.filter(id => id === seat).length, 2);
      }
    }
  }
});

test('invalid actions and fractional or undersized raises are rejected without mutation', () => {
  const s = startHand(createTable({ players: 2 })); const before = JSON.stringify(s);
  assert.throws(() => act(s, { type: 'check' }));
  for (const amount of [100, 199, 200.5, 20000, NaN]) assert.throws(() => act(s, { type: 'raise', amount }));
  assert.equal(JSON.stringify(s), before);
  const raised = act(s, { type: 'raise', amount: 350 });
  assert.equal(raised.minRaise, 250); assert.equal(legalActions(raised).minRaiseTo, 600);
  assert.throws(() => startHand(s)); assert.throws(() => rebuy(s));
});

test('a short all-in does not reopen a caller, but an unacted player may raise', () => {
  let s = scenario({ holes: [['As', 'Ad'], ['Ks', 'Kd'], ['Qs', 'Qd']], stacks: [900, 50, 900], bets: [100, 100, 100], actor: 1, actedAt: [100, null, null] });
  s = act(s, { type: 'raise', amount: 150 });
  assert.equal(s.actor, 2); assert.equal(legalActions(s).raise, true); assert.equal(legalActions(s).minRaiseTo, 250);
  s = act(s, { type: 'call' });
  assert.equal(s.actor, 0); assert.equal(legalActions(s).raise, false); assert.equal(legalActions(s).callAmount, 50);
  assert.throws(() => act(s, { type: 'raise', amount: 250 }));
  s = act(s, { type: 'call' }); invariant(s); assert.equal(s.street, 'showdown');
});

test('cumulative short all-ins reopen per player without changing last full raise', () => {
  let s = scenario({ holes: [['As', 'Ad'], ['Ks', 'Kd'], ['Qs', 'Qd'], ['Ts', 'Td']], stacks: [900, 50, 100, 900], bets: [100, 100, 100, 100], actor: 1, actedAt: [100, null, null, null] });
  s = act(s, { type: 'raise', amount: 150 });
  s = act(s, { type: 'raise', amount: 200 });
  s = act(s, { type: 'call' });
  assert.equal(s.actor, 0); assert.equal(legalActions(s).raise, true);
  assert.equal(s.minRaise, 100); assert.equal(legalActions(s).minRaiseTo, 300);
  invariant(act(s, { type: 'raise', amount: 300 }));
});

test('checking does not reopen on a short opening bet; no-limit does not complete an underbet', () => {
  let s = scenario({ holes: [['As', 'Ad'], ['Ks', 'Kd'], ['Qs', 'Qd']], stacks: [1000, 20, 1000], bets: [0, 0, 0], actor: 0 });
  s = act(s, { type: 'check' }); s = act(s, { type: 'raise', amount: 20 });
  assert.equal(legalActions(s).minRaiseTo, 120); assert.equal(legalActions(s).raise, true);
  assert.throws(() => act(s, { type: 'raise', amount: 100 }));
  s = act(s, { type: 'call' }); assert.equal(s.actor, 0); assert.equal(legalActions(s).raise, false);
});

test('main and side pots settle independently and uncalled excess is refunded', () => {
  let s = scenario({ holes: [['As', 'Ad'], ['Ks', 'Kd'], ['Qs', 'Qd']], stacks: [0, 0, 700], bets: [100, 200, 300], actor: 2, actedAt: [100, 200, null] });
  // The last active player checks its option; 100 cannot be called and returns.
  s = act(s, { type: 'check' }); invariant(s);
  assert.deepEqual(s.players.map(p => p.stack), [300, 200, 800]);
  assert.deepEqual(s.result.pots.map(p => p.amount), [300, 200]);
  assert.equal(s.result.totalPot, 500);
  assert(s.log.some(l => l.type === 'refund' && l.amount === 100));
  assert.deepEqual(s.result.players.map(p => p.delta), [200, 0, -200]);
});

test('folded chips count but folded hands cannot win; odd pennies left of button', () => {
  let s = scenario({ holes: [['2h', '3h'], ['4h', '5h'], ['Ac', 'Ad']], stacks: [900, 900, 0], bets: [101, 101, 101], board: ['As', 'Ks', 'Qs', 'Js', 'Ts'], actor: 0, button: 0, folded: [2], actedAt: [null, 101, 101] });
  assert.deepEqual(buildPots(s.players)[0].eligible, [0, 1]);
  s = act(s, { type: 'check' }); invariant(s);
  assert.deepEqual(s.players.map(p => p.stack), [1051, 1052, 0]);
  assert.equal(s.result.winners.find(w => w.id === 1).amount, 152);
});

test('fold-out refunds unmatched bet; winner cards need not be revealed', () => {
  let s = startHand(createTable({ players: 2 }));
  s = act(s, { type: 'raise', amount: 1000 }); s = act(s, { type: 'fold' }); invariant(s);
  assert.equal(s.result.uncontested, true); assert.equal(s.result.totalPot, 200);
  assert.equal(s.players[0].stack, 10100); assert.equal(s.players[1].stack, 9900);
  assert.equal(s.result.players[0].revealed, false);
  assert.deepEqual(s.board, []);
});

test('all-in blind edge cases: no betting into empty side pot and short BB actual price', () => {
  let t = createTable({ players: 2 }); t.players[1].stack = 20; t.totalDeposited = 10020;
  let s = startHand(t); invariant(s);
  assert.equal(s.street, 'showdown'); assert.equal(s.result.totalPot, 40);
  t = createTable({ players: 2 }); t.players[0].stack = 70; t.totalDeposited = 10070;
  s = startHand(t); assert.equal(legalActions(s).callAmount, 20); assert.equal(legalActions(s).raise, false);
  s = act(s, { type: 'call' }); invariant(s); assert.equal(s.result.totalPot, 140);
  t = createTable({ players: 3 }); t.players[2].stack = 20; t.totalDeposited = 20020;
  s = startHand(t); assert.equal(s.currentBet, 100); assert.equal(legalActions(s).callAmount, 100);
  s = checkDown(s); invariant(s);
});

test('rebuys are counted; broke hero cannot silently rebuy; bots rebuy only between hands', () => {
  const t = createTable({ players: 2 }); t.players[0].stack = 0; t.players[1].stack = 20000;
  assert.throws(() => startHand(t));
  const r = rebuy(t, 0, 5000); assert.equal(r.players[0].invested, 15000); assert.equal(r.totalDeposited, 25000);
  invariant(startHand(r));
  const b = createTable({ players: 2 }); b.players[1].stack = 0; b.players[0].stack = 20000;
  const s = startHand(b); assert.equal(s.totalDeposited, 30000); assert.equal(s.players[1].invested, 20000); invariant(s);
});

test('equity includes tie shares and known unbeatable hands', () => {
  const board = ['As', 'Ks', 'Qs', 'Js', 'Ts'];
  assert.equal(estimateEquity(['2c', '3c'], board, 1, 30), 0.5);
  assert(Math.abs(estimateEquity(['2c', '3c'], board, 4, 30) - 0.2) < 1e-12);
  assert.equal(estimateEquity(['As', 'Ks'], ['Qs', 'Js', 'Ts', '2c', '3d'], 4, 30), 1);
  assert.throws(() => estimateEquity(['As', 'As']));
  assert.throws(() => estimateEquity(['As', 'Ks'], ['Qs']));
});

test('bot cannot read opponents hole cards, deck or burns', () => {
  let s = startHand(createTable({ players: 4 }));
  // Enter flop so both public-history range model and equity sampling execute.
  while (s.street === 'preflop') s = act(s, { type: legalActions(s).check ? 'check' : 'call' });
  const actor = s.actor;
  for (const p of s.players) if (p.id !== actor) Object.defineProperty(p, 'hole', { get() { throw new Error('Hidden opponent cards accessed'); } });
  for (const key of ['deck', 'burns']) Object.defineProperty(s, key, { get() { throw new Error('Private deck accessed'); } });
  // Passing getters also catches accidental reads in legal-action helpers.
  const observation = observeSeat(s);
  assert.equal('deck' in observation, false);
  assert(observation.players.every(p => !('hole' in p)));
  const action = chooseBotAction(s); assert(['check', 'raise', 'fold', 'call'].includes(action.type));
});

test('random legal play conserves every penny and terminates across 1200 hands', () => {
  let seed = 0x12345678;
  const rand = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; };
  for (let count = 2; count <= 9; count++) {
    let s = createTable({ players: count, smallBlind: 3, bigBlind: 7, buyIn: 203 });
    for (let hand = 0; hand < 150; hand++) {
      if (!s.players[0].stack) s = rebuy(s);
      s = startHand(s); invariant(s);
      for (let steps = 0; s.actor !== null; steps++) {
        assert(steps < 250, 'hand terminates');
        const l = legalActions(s); const actions = [{ type: l.check ? 'check' : 'call' }];
        if (l.fold) actions.push({ type: 'fold' });
        if (l.raise) {
          actions.push({ type: 'raise', amount: Math.min(l.maxRaiseTo, l.minRaiseTo) });
          actions.push({ type: 'raise', amount: l.maxRaiseTo });
          actions.push({ type: 'raise', amount: Math.min(l.maxRaiseTo, l.minRaiseTo + rand(Math.max(1, l.maxRaiseTo - l.minRaiseTo + 1))) });
        }
        const before = JSON.stringify(s); const next = act(s, actions[rand(actions.length)]);
        assert.equal(JSON.stringify(s), before, 'action immutable');
        s = next; invariant(s);
      }
      assert.equal(sum(s.result.players.map(p => p.delta)), 0);
    }
  }
});

test('bot-selected actions remain legal and conserve chips across 25 complete hands', () => {
  let s = createTable({ players: 5 });
  for (let h = 0; h < 25; h++) {
    if (!s.players[0].stack) s = rebuy(s);
    s = startHand(s);
    for (let step = 0; s.actor !== null; step++) {
      assert(step < 250);
      s = act(s, chooseBotAction(s)); invariant(s);
    }
  }
});

test('configuration rejects non-penny, impossible and unsupported games', () => {
  for (const input of [{ players: 1 }, { players: 10 }, { smallBlind: 0 }, { smallBlind: 100 }, { bigBlind: 25 }, { buyIn: 10 }, { buyIn: 100.5 }]) assert.throws(() => createTable(input));
});

test('seven-card evaluator agrees with every five-card subset for 1000 deals', () => {
  for (let deal = 0; deal < 1000; deal++) {
    const hand = shuffleDeck().slice(0, 7);
    let best = -1;
    for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) {
      best = Math.max(best, evaluate(hand.filter((_, k) => k !== i && k !== j)).score);
    }
    assert.equal(evaluate(hand).score, best);
    assert.equal(evaluate(evaluate(hand).cards).score, best);
  }
});

test('old profile aliases map to the same four canonical research archetypes', () => {
  const s = createTable({ players: 5, profiles: ['balanced', 'pressure', 'tricky', 'patient'] });
  assert.deepEqual(s.players.slice(1).map(p => p.profile), ['owl', 'shark', 'fox', 'rock']);
  assert.deepEqual(s.players.slice(1).map(p => p.name), ['Mewtwo', 'Charizard', 'Zoroark', 'Tyranitar']);
});

test('bot never folds an unbeatable shared river hand to a large wager', () => {
  const s = scenario({ holes: [['2h', '3h'], ['4h', '5h']], stacks: [1000, 0], bets: [0, 1000], board: ['As', 'Ks', 'Qs', 'Js', 'Ts'], actor: 0 });
  s.actions.push({ id: 1, type: 'raise', amount: 1000, to: 1000, street: 'river' });
  assert.equal(chooseBotAction(s).type, 'call');
});

test('bot does not use inaccessible side-pot chips to justify a short-stack call', () => {
  const s = scenario({ holes: [['2h', '2d'], ['Ac', 'Ad'], ['Kc', 'Kd']], stacks: [10, 1000, 1000], bets: [0, 1000, 1000], board: ['5c', '6d', '7h', '8s', '9c'], actor: 0 });
  s.actions.push({ id: 1, type: 'raise', amount: 1000, to: 1000, street: 'river' });
  const original = crypto.getRandomValues;
  crypto.getRandomValues = a => { a[0] = 123456; return a; };
  try { assert.equal(chooseBotAction(s).type, 'fold'); }
  finally { crypto.getRandomValues = original; }
});

test('bot value raise does not waste chips beyond the remaining effective stack', () => {
  const s = scenario({ holes: [['As', 'Ad'], ['Ks', 'Kd']], stacks: [10000, 100], bets: [100, 200], board: [], street: 'preflop', actor: 0 });
  s.actions.push({ id: 1, type: 'raise', amount: 100, to: 200, street: 'preflop' });
  const original = crypto.getRandomValues;
  crypto.getRandomValues = a => { a[0] = 1; return a; };
  try { assert.deepEqual(chooseBotAction(s), { type: 'raise', amount: 300 }); }
  finally { crypto.getRandomValues = original; }
});

test('observing a seat outside its turn gives no legal actions', () => {
  const s = startHand(createTable({ players: 4 }));
  assert.equal(observeSeat(s, 0).legal.raise, false);
  assert.equal(observeSeat(s, 0).legal.call, false);
});
