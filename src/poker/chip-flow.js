import { buildPots } from "./engine.js";

export function chipTimeline(events = []) {
  const wagers = events.filter(e => e.type === "wager");
  const refunds = events.filter(e => e.type === "refund");
  const collections = events.filter(e => e.type === "collect");
  const awards = events.flatMap(e => e.type === "award" ? e.awards : []);
  const collectAt = (wagers.length ? 380 : 0) + (refunds.length ? 380 : 0);
  const collectedAt = collectAt + (collections.length ? 580 : 0);
  const awardAt = collectedAt + (awards.length ? 180 : 0);
  return { wagers, refunds, collections, awards, collectAt, collectedAt, awardAt,
    duration: awards.length ? awardAt + 600 : Math.max(collectedAt, wagers.length || refunds.length ? 380 : 0) };
}

/** Presentation only: merge layers with identical eligibility. Folded chips
 * remain in the amounts. Current-street wagers aren't collected chips yet. */
export function collectedPots(state) {
  const raw = state.result?.pots || buildPots(state.players.map(p => ({ ...p, totalBet: Math.max(0, p.totalBet - p.streetBet) })));
  const merged = [];
  for (const pot of raw) {
    const previous = merged.at(-1);
    if (previous && JSON.stringify(previous.eligible) === JSON.stringify(pot.eligible)) {
      previous.amount += pot.amount;
    } else merged.push({ amount: pot.amount, eligible: [...pot.eligible] });
  }
  return merged.map((p, i) => ({ ...p, label: i === 0 ? "Main pot" : `Side pot ${i}` }));
}

export function chipLedger(state) {
  const wagers = state.players.map(p => ({ seat: p.id, amount: p.streetBet })).filter(p => p.amount > 0);
  const inFront = wagers.reduce((n, p) => n + p.amount, 0);
  return { wagers, inFront, collected: state.result?.totalPot ?? state.pot - inFront, total: state.result?.totalPot ?? state.pot,
    pots: collectedPots(state) };
}

/** Keep each penny in exactly one place while the presentation catches up
 * with the already-settled engine: stack, wager, pot, or moving chips. */
export function presentedChips(state, elapsed = Infinity) {
  const t = chipTimeline(state.chipEvents), ledger = chipLedger(state);
  const pendingCollection = elapsed < t.collectedAt;
  const wagerLanding = t.wagers.length ? 380 : 0;
  const refundStart = wagerLanding;
  const amounts = new Map((t.collections.length && elapsed < t.collectAt
    ? t.collections.flatMap(e => e.bets) : ledger.wagers).map(b => [b.seat, b.amount]));
  // A refunded excess remains in front of its owner until its return starts.
  if (elapsed < refundStart) for (const e of t.refunds) amounts.set(e.seat, (amounts.get(e.seat) || 0) + e.amount);
  if (elapsed < wagerLanding) for (const e of t.wagers) amounts.set(e.seat, (amounts.get(e.seat) || 0) - e.amount);
  const collection = t.collections.reduce((n,e) => n + e.amount, 0);
  const awards = t.awards.reduce((n,e) => n + e.amount, 0);
  const awardStarted = t.awards.length > 0 && elapsed >= t.awardAt;
  const collected = state.result && !t.awards.length ? 0
    : ledger.collected - (pendingCollection ? collection : 0) - (awardStarted ? awards : 0);
  const stacks = state.players.map(p => p.stack
    - (elapsed < t.duration ? t.awards.filter(e => e.seat === p.id).reduce((n,e) => n + e.amount, 0) : 0)
    - (elapsed < t.collectAt ? t.refunds.filter(e => e.seat === p.id).reduce((n,e) => n + e.amount, 0) : 0));
  const inFlight = (elapsed < wagerLanding ? t.wagers.reduce((n,e) => n + e.amount, 0) : 0)
    + (elapsed >= refundStart && elapsed < t.collectAt ? t.refunds.reduce((n,e) => n + e.amount, 0) : 0)
    + (elapsed >= t.collectAt && pendingCollection ? collection : 0)
    + (awardStarted && elapsed < t.duration ? awards : 0);
  return { stacks, collected, inFlight, wagers: [...amounts].filter(([,amount]) => amount > 0).map(([seat, amount]) => ({ seat, amount })) };
}
