import { legalActions, evaluate } from "./poker/engine.js";
import { decisionContext, continuationThreshold } from "./poker/decision-context.js";
import { buildStrategyPlan, refineSuggestion, recommendedSize, actsLast } from "./strategy-plan.js";
import { POKER_TERMS } from "./data/poker-terms.js";
import {
  preflopRead,
  handClass,
  positionKey,
  POSITION_NAMES,
  POSITION_NOTES,
} from "./gto.js";

export const money = (pence = 0) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: pence % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(pence / 100);
export const signedMoney = (pence = 0) =>
  `${pence > 0 ? "+" : pence < 0 ? "−" : ""}${money(Math.abs(pence))}`;
const RANKS = "23456789TJQKA";
const rankName = {
  A: "ace",
  K: "king",
  Q: "queen",
  J: "jack",
  T: "ten",
  9: "nine",
  8: "eight",
  7: "seven",
  6: "six",
  5: "five",
  4: "four",
  3: "three",
  2: "two",
};
const plural = { six: "sixes" };
const capitalise = (text) => text[0].toUpperCase() + text.slice(1);
export function startingHand(hole = []) {
  if (hole.length !== 2)
    return {
      label: "Waiting for your cards",
      detail: "Deal a hand to take your seat.",
    };
  const [a, b] = [...hole].sort(
    (a, b) => RANKS.indexOf(b[0]) - RANKS.indexOf(a[0]),
  );
  const high = RANKS.indexOf(a[0]) + 2,
    low = RANKS.indexOf(b[0]) + 2;
  const suited = a[1] === b[1],
    pair = high === low;
  const n = rankName[a[0]];
  return {
    label: pair
      ? `Pocket ${plural[n] || n + "s"}`
      : `${rankName[a[0]]}–${rankName[b[0]]}, ${suited ? "suited" : "offsuit"}`,
    pair,
    suited,
    high,
    low,
    detail: pair
      ? "You already have a pair. Higher pairs start stronger, but the board can change everything."
      : suited
        ? "Both cards share a suit. This adds flush potential; it does not make every starting hand worth playing."
        : "Your cards have different suits. Their ranks, connection and your position matter more than a favourite hand.",
  };
}
export function positionLabel(state, id = 0) {
  if (!state?.players?.length || state.street === "idle" || state.button < 0)
    return "Your seat";
  if (id === state.button)
    return state.players.length === 2 ? "Button · small blind" : "Button";
  if (id === state.smallBlindSeat) return "Small blind";
  if (id === state.bigBlindSeat) return "Big blind";
  const nextButton =
    (state.button - 1 + state.players.length) % state.players.length;
  const pos = positionKey(state, id);
  return { CO: "Cutoff", HJ: "Hijack", LJ: "Lojack", UTG: "Under the gun", UTG1: "Under the gun +1", UTG2: "Under the gun +2" }[pos] || "Early position";
}
// Pot odds use only the money this stack can win, including folded money.
// They are a price, not an estimate of equity against the bettor's range.
export function callMath(state) {
  const hero = state.players[0];
  const active =
    !state.result && state.street !== "idle" && !hero.folded && !hero.allIn;
  const call = active
    ? Math.min(hero.stack, Math.max(0, state.currentBet - hero.streetBet))
    : 0;
  const cap = hero.totalBet + call;
  const eligible = state.players.reduce(
    (sum, p) => sum + Math.min(p.totalBet, cap),
    0,
  );
  const finalPot = eligible + call;
  return { call, eligible, finalPot, required: finalPot ? call / finalPot : 0 };
}

const rankOf = (card) => RANKS.indexOf(card[0]) + 2;
const deck = [..."cdhs"].flatMap((suit) =>
  [...RANKS].map((rank) => rank + suit),
);
const analysisCache = new Map();

/** Public-card analysis only. Nominal draw outs are NOT winning outs or equity. */
export function analyseHand(hole = [], board = []) {
  if (hole.length !== 2 || board.length < 3) return null;
  const key = [...hole].sort().join("") + "/" + board.join("");
  if (analysisCache.has(key)) return analysisCache.get(key);
  const cards = [...hole, ...board],
    hand = evaluate(cards);
  const boardCounts = {},
    holeCounts = {};
  board.forEach((c) => {
    boardCounts[rankOf(c)] = (boardCounts[rankOf(c)] || 0) + 1;
  });
  hole.forEach((c) => {
    holeCounts[rankOf(c)] = (holeCounts[rankOf(c)] || 0) + 1;
  });
  const boardRanks = Object.keys(boardCounts).map(Number);
  const boardOnly = board.length === 5 && evaluate(board).score === hand.score;
  const sharedGroup =
    (hand.category === 1 && boardCounts[hand.kickers[0]] >= 2) ||
    (hand.category === 2 &&
      hand.kickers.slice(0, 2).every((r) => boardCounts[r] >= 2)) ||
    (hand.category === 3 && boardCounts[hand.kickers[0]] >= 3) ||
    (hand.category === 7 && boardCounts[hand.kickers[0]] >= 4);
  const pairedRanks =
    hand.category === 1
      ? hand.kickers.slice(0, 1)
      : hand.category === 2
        ? hand.kickers.slice(0, 2)
        : [];
  const ownPairs = pairedRanks.filter((r) => holeCounts[r]);
  const pocket = rankOf(hole[0]) === rankOf(hole[1]);
  const overpair =
    hand.category <= 2 &&
    pocket &&
    rankOf(hole[0]) > Math.max(...boardRanks) &&
    ownPairs.length > 0;
  const topPair =
    hand.category <= 2 && ownPairs.includes(Math.max(...boardRanks));
  const strongMade =
    !boardOnly &&
    !sharedGroup &&
    (hand.category >= 3 || (hand.category === 2 && ownPairs.length === 2));
  const maxSuit = Math.max(
    ...[..."cdhs"].map((s) => board.filter((c) => c[1] === s).length),
  );
  const pairedBoard = Object.values(boardCounts).some((n) => n >= 2);
  const straightDensity = Math.max(
    ...Array.from({ length: 10 }, (_, i) => {
      const high = i + 5;
      return Array.from({ length: 5 }, (_, step) =>
        high - step === 1 ? 14 : high - step,
      ).filter((r) => boardCounts[r]).length;
    }),
  );
  const known = new Set(cards),
    unseen = deck.filter((c) => !known.has(c));
  const flushOuts = new Set(),
    straightOuts = new Set();
  if (board.length < 5) {
    // A draw must involve a private card, not just a possible shared board hand.
    if (hand.category < 5)
      for (const suit of "cdhs") {
        if (
          cards.filter((c) => c[1] === suit).length === 4 &&
          hole.some((c) => c[1] === suit)
        ) {
          unseen.filter((c) => c[1] === suit).forEach((c) => flushOuts.add(c));
        }
      }
    if (hand.category < 4) {
      const knownRanks = new Set(cards.map(rankOf));
      for (let high = 5; high <= 14; high++) {
        const run = Array.from({ length: 5 }, (_, i) =>
          high - i === 1 ? 14 : high - i,
        );
        const missing = run.filter((r) => !knownRanks.has(r));
        if (
          missing.length === 1 &&
          run.some((r) => holeCounts[r] && !boardCounts[r])
        ) {
          unseen
            .filter((c) => rankOf(c) === missing[0])
            .forEach((c) => straightOuts.add(c));
        }
      }
    }
  }
  const outs = [...new Set([...flushOuts, ...straightOuts])];
  const draw = [
    flushOuts.size ? "a flush draw" : "",
    straightOuts.size
      ? `${straightOuts.size >= 8 ? "an eight-out" : "a four-out"} straight draw`
      : "",
  ]
    .filter(Boolean)
    .join(" and ");
  const nextCardChance = outs.length / unseen.length;
  const twoCardChance =
    board.length === 3
      ? 1 -
        ((unseen.length - outs.length) * (unseen.length - outs.length - 1)) /
          (unseen.length * (unseen.length - 1))
      : nextCardChance;
  // On the river, check all possible opposing hands from public information.
  // This catches shared nut boards and unbeatable kickers without peeking.
  let unbeatable = false;
  if (board.length === 5 && hand.category >= 3) {
    unbeatable = true;
    outer: for (let i = 0; i < unseen.length - 1; i++)
      for (let j = i + 1; j < unseen.length; j++) {
        if (evaluate([...board, unseen[i], unseen[j]]).score > hand.score) {
          unbeatable = false;
          break outer;
        }
      }
  }
  let contribution = "";
  if (boardOnly)
    contribution =
      "Your best five cards are all on the board. Every remaining player has at least this hand; private cards may still improve it.";
  else if (sharedGroup)
    contribution = `The ${hand.name.toLowerCase()} is already on the board. Your private cards contribute kickers; the shared hand category alone is not a reason to build a big pot.`;
  else if (hand.category === 2 && ownPairs.length === 1)
    contribution =
      "One of your two pairs is shared on the board. Judge the pair your private cards contribute and the possible stronger hands.";
  else if (overpair)
    contribution =
      "Your pocket pair is higher than every board card: an overpair. It is still only a pair on an unpaired board.";
  else if (topPair)
    contribution =
      "You have paired the highest board rank. Your kicker and the betting still matter.";
  const result = {
    hand,
    boardOnly,
    sharedGroup: !!sharedGroup,
    ownPairs,
    overpair,
    topPair,
    strongMade,
    maxSuit,
    pairedBoard,
    straightDensity,
    draw,
    outs,
    nextCardChance,
    twoCardChance,
    unbeatable,
    contribution,
  };
  if (analysisCache.size >= 128)
    analysisCache.delete(analysisCache.keys().next().value);
  analysisCache.set(key, result);
  return result;
}

function preflopAdvice(state, legal, odds, start, opts = {}) {
  const read = preflopRead(state, opts);
  const label = capitalise(start.label);
  const bb = state.config.bigBlind;
  const why = (read.reason || "").replace("{hand}", label);
  const bigCommitment =
    odds.call > 8 * bb || odds.call > state.players[0].stack * 0.3;
  const suitedNote =
    start.suited && !start.pair ? " Being suited alone is not enough." : "";
  const rangeNote = `${read.style === "action" ? "Action style" : "Teaching reference"}: the ${POSITION_NAMES[read.pos].toLowerCase()} chart contains ${Math.round(read.openPct * 100)}% of starting combinations. These are approximate ranges, not verified solver outputs.${read.adjustNote ? " " + read.adjustNote : ""}`;
  let action = read.recommend;
  // Keep the recommendation legal: a raise that is unavailable becomes a call
  // for continuing hands; a free check is never turned into a fold.
  if (action === "raise" && !legal.raise) action = legal.check ? "check" : "call";
  if (action === "fold" && legal.check) action = "check";
  if (action === "call" && !legal.call) action = legal.check ? "check" : "fold";
  if (action === "raise") {
    const open = read.spot === "unopened" || read.spot === "bb-vs-limp";
    return {
      action,
      title: open ? "Raise — in the opening range" : read.spot === "vs-3bet" ? "Raise — 4-bet for value" : "Raise — 3-bet this hand",
      text: `${why} ${open ? "Raise" : "Re-raise"} to about ${money(recommendedSize(state, "raise"))} total; adapt the size to who will call.`,
      reasoningSteps: [rangeNote, open ? "Raising first in wins the blinds outright or builds a pot with a stronger range than the callers." : "A 3-bet gets value from worse hands that continue and takes the pot away from the rest."],
    };
  }
  if (action === "call") {
    const price = odds.call ? `Calling costs ${money(odds.call)} for a share of ${money(odds.finalPot)}: you need ${percent(odds.required)} equity.` : "";
    return {
      action,
      title: odds.call === state.players[0].stack ? "Call — all-in with a strong hand" : "Call — in the defending range",
      text: `${read.recommend === "raise" ? `${label} is strong enough to raise, but a raise is not available here, so call.` : why} ${price}`.trim(),
      reasoningSteps: [rangeNote, "A range is a group of possible hands. This calling range is a starting reference; a larger raise, shorter stack or stronger opponent range can change the decision."],
    };
  }
  if (action === "check")
    return {
      action,
      title: "Check — free flop",
      text: read.spot === "bb-option" || read.spot === "bb-vs-limp"
        ? `${label} sees the flop for free: nobody raised your big blind, so checking costs nothing.`
        : `${label} does not need to pay anything here. Checking keeps your hand in.`,
      reasoningSteps: ["Folding when you can check would give up a free chance to win.", rangeNote],
    };
  return {
    action: "fold",
    title: bigCommitment ? "Fold — costly commitment" : "Fold — outside the range",
    text: `${why}${suitedNote}${odds.call ? ` Folding avoids paying another ${money(odds.call)} under these range assumptions.` : " Folding commits no more chips."}`,
    reasoningSteps: [rangeNote, bigCommitment ? "A large commitment needs a stronger reason to continue; the opponent’s actual range and effective stack matter." : "Folding adds no further cost. A hand outside this reference is not mathematically proven unprofitable against every opponent."],
  };
}

const percent = (fraction) => `${(fraction * 100).toFixed(1)}%`;
const displayCards = (cards) => cards.map((card) => `${card[0] === "T" ? "10" : card[0]}${{c:"♣",d:"♦",h:"♥",s:"♠"}[card[1]]}`).join(" ");

function explainPrice(odds) {
  return {
    label: "Price of a call",
    formula: `${money(odds.call)} ÷ (${money(odds.eligible)} + ${money(odds.call)}) = ${percent(odds.required)}`,
    explanation: `You would pay ${money(odds.call)} for a share of the ${money(odds.finalPot)} final pot you can contest. This is the break-even share if no more bets occur, not your chance of winning. Inaccessible side pots are excluded.`,
  };
}

function drawMath(analysis, boardLength, noFutureBets) {
  if (!analysis?.draw) return [];
  const unseen = 50 - boardLength, n = analysis.outs.length;
  const result = [{
    label: "Complete this draw on the next card",
    formula: `${n} ÷ ${unseen} = ${percent(analysis.nextCardChance)}`,
    explanation: `Using your visible cards alone, ${unseen} cards are unknown and ${n} complete a straight or flush. Overlapping draws count a card once. Completing the draw does not guarantee winning.`,
  }];
  if (boardLength === 3 && noFutureBets) result.push({
    label: "Hit at least one of these cards by the river",
    formula: `1 − (${unseen-n}/${unseen} × ${unseen-n-1}/${unseen-1}) = ${percent(analysis.twoCardChance)}`,
    explanation: "Subtract the chance of missing on both remaining cards from 100%. No further bet can make you pay again or fold here; the calculation still counts improvements, not guaranteed wins.",
  });
  return result;
}

// Every state has the same explainable UI contract. Random-hand equity is
// display context only: it never changes the recommendation or its reasoning.
export function getAdvice(state, equity = null, opts = {}) {
  const hero = state.players[0];
  const finish = (suggestion, extra = {}) => ({
    action: null, topic: "Your decision", reasoningSteps: [], maths: [],
    principle: "Beginner guidance; likely opposing hands and future bets can change the best play.",
    ...suggestion, ...extra,
  });
  if (state.street === "idle" || !hero.hole?.length)
    return finish({
      title: "Deal a hand",
      text: "Two private cards, five shared cards, best five-card hand wins. Raven reads every decision with you and shows the maths.",
      principle: `Your practice buy-in is ${money(state.config.buyIn)}; all money is simulated.`,
      reasoningSteps: ["First read your cards, the amount owed and your position.", "Each recommendation explains a cautious starting point; you choose the action."],
      topic: "Start here",
    });
  if (state.result)
    return finish({
      title: "Hand complete",
      text: state.result.summary || "The hand is complete.",
      principle: "One outcome cannot prove that a decision was good or bad.",
      reasoningSteps: ["Look back at what you knew when you acted: cards, price, position and previous bets.", "Compare plausible opposing hands before looking at the showdown; a lucky result does not repair poor reasoning."],
      topic: "Hand complete",
    });
  if (hero.folded)
    return finish({
      title: "Watch — you folded",
      text: "Watch how the others bet and what they show at showdown. That is free information for the next hand.",
      principle: "Folded cards remain private.",
      reasoningSteps: ["Count opportunities as well as actions: three folds from three chances tell less than thirty from thirty.", "Do not judge your fold using cards that had not been dealt when you chose it."],
      topic: "Observe the action",
    });
  if (hero.allIn)
    return finish({
      title: "Wait — you are all-in",
      text: "No more decisions this hand. The cards decide it now; any extra betting between bigger stacks goes to a side pot you cannot win.",
      principle: "An all-in ends your betting, not the uncertainty of the result.",
      reasoningSteps: ["Each side pot has its own eligible players and is settled separately."],
      topic: "All-in",
    });
  if (state.actor !== 0)
    return finish({
      title: `Watch — ${state.players[state.actor]?.name || "another player"} to act`,
      text: "Earlier bets, calls and checks help you assess their ranges. Your maths below updates as the action reaches you.",
      principle: "Raven uses your cards and public information only.",
      reasoningSteps: ["A range is the set of hands that could reasonably take these actions.", "Repeated observations can strengthen a read; one surprising action is weak evidence."],
      topic: "Waiting for your turn",
    });
  const legal = legalActions(state), odds = callMath(state), start = startingHand(hero.hole);
  const analysis = analyseHand(hero.hole, state.board);
  const opponents = state.players.filter((p) => p.id !== 0 && !p.folded);
  const context = decisionContext(state, 0);
  const noFutureBets = odds.call === hero.stack || opponents.every((p) => p.allIn);
  let suggestion;
  if (state.street === "preflop") suggestion = preflopAdvice(state, legal, odds, start, opts);
  else {
    const a = analysis, name = a.hand.name.toLowerCase();
    const drawChance = noFutureBets ? a.twoCardChance : a.nextCardChance;
    const riskBoard = a.maxSuit >= 3 || (a.pairedBoard && a.hand.category < 6) || (a.straightDensity >= 3 && a.hand.category <= 4);
    if (a.unbeatable && legal.call)
      suggestion = {
        action: "call", title: "Call — unbeatable hand",
        text: a.boardOnly ? `The board’s ${name} is the best possible hand and everyone still in shares it. Call ${money(odds.call)} to keep your share of the eligible pot.` : `Your ${name} cannot lose on this river. Call ${money(odds.call)} to stay in; another player may tie you.`,
        reasoningSteps: ["Every legal opposing pair of cards was checked against your cards and the public board, without inspecting actual hidden hands.", a.boardOnly ? "Folding would surrender your share of a guaranteed tie." : "A raise might win more if worse hands will pay; calling is the simple way to preserve your claim."],
      };
    else if (a.strongMade && legal.raise && !riskBoard && odds.call <= Math.max(state.pot * 0.5, state.config.bigBlind * 2))
      suggestion = {
        action: "raise", title: `${state.currentBet ? "Raise" : "Bet"} — strong made hand`,
        text: `You have ${name} with help from your private cards. Betting can earn more if weaker hands or draws will call.`,
        reasoningSteps: ["Identify a worse hand that can realistically pay before choosing the size.", "Your hand is strong on this board, but the category alone does not prove it is best against every range."],
      };
    else if (legal.check)
      suggestion = {
        action: "check", title: "Check — no cost to continue",
        text: `You have ${name} and owe nothing.${a.boardOnly || a.sharedGroup ? " That hand category is already on the board and shared by everyone." : a.draw ? ` Checking gives your ${a.draw.replace(/^a[n]? /, "")} a free chance to improve if nobody bets behind you.` : " Checking keeps the pot smaller while you see what happens next."}`,
        reasoningSteps: [a.contribution || "With no bet to match, checking preserves your chance to win without adding chips.", "A bet needs a purpose: calls from worse hands, folds from better hands, or denying opponents a free chance to improve."],
      };
    else if (a.strongMade && legal.call && (odds.required <= 0.34 || a.hand.category >= 6))
      suggestion = {
        action: "call", title: "Call — strong made hand",
        text: `Your ${name} is a reasonable hand to continue with for ${money(odds.call)}. ${riskBoard ? "The board allows other strong hands, so a raise needs more evidence." : `The price needs ${percent(odds.required)} of the final pot on average if no further bets occur.`}`,
        reasoningSteps: [riskBoard ? "The board permits other strong hands, so do not automatically raise." : "Compare your complete five-card hand against plausible value hands and bluffs.", "This is a conservative hand-strength guideline, not a calculated equity against the bettor’s actual range."],
      };
    else if (a.draw && legal.call && drawChance >= odds.required + 0.025 && !a.pairedBoard && a.maxSuit < 3)
      suggestion = {
        action: "call", title: "Call — affordable draw",
        text: `You have ${a.draw}: ${percent(drawChance)} to hit one of ${a.outs.length} improving cards ${noFutureBets && state.board.length === 3 ? "by the river" : "next"}, against a ${percent(odds.required)} break-even price. Calling ${money(odds.call)} is reasonable, but improving may still lose${noFutureBets ? "." : " and another bet may follow."}`,
        reasoningSteps: [`These ${a.outs.length} nominal outs are not all guaranteed winners: stronger hands, ties and later cards can change the outcome.`, noFutureBets ? "You can see all remaining cards without paying again, so the two-card chance is relevant on the flop." : "This call buys only the next card with certainty; do not use the larger two-card chance as though another bet were impossible.", "The small gap between completion chance and price is a teaching heuristic, not a computed profit or a solver recommendation."],
      };
    else if (!a.boardOnly && !a.sharedGroup && (a.topPair || a.overpair) && legal.call && odds.required <= 0.26 && opponents.length <= 2 && a.maxSuit < 4)
      suggestion = {
        action: "call", title: `Call — ${a.overpair ? "overpair" : "top pair"}`,
        text: `Your ${a.overpair ? "pocket pair is higher than the board" : "private card pairs the highest board rank"}. Calling ${money(odds.call)} can be reasonable if the bettor also has weaker hands or bluffs.`,
        reasoningSteps: [a.contribution, `The call needs ${percent(odds.required)} of the final eligible pot on average with no further bets.`, "A tight or very strong betting range can still make folding better; a pair is not a guaranteed winner."],
      };
    else suggestion = {
      action: "fold", title: "Fold — price or board risk",
      text: `You face ${money(odds.call)} with ${name}. ${a.boardOnly || a.sharedGroup ? "That hand category is already on the board; it does not show that you are ahead." : a.draw ? `You do have ${a.draw}, but the price or risk of a stronger hand makes folding the cautious choice.` : "Without evidence of enough weaker hands or bluffs, folding is the cautious choice."}`,
      reasoningSteps: [a.contribution || "Compare your hand with the hands that could take this betting line, not just with the hand-ranking list.", ...(a.draw ? [`There are ${a.outs.length} nominal straight/flush outs, but completing one may still lose.`, "A high price, possible stronger draws, a paired board or later bets can make a draw too expensive."] : []), "This is a range-dependent guideline; it does not claim that folding has a mathematically proven higher return here."],
    };
  }
  suggestion = refineSuggestion(state, suggestion, analysis, opts);
  const finalCall = (state.street === 'river' && context.closesAction) || noFutureBets;
  const rangeReady = equity?.outcomes?.samples >= 400 && Number.isFinite(equity.range);
  if (suggestion.action === 'check' && legal.raise && rangeReady
    && !analysis.boardOnly && !analysis.sharedGroup
    && (analysis.topPair || analysis.overpair || analysis.strongMade)
    && analysis.maxSuit < 3 && !analysis.pairedBoard && analysis.straightDensity < 3
    && equity.range > (opponents.length === 1 ? .68 : .78)) {
    suggestion = {
      action: 'raise', title: 'Bet — look for weaker calls',
      text: `Your ${analysis.hand.name.toLowerCase()} has about ${Math.round(equity.range * 100)}% estimated showdown share against the ${opponents.length === 1 ? 'remaining opponent' : `${opponents.length} remaining opponents`}. A value bet can earn calls from weaker pairs or draws; a raise back would change that range.`,
      strategyId: 'range-value',
      reasoningSteps: ['This compares your hand with possible holdings supported by public actions, not with the best possible hand on the table.', 'Folded players cannot win the pot. Strong hands can still check, so a check is not proof of weakness.'],
    };
  }
  // A full range estimate can flag a clearly overpriced final call. Random-hand
  // equity alone cannot. Leave side-pot decisions to per-pot analysis.
  if (suggestion.action === "call" && analysis && !analysis.unbeatable
    && finalCall && !separatePotChances(state, odds)
    && equity?.outcomes?.samples >= 400 && Number.isFinite(equity.range)
    && equity.range + 0.03 < odds.required) {
    suggestion = {
      action: "fold", title: "Fold — estimated chance is too low",
      text: `The model gives your ${analysis.hand.name.toLowerCase()} about ${Math.round(equity.range * 100)}% of the pot at showdown, below the ${percent(odds.required)} needed for this ${money(odds.call)} call. Folding is the cautious choice under these range assumptions.`,
      reasoningSteps: ["This uses public betting to weight possible opposing hands, not their actual hidden cards.", "The estimated share falls short of the call price under the assumption of no further bets.", "The ranges are estimates, so a different justified opponent read could change the decision."],
    };
  }
  // Earlier streets also use the actual remaining ranges. Retain an allowance
  // for future bets and players still to respond, rather than grading by the
  // name of the made hand alone. This is a conditional heuristic, not solved EV.
  const continueAt = continuationThreshold(context, odds.required, finalCall);
  if (suggestion.action === "fold" && legal.call && state.street !== "preflop"
    && !separatePotChances(state, odds) && rangeReady
    && equity.range > continueAt + .06) {
    suggestion = {
      action: "call", title: "Call — estimated chance covers the price",
      text: `The model gives your ${analysis.hand.name.toLowerCase()} about ${Math.round(equity.range * 100)}% of the pot at showdown, above the ${percent(odds.required)} call price. ${finalCall ? 'Calling is reasonable against these estimated ranges.' : `Calling ${money(odds.call)} is reasonable with an allowance for ${context.closesAction ? 'later streets' : 'players still to respond and later betting'}; reassess if the price or board changes.`}`,
      reasoningSteps: [finalCall ? 'No later bet can make you pay again.' : 'Raw showdown share is discounted for position, possible raises behind and future betting.', 'You only need to beat the hands still competing for your pot, not folded players or every possible holding.', 'Opposing hands are inferred from public actions, not revealed cards.'],
    };
  }
  if (!legal[suggestion.action]) {
    const action = legal.check ? "check" : legal.call ? "call" : legal.fold ? "fold" : null;
    suggestion = {action, title: action ? `${action[0].toUpperCase()+action.slice(1)} — available under the betting rules` : "Wait — no action is available", text: "The current betting rules limit your options; check the amount owed before acting.", reasoningSteps: ["A strategic suggestion must first be a legal action."]};
  }
  return finish(suggestion, {
    odds, equity, analysis,
    plan: buildStrategyPlan(state, suggestion, analysis, { ...opts, equity }),
    reasoningSteps: [`Your cards: ${displayCards(hero.hole)}${state.board.length ? `; board: ${displayCards(state.board)}` : `; position: ${positionLabel(state).toLowerCase()}`}.`, ...(suggestion.reasoningSteps || [])],
    maths: [...(odds.call ? [explainPrice(odds)] : []), ...drawMath(analysis, state.board.length, noFutureBets)],
  });
}

function legalAnswer(state, verb) {
  const hero = state.players[0];
  if (state.result || state.street === "idle")
    return "There is no decision in progress. Deal the next hand to play.";
  if (hero.folded)
    return "You have already folded this hand. You can watch the remaining action and play the next hand.";
  if (hero.allIn)
    return "You are all-in, so you have no chips left to bet and no further decisions this hand.";
  if (state.actor !== 0)
    return "It is not your turn yet. Your legal actions and the price can change before the action reaches you.";
  const legal = legalActions(state);
  if (verb === "check")
    return legal.check
      ? "Yes. You can check because there is no unmatched bet for you to call. Checking costs nothing and keeps your hand live."
      : `You cannot check while facing a bet. You can call ${money(legal.callAmount)}, fold${legal.raise ? ", or raise" : ""}.`;
  if (verb === "call")
    return legal.call
      ? `Yes. Calling costs ${money(legal.callAmount)}${legal.callAmount === hero.stack ? ", which puts you all-in" : ""}. It matches the outstanding bet up to the amount of your remaining stack. Whether it is a good call depends on the price and the opponent’s range.`
      : "There is nothing to call: you can check for free. Betting is a separate choice if available.";
  if (verb === "fold")
    return `Yes, you may fold. ${legal.check ? "But you can check for free here, so you do not need to surrender your hand." : "Folding gives up your chance to win this pot and preserves your remaining stack."}`;
  if (!legal.raise)
    return `Raising is unavailable. ${hero.streetBet + hero.stack <= state.currentBet ? "Your remaining stack cannot exceed the current bet; you can only call all-in or fold." : !state.players.some((p) => p.id !== 0 && !p.folded && !p.allIn && p.stack > 0) ? "No other player with chips can respond. You cannot bet into an uncontested side pot." : "The short all-in increase has not reopened your right to raise after your earlier action. A full raise, or enough cumulative short increases, is required."}`;
  return legal.maxRaiseTo < legal.minRaiseTo
    ? `You can raise only by going all-in to ${money(legal.maxRaiseTo)}. A full raise would be to ${money(legal.minRaiseTo)}, but your stack is too small. This short raise may not reopen betting for players who already acted.`
    : `Yes. The minimum ${state.currentBet ? "full raise" : "bet"} is to ${money(legal.minRaiseTo)}, and your maximum is ${money(legal.maxRaiseTo)}. These are your TOTAL chips committed on this street, not the extra amount you add.`;
}

export function answerLocally(
  question,
  state,
  equity,
  lessons = [],
  glossary = [],
  opts = {},
) {
  const q = question.toLowerCase(),
    hero = state.players[0],
    advice = getAdvice(state, equity, opts),
    math = callMath(state);
  equity = typeof equity === "number" ? equity : (equity?.range ?? null);
  const a = analyseHand(hero.hole, state.board);
  const definition = q.match(/^(?:what (?:is|are|does)|define|explain)\s+(?:a |an |the )?(.+?)(?: mean)?[?.!]*$/)?.[1]?.trim();
  if (definition) {
    const entry = POKER_TERMS.findLast((entry) => [entry.term, ...(entry.aliases || [])].some((term) => term.toLowerCase() === definition));
    if (entry && !["expected value", "range", "equity", "pot odds", "position"].includes(entry.term.toLowerCase())) return `${entry.term}: ${entry.definition}`;
  }
  if (state.result && /review|right|wrong|mistake|played|good|bad/.test(q) && opts.decisions?.length) {
    const reviews = opts.decisions.filter((d) => d.handNumber === state.handNumber && d.review);
    if (reviews.length) return reviews.map((d) => `${capitalise(d.street)} — ${d.review.rating}.\n${d.review.strength}\n${d.review.improvement}`).join("\n\n") + "\n\nThese assessments use what was known before you acted, not the cards that came later. Open Review hand for prices, alternatives and definitions.";
  }
  if (advice.plan && !/cannot|can't|can’t|unable|disabled|not allowed|legal/.test(q) && /why.*\b(fold|call|check|raise|bet)\b|what.*plan|what.*change.*(mind|recommend)/.test(q)) {
    return `${advice.title}\n\n${advice.text}\n\n${advice.plan.purpose}\n\n${[...advice.plan.risks, ...advice.plan.alternatives, ...advice.plan.assumptions].join(" ")}`;
  }
  if (/hand history|paste.*hand|import.*hand/.test(q)) return "Open History, then Review a hand with Raven. Use the example format: starting stacks and clockwise seats, blinds, button, your cards, and each action by betting round. Raven checks the betting order and amounts before explaining your decisions. The current importer supports 2–9 players without rake, antes or straddles.";
  if (/\b(tilt|angry|anger|frustrated|revenge|chasing)\b|win.*back|chase.*loss/.test(q))
    return "If frustration is making you call faster, raise without a target, or try to win a loss back immediately, stop before the next hand. Name the specific change in your decisions, then take a break until you can read the cards, price and likely opposing hands again.\n\nJared Tendler describes both obvious anger and quieter frustration affecting decisions. This is a practical pause-and-review exercise, not a diagnosis; a previous loss does not improve the next hand’s odds.";
  if (/sunk cost|already (put|paid|invested|spent|committed)|too much.*(fold|quit)|pot.committed/.test(q))
    return `Chips already committed belong to the pot, not to your remaining stack. They affect the pot’s size, but are not a separate reason to pay again. Compare the next payment with the reward available now.${math.call ? `\n\nHere you would pay ${money(math.call)} to contest ${money(math.finalPot)} after calling: ${percent(math.required)} is the break-even share with no later bets.` : "\n\nFor example, paying £5 to make a £25 final pot needs 20% equity with no later betting, regardless of whether you put in £1 or £10 earlier."} “I have invested too much to fold” is sunk-cost reasoning, not a calculation of this call’s value.`;
  if (/expected value|\bev\b|average (gain|return|profit)/.test(q))
    return `Expected value is the average result of repeating the same decision under the same assumptions. With no later bets: EV(call) = equity × final eligible pot − call; folding adds or loses no more chips from this decision point.\n\n${math.call ? `Here that is equity × ${money(math.finalPot)} − ${money(math.call)}. Your equity against the bettor’s likely hands is uncertain, so I cannot honestly give an exact profit for this call. ` : ""}For a separate worked example, assume 30% equity, a £6 call and a £24 final pot: 0.30 × £24 − £6 = +£1.20 on average. That does not promise a £1.20 win on this hand.`;
  if (/bayes|conditional|\branges?\b|hand.read|what.*they.*have|what.*opponent.*hold/.test(q))
    return "A range is a group of plausible hands, weighted by how often the opponent could play each one this way. Start with position and earlier actions; then adjust for each bet and for cards that are no longer possible.\n\nA simple Bayes example uses assumptions, not a read of this bot: suppose 20% of their hands are strong, strong hands bet 80% of the time, and other hands bet 20%. After a bet, the strong share is (20% × 80%) ÷ [(20% × 80%) + (80% × 20%)] = 50%. The action changes your belief without proving an exact hand.";
  if (/sample|three.*fold|always.*fold|\bvariance\b|losing streak|winning streak|prove.*(good|bad|skill)|outcome bias|good.*decision|bad.*decision/.test(q))
    return "A few results are weak evidence of skill or a permanent opponent habit. If a player really folds half the time in the same situation, three folds in three independent chances still happen 0.5 × 0.5 × 0.5 = 12.5% of the time. Different positions and bet sizes are not identical trials.\n\nFor your own review, record the price, likely opposing hands and reason for acting before judging the outcome. Annie Duke’s decision-review teaching separates that reasoning from whether this particular hand won.";
  if (/\b(lost|lose|won|win|result|review)\b|bad beat/.test(q) && state.result)
    return `${state.result.summary}\n\nYou win by having the best five-card hand at showdown, or by making everyone else fold. Open “Review hand” for the action and visible showdown cards. The result alone cannot tell us whether your decisions were good.`;
  const legalQuestion =
    /\b(can|may|allowed|legal)\b|why.*(cannot|can't|can’t|unable|disabled|not allowed)/.test(
      q,
    );
  if (legalQuestion) {
    const verb = ["check", "call", "raise", "fold", "bet"].find((v) =>
      new RegExp(`\\b${v}\\b`).test(q),
    );
    if (verb) return legalAnswer(state, verb === "bet" ? "raise" : verb);
  }
  if (/\b(outs|draw|drawing)\b/.test(q))
    return a
      ? a.draw
        ? `You have ${a.draw}: ${a.outs.length} distinct nominal straight/flush outs, counting overlaps once. Next-card chance = ${a.outs.length} ÷ ${50-state.board.length} = ${percent(a.nextCardChance)}.${state.board.length === 3 ? ` By the river, the chance of hitting at least one of those cards is 1 − (${47-a.outs.length}/47 × ${46-a.outs.length}/46) = ${percent(a.twoCardChance)}; a normal flop call does not guarantee you see both cards for that one price.` : ""}\n\nThese are not guaranteed winning outs. An opponent may already have a stronger hand, share your improvement, or improve again. Hitting a draw and winning the pot are different probabilities.${math.call ? ` Your current call costs ${money(math.call)} and needs ${percent(math.required)} equity with no further betting.` : ""}`
        : `${state.board.length === 5 ? "The river is out: there are no more cards to draw." : "You have no immediate one-card straight or flush draw using your private cards."} You may still have a made hand or other ways to improve. A backdoor draw needs two cards and is not counted as an immediate out here.`
      : "After the flop, I can identify immediate straight and flush draws from your cards and the board. Before the flop, suit and connection describe potential rather than a four-card draw.";
  if (/my hand|my cards|holding|what.*have/.test(q)) {
    const start = startingHand(hero.hole);
    return hero.hole?.length
      ? `${start.label}. ${start.detail}${a ? `\n\nYour best five-card hand right now is ${a.hand.name.toLowerCase()}. ${a.contribution} In Hold’em you may use both, one or neither of your private cards.` : "\n\nBefore the flop, focus on starting-hand strength and position. You still need five cards to make a complete poker hand."}`
      : "Deal a hand first. You will receive two private cards, and we can look at them together.";
  }
  if (
    /\b(odds|price|math|equity|percent|percentage|probability)\b|how much.*call|cost.*call|call.*cost/.test(
      q,
    )
  )
    return math.call
      ? `Your call costs ${money(math.call)}. The pot you can compete for is ${money(math.eligible)} before your call, or ${money(math.finalPot)} after it. Larger side pots that your stack cannot contest are excluded.\n\nBreak-even equity = call ÷ final pot = ${(math.required * 100).toFixed(1)}%. This means your expected share of that final pot and assumes no further bets or rake. Future betting and the opponent’s range matter.${equity !== null && equity !== undefined ? `\n\nYour displayed equity (~${Math.round(equity * 100)}%) is an approximate simulation. Its range assumptions can be wrong, and future betting changes the result. Don’t use it as an automatic call signal.` : ""}`
      : "Pot odds compare the cost of calling with the final pot. If the pot is £8 and you face a £2 call, £2 ÷ (£8 + £2) = 20% equity needed, assuming no more betting. Right now you do not face a call.";
  if (/\b(position|button|blinds?|first|last)\b/.test(q))
    return `Your position: ${positionLabel(state)}.\n\nBefore the flop, the player after the big blind acts first. After the flop, action begins with the first remaining player left of the button who can act. The button is last in the postflop order, giving a positional advantage when still in the hand.\n\nHeads-up is special: the button posts the small blind, acts first preflop and last after the flop. Blinds are forced bets, not a reason to keep playing a weak hand.`;
  if (/beat me|can beat|nuts|stronger/.test(q))
    return a
      ? a.unbeatable
        ? `Your ${a.hand.name.toLowerCase()} cannot be beaten on this river by any legal opposing cards. ${a.boardOnly ? "The best hand is shared on the board, so every remaining player ties." : "Another player may still tie you."} This conclusion uses your cards and the public board only.`
        : `You currently have ${a.hand.name.toLowerCase()}. ${a.contribution} Look for paired ranks, suited cards and connected ranks: these affect which full houses, flushes and straights opponents can make.\n\nI cannot see opponents’ private cards. Your hand category alone does not prove you are ahead. Within the same category, compare the ranks and kickers; on the flop or turn, future cards may change the winner.`
      : "Before the flop there is no made five-card hand yet. Pocket aces start strongest but can still lose. After community cards arrive, look for flushes, straights and paired boards. Open the hand-ranking reference for the full order.";
  if (
    /\b(bet|raise)\b/.test(q) &&
    /how much|what.*size|minimum|maximum|sizing/.test(q)
  )
    return `${legalAnswer(state, "raise")}\n\nChoose a size for a purpose. Before the flop, an unopened raise around 2–3 big blinds is a starting reference. After the flop, relate the size to the pot, board, effective stacks and the worse hands you want to call or better hands you want to fold.`;
  if (/\b(should|advice|recommend)\b|what.*do|help.*decision|why.*\b(fold|call|check|bet|raise)\b/.test(q))
    return `${advice.title}\n\n${advice.text}${/why|explain|reason/.test(q) ? `\n\n${advice.reasoningSteps.slice(1).join(" ")}${advice.maths.length ? `\n\n${advice.maths.map((item) => `${item.label}: ${item.formula}`).join("\n")}` : ""}` : ""}\n\n${advice.principle}`;
  if (/\b(bluff|bluffing|aggression|aggressive|scare)\b/.test(q))
    return "A bluff tries to make a better hand fold. Ask: does my betting tell a credible story, is this opponent capable of folding, and does this board favour my range?\n\nStart with semi-bluffs: draws that can improve if called. Pure bluffing is less attractive against several opponents or players who call too often. A half-pot bluff needs everyone to fold more than one third of the time to profit immediately, ignoring any equity when called.";
  if (/\b(real|money|bankroll|profit|tracker)\b|£/.test(q))
    return "Every pound at this table is simulated. Session profit is your current stack plus your committed chips, minus all your session buy-ins. At the end of a hand it becomes your settled result. Rebuying adds chips and an equal buy-in; it does not count as profit.\n\nThe tracker saves completed hands and sessions on this browser. No deposits, withdrawals or real-money play are connected.";
  if (/\b(rigged|rig|shuffle|random|cheat|fair)\b/.test(q))
    return "Each hand starts with all 52 distinct cards. The deck uses a Fisher–Yates shuffle with cryptographic randomness and unbiased bounded draws. Cards are dealt without replacement, with a burn before the flop, turn and river.\n\nBots make decisions from their own cards and public action. They do not inspect your cards or the undealt deck. A surprising runout can still be a perfectly ordinary random result.";
  if (
    /\b(favourite|favorite|pro|professionals?|ivey|negreanu|polk|holz|research)\b/.test(
      q,
    )
  )
    return "The opponents are fictional strategy models informed by published poker teaching. They are not copies of professionals, and their strength is not certified. Open the opponent profiles and research notes for the source-to-behaviour mapping.\n\nA professional’s favourite or famous hand is an anecdote. Position, price, stacks and opponent ranges determine whether a hand is worth playing.";
  if (/\b(bet|raise|size|sizing)\b|all.?in/.test(q))
    return `A bet puts the first chips into a betting round. A raise increases an existing bet. The amount in the action box is the TOTAL you will have committed on this street, not the extra chips you add.\n\n${state.actor === 0 ? legalAnswer(state, "raise") : "A player without enough chips may make a short all-in. That does not always reopen raising for players who have already acted."}\n\nBigger is not automatically better: size for value or to make the intended hands fold.`;
  if (/\b(start|begin|learn|rules|improve)\b|how.*play/.test(q))
    return "Start with “Deal my first hand”. You receive two cards. When it’s your turn, Fold gives up the hand, Check stays in for free, Call matches a bet and Raise increases it.\n\nThere are four betting rounds: preflop, flop (three shared cards), turn (one more) and river (the last). The best five-card hand wins at showdown, unless everyone else folds first. Open the GTO tab for the reference ranges and the maths behind every decision.";
  const entry = glossary.find((x) => q.includes(x.term.toLowerCase()));
  if (entry) return `${entry.term}: ${entry.definition}`;
  return "I’m Raven’s local practice guide. I can explain your current hand, suggest a beginner starting point, walk through pot odds, position, bet sizing, bluffing and the rules.\n\nTry “What should I do?”, “Explain my hand”, or a poker term such as “kicker”. For strategy theory, open the GTO tab.";
}


const STYLE = { rock: "tight", fox: "creative", shark: "aggressive", owl: "balanced" };
const pct = (x) => `${Math.round(x * 100)}%`;
const bbs = (pence, bb) => `${(pence / bb).toFixed(pence / bb >= 20 ? 0 : 1)} BB`;

/** Preflop-strength thresholds for each live opponent, from public action only. */
export function rangeThresholds(state) {
  return state.players
    .filter((p) => p.id !== 0 && !p.folded)
    .map((p) => {
      const mine = (state.actions || []).filter((a) => a.id === p.id);
      const pre = mine.filter((a) => a.street === "preflop");
      let t = 0;
      if (pre.some((a) => a.type === "raise")) t = pre.filter((a) => a.type === "raise").length > 1 ? 0.64 : 0.5;
      else if (pre.some((a) => a.type === "call")) t = 0.3;
      if (mine.some((a) => a.street !== "preflop" && a.type === "raise")) t = Math.min(0.9, t + 0.08);
      return t;
    });
}

// Sampled extremes must not be presented as proof of certainty.
const estimatePercent = (value) => value < 0.005 ? "<1%" : value > 0.995 ? ">99%" : `≈${Math.round(value * 100)}%`;

function shortHandNote(start, analysis) {
  if (analysis) {
    if (analysis.boardOnly) return "Your best five cards are on the board; opponents may improve on them.";
    if (analysis.sharedGroup) return "The main combination is shared on the board; your kicker matters.";
    if (analysis.overpair) return "Your pair is above the board; stronger combinations can still beat it.";
    if (analysis.topPair) return "Top pair has value, but stronger pairs or a better kicker can beat it.";
    if (analysis.strongMade) return "A strong combination; compare it with the opponent possibilities below.";
    if (analysis.draw) return "You have a draw, but have not completed it yet.";
    return "A modest hand can still win; compare the remaining ranges with the price.";
  }
  if (start.pair) return start.high >= 10 ? "A strong starting pair; the board can still change who is ahead." : "A lower pair; high board cards can make later decisions difficult.";
  if (start.low >= 10) return "High cards can make strong pairs; the price and position still matter.";
  if (start.high >= 13) return "One high card, but the smaller kicker can leave you second best.";
  return start.suited ? "Suited cards have flush potential; that alone does not make them worth playing." : "Limited high-card strength; improving enough may be difficult.";
}

function separatePotChances(state, odds) {
  const cap = state.players[0].totalBet + odds.call;
  const rivals = state.players.filter((p) => p.id !== 0 && !p.folded);
  return rivals.some((p) => p.allIn && p.totalBet < cap && rivals.some((q) => q.totalBet > p.totalBet));
}

function conciseVerdict(state, advice, read, analysis, odds, equity, opponents, last, separatePots) {
  const hero = state.players[0], action = advice?.action;
  if (hero.folded) return "You have already left this hand. Watch the betting for useful information; later cards do not change what was known when you folded.";
  if (hero.allIn) return "You have no further betting decision. The estimates describe possible outcomes; any side pots are settled separately.";
  if (!action) return `Wait for your turn. ${opponents.length} opponent${opponents.length === 1 ? " remains" : "s remain"}, and their next action may change the price and the suggested play.`;
  const context = decisionContext(state, 0);
  const position = context.checkedTo && !read ? 'The remaining players checked to you, though traps are still possible'
    : context.closesAction ? (odds.call ? 'Calling closes this betting round' : 'Checking closes this betting round')
    : `${context.pending} other player${context.pending === 1 ? '' : 's'} can still respond`;
  const people = `${opponents.length} opponent${opponents.length === 1 ? "" : "s"}`;
  const estimated = typeof equity?.range === "number";
  let reason;
  if (read) {
    reason = action === "fold"
      ? (read.recommend === "fold" ? `these cards are outside the reference range for this spot, so save the ${money(odds.call)} call` : `the ${money(odds.call)} commitment is too large for this starting hand`)
      : action === "check" ? "you can keep this hand without paying for the flop"
      : action === "call" ? `these cards fit the reference for continuing at ${money(odds.call)}`
      : "these cards fit the raising range, with a chance to win now or get weaker calls";
    const chance = estimated ? `The model gives ${estimatePercent(equity.range)} showdown share against ${people}, assuming everyone stays in.` : `You still face ${people}; their actual cards are unknown.`;
    const caution = action === "fold" ? "That chance alone does not justify paying to see the flop." : "Reassess if someone raises.";
    return `${capitalise(reason)}. ${position}. ${chance} ${caution}`;
  }
  reason = action === "fold" ? `paying ${money(odds.call)} with ${analysis.hand.name.toLowerCase()} needs more evidence of weaker hands or bluffs`
    : action === "check" ? "you can keep the pot smaller and stay in without paying now"
    : action === "call" ? (analysis.draw && !analysis.strongMade ? `your draw gives a reason to consider the ${money(odds.call)} call, but improving may still lose` : `your ${analysis.hand.name.toLowerCase()} can justify ${money(odds.call)} if enough weaker hands or bluffs remain`)
    : advice.strategyId === "ip-pressure" ? "the observed folding tendency gives this bet a purpose even when you are behind"
    : "a bigger pot is useful only if worse hands will pay";
  const out = equity?.outcomes;
  const danger = out?.canBeBehindNow === false ? "No possible opponent hand beats yours on this board; ties can still matter."
    : typeof out?.behindNow === "number" ? `Against ${people}, the model puts someone ahead now ${estimatePercent(out.behindNow)} of the time.`
    : `With ${people} still in, a better hand remains possible.`;
  const noLaterBet = (state.street === "river" && context.closesAction) || odds.call === hero.stack || opponents.every((p) => p.allIn);
  let price = separatePots ? "Different side pots need separate chances; do not compare the overall estimate directly with the call price."
    : estimated && odds.call ? `Estimated showdown share ${estimatePercent(equity.range)} versus ${percent(odds.required)} needed${noLaterBet ? "; this depends on the assumed ranges." : "; later bets can change the value."}`
    : state.street !== "river" ? (last ? "New cards can change the winner." : "A player behind you may still bet.") : "The betting history matters as much as the hand name.";
  if (action === "call" && estimated && equity.range < odds.required && !separatePots && !noLaterBet) price = "The estimate is below the call price; continuing relies on winning extra chips later, so folding is also reasonable.";
  return `${capitalise(reason)}. ${position}. ${danger} ${price}`;
}

/** Compact decision facts and an independently written synthesis of the recommendation. */
export function decisionMaths(state, equity = null, advice = null, opts = {}) {
  const hero = state.players[0];
  if (state.street === "idle" || hero.hole?.length !== 2 || state.result) return null;
  const odds = callMath(state), analysis = analyseHand(hero.hole, state.board), start = startingHand(hero.hole);
  const read = state.street === "preflop" ? preflopRead(state, opts) : null;
  const opponents = state.players.filter((p) => p.id !== 0 && !p.folded);
  const context = decisionContext(state, 0);
  const last = actsLast(state), legal = state.actor === 0 && !hero.folded && !hero.allIn ? legalActions(state) : null;
  const separatePots = separatePotChances(state, odds);
  const estimated = typeof equity?.range === "number";
  const out = equity?.outcomes;
  const rows = [{
    label: "Hand", value: read ? `${displayCards(hero.hole)} · ${start.label}` : `${analysis.hand.name} · ${displayCards(hero.hole)}`,
    detail: shortHandNote(start, analysis),
  }, {
    label: "Position", value: positionLabel(state),
    detail: `${opponents.length} opponent${opponents.length === 1 ? "" : "s"} · ${last ? (read ? "Last to act after the flop" : "Last active player in the betting order") : "Another active player can act after you"}. Effective stack up to ${(context.effective / state.config.bigBlind).toFixed(1)} big blinds.`,
  }];
  if (legal && odds.call > 0 && !(read && state.currentBet <= state.config.bigBlind)) rows.push({
    label: "Price", value: `${money(odds.call)} to call · ${percent(odds.required)} needed`,
    detail: `Final eligible pot ${money(odds.finalPot)}; assumes no later bets${separatePots ? ". Side-pot chances differ" : ""}.`,
  });
  else if (legal) rows.push({
    label: "To play", value: legal.check ? "Check for free" : `${money(odds.call)} to call${legal.raise ? ` · raise to at least ${money(Math.min(legal.minRaiseTo, legal.maxRaiseTo))}` : odds.call === hero.stack ? " · all-in" : ""}`,
    detail: legal.check ? "Keep your hand in without adding chips." : "Blinds already paid do not make another payment worthwhile.",
  });
  else rows.push({ label: "Pot", value: money(state.pot), detail: "Wait for the action; the price can still change." });
  if (!hero.folded && opponents.length) {
    rows.push({
      label: "Equity", value: estimated ? `${estimatePercent(equity.range)} estimated showdown share` : "Estimating showdown share…",
      detail: estimated ? `${equity.samples} samples · ${opponents.length} opponent${opponents.length === 1 ? '' : 's'} still in · split pots included. Assumes no more folds or bets; folded players excluded.` : "Uses your cards and public actions from the players still in.",
      bar: estimated ? { equity: equity.range, required: legal && odds.call && !separatePots && !read ? odds.required : null } : null,
    });
    rows.push({
      label: "Opponents",
      value: out?.canBeBehindNow === false ? "No possible hand is ahead now"
        : typeof out?.behindNow === "number" ? `${estimatePercent(out.behindNow)} chance someone is ahead now`
        : typeof out?.loseAtShowdown === "number" ? `${estimatePercent(out.loseAtShowdown)} chance someone finishes ahead`
        : "Estimating the chance of a better hand…",
      detail: out?.canBeBehindNow === false ? (state.street === "river" ? "Your hand cannot lose; another player may tie it." : "You cannot be beaten on this board yet; later cards may change that.")
        : out?.betterExample ? `Possible example: ${displayCards(out.betterExample.cards)} (${out.betterExample.name.toLowerCase()}). An estimate, not known cards.`
        : read ? "By showdown if all opponents stay in; ties are counted separately." : "Based on possible hands and public bets, not their actual cards.",
    });
  }
  if (legal) rows.push({
    label: 'Action so far',
    value: context.checkedTo ? 'Checked to you' : context.closesAction ? 'You can close the betting' : `${context.pending} other player${context.pending === 1 ? '' : 's'} can still respond`,
    detail: context.checkedTo ? 'Checks leave weaker hands and possible traps in their ranges.'
      : context.closesAction ? `${legal.call ? 'Calling' : 'Checking'} ends this round. Raising gives opponents another decision.`
      : 'Earlier bets, calls and folds update the ranges; a raise behind you can change the price.',
  });
  if (analysis?.draw) {
    const bothCards = state.board.length === 3 && (odds.call === hero.stack || opponents.every((p) => p.allIn));
    rows.push({
      label: "Draw", value: `${analysis.outs.length} outs · ${percent(bothCards ? analysis.twoCardChance : analysis.nextCardChance)} to complete`,
      detail: `${bothCards ? "By the river with no further payment" : "On the next card"}; completing the draw may still lose.`,
    });
  }
  if (advice?.plan?.size) rows.push({ label: "Sizing", value: `${money(advice.plan.size)} total this round`, detail: advice.plan.geometric ? 'Builds toward the effective stack over the remaining streets; only useful if weaker hands continue.' : "A suggested starting size, not a guarantee of profit." });
  const action = advice?.action;
  return {
    rows,
    verdictTitle: action === "fold" ? "Fold this hand" : action === "check" ? "Check and stay in"
      : action === "call" ? `Call ${money(odds.call)}` : action === "raise" ? `${state.currentBet ? "Raise" : "Bet"}${advice.plan?.size ? ` to ${money(advice.plan.size)}` : ""}`
      : hero.folded ? "Watch the remaining players" : hero.allIn ? "Wait for the result" : "Wait for your turn",
    verdict: conciseVerdict(state, advice, read, analysis, odds, equity, opponents, last, separatePots),
  };
}

export function handReview(state, decisions = []) {
  if (!state.result) return null;
  const hero = state.result.players?.find((p) => p.id === 0);
  const mine = decisions.filter((d) => d.handNumber === state.handNumber);
  return {
    net: hero?.delta ?? 0,
    summary: state.result.summary,
    decisions: mine.map((d) => ({
      street: d.street,
      you: `${d.type === "raise" ? (d.street === "preflop" && !d.toCall ? "Bet" : "Raise") : capitalise(d.type)}${d.amount ? ` ${money(d.amount)}` : ""}`,
      raven: d.guide ? capitalise(d.guide) : "—",
      rating: d.review?.rating || "Older advice; no full decision snapshot",
      why: d.explanation,
    })),
    shown: state.result.players?.filter((p) => p.id !== 0 && p.revealed).map((p) => `${p.name}: ${p.hand}`) || [],
  };
}
