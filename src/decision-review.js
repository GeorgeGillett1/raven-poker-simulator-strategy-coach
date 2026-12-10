import { legalActions, cardLabel, observeSeat, estimateObservationOutcomes } from "./poker/engine.js";
import { getAdvice, money, callMath, analyseHand } from "./coach.js";
import { STRATEGY_VERSION } from "./strategy-plan.js";

export function decisionSnapshot(state) {
  // Select fields explicitly: even reading the deck or another seat's hole
  // cards is forbidden here. This also supports accessor-based privacy tests.
  return {
    version: 1, config: { ...state.config }, handNumber: state.handNumber,
    street: state.street, actor: state.actor, button: state.button,
    smallBlindSeat: state.smallBlindSeat, bigBlindSeat: state.bigBlindSeat,
    board: [...state.board], pot: state.pot, currentBet: state.currentBet,
    minRaise: state.minRaise, result: null,
    actions: state.actions.map((a) => ({ ...a, board: a.board ? [...a.board] : undefined })),
    log: [],
    players: state.players.map((p, id) => ({
      id: p.id, name: p.name, profile: p.profile, stack: p.stack,
      totalBet: p.totalBet, streetBet: p.streetBet, folded: p.folded,
      allIn: p.allIn, actedAt: p.actedAt, lastAction: p.lastAction,
      hole: id === 0 ? [...p.hole] : [],
    })),
  };
}

export function reviewDecision(state, action, opts = {}) {
  if (state.actor !== 0) throw new Error("Review needs the learner’s decision point.");
  const snapshot = decisionSnapshot(state);
  let equity = opts.equity || null;
  if (!equity && snapshot.board.length) {
    // Imported hands and fast actions may have no worker result. A snapshot-
    // seeded simulation makes replays stable without touching the game RNG.
    let seed = 2166136261;
    for (const c of JSON.stringify(snapshot)) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
    const outcomes = estimateObservationOutcomes(observeSeat(snapshot, 0), 800, random);
    equity = { range: outcomes.equity, outcomes, samples: outcomes.samples };
  }
  const l = legalActions(snapshot), advice = getAdvice(snapshot, equity, opts), odds = callMath(snapshot);
  if (!l[action.type] || (action.type === "raise" && (!Number.isSafeInteger(action.amount) || action.amount <= snapshot.currentBet || action.amount > l.maxRaiseTo || (action.amount < l.minRaiseTo && action.amount !== l.maxRaiseTo)))) {
    throw new Error("That action or size is not legal at this decision point.");
  }
  const same = action.type === advice.action;
  let rating = same ? "Reasonable under these assumptions" : "Alternative to examine";
  let confidence = "Strategy depends on the opponent’s range";
  let strength = {
    check: "Checking preserves your hand and avoids adding chips immediately. It can keep weaker hands and bluffs involved.",
    call: `Calling keeps your chance to win for ${money(odds.call)} without increasing the wager. It can retain the opponent’s bluffs.`,
    raise: "A bet or raise can earn value from worse calls or win the pot through folds. Its quality depends on which of those responses you expect.",
    fold: "Folding protects the rest of your stack from further loss. Money already in the pot is not a reason to pay again.",
  }[action.type];
  let improvement = same ? "Your action matches Raven’s conditional reference. Check the assumptions below before treating it as the best choice."
    : `Raven’s working alternative is ${advice.action}. ${advice.text} A different action can still be sound if your opponent read supports it.`;
  if (action.type === "fold" && l.check) {
    rating = "Clear avoidable mistake"; confidence = "High — free check was available";
    strength = "You avoided investing more chips, but checking would also have cost nothing.";
    improvement = "Check instead. Folding gives up your claim to the pot; checking keeps it without any immediate payment. A later bet can be reconsidered then.";
  } else if (action.type === "fold" && advice.analysis?.unbeatable) {
    rating = "Clear avoidable mistake"; confidence = "High — verified from the river cards";
    improvement = "Your best five-card hand cannot be beaten on this river. Calling preserves at least your share of the eligible pot; a possible tie does not justify surrendering it in this no-rake game.";
  } else if (action.type === "call" && advice.analysis?.draw && advice.action === "fold") {
    rating = "Review the price and draw quality";
    improvement = `${advice.text} The probability of completing a draw is not your winning probability. Extra payoff after improving is an assumption, not money already in the pot.`;
  }
  const size = action.type === "raise" ? action.amount : action.type === "call" ? l.callAmount : 0;
  const extra = action.type === "raise" ? action.amount - snapshot.players[0].streetBet : size;
  const sizing = action.type === "raise"
    ? `You put in ${money(extra)} more, reaching ${money(size)} total on this street.${advice.plan?.size ? ` Raven’s reference size for its suggested raise is ${money(advice.plan.size)}; this is not a solved optimum.` : ""} Name the worse hands that call or better hands that fold at your actual size.`
    : action.type === "call" ? `You needed ${((odds.required || 0) * 100).toFixed(1)}% of the final eligible pot on average if no more bets occurred. This is a price, not an estimate that your hand had that much equity.` : "No additional chips were committed by this action.";
  const review = {
    version: STRATEGY_VERSION, street: state.street, action: { type: action.type, amount: size },
    rating, confidence, strength, improvement, sizing,
    recommendation: { action: advice.action, amount: advice.plan?.size ?? null, explanation: advice.text },
    plan: advice.plan, snapshot,
    estimatedEquity: equity ? { range: equity.range, outcomes: equity.outcomes, samples: equity.samples } : null,
  };
  review.compact = compactReview(review);
  return review;
}

/** Render older saved snapshots in the same concise format without regrading
 * from the eventual result, newly revealed cards, or today's opponent reads. */
export function compactReview(review) {
  if (review.compact) return review.compact;
  const { snapshot: s, action, recommendation: ref } = review;
  if (!s || !ref) return { title: review.rating, reason: review.improvement, price: review.sizing, hand: "Not recorded" };
  const odds = callMath(s), legal = legalActions(s), same = action.type === ref.action;
  const names = { fold: "Fold", check: "Check", call: "Call", raise: s.currentBet ? "Raise" : "Bet" };
  let title = same ? `Sound ${names[action.type].toLowerCase()}` : `Consider ${names[ref.action]?.toLowerCase() || ref.action} instead`;
  let reason = ref.explanation, certain = false;
  const analysis = s.board.length ? analyseHand(s.players[0].hole, s.board) : null;
  if (review.rating === "Clear avoidable mistake") {
    title = "Avoidable mistake"; reason = legal.check ? "Check instead. It costs nothing and keeps your chance to win; folding gives it up." : review.improvement; certain = true;
  } else if (!same && action.type === "raise" && legal.check && analysis && (analysis.topPair || analysis.overpair)
    && !analysis.boardOnly && !analysis.sharedGroup && analysis.maxSuit < 3 && analysis.straightDensity < 3
    && s.players.filter(p => !p.folded).length === 2 && action.amount <= s.pot * .8) {
    title = "Reasonable value bet";
    reason = `Your ${analysis.overpair ? "overpair" : "top pair"} can get calls from weaker pairs or draws. Sets and stronger combinations remain possible, so reassess if raised. Checking was also reasonable.`;
  } else if (same && action.type === "raise" && ref.amount && action.amount > ref.amount * 2.2 && action.amount >= s.config.bigBlind * 15) {
    title = "Right idea; review the size";
    reason = `Raising fits the reference, but ${money(action.amount)} is much larger than its ${money(ref.amount)} suggestion. You risk more and may drive away the weaker hands you want to call.`;
  } else if (!same && action.type === "call" && ref.action === "fold") {
    title = "Call needs a stronger reason";
  } else if (!same && action.type === "fold" && ref.action === "call") {
    title = "Fold may give up too much";
  }
  const extra = action.type === "raise" ? action.amount - s.players[0].streetBet : action.type === "call" ? odds.call : 0;
  const price = action.type === "raise" ? `${money(extra)} added · ${money(action.amount)} total this round${ref.amount ? `. Reference: ${money(ref.amount)}.` : "."}`
    : legal.check ? "Checking was free."
    : `${money(odds.call)} to call · ${(odds.required * 100).toFixed(0)}% of the final eligible pot needed if no more bets followed.${action.type === "fold" ? " You paid nothing more." : ""}`;
  const cards = s.players[0].hole.map(cardLabel).join(" ");
  return { title, reason, price, certain, hand: cards + (s.board.length ? ` · Board: ${s.board.map(cardLabel).join(" ")}` : ""), basis: certain ? "" : "Against Raven’s estimated ranges" };
}
