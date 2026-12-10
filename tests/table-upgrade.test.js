import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createTable, startHand, act, legalActions, chooseBotAction, chooseFromObservation, observeSeat, estimateEquity } from "../src/poker/engine.js";
import { chipLedger, chipTimeline, collectedPots, presentedChips } from "../src/poker/chip-flow.js";
import { responseRead, difficultyFor } from "../src/poker/difficulty.js";
import { DEFAULT_PROFILES, PROFILE_PETS, seatPoint } from "../src/data/table-pets.js";
import { analyseImportedHand } from "../src/hand-import.js";
import { positionKey } from "../src/gto.js";

const sum = values => values.reduce((a,b) => a+b, 0);
function toFlop(s) {
  while (s.street === "preflop") s = act(s, { type: legalActions(s).check ? "check" : "call" });
  return s;
}
function assertAnimationConserves(s) {
  const t = chipTimeline(s.chipEvents);
  for (const ms of [...new Set([0, 1, 379, 380, t.collectAt, t.collectedAt - 1, t.collectedAt, t.awardAt, t.duration, Infinity])].filter(n => n >= 0)) {
    const shown = presentedChips(s, ms);
    assert.equal(sum(shown.stacks) + sum(shown.wagers.map(b => b.amount)) + shown.collected + shown.inFlight, s.totalDeposited, `animation conserves at ${ms}ms`);
    assert(shown.collected >= 0 && shown.inFlight >= 0);
    assert(shown.stacks.every(n => n >= 0));
  }
}

test("nine seats use distinct library pets and full-ring position labels", () => {
  const s = startHand(createTable({ players: 9 }));
  assert.deepEqual(s.players.slice(1).map(p => p.profile), DEFAULT_PROFILES);
  assert.equal(new Set(s.players.map(p => PROFILE_PETS[p.profile])).size, 9);
  assert.equal(new Set(s.players.map(p => p.name)).size, 9);
  assert.deepEqual(s.players.map(p => positionKey(s, p.id)), ["BTN", "SB", "BB", "UTG", "UTG1", "UTG2", "LJ", "HJ", "CO"]);
  for (let count = 2; count <= 9; count++) {
    const locations = Array.from({length:count}, (_,i) => seatPoint(count,i));
    assert.equal(new Set(locations.map(p => JSON.stringify(p))).size, count);
    assert(locations.every(p => p.x > 0 && p.x < 100 && p.y > 0 && p.y < 100));
  }
});

test("blinds stay in front, and each completed street sweeps exactly its new wagers", () => {
  let s = startHand(createTable({players:9}));
  assert.equal(chipLedger(s).collected, 0);
  assert.deepEqual(chipLedger(s).wagers, [{seat:1,amount:50},{seat:2,amount:100}]);
  assertAnimationConserves(s);
  s = toFlop(s);
  assert.equal(chipLedger(s).inFront, 0);
  assert.equal(chipLedger(s).collected, 900);
  assert.deepEqual(s.chipEvents.filter(e => e.type === "collect").map(e => e.amount), [900]);
  assertAnimationConserves(s);
  s = act(s, {type:"raise",amount:200});
  assert.equal(chipLedger(s).collected, 900);
  assert.equal(chipLedger(s).inFront, 200);
  assertAnimationConserves(s);
  while (s.street === "flop") s = act(s, {type:"call"});
  assert.deepEqual(s.chipEvents.filter(e => e.type === "collect").map(e => e.amount), [1800]);
  assert.equal(chipLedger(s).collected, 2700);
  assertAnimationConserves(s);
  while (!s.result) { s = act(s, {type:"check"}); assertAnimationConserves(s); }
  assert.equal(sum(s.chipEvents.filter(e=>e.type === "award").flatMap(e=>e.awards).map(e=>e.amount)),2700);
  assert.equal(presentedChips(s).collected,0);
  s.chipEvents = []; // Reloaded completed hands must not replay or duplicate the pot.
  assertAnimationConserves(s);
});

test("uncalled excess returns before collection and all payouts conserve through animation", () => {
  let s = startHand(createTable({players:2}));
  s = act(s, {type:"raise",amount:1000});
  s = act(s, {type:"fold"});
  assert.deepEqual(s.chipEvents.filter(e=>e.type === "refund"), [{type:"refund",seat:0,amount:900}]);
  assert.equal(s.result.totalPot,200);
  assertAnimationConserves(s);
  const t = createTable({players:2});
  t.players[1].stack = 20; t.totalDeposited = 10020;
  s = startHand(t); // Posting both blinds can immediately refund and settle.
  assert.equal(s.result.totalPot,40);
  assertAnimationConserves(s);
});

test("main and side pot display includes folded money but excludes folded eligibility", () => {
  const s = createTable({players:4});
  s.players.forEach((p,i) => Object.assign(p,{totalBet:[100,200,200,50][i],streetBet:0,folded:i===3}));
  s.pot=550;
  assert.deepEqual(collectedPots(s),[
    {label:"Main pot",amount:350,eligible:[0,1,2]},
    {label:"Side pot 1",amount:200,eligible:[1,2]},
  ]);
  assert.equal(chipLedger(s).collected,550);
});

test("learned reads require comparable opportunities and change with difficulty", () => {
  const view = observeSeat(toFlop(startHand(createTable({players:2}))));
  const rival = 1-view.actor, context="flop:heads-up:small";
  view.opponentMemory = {[rival]:{responses:{[context]:{opportunities:20,folds:19,calls:1,raises:0}}}};
  assert.equal(responseRead(view,1,.33),null);
  assert.equal(responseRead(view,2,.33),null);
  assert.equal(responseRead(view,3,.33),null);
  assert.equal(responseRead(view,4,.33),null);
  assert.equal(responseRead(view,5,.33).overfolds,true);
  assert.equal(responseRead(view,5,.75),null,"small-bet evidence cannot support a bigger bet");
  view.opponentMemory[rival].responses[context].opportunities=40;
  view.opponentMemory[rival].responses[context].folds=38;
  assert.equal(responseRead(view,3,.33).overfolds,true);
  view.street="turn";
  assert.equal(responseRead(view,5,.33),null);
  assert.equal(difficultyFor(1).range,"random");
  assert.equal(difficultyFor(5).range,"actions");
});

test("public response memory survives JSON and increments once per completed hand", () => {
  let s = startHand(createTable({players:2}));
  s=act(s,{type:"raise",amount:300}); s=act(s,{type:"call"});
  s=act(s,{type:"check"}); s=act(s,{type:"raise",amount:200}); s=act(s,{type:"fold"});
  assert.deepEqual(s.opponentMemory[1].responses["flop:heads-up:small"],{opportunities:1,folds:1,calls:0,raises:0});
  const copy=JSON.parse(JSON.stringify(s));
  s=startHand(copy);
  assert.deepEqual(s.opponentMemory,copy.opponentMemory);
  while(!s.result) s=act(s,{type:legalActions(s).check?"check":"call"});
  assert.equal(s.opponentMemory[1].hands,2);
  assert.equal(s.opponentMemory[1].responses["flop:heads-up:small"].opportunities,1);
});

test("actual decisions adapt to repeated public folds, but low levels ignore memory", () => {
  let s=startHand(createTable({players:2,profiles:["goone"]}));
  s=act(s,{type:"raise",amount:300});s=act(s,{type:"call"});s=act(s,{type:"check"});
  const view=observeSeat(s);
  view.players[0].profile="goone"; view.hole=["2c","7d"]; view.board=["As","9h","4c"];
  const learned=structuredClone(view);
  learned.opponentMemory={1:{responses:{"flop:heads-up:small":{opportunities:100,folds:100,calls:0,raises:0}}}};
  // A strategy is mixed: compare matched random streams across several seeds,
  // rather than requiring an incidental single sample to be a check.
  const choice=(v,level,seed)=>chooseFromObservation(v,{difficulty:level,random:()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2**32;
  }});
  let ordinaryRaises=0, learnedRaises=0;
  for(let seed=1;seed<=40;seed++) {
    ordinaryRaises += choice(view,5,seed).type === "raise";
    learnedRaises += choice(learned,5,seed).type === "raise";
    assert.deepEqual(choice(view,1,seed),choice(learned,1,seed));
  }
  assert(learnedRaises > ordinaryRaises + 10, `${learnedRaises} vs ${ordinaryRaises}`);
});

test("all five difficulty levels remain blind to private fields with nine players", () => {
  const s=toFlop(startHand(createTable({players:9})));
  for(const p of s.players) if(p.id!==s.actor) Object.defineProperty(p,"hole",{get(){throw new Error("private cards accessed");}});
  for(const key of ["deck","burns"]) Object.defineProperty(s,key,{get(){throw new Error("private deck accessed");}});
  for(let difficulty=1;difficulty<=5;difficulty++) {
    const action=chooseBotAction(s,{difficulty,random:()=>.4});
    assert(["check","raise"].includes(action.type));
    if(action.type==="raise") assert(action.amount>=legalActions(s).minRaiseTo && action.amount<=legalActions(s).maxRaiseTo);
  }
  assert(Math.abs(estimateEquity(["2c","3c"],["As","Ks","Qs","Js","Ts"],8,20)-1/9)<1e-12);
});

test("nine-seat imported hand preserves action order and unknown opponent cards", () => {
  const names=["You","A","B","C","D","E","F","G","H"];
  const text=`Blinds: 0.50/1\nButton: You\nHero: You\n${names.map(n=>`Seat: ${n} | 100`).join("\n")}\nCards: As Kd\nPreflop:\n${["C","D","E","F","G","H"].map(n=>`${n} folds`).join("\n")}\nYou raises to 3\nA folds\nB folds`;
  const result=analyseImportedHand(text,{samples:20});
  assert.equal(result.complete,true);
  assert.equal(result.decisions.length,1);
  assert(!JSON.stringify(result).includes('"deck"'));
});

test("each chosen library asset is a complete pet atlas with local provenance", () => {
  const provenance=JSON.parse(readFileSync(new URL("../public/pets/players/provenance.json",import.meta.url),"utf8"));
  assert.equal(provenance.length,9);
  for(const pet of Object.values(PROFILE_PETS)) {
    const data=readFileSync(new URL(`../public/pets/players/${pet}.png`,import.meta.url));
    assert.equal(data.readUInt32BE(16),1536);
    assert.equal(data.readUInt32BE(20),1872);
    assert(provenance.some(p=>p.name.toLowerCase()===pet && p.source === "Codex pet library"));
  }
});
