/** Bounded, reproducible strategy sanity check, not a strength/GTO certification.
 * Run: node tests/benchmark.mjs [hands-per-matchup, default 250]
 * Only this test harness replaces crypto so each matchup gets identical decks.
 * Production shuffle remains exclusively crypto.getRandomValues based.
 */
import assert from 'node:assert/strict';
import { createTable, startHand, act, legalActions, chooseBotAction, BOT_PROFILES } from '../src/poker/engine.js';

const hands = Math.max(20, Math.min(2000, Number(process.argv[2]) || 250));
const actualCrypto = crypto.getRandomValues;
let seed = 1;
const next = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
crypto.getRandomValues = values => { for (let i = 0; i < values.length; i++) values[i] = next(); return values; };
const results = [];
try {
  for (const profile of Object.keys(BOT_PROFILES)) for (const policy of ['check/call', 'random']) {
    let net = 0, vpip = 0, pfr = 0, actions = 0, ms = 0, longest = 0;
    for (let hand = 0; hand < hands; hand++) {
      seed = (1234567 + Math.imul(hand + 1, 2654435761)) >>> 0;
      let table = createTable({ players: 2 }); table.button = hand % 2;
      table.players[0].profile = profile;
      table = startHand(table);
      let entered = false, raised = false;
      for (let step = 0; table.actor !== null; step++) {
        assert(step < 200);
        let action;
        if (table.actor === 0) {
          const before = performance.now();
          action = chooseBotAction(table);
          const elapsed = performance.now() - before;
          ms += elapsed; longest = Math.max(longest, elapsed); actions++;
          if (table.street === 'preflop' && ['call', 'raise'].includes(action.type)) entered = true;
          if (table.street === 'preflop' && action.type === 'raise') raised = true;
        } else {
          const legal = legalActions(table);
          const choices = [{ type: legal.check ? 'check' : 'call' }];
          if (policy === 'random') {
            choices.push({ type: 'fold' });
            if (legal.raise) choices.push({ type: 'raise', amount: Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo, table.currentBet + Math.round(table.pot * 0.75))) });
          }
          action = choices[next() % choices.length];
        }
        table = act(table, action);
        assert.equal(table.players.reduce((sum, p) => sum + p.stack, table.pot), table.totalDeposited);
      }
      net += table.players[0].stack - 10000;
      vpip += entered ? 1 : 0; pfr += raised ? 1 : 0;
    }
    results.push({ profile, policy, hands, 'bb/100': +(net / hands).toFixed(1), 'VPIP %': +(vpip / hands * 100).toFixed(1), 'PFR %': +(pfr / hands * 100).toFixed(1), 'mean ms': +(ms / actions).toFixed(3), 'max ms': +longest.toFixed(2) });
  }
} finally { crypto.getRandomValues = actualCrypto; }
console.table(results);
console.log('Diagnostic only: tiny heads-up samples against trivial policies. No professional-strength or real-money profitability claim.');
