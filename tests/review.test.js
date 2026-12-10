import test from "node:test";
import assert from "node:assert/strict";
import { analyseImportedHand, EXAMPLE_HAND } from "../src/hand-import.js";
import { decisionSnapshot, reviewDecision } from "../src/decision-review.js";
import { createTable, startHand, observeSeat, estimateObservationEquity } from "../src/poker/engine.js";
import { decisionMaths, getAdvice } from "../src/coach.js";
import { termsIn } from "../src/data/poker-terms.js";
import { recordResponses, foldEvidence, wilsonInterval } from "../src/poker/reads.js";

test("pasted hand replays all four betting rounds with actual prices and no invented holdings in the report", () => {
  const r = analyseImportedHand(EXAMPLE_HAND);
  assert.equal(r.decisions.length, 4);
  assert.equal(r.complete, true);
  assert.deepEqual(r.decisions.map((d) => d.street), ["preflop", "flop", "turn", "river"]);
  assert.deepEqual(r.decisions.map((d) => d.review.snapshot.board.length), [0, 3, 4, 5]);
  assert.equal(r.decisions.at(-1).review.snapshot.pot, 2400);
  assert.match(r.decisions.at(-1).review.sizing, /29\.4%/);
  for (const d of r.decisions) {
    assert.equal(d.review.snapshot.players[1].hole.length, 0);
    assert(!("deck" in d.review.snapshot));
    assert.equal(d.review.snapshot.result, null);
    assert(!d.review.snapshot.actions.some((a) => a.street === "river" && d.street !== "river"));
  }
  assert(!("result" in r)); assert(!("net" in r));
  assert(!JSON.stringify(r).includes("Mewtwo: High card"));
});

test("changing later cards does not rewrite earlier decision grades", () => {
  const a = analyseImportedHand(EXAMPLE_HAND);
  const b = analyseImportedHand(EXAMPLE_HAND.replace("River: 2c", "River: Qc"));
  for (let i = 0; i < 3; i++) assert.deepEqual(a.decisions[i], b.decisions[i]);
  const c = analyseImportedHand(EXAMPLE_HAND.replace("Flop: Ah 7c 2d", "Flop: Qh 7c 2d"));
  assert.deepEqual(a.decisions[0], c.decisions[0]);
});

test("import rejects duplicate cards, wrong action order, illegal amounts and missing rounds", () => {
  const bad = [
    [EXAMPLE_HAND.replace("River: 2c", "River: As"), /same card/],
    [EXAMPLE_HAND.replace("Mewtwo calls 2", "Mewtwo calls 3"), /additional call must be 2.00/],
    [EXAMPLE_HAND.replace("You raises to 3", "Mewtwo raises to 3"), /Expected You/],
    [EXAMPLE_HAND.replace("You raises to 3", "You raises to 1.50"), /not legal/],
    [EXAMPLE_HAND.replace("Mewtwo calls 2\n", ""), /has not reached flop/],
    [EXAMPLE_HAND.replace("Turn: 9s\n", ""), /Street headings must appear once/],
    [EXAMPLE_HAND.replace("You bets 4", "You bets -4"), /Invalid chip amount/],
    [EXAMPLE_HAND.replace("Seat: Mewtwo | 100", "Seat: You | 100"), /unique/],
    [EXAMPLE_HAND.replace("Hero: You", "Hero: Missing"), /Hero must match/],
    [EXAMPLE_HAND.replace("You raises to 3", "You bets 3"), /already a bet/],
  ];
  for (const [text, error] of bad) assert.throws(() => analyseImportedHand(text), error);
});

test("partial and three-handed imports preserve the learner seat and blind/action order", () => {
  const r = analyseImportedHand(`Blinds: 1/2
Hero: Hero
Button: Alice
Seat: Alice | 100
Seat: Hero | 80
Seat: Bob | 100
Cards: Ah Ad
Preflop:
Alice raises to 6
Hero calls 5
Bob calls 4
Flop: Ac Kd 2h
Hero checks`);
  assert.equal(r.complete, false);
  assert.equal(r.decisions.length, 2);
  assert.equal(r.decisions[0].review.snapshot.smallBlindSeat, 0);
  assert.equal(r.decisions[0].review.snapshot.players[0].name, "Hero");
  assert.equal(r.decisions[0].review.action.amount, 500);
  assert.equal(r.decisions[1].review.snapshot.actor, 0);
});

test("snapshot and review cannot read the undealt deck or opponents’ private cards", () => {
  const s = startHand(createTable({ players: 2 }));
  Object.defineProperty(s, "deck", { get() { throw new Error("future cards accessed"); } });
  Object.defineProperty(s.players[1], "hole", { get() { throw new Error("hidden cards accessed"); } });
  assert.doesNotThrow(() => decisionSnapshot(s));
  assert.doesNotThrow(() => reviewDecision(s, { type: "call" }));
});

test("review distinguishes a free-check error from a different strategic preference", () => {
  const r = analyseImportedHand(EXAMPLE_HAND);
  const free = r.decisions[1].review.snapshot;
  const error = reviewDecision(free, { type: "fold" });
  assert.equal(error.rating, "Clear avoidable mistake");
  assert.match(error.improvement, /Check instead/);
  const different = reviewDecision(free, { type: "raise", amount: 400 });
  assert.notEqual(different.rating, "Clear avoidable mistake");
  assert.match(different.confidence, /depends/);
  assert.match(different.sizing, /£4 more/);
});

test("maths does not turn a sampled equity into a profit guarantee or force multiway MDF", () => {
  const s = analyseImportedHand(EXAMPLE_HAND).decisions[1].review.snapshot;
  const result = decisionMaths(s, { range: 0.99, random: 0.99, samples: 800 }, getAdvice(s));
  assert.match(result.rows.find((r) => r.label === "Equity").detail, /split pots included.*no more folds or bets/);
  assert.notEqual(result.verdict, getAdvice(s).text);
  assert(!/calling makes money|every call here loses|per call on average/.test(result.verdict));
  const multi = startHand(createTable({ players: 3 }));
  multi.street = "river"; multi.board = ["2c", "4d", "6h", "8s", "Tc"]; multi.actor = 0;
  multi.players[0].hole = ["As", "Kd"];
  assert(!decisionMaths(multi, null, getAdvice(multi)).rows.some((r) => r.label === "MDF"));
});

test("terms explain the language used by the review", () => {
  const found = termsIn("A semi-bluff in position considers equity, a capped range, MDF and a 3-bet.");
  for (const term of ["semi-bluff", "in position", "equity", "capped", "range", "MDF", "3-bet"]) assert(found.some((t) => t.term === term), term);
  assert(found.every((t) => t.definition.length > 15));
});

test("opponent evidence counts matching opportunities and ignores tiny samples", () => {
  const records = Array.from({ length: 30 }, (_, i) => ({ id: 1, street: "flop", facing: 100, responseContext: "flop:heads-up:small", type: i < 25 ? "fold" : "call" }));
  records.push({ id: 2, street: "flop", facing: 100, responseContext: "flop:heads-up:small", type: "fold" });
  const responses = recordResponses({}, records, 1);
  assert.deepEqual(responses["flop:heads-up:small"], { opportunities: 30, folds: 25, calls: 5, raises: 0 });
  const read = foldEvidence({ Mewtwo: { responses } }, "Mewtwo", "flop:heads-up:small");
  assert(read.lower < 25 / 30 && read.lower > 0.25);
  assert.equal(foldEvidence({ Mewtwo: { responses } }, "Mewtwo", "river:heads-up:small"), null);
  assert.equal(foldEvidence({ Mewtwo: { responses: { x: { opportunities: 3, folds: 3 } } } }, "Mewtwo", "x"), null);
  assert.deepEqual(wilsonInterval(0, 0), [0, 1]);
});

test("pressure adjustments require comparable evidence and are not transplanted into multiway pots", () => {
  const s = analyseImportedHand(EXAMPLE_HAND).decisions[1].review.snapshot;
  const stats = { Mewtwo: { responses: { "flop:heads-up:small": { opportunities: 30, folds: 28, calls: 2, raises: 0 } } } };
  assert.equal(getAdvice(s).action, "check");
  const pressure = getAdvice(s, null, { stats });
  assert.equal(pressure.strategyId, "ip-pressure");
  assert.equal(pressure.action, "raise");
  assert.equal(pressure.plan.size, 200);
  stats.Mewtwo.responses["flop:heads-up:small"].opportunities = 3;
  stats.Mewtwo.responses["flop:heads-up:small"].folds = 3;
  assert.equal(getAdvice(s, null, { stats }).action, "check");
  stats.Mewtwo.responses["flop:heads-up:small"] = { opportunities: 30, folds: 28, calls: 2, raises: 0 };
  s.players.push({ ...s.players[1], id: 2, name: "Third player" });
  assert.notEqual(getAdvice(s, null, { stats }).strategyId, "ip-pressure");
});

test("range estimate reacts to public betting, without seeing hidden cards", () => {
  const snapshot = analyseImportedHand(EXAMPLE_HAND).decisions.at(-1).review.snapshot;
  const view = observeSeat(snapshot, 0);
  const rng = () => { let x = 123456; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; };
  const neutral = { ...view, actions: [] };
  const strongLine = { ...view, actions: [
    { id: 1, street: "flop", type: "raise", amount: 800, potBefore: 600, board: view.board.slice(0, 3) },
    { id: 1, street: "turn", type: "raise", amount: 2000, potBefore: 2200, board: view.board.slice(0, 4) },
    { id: 1, street: "river", type: "raise", amount: 6000, potBefore: 6200, board: view.board },
  ] };
  const random = estimateObservationEquity(neutral, 600, rng());
  const weighted = estimateObservationEquity(strongLine, 600, rng());
  assert(weighted < random - 0.1, `strong betting line should reduce one-pair equity (${weighted} vs ${random})`);
  assert(view.players.every((p) => !("hole" in p)));
});
