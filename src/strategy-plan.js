import { legalActions } from "./poker/engine.js";
import { foldEvidence, responseContext } from "./poker/reads.js";
import { decisionContext, geometricBetFraction } from "./poker/decision-context.js";

const cash = (n) => `£${(n / 100).toFixed(2)}`;
export const STRATEGY_VERSION = "raven-public-cash-2";
export const STRATEGY_SOURCES = {
  opponent: { title: "Public opponent-adjustment teaching", url: "https://www.linkedin.com/posts/hungryhorsepoker_poker-pokerstrategy-activity-7177786625194651649-tOgf" },
  maths: { title: "Pot odds, equity and assumptions", url: "https://blog.gtowizard.com/mathematical-misconceptions-in-poker/" },
  multiway: { title: "Playing against several opponents", url: "https://blog.gtowizard.com/10-tips-multiway-pots-in-poker/" },
};

export function actsLast(state, id = 0) {
  return decisionContext(state, id).inPosition;
}

export function recommendedSize(state, action) {
  if (action !== "raise") return null;
  const l = legalActions(state), hero = state.players[0];
  if (!l.raise) return null;
  const rivals = state.players.filter((p) => p.id !== 0 && !p.folded);
  const effective = Math.max(...rivals.map((p) => p.stack + p.streetBet));
  const limpers = state.actions.filter((a) => a.street === "preflop" && a.type === "call").length;
  const target = state.street === "preflop"
    ? state.currentBet <= state.config.bigBlind
      ? state.config.bigBlind * (2.5 + limpers + (actsLast(state) ? 0 : 0.5))
      : state.currentBet * (actsLast(state) ? 3 : 4)
    : hero.streetBet + l.callAmount + (state.pot + l.callAmount) * 0.65;
  return Math.min(l.maxRaiseTo, Math.max(l.minRaiseTo, Math.round(Math.min(effective, target))));
}

export function refineSuggestion(state, suggestion, analysis, opts = {}) {
  if (state.street === "preflop" || !analysis) return suggestion;
  const rivals = state.players.filter((p) => p.id !== 0 && !p.folded);
  const legal = legalActions(state);
  const safeBoard = analysis.maxSuit < 3 && !analysis.pairedBoard && analysis.straightDensity < 3;
  if (rivals.length === 1 && legal.check && legal.raise && safeBoard) {
    const candidate = Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo, Math.round(state.players[0].streetBet + state.pot / 3)));
    const risk = candidate - state.players[0].streetBet;
    const foldRequired = risk / (state.pot + risk);
    const evidence = foldEvidence(opts.stats, rivals[0].name, responseContext(state.street, 1, risk / Math.max(1, state.pot)));
    const raiser = state.actions.findLast((a) => a.street === "preflop" && a.type === "raise")?.id;
    if (state.street === "flop" && actsLast(state) && raiser === 0 && evidence?.lower > foldRequired) {
      return { ...suggestion, action: "raise", title: "Bet — test a folding tendency",
        text: `${rivals[0].name} folded to ${evidence.folds} of ${evidence.opportunities} small heads-up flop bets. A small continuation bet is a reasonable adjustment from position, assuming this board and size produce a similar response.`,
        sizeFraction: 1 / 3, strategyId: "ip-pressure", evidence,
        reasoningSteps: ["A continuation bet is a bet by the player who last raised before the flop.", `The lower end of a conservative statistical interval exceeds ${(foldRequired * 100).toFixed(1)}%, the break-even fold rate at this legal starting size. Different boards can still change the response.`, "This adjustment is restricted to one opponent and a relatively unconnected board; it is not a rule to bet every flop."] };
    }
    const callers = foldEvidence(opts.stats, rivals[0].name, responseContext(state.street, 1, 0.65));
    if (callers?.upper < 0.25 && (analysis.topPair || analysis.overpair || analysis.strongMade) && !analysis.boardOnly) {
      return { ...suggestion, action: "raise", title: "Bet — target weaker calls",
        text: `${rivals[0].name} rarely folded to comparable bets (${callers.folds}/${callers.opportunities}). Your hand can consider a value bet if weaker pairs will call. The history supports testing that assumption, not knowing their cards.`,
        strategyId: "value-vs-calls", evidence: callers,
        reasoningSteps: ["Value betting means betting to be called by worse hands.", "Do not add pure bluffs just because this opponent plays many hands; someone who calls often is a poor target for them."] };
    }
  }
  return suggestion;
}

export function buildStrategyPlan(state, suggestion, analysis, opts = {}) {
  const l = legalActions(state), hero = state.players[0];
  const opponents = state.players.filter((p) => p.id !== 0 && !p.folded);
  const inPosition = actsLast(state);
  const effective = Math.min(hero.stack + hero.streetBet, Math.max(0, ...opponents.map((p) => p.stack + p.streetBet)));
  const streetRaises = state.actions.filter((a) => a.street === state.street && a.type === "raise");
  const turnRaise = state.street === "turn" && streetRaises.length >= 2 && streetRaises.at(-1).id !== 0;
  let size = recommendedSize(state, suggestion.action);
  if (suggestion.sizeFraction && size !== null) size = Math.min(l.maxRaiseTo, Math.max(l.minRaiseTo, Math.round(hero.streetBet + state.pot * suggestion.sizeFraction)));
  const context = decisionContext(state, 0);
  const geometric = size !== null && l.check && opponents.length === 1 && !opponents[0].allIn
    && analysis?.strongMade && !analysis.boardOnly && !analysis.sharedGroup
    && opts.equity?.range > .82 && opts.equity?.outcomes?.samples >= 400;
  if (geometric) {
    const fraction = Math.max(.5, Math.min(1.25, geometricBetFraction(state.pot, context.effectiveRemaining, 6 - state.board.length)));
    size = Math.min(l.maxRaiseTo, Math.max(l.minRaiseTo, Math.round(Math.min(effective, hero.streetBet + state.pot * fraction))));
  }
  const purpose = {
    raise: analysis?.draw && !analysis.strongMade ? "Apply pressure while retaining a chance to improve if called. This is a semi-bluff, not a made-hand guarantee."
      : suggestion.strategyId === "ip-pressure" ? "Win enough pots immediately to justify a small bet against the observed folding tendency."
      : "Build the pot when weaker hands can continue; also consider whether the raise wins folds from hands with useful equity.",
    call: "Keep hands you beat and bluffs in the pot without building a larger pot against the strongest part of their range.",
    check: "Keep your hand in without paying now, preserve weaker hands in the opponent’s range, and avoid inflating the pot without a clear target.",
    fold: "Avoid paying more when the current price and plausible opposing hands do not justify continuing under the working assumptions.",
  }[suggestion.action];
  const risks = [];
  if (opponents.length > 1) risks.push("This pot is multiway: several opponents remain. A bluff must get everyone to fold, and you do not bear the whole table’s defence burden.");
  if (turnRaise) risks.push("A turn raise after a bet and raise can be value-heavy. Against a player who rarely bluffs this line, fold more one-pair hands; the line alone does not prove they never bluff.");
  if (!inPosition && opponents.length) risks.push("You are out of position: another live player acts after you. Checking does not promise a free card if they can still bet.");
  if (state.street !== "river") risks.push("More betting can follow. Raw equity is not the same as the profit of calling because later bets can force more payments or a fold.");
  if (analysis?.draw) risks.push("Outs complete a draw, but not every completion wins. A stronger draw or a full house may still beat it.");
  if (state.street === "river" && opponents.length) risks.push("A check-call can still contain strong hands. Treat a range as capped only with evidence that strong hands would usually have raised earlier.");
  const alternatives = [];
  if (l.check && suggestion.action !== "check") alternatives.push("Checking remains available. Prefer it if the hands you want to call would fold, or if the opponent can punish frequent bets with raises.");
  if (l.call && suggestion.action !== "call") alternatives.push("Calling becomes more attractive if the opponent has enough weaker hands or bluffs for the price, and less attractive against a value-heavy range.");
  if (l.raise && suggestion.action !== "raise") alternatives.push("A bet or raise needs a target: a worse hand that calls or a better hand that folds. Choose the size around that response, not just your hand’s name.");
  const assumptions = ["The opponents’ actual cards are unknown. Raven’s baseline is a teaching heuristic, not a solved strategy."];
  if (!suggestion.evidence) assumptions.push("There is no sufficiently large matching fold-response sample driving an exploit here. Treat player-specific adjustments as hypotheses.");
  if (state.street === "preflop" && (effective < 40 * state.config.bigBlind || effective > 150 * state.config.bigBlind)) assumptions.push("The effective stack is outside the approximate 100-big-blind chart reference; use extra caution with commitment decisions.");
  return {
    version: STRATEGY_VERSION, confidence: suggestion.evidence ? "Observed tendency; still conditional" : "Conditional strategy",
    purpose, size, geometric, sizeWhy: size === null ? null : geometric
      ? `${cash(size)} starts building toward the effective stack across the remaining streets. Continue that plan only if weaker hands will pay.`
      : `A legal starting size is ${cash(size)} total on this street. This is a sizing heuristic; change it when your target’s response changes.`,
    risks, alternatives, assumptions,
    context: `${opponents.length} opponent${opponents.length === 1 ? "" : "s"}; ${inPosition ? "last to act after the flop" : "someone acts after you"}; effective stack up to ${(effective / state.config.bigBlind).toFixed(1)} big blinds.`,
    sourceIds: [...new Set(["maths", "opponent", ...(opponents.length > 1 ? ["multiway"] : [])])],
  };
}
