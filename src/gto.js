// Authored teaching ranges, not verified solver output. Approximate 100bb,
// no-ante reference. Hand percentiles use a heuristic ordering, not equity.
import { preflopStrength } from "./poker/starting-hands.js";
import { decisionContext } from './poker/decision-context.js';

export const RANKS = "23456789TJQKA";
const R = (c) => RANKS.indexOf(c);

/** Canonical class for two cards: "AKs", "AKo", "TT". */
export function handClass(hole = []) {
  if (hole.length !== 2) return "";
  const [a, b] = [...hole].sort((x, y) => R(y[0]) - R(x[0]));
  if (a[0] === b[0]) return a[0] + b[0];
  return a[0] + b[0] + (a[1] === b[1] ? "s" : "o");
}
export const combosOf = (cls) =>
  cls.length === 2 ? 6 : cls.endsWith("s") ? 4 : 12;

/** Parse "22+, A2s+, K9s+, T9s, 66-99, AJo+" into a Set of classes. */
export function parseRange(text) {
  const out = new Set();
  for (const raw of text.split(",")) {
    const t = raw.trim();
    if (!t) continue;
    const span = t.match(/^([2-9TJQKA])\1-([2-9TJQKA])\2$/);
    if (span) {
      const [lo, hi] = [R(span[1]), R(span[2])].sort((x, y) => x - y);
      for (let i = lo; i <= hi; i++) out.add(RANKS[i] + RANKS[i]);
      continue;
    }
    const m = t.match(/^([2-9TJQKA])([2-9TJQKA])([so]?)(\+?)$/);
    if (!m) throw new Error(`Bad range token: ${t}`);
    const [, a, b, suit, plus] = m;
    if (a === b) {
      for (let i = R(a); i < 13 && (plus || i === R(a)); i++)
        out.add(RANKS[i] + RANKS[i]);
    } else {
      for (let i = R(b); i < R(a) && (plus || i === R(b)); i++)
        out.add(a + RANKS[i] + suit);
    }
  }
  return out;
}
export const rangePercent = (set) =>
  [...set].reduce((n, c) => n + combosOf(c), 0) / 1326;

/* ---------------------------------------------------------------------------
   Raise-first-in (open) ranges by position. Short-handed cash, 100bb.
   --------------------------------------------------------------------------- */
export const RFI = {
  UTG: parseRange(
    "22+, A2s+, K9s+, Q9s+, J9s+, T9s, 98s, 87s, 76s, ATo+, KJo+, QJo",
  ),
  CO: parseRange(
    "22+, A2s+, K6s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 75s+, 65s, 54s, A8o+, KTo+, QTo+, JTo",
  ),
  BTN: parseRange(
    "22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 96s+, 85s+, 75s+, 64s+, 53s+, 43s, A2o+, K8o+, Q9o+, J9o+, T9o",
  ),
  SB: parseRange(
    "22+, A2s+, K3s+, Q5s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A3o+, K9o+, Q9o+, J9o+, T9o",
  ),
  HU: parseRange(
    "22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 92s+, 84s+, 74s+, 63s+, 53s+, 43s, A2o+, K2o+, Q5o+, J7o+, T7o+, 97o+, 87o",
  ),
  // Big blind facing limpers only: raise the top of the range, check the rest.
  BB: parseRange("77+, ATs+, KJs+, QJs, AQo+"),
  // Looser charts used by Action style and when stealing from tight blinds.
  BTN_LOOSE: parseRange(
    "22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 95s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K5o+, Q8o+, J8o+, T8o+, 98o, 87o",
  ),
  HU_LOOSE: parseRange(
    "22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 92s+, 82s+, 73s+, 63s+, 52s+, 42s+, 32s, A2o+, K2o+, Q2o+, J5o+, T6o+, 96o+, 86o+, 75o+, 65o",
  ),
};
// Additional full-ring positions: authored, no-ante 100bb teaching baselines.
RFI.FR_UTG = parseRange("77+, ATs+, KQs, AQo+");
RFI.UTG1 = parseRange("66+, A9s+, KJs+, QJs, AJo+, KQo");
RFI.UTG2 = parseRange("55+, A5s+, KTs+, QTs+, JTs, T9s, AJo+, KQo");
RFI.LJ = parseRange("44+, A4s+, K9s+, Q9s+, J9s+, T9s, 98s, ATo+, KJo+, QJo");
RFI.HJ = RFI.UTG;
/** Action style: every seat plays one seat wider, so you see far more flops. */
export const ACTION_RFI = {
  UTG: RFI.CO,
  FR_UTG: RFI.UTG1, UTG1: RFI.UTG2, UTG2: RFI.LJ, LJ: RFI.HJ, HJ: RFI.CO,
  CO: RFI.BTN,
  BTN: RFI.BTN_LOOSE,
  SB: RFI.BTN,
  HU: RFI.HU_LOOSE,
  BB: parseRange("55+, A9s+, KTs+, QTs+, JTs, AJo+, KQo"),
};

/* Facing one open raise. */
export const VS_OPEN = {
  threeBetValue: parseRange("QQ+, AKs, AKo, AQs"),
  threeBetBluff: parseRange("A5s, A4s"),
  threeBetWideExtra: parseRange("JJ, TT, AQo, AJs, KQs"), // vs late-position opens
  callIP: parseRange(
    "22-JJ, ATs+, KTs+, QTs+, JTs, T9s, 98s, 87s, 76s, AJo+, KQo",
  ),
  // Big blind vs an early (UTG) open: about 30% of hands.
  callBB: parseRange(
    "22-JJ, A2s+, K8s+, Q9s+, J9s+, T8s+, 97s+, 86s+, 75s+, 65s, 54s, ATo+, KJo+, QJo, JTo",
  ),
  // Big blind vs a late (CO/BTN/SB) open of up to 3.5bb: about 45%. The blind
  // already paid, so it gets a discount and defends far wider.
  callBBWide: parseRange(
    "22-JJ, A2s+, K2s+, Q4s+, J6s+, T6s+, 96s+, 85s+, 75s+, 64s+, 53s+, 43s, A5o+, K9o+, Q9o+, J9o+, T8o+, 98o",
  ),
  // Heads-up big blind vs a 2.5bb button open: about 65%.
  callBBHU: parseRange(
    "22-JJ, A2s+, K2s+, Q2s+, J3s+, T5s+, 95s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K4o+, Q7o+, J7o+, T7o+, 97o+, 86o+, 76o",
  ),
  callSB: parseRange("66-JJ, AJs+, KQs, AQo"),
  // Against a raiser who opens very few hands, even AJ and KQ are behind.
  callTight: parseRange("77-JJ, AJs+, KQs, AQo+"),
};
/* Facing a 3-bet after we opened. */
export const VS_3BET = {
  fourBet: parseRange("KK+, AKs"),
  call: parseRange("99-QQ, AQs+, AKo, AJs, KQs"),
};

/** Position key from table state for any seat. */
export function positionKey(state, id = 0) {
  if (!state?.players?.length || state.street === "idle" || state.button < 0)
    return null;
  const n = state.players.length;
  if (n === 2) return id === state.button ? "HU" : "BB";
  if (id === state.button) return "BTN";
  if (id === state.smallBlindSeat) return "SB";
  if (id === state.bigBlindSeat) return "BB";
  const cutoff = (state.button - 1 + n) % n;
  if (id === cutoff) return "CO";
  const early = { 5: ["UTG"], 6: ["UTG", "HJ"], 7: ["UTG", "LJ", "HJ"], 8: ["UTG", "UTG1", "LJ", "HJ"], 9: ["UTG", "UTG1", "UTG2", "LJ", "HJ"] }[n] || ["UTG"];
  return early[(id - state.bigBlindSeat - 1 + n) % n] || "UTG";
}
export const POSITION_NAMES = {
  UTG: "Under the gun", FR_UTG: "Under the gun (6–9 seats)", UTG1: "Under the gun +1", UTG2: "Under the gun +2", LJ: "Lojack", HJ: "Hijack",
  CO: "Cutoff",
  BTN: "Button",
  SB: "Small blind",
  BB: "Big blind",
  HU: "Button (small blind)",
};
const seatPhrase = (pos) =>
  pos === "UTG" ? "under the gun" : POSITION_NAMES[pos] ? `the ${POSITION_NAMES[pos].toLowerCase()}` : "their seat";
export const POSITION_NOTES = {
  UTG: "first to act at a short table", FR_UTG: "first to act at a 6–9-seat table — a tighter teaching range", UTG1: "second early seat", UTG2: "third early seat", LJ: "three seats before the button", HJ: "two seats before the button",
  CO: "one seat before the button",
  BTN: "acts last after the flop — widest range",
  SB: "acts first after the flop — raise or fold",
  BB: "already paid — defends wide against small raises",
  HU: "heads-up button: acts first preflop, last postflop",
};

/* ---------------------------------------------------------------------------
   Hand percentile: rank the 169 classes by the engine's strength heuristic.
   --------------------------------------------------------------------------- */
const ALL_CLASSES = (() => {
  const list = [];
  for (let i = 12; i >= 0; i--)
    for (let j = 12; j >= 0; j--) {
      if (i === j) list.push(RANKS[i] + RANKS[i]);
      else if (i > j) {
        list.push(RANKS[i] + RANKS[j] + "s");
        list.push(RANKS[i] + RANKS[j] + "o");
      }
    }
  return list;
})();
const sampleHole = (cls) =>
  cls.length === 2
    ? [cls[0] + "s", cls[1] + "h"]
    : [cls[0] + "s", cls[1] + (cls[2] === "s" ? "s" : "h")];
const ORDERED = ALL_CLASSES.map((cls) => ({
  cls,
  strength: preflopStrength(sampleHole(cls)),
})).sort((a, b) => b.strength - a.strength);
const PERCENTILE = new Map();
{
  let cumulative = 0;
  for (const { cls } of ORDERED) {
    cumulative += combosOf(cls);
    PERCENTILE.set(cls, cumulative / 1326);
  }
}
/** Share of all starting hands at least this strong (0.005 = top 0.5%). */
export const handPercentile = (hole) => PERCENTILE.get(handClass(hole)) ?? 1;

/* ---------------------------------------------------------------------------
   Defence maths.
   --------------------------------------------------------------------------- */
/** Minimum defence frequency vs a bet of `bet` into `pot`. */
export const mdf = (bet, pot) => (pot + bet > 0 ? pot / (pot + bet) : 0);
/** How often a bluff of `bet` into `pot` must work to break even. */
export const bluffBreakEven = (bet, pot) => (pot + bet > 0 ? bet / (pot + bet) : 0);
/** Equity a caller needs: call ÷ (pot after call). */
export const callEquity = (call, potBefore) =>
  potBefore + call > 0 ? call / (potBefore + call) : 0;

export const SIZING_TABLE = [25, 33, 50, 66, 75, 100, 150, 200].map((pct) => ({
  pct,
  mdf: mdf(pct, 100),
  bluff: bluffBreakEven(pct, 100),
  callEquity: callEquity(pct, 100 + pct),
}));

/* ---------------------------------------------------------------------------
   Preflop teaching reference for the hero's spot (public information only).
   --------------------------------------------------------------------------- */
const MIN_SAMPLE = 25;
const statOf = (stats, name) => {
  const s = stats?.[name];
  if (!s || !s.hands || s.hands < MIN_SAMPLE) return null;
  return { hands: s.hands, vpip: s.vpip / s.hands, pfr: s.pfr / s.hands };
};

/**
 * Preflop read for the hero's current spot (public information only).
 * opts.style: "solid" (authored charts, default) or "action" (wider).
 * opts.stats: HUD stats by player name; with 25+ hands the raiser's observed
 * preflop raise frequency can cautiously influence the reference range.
 */
export function preflopRead(state, opts = {}) {
  const hero = state.players[0];
  if (state.street !== "preflop" || hero.hole?.length !== 2) return null;
  const style = opts.style === "action" ? "action" : "solid";
  const stats = opts.stats || null;
  const cls = handClass(hero.hole);
  const pos = positionKey(state, 0);
  const bb = state.config.bigBlind;
  const pre = (state.actions || []).filter((a) => a.street === "preflop");
  const raises = pre.filter((a) => a.type === "raise");
  const heroRaised = raises.some((a) => a.id === 0);
  const limpers = pre.filter((a) => a.type === "call" && a.id !== 0).length;
  const rangeKey = pos === "UTG" && state.players.length >= 6 ? "FR_UTG" : pos;
  const solidRange = RFI[rangeKey] || RFI.UTG;
  const actionRange = ACTION_RFI[rangeKey] || solidRange;
  // VPIP is not a fold-to-steal frequency. Do not infer a profitable steal
  // from the fraction of hands someone voluntarily entered.
  const openRange = style === "action" ? actionRange : solidRange;
  const inOpen = openRange.has(cls);
  const base = {
    cls,
    pos,
    style,
    percentile: handPercentile(hero.hole),
    openRange,
    openPct: rangePercent(openRange),
    inOpen,
    solidInOpen: solidRange.has(cls),
    actionInOpen: actionRange.has(cls),
    adjust: null,
    adjustNote: "",
  };
  if (!raises.length) {
    if (pos === "BB" && state.currentBet === bb)
      return {
        ...base,
        spot: limpers ? "bb-vs-limp" : "bb-option",
        recommend: limpers && inOpen ? "raise" : "check",
        reason: limpers
          ? inOpen
            ? `{hand} is strong enough to raise the limpers and take the pot or build it with the best hand.`
            : `{hand} is not strong enough to raise into limpers. Checking sees a free flop.`
          : "Nobody raised, so the big blind sees a free flop.",
      };
    return {
      ...base,
      spot: "unopened",
      recommend: inOpen ? "raise" : "fold",
      reason: inOpen
        ? `{hand} is in the ${POSITION_NAMES[pos].toLowerCase()} opening range (top ${Math.round(base.openPct * 100)}% of hands).`
        : `{hand} is outside the ${POSITION_NAMES[pos].toLowerCase()} opening range (top ${Math.round(base.openPct * 100)}%).`,
    };
  }
  const lastRaise = raises.at(-1);
  const raiser = state.players[lastRaise.id];
  const raiserPos = positionKey(state, lastRaise.id);
  const amountOwed = Math.min(hero.stack, Math.max(0, state.currentBet - hero.streetBet));
  if (state.currentBet > 20 * bb || raises.length >= 3) {
    const price = amountOwed / Math.max(1, state.pot + amountOwed);
    const premium = parseRange("QQ+, AKs, AKo").has(cls);
    const discounted = price < 0.2 && parseRange("99-JJ, AQs").has(cls);
    return { ...base, spot: "large-commitment", raiser, raiserPos,
      recommend: premium || discounted ? "call" : "fold",
      reason: `{hand} ${premium || discounted ? "can consider continuing" : "is a cautious fold"} against this large commitment. This is a conservative reference; the opponent’s range and the price can change the decision.`,
    };
  }
  if (heroRaised && raises.length >= 2 && lastRaise.id !== 0) {
    const r = VS_3BET.fourBet.has(cls)
      ? "raise"
      : VS_3BET.call.has(cls)
        ? "call"
        : "fold";
    return {
      ...base,
      spot: "vs-3bet",
      raiser,
      raiserPos,
      recommend: r,
      reason:
        r === "raise"
          ? `{hand} is a 4-bet for value against a 3-bet: only a handful of hands beat it.`
          : r === "call"
            ? `{hand} is in the reference calling range against a re-raise. Recheck the price and effective stack before committing.`
            : `{hand} falls outside the reference against this re-raise; a stronger hand sharing your high card can dominate it.`,
    };
  }
  const late = ["BTN", "CO", "SB", "HU"].includes(raiserPos);
  const bigRaise = state.currentBet >= 5 * bb || raises.length >= 2;
  const rs = statOf(stats, raiser?.name);
  const looseRaiser = !!rs && rs.pfr >= 0.3;
  const tightRaiser = !!rs && rs.pfr <= 0.12;
  const wide = late || looseRaiser || style === "action";
  const threeBet =
    VS_OPEN.threeBetValue.has(cls) ||
    (wide && !tightRaiser && VS_OPEN.threeBetWideExtra.has(cls)) ||
    (!bigRaise && !tightRaiser && VS_OPEN.threeBetBluff.has(cls));
  let callRange =
    pos === "BB" && !bigRaise
      ? ['HU', 'SB'].includes(raiserPos)
        ? VS_OPEN.callBBHU
        : wide
          ? VS_OPEN.callBBWide
          : VS_OPEN.callBB
      : pos === "SB"
        ? (wide && !bigRaise ? VS_OPEN.callBB : VS_OPEN.callSB)
        : wide && !bigRaise
          ? (style === "action" ? VS_OPEN.callBBWide : VS_OPEN.callBB)
          : VS_OPEN.callIP;
  if (tightRaiser && !bigRaise) callRange = pos === "BB" && raiserPos === "HU" ? VS_OPEN.callBBWide : VS_OPEN.callTight;
  const context = decisionContext(state, 0);
  const closingDiscount = pos === 'BB' && late && !tightRaiser && raises.length === 1
    && context.closesAction && context.opponents === 1 && amountOwed <= bb
    && amountOwed / Math.max(1, state.pot + amountOwed) <= .23 && context.effective >= 25 * bb;
  if (closingDiscount) callRange = VS_OPEN.callBBHU;
  if (looseRaiser) {
    base.adjust = "loose-raiser";
    base.adjustNote = `${raiser.name} raised preflop in ${Math.round(rs.pfr * 100)}% of ${rs.hands} observed hands. That suggests a wider starting range; it does not measure this position or raise size exactly.`;
  } else if (tightRaiser) {
    base.adjust = "tight-raiser";
    base.adjustNote = `${raiser.name} raised preflop in ${Math.round(rs.pfr * 100)}% of ${rs.hands} observed hands. That suggests selectivity, not a known holding. This reference removes automatic suited-ace bluffs against that read.`;
  }
  const call = !threeBet && callRange.has(cls);
  const r = threeBet ? "raise" : call ? "call" : "fold";
  return {
    ...base,
    spot: raises.length >= 2 ? "vs-3bet-cold" : "vs-open",
    raiser,
    raiserPos,
    callRange,
    threeBet,
    recommend: r,
    reason:
      r === "raise"
        ? VS_OPEN.threeBetValue.has(cls) || VS_OPEN.threeBetWideExtra.has(cls)
          ? `{hand} is a candidate value re-raise against ${seatPhrase(raiserPos)}, provided worse hands continue.`
          : `{hand} is a 3-bet bluff: the ace blocks their strongest hands and it plays well if called.`
        : r === "call"
          ? closingDiscount ? `{hand} can defend this small late-position raise: the blind discount gives a low price, and calling closes the round.`
            : `{hand} is in the reference calling range. Its profit depends on the actual range, price and later play.`
          : bigRaise
            ? `{hand} is not strong enough against a raise this large. Only premium hands continue.`
            : `{hand} is outside the defending range against a raise from ${seatPhrase(raiserPos)}. Folding costs nothing more.`,
  };
}

/** Seats from which a hand class is a raise-first-in open (tightest to widest). */
export function openablePositions(cls) {
  return ["UTG", "CO", "BTN", "SB", "HU"].filter((p) => RFI[p].has(cls));
}

/** 13x13 grid rows (A..2) for rendering a range chart. */
export function gridRows() {
  const ranks = [...RANKS].reverse();
  return ranks.map((r, i) =>
    ranks.map((c, j) =>
      i === j ? r + r : i < j ? r + c + "s" : c + r + "o",
    ),
  );
}
