// Reproducible diagnostics, not a target win-rate or a professional calibration.
import assert from 'node:assert/strict';
import { createTable, createDeck, startHand, act, chooseBotAction } from '../src/poker/engine.js';
const rng = initial => { let n = initial; return () => { n ^= n << 13; n ^= n >>> 17; n ^= n << 5; return (n >>> 0) / 4294967296; }; };
const rows = [];
for (const [players, depth] of [[2,100],[5,25],[5,100],[5,200],[9,100]]) {
  let vpip = 0, pfr = 0, flop = 0, showdown = 0, three = 0, threeOpp = 0, postFold = 0, postFace = 0, maxMs = 0;
  const pots = [], hands = 150;
  for (let h = 0; h < hands; h++) {
    const deck = createDeck(), random = rng(7091 + h * 691 + players), decisions = rng(91801 + h * 397);
    for (let i = 51; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const table = createTable({ players, buyIn: depth * 100, difficulty: 3 });
    table.players[0].profile = 'owl'; table.button = (h - 1 + players) % players;
    let s = startHand(table, { deck }), steps = 0;
    const entered = new Set(), raised = new Set(), opportunities = new Set();
    while (!s.result) {
      assert(++steps < 250);
      const actor = s.actor, pre = s.street === 'preflop', raises = s.actions.filter(a => a.street === 'preflop' && a.type === 'raise').length;
      const face = s.currentBet > s.players[actor].streetBet;
      const opportunity = pre && raises === 1 && !opportunities.has(actor);
      if (opportunity) { opportunities.add(actor); threeOpp++; }
      const t = performance.now(), choice = chooseBotAction(s, { random: decisions });
      maxMs = Math.max(maxMs, performance.now() - t);
      if (pre && ['call','raise'].includes(choice.type)) entered.add(actor);
      if (pre && choice.type === 'raise') { raised.add(actor); if (opportunity) three++; }
      if (!pre && face) { postFace++; postFold += choice.type === 'fold'; }
      s = act(s, choice);
      assert.equal(s.players.reduce((sum,p) => sum+p.stack, s.pot), s.totalDeposited);
    }
    vpip += entered.size; pfr += raised.size; flop += s.board.length >= 3; showdown += s.result.players.filter(p => p.revealed).length > 1;
    pots.push(s.result.totalPot / 100);
  }
  pots.sort((a,b) => a-b);
  rows.push({ players, depth, hands, vpip: +(100*vpip/(hands*players)).toFixed(1), pfr: +(100*pfr/(hands*players)).toFixed(1), threeBet: +(100*three/Math.max(1,threeOpp)).toFixed(1), seeFlop: +(100*flop/hands).toFixed(1), showdown: +(100*showdown/hands).toFixed(1), foldToPostBet: +(100*postFold/Math.max(1,postFace)).toFixed(1), medianPotBB: pots[Math.floor(hands*.5)], p90PotBB: pots[Math.floor(hands*.9)], maxDecisionMs: +maxMs.toFixed(1) });
}
console.log(JSON.stringify(rows, null, 2));
