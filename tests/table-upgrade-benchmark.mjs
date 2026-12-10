// Bounded seeded legality/runtime exercise. It does not rank strategic strength.
import assert from "node:assert/strict";
import { createTable, startHand, act, rebuy, chooseBotAction } from "../src/poker/engine.js";
import { chipTimeline, presentedChips } from "../src/poker/chip-flow.js";
const actualCrypto = crypto.getRandomValues;
let seed=1;
const next=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>0;};
crypto.getRandomValues=values=>{for(let i=0;i<values.length;i++)values[i]=next();return values;};
const rows=[];
try {
  for(const players of [2,6,9]) for(let difficulty=1;difficulty<=5;difficulty++) {
    seed=12345;
    let s=createTable({players,difficulty}),actions=0,ms=0,max=0,raises=0;
    s.players[0].profile="owl"; // Automated learner stand-in; not production behaviour.
    for(let hand=0;hand<20;hand++) {
      if(!s.players[0].stack)s=rebuy(s);
      s=startHand(s);
      for(let step=0;s.actor!==null;step++) {
        assert(step<250,"hand terminates");
        const before=performance.now(),decision=chooseBotAction(s);
        const elapsed=performance.now()-before;ms+=elapsed;max=Math.max(max,elapsed);actions++;
        raises+=decision.type==="raise"?1:0;
        s=act(s,decision);
        assert.equal(s.players.reduce((n,p)=>n+p.stack,s.pot),s.totalDeposited);
        const t=chipTimeline(s.chipEvents);
        for(const at of [0,380,t.collectAt,t.collectedAt,t.awardAt,t.duration,Infinity]) {
          const p=presentedChips(s,at);
          assert.equal(p.stacks.reduce((a,b)=>a+b,0)+p.wagers.reduce((a,b)=>a+b.amount,0)+p.collected+p.inFlight,s.totalDeposited);
          assert(p.stacks.every(n=>n>=0)&&p.collected>=0&&p.inFlight>=0);
        }
      }
      assert.equal(s.opponentMemory[0].hands,hand+1);
    }
    rows.push({players,difficulty,hands:20,actions,raises,"mean ms":+(ms/actions).toFixed(3),"max ms":+max.toFixed(2)});
  }
} finally {crypto.getRandomValues=actualCrypto;}
console.table(rows);
console.log("300 seeded hands: all difficulties, heads-up and multiway. Legal actions, hidden-card boundary (separate tests), retained public memory and animated chip conservation. Not a skill or win-rate calibration.");
