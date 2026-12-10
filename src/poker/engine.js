/**
 * Raven Table: no-limit Texas Hold'em, 2–9 seats, penny chips, no rake.
 * Public actions return a new JSON-serializable state. Private cards/deck belong
 * to the simulator; bot decisions receive only a redacted seat observation.
 * House rules: Poker TDA full-raise reopening, clockwise odd chips, and
 * Robert's Rules minimum bet + short opening wager (no limit completion).
 * https://www.pokertda.com/view-poker-tda-rules/ (rules 21, 36, 45, 49)
 * https://www.pokertda.com/forum/index.php?topic=842.0
 */

import { responseContext, recordResponses } from "./reads.js";
import { difficultyFor, responseRead } from "./difficulty.js";
import { preflopStrength } from "./starting-hands.js";
export { preflopStrength } from "./starting-hands.js";
import { choosePreflop, preflopPrior } from "./preflop-policy.js";
import { decisionContext, continuationThreshold, geometricBetFraction } from "./decision-context.js";
import { DEFAULT_PROFILES } from "../data/table-pets.js";

export const RANKS = "23456789TJQKA";
export const SUITS = "cdhs";
const SYMBOLS = { c: "♣", d: "♦", h: "♥", s: "♠" };
const HAND_NAMES = [
  "High card",
  "One pair",
  "Two pair",
  "Three of a kind",
  "Straight",
  "Flush",
  "Full house",
  "Four of a kind",
  "Straight flush",
];
const LIVE_STREETS = ["preflop", "flop", "turn", "river"];
const clone = (value) => structuredClone(value);
const money = (n) => `£${(n / 100).toFixed(2)}`;
const rankOf = (card) => RANKS.indexOf(card[0]) + 2;
// Every seat is dealt in at startHand. Eligibility is public; never inspect
// another seat's private cards merely to decide whether it can still act.
const isLive = (p) => !p.folded;
const canAct = (p) => isLive(p) && !p.allIn && p.stack > 0;

export const BOT_PROFILES = {
  owl: {
    name: "Mewtwo",
    label: "Balanced",
    description: "Selective ranges, measured value bets and occasional bluffs.",
    looseness: 0.03,
    aggression: 0.57,
    bluff: 0.16,
    stickiness: 0,
  },
  shark: {
    name: "Charizard",
    label: "Pressure",
    description: "Wider late-position opens and frequent pressure with draws.",
    looseness: 0.14,
    aggression: 0.78,
    bluff: 0.28,
    stickiness: 0.02,
  },
  fox: {
    name: "Zoroark",
    label: "Tricky",
    description: "Mixed sizes, check-raises and some slow-played strong hands.",
    looseness: 0.1,
    aggression: 0.64,
    bluff: 0.23,
    stickiness: 0.015,
  },
  rock: {
    name: "Tyranitar",
    label: "Patient",
    description:
      "Tighter starting hands and stronger value-heavy betting ranges.",
    looseness: -0.04,
    aggression: 0.43,
    bluff: 0.08,
    stickiness: -0.035,
  },
  station: {
    name: "Umbreon", label: "Loose passive",
    description: "Enters many cheap pots, calls readily, and rarely bluffs big pots.",
    looseness: 0.21, aggression: 0.22, bluff: 0.025, stickiness: 0.11,
  },
};
Object.assign(BOT_PROFILES, {
  carrel: { name: "Lucario", label: "Range detective", description: "Reasons from the betting line; uses selected pressure and protects checking ranges.", looseness: 0.075, aggression: 0.68, bluff: 0.18, stickiness: 0.015 },
  goone: { name: "Rayquaza", label: "Adaptive pressure", description: "Position-aware pressure and value targeting, adjusted to observed responses.", looseness: 0.055, aggression: 0.7, bluff: 0.18, stickiness: -0.01 },
  sentinel: { name: "Garchomp", label: "Disciplined", description: "Tighter early-position play with deliberate value bets and selected draws.", looseness: -0.005, aggression: 0.6, bluff: 0.13, stickiness: 0 },
});
const PROFILE_ALIASES = {
  balanced: "owl",
  pressure: "shark",
  tricky: "fox",
  patient: "rock",
};
const profileKey = (key) => PROFILE_ALIASES[key] ?? key;

/** Rejection sampling prevents modulo bias. Never falls back to Math.random. */
export function randomInt(limit) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 0x100000000)
    throw new RangeError("Invalid random limit");
  if (!globalThis.crypto?.getRandomValues)
    throw new Error(
      "Secure random source unavailable; use localhost or HTTPS.",
    );
  const bound = Math.floor(0x100000000 / limit) * limit;
  const buffer = new Uint32Array(1);
  let value;
  do {
    globalThis.crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= bound);
  return value % limit;
}

export const createDeck = () =>
  [...SUITS].flatMap((suit) => [...RANKS].map((rank) => rank + suit));

export function shuffleDeck(deck = createDeck()) {
  const cards = [...deck];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function cardLabel(card) {
  return card
    ? `${card[0] === "T" ? "10" : card[0]}${SYMBOLS[card[1]] ?? ""}`
    : "";
}

function validateCards(cards, minimum, maximum) {
  if (
    !Array.isArray(cards) ||
    cards.length < minimum ||
    cards.length > maximum ||
    new Set(cards).size !== cards.length ||
    cards.some((c) => !/^[2-9TJQKA][cdhs]$/.test(c))
  ) {
    throw new RangeError(
      `Expected ${minimum}–${maximum} distinct standard cards.`,
    );
  }
}

function straightHigh(ranks) {
  const seen = new Set(ranks);
  if (seen.has(14)) seen.add(1);
  for (let high = 14; high >= 5; high--) {
    let complete = true;
    for (let step = 0; step < 5; step++)
      if (!seen.has(high - step)) {
        complete = false;
        break;
      }
    if (complete) return high;
  }
  return 0;
}

/** Best five of 5–7 cards; score compares directly, with suit-independent ties. */
export function evaluate(cards) {
  validateCards(cards, 5, 7);
  return evaluateUnchecked(cards);
}

function evaluateUnchecked(cards) {
  const groups = new Map();
  const suits = { c: [], d: [], h: [], s: [] };
  for (const card of cards) {
    const rank = rankOf(card);
    if (!groups.has(rank)) groups.set(rank, []);
    groups.get(rank).push(card);
    suits[card[1]].push(card);
  }
  const ranks = [...groups.keys()].sort((a, b) => b - a);
  const byCount = (count) => ranks.filter((r) => groups.get(r).length >= count);
  const flushCards = Object.values(suits).find((s) => s.length >= 5);
  const sf = flushCards && straightHigh(flushCards.map(rankOf));
  const straight = straightHigh(ranks);
  const quads = byCount(4),
    trips = byCount(3),
    pairs = byCount(2);
  let category, kickers, best;
  const select = (rs, counts) =>
    rs.flatMap((r, i) => groups.get(r).slice(0, counts[i]));
  const straightCards = (pool, high) =>
    Array.from({ length: 5 }, (_, i) =>
      pool.find((c) => rankOf(c) === (high - i === 1 ? 14 : high - i)),
    );
  if (sf) {
    category = 8;
    kickers = [sf];
    best = straightCards(flushCards, sf);
  } else if (quads.length) {
    category = 7;
    kickers = [quads[0], ranks.find((r) => r !== quads[0])];
    best = select(kickers, [4, 1]);
  } else if (trips.length && pairs.some((r) => r !== trips[0])) {
    category = 6;
    kickers = [trips[0], pairs.find((r) => r !== trips[0])];
    best = select(kickers, [3, 2]);
  } else if (flushCards) {
    category = 5;
    best = [...flushCards].sort((a, b) => rankOf(b) - rankOf(a)).slice(0, 5);
    kickers = best.map(rankOf);
  } else if (straight) {
    category = 4;
    kickers = [straight];
    best = straightCards(cards, straight);
  } else if (trips.length) {
    category = 3;
    kickers = [trips[0], ...ranks.filter((r) => r !== trips[0]).slice(0, 2)];
    best = select(kickers, [3, 1, 1]);
  } else if (pairs.length >= 2) {
    category = 2;
    kickers = [
      ...pairs.slice(0, 2),
      ranks.find((r) => r !== pairs[0] && r !== pairs[1]),
    ];
    best = select(kickers, [2, 2, 1]);
  } else if (pairs.length) {
    category = 1;
    kickers = [pairs[0], ...ranks.filter((r) => r !== pairs[0]).slice(0, 3)];
    best = select(kickers, [2, 1, 1, 1]);
  } else {
    category = 0;
    kickers = ranks.slice(0, 5);
    best = select(kickers, [1, 1, 1, 1, 1]);
  }
  let score = category;
  for (let i = 0; i < 5; i++) score = score * 15 + (kickers[i] ?? 0);
  return {
    name:
      category === 8 && kickers[0] === 14
        ? "Royal flush"
        : HAND_NAMES[category],
    category,
    score,
    kickers,
    cards: best,
  };
}

function configFor(input = {}) {
  const config = {
    players: 5,
    smallBlind: 50,
    bigBlind: 100,
    buyIn: 10000,
    difficulty: 3,
    ...input,
  };
  for (const field of ["players", "smallBlind", "bigBlind", "buyIn", "difficulty"]) {
    if (!Number.isSafeInteger(config[field]))
      throw new RangeError(`${field} must be a whole number (money in pence).`);
  }
  if (config.difficulty < 1 || config.difficulty > 5) throw new RangeError("Choose difficulty 1–5.");
  if (config.players < 2 || config.players > 9)
    throw new RangeError("Choose 2–9 players.");
  if (config.smallBlind < 1 || config.bigBlind <= config.smallBlind)
    throw new RangeError("Big blind must exceed a positive small blind.");
  if (config.buyIn < config.bigBlind || config.buyIn > 1000000000)
    throw new RangeError(
      "Buy-in must cover the big blind and be at most £10,000,000.",
    );
  return config;
}

export function createTable(input = {}) {
  const config = configFor(input);
  const keys = DEFAULT_PROFILES;
  const copies = {};
  return {
    version: 1,
    config,
    players: Array.from({ length: config.players }, (_, id) => {
      const requested = profileKey(
        config.profiles?.[
          config.profiles.length === config.players ? id : id - 1
        ],
      );
      const profile = BOT_PROFILES[requested]
        ? requested
        : keys[(id - 1 + keys.length) % keys.length];
      const copy = id === 0 ? 0 : (copies[profile] = (copies[profile] || 0) + 1);
      return {
        id,
        name: id === 0 ? "You" : BOT_PROFILES[profile].name + (copy > 1 ? ` ${copy}` : ""),
        profile: id === 0 ? "human" : profile,
        stack: config.buyIn,
        invested: config.buyIn,
        hole: [],
        folded: false,
        allIn: false,
        streetBet: 0,
        totalBet: 0,
        lastAction: "",
        actedAt: null,
      };
    }),
    opponentMemory: {},
    chipEvents: [],
    board: [],
    deck: [],
    burns: [],
    pot: 0,
    street: "idle",
    button: -1,
    smallBlindSeat: null,
    bigBlindSeat: null,
    actor: null,
    currentBet: 0,
    minRaise: config.bigBlind,
    handNumber: 0,
    log: [],
    actions: [],
    history: [],
    result: null,
    totalDeposited: config.buyIn * config.players,
  };
}

function appendLog(state, text, details = {}) {
  state.log.push({
    text,
    street: state.street,
    hand: state.handNumber,
    ...details,
  });
}

function nextSeat(state, from, predicate = () => true) {
  for (let offset = 1; offset <= state.players.length; offset++) {
    const seat = (from + offset + state.players.length) % state.players.length;
    if (predicate(state.players[seat])) return seat;
  }
  return null;
}

function pay(state, seat, amount) {
  const p = state.players[seat];
  const paid = Math.min(p.stack, amount);
  p.stack -= paid;
  p.streetBet += paid;
  p.totalBet += paid;
  state.pot += paid;
  p.allIn = p.stack === 0;
  if (paid > 0) (state.chipEvents ||= []).push({ type: "wager", seat, amount: paid, to: p.streetBet });
  return paid;
}

export function startHand(source, options = {}) {
  if (LIVE_STREETS.includes(source.street))
    throw new Error("Finish this hand before dealing another.");
  if (source.players[0].stack <= 0)
    throw new Error("Add a practice buy-in before the next hand.");
  const state = clone(source);
  state.log = [];
  state.chipEvents = [];
  state.actions = [];
  state.result = null;
  state.handNumber++;
  state.board = [];
  state.burns = [];
  // Study imports may supply a full legal deck to replay a known board.
  // Normal simulator deals always use the cryptographic shuffle.
  if (options.deck) validateCards(options.deck, 52, 52);
  state.deck = options.deck ? [...options.deck] : shuffleDeck();
  state.pot = 0;
  state.street = "preflop";
  state.currentBet = state.config.bigBlind;
  state.minRaise = state.config.bigBlind;
  for (const p of state.players) {
    if (p.id !== 0 && p.stack === 0) {
      p.stack = state.config.buyIn;
      p.invested += state.config.buyIn;
      state.totalDeposited += state.config.buyIn;
      appendLog(
        state,
        `${p.name} adds a ${money(state.config.buyIn)} practice buy-in.`,
        { type: "rebuy", id: p.id, amount: state.config.buyIn },
      );
    }
    Object.assign(p, {
      hole: [],
      folded: false,
      allIn: false,
      streetBet: 0,
      totalBet: 0,
      lastAction: "",
      actedAt: null,
    });
  }
  state.button = nextSeat(state, state.button);
  state.smallBlindSeat =
    state.players.length === 2 ? state.button : nextSeat(state, state.button);
  state.bigBlindSeat = nextSeat(state, state.smallBlindSeat);
  // Deal one card clockwise at a time, starting left of the button (BB heads-up).
  for (let round = 0; round < 2; round++) {
    for (let offset = 1; offset <= state.players.length; offset++) {
      state.players[(state.button + offset) % state.players.length].hole.push(
        state.deck.pop(),
      );
    }
  }
  state.startStacks = state.players.map((p) => p.stack);
  for (const [seat, amount, label] of [
    [state.smallBlindSeat, state.config.smallBlind, "small blind"],
    [state.bigBlindSeat, state.config.bigBlind, "big blind"],
  ]) {
    const paid = pay(state, seat, amount);
    const p = state.players[seat];
    p.lastAction = `${label === "small blind" ? "SB" : "BB"} ${money(paid)}`;
    appendLog(
      state,
      `${p.name} posts the ${label}: ${money(paid)}${p.allIn ? " (all-in)" : ""}.`,
      { type: "blind", id: seat, amount: paid },
    );
  }
  state.actor = nextSeat(state, state.bigBlindSeat, canAct);
  advance(state, state.bigBlindSeat);
  return state;
}

export function rebuy(source, id = 0, amount = source.config.buyIn) {
  if (LIVE_STREETS.includes(source.street))
    throw new Error("Buy-ins are only available between hands.");
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1000000000)
    throw new RangeError("Invalid buy-in amount.");
  const state = clone(source);
  const player = state.players.find((p) => p.id === id);
  if (!player) throw new Error("Unknown player.");
  player.stack += amount;
  player.invested += amount;
  state.totalDeposited += amount;
  appendLog(state, `${player.name} adds a ${money(amount)} practice buy-in.`, {
    type: "rebuy",
    id,
    amount,
  });
  return state;
}

export function legalActions(state) {
  const empty = {
    fold: false,
    check: false,
    call: false,
    callAmount: 0,
    minRaiseTo: 0,
    maxRaiseTo: 0,
    raise: false,
  };
  if (state.actor === null || !LIVE_STREETS.includes(state.street))
    return empty;
  const p = state.players[state.actor];
  if (!canAct(p)) return empty;
  const callAmount = Math.min(
    p.stack,
    Math.max(0, state.currentBet - p.streetBet),
  );
  const minRaiseTo = state.currentBet + state.minRaise;
  const maxRaiseTo = p.streetBet + p.stack;
  // Reopening is individual: accumulated short raises may reopen an earlier
  // caller while leaving a later caller closed. Checking also counts as acting.
  const reopened =
    p.actedAt === null || state.currentBet - p.actedAt >= state.minRaise;
  const otherCanRespond = state.players.some((q) => q.id !== p.id && canAct(q));
  return {
    fold: true,
    check: callAmount === 0,
    call: callAmount > 0,
    callAmount,
    minRaiseTo,
    maxRaiseTo,
    raise: reopened && otherCanRespond && maxRaiseTo > state.currentBet,
  };
}

export function act(source, action) {
  const legal = legalActions(source);
  if (
    !action ||
    !legal[action.type] ||
    !["fold", "check", "call", "raise"].includes(action.type)
  )
    throw new Error("That action is not available.");
  if (
    action.type === "raise" &&
    (!Number.isSafeInteger(action.amount) ||
      action.amount > legal.maxRaiseTo ||
      action.amount <= source.currentBet ||
      (action.amount < legal.minRaiseTo && action.amount !== legal.maxRaiseTo))
  ) {
    throw new RangeError(
      `Raise to at least ${money(legal.minRaiseTo)}, or move all-in for ${money(legal.maxRaiseTo)}.`,
    );
  }
  const state = clone(source);
  state.chipEvents = [];
  const seat = state.actor;
  const p = state.players[seat];
  const before = p.stack;
  if (action.type === "fold") {
    p.folded = true;
    p.lastAction = "Fold";
  }
  if (action.type === "check") {
    p.actedAt = state.currentBet;
    p.lastAction = "Check";
  }
  if (action.type === "call") {
    const amount = pay(state, seat, legal.callAmount);
    p.actedAt = state.currentBet;
    p.lastAction = `${p.allIn ? "All-in call" : "Call"} ${money(amount)}`;
  }
  if (action.type === "raise") {
    const previousBet = state.currentBet;
    pay(state, seat, action.amount - p.streetBet);
    const increase = action.amount - previousBet;
    if (increase >= state.minRaise) state.minRaise = increase;
    state.currentBet = action.amount;
    p.actedAt = action.amount;
    p.lastAction = `${p.allIn ? "All-in" : previousBet ? "Raise to" : "Bet"} ${money(action.amount)}`;
  }
  const record = {
    id: seat,
    type: action.type,
    amount: before - p.stack,
    to: p.streetBet,
    street: state.street,
    potBefore: source.pot,
    board: [...state.board],
    facing: legal.callAmount,
    opponents: source.players.filter((q) => q.id !== seat && !q.folded).length,
    context: decisionContext(source, seat),
  };
  const previousRaises = source.actions.filter((a) => a.street === source.street && a.type === "raise");
  const initialBet = previousRaises[0];
  if (source.street !== "preflop" && legal.callAmount > 0 && source.players[seat].streetBet === 0 && previousRaises.length === 1 && initialBet.potBefore > 0 && initialBet.opponents && !source.players.some((q) => q.allIn)) {
    record.responseContext = responseContext(source.street, initialBet.opponents, initialBet.amount / initialBet.potBefore);
  }
  state.actions.push(record);
  appendLog(state, `${p.name}: ${p.lastAction}.`, record);
  advance(state, seat);
  return state;
}

function refundUncalled(state) {
  const sorted = [...state.players].sort((a, b) => b.totalBet - a.totalBet);
  if (sorted[0].totalBet <= sorted[1].totalBet) return;
  const player = sorted[0];
  const amount = player.totalBet - sorted[1].totalBet;
  player.totalBet -= amount;
  player.streetBet = Math.max(0, player.streetBet - amount);
  player.stack += amount;
  player.allIn = false;
  state.pot -= amount;
  (state.chipEvents ||= []).push({ type: "refund", seat: player.id, amount });
  appendLog(state, `${money(amount)} uncalled returned to ${player.name}.`, {
    type: "refund",
    id: player.id,
    amount,
  });
}

function collectChips(state) {
  const bets = state.players.filter(p => p.streetBet > 0).map(p => ({ seat: p.id, amount: p.streetBet }));
  if (bets.length) (state.chipEvents ||= []).push({ type: "collect", street: state.street, bets, amount: bets.reduce((n, p) => n + p.amount, 0) });
}

function dealStreet(state) {
  const next = LIVE_STREETS[LIVE_STREETS.indexOf(state.street) + 1];
  if (!next) return false;
  collectChips(state);
  state.street = next;
  state.burns.push(state.deck.pop());
  const count = next === "flop" ? 3 : 1;
  for (let i = 0; i < count; i++) state.board.push(state.deck.pop());
  for (const p of state.players) {
    p.streetBet = 0;
    p.actedAt = null;
    p.lastAction = p.folded ? "Fold" : p.allIn ? "All-in" : "";
  }
  state.currentBet = 0;
  state.minRaise = state.config.bigBlind;
  appendLog(
    state,
    `${next[0].toUpperCase() + next.slice(1)}: ${state.board.slice(-count).map(cardLabel).join(" ")}.`,
    { type: "street", cards: state.board.slice(-count) },
  );
  return true;
}

function advance(state, lastSeat) {
  const live = state.players.filter(isLive);
  if (live.length === 1) {
    refundUncalled(state);
    settle(state, true);
    return;
  }
  const actionable = state.players.filter(canAct);
  if (actionable.length <= 1) {
    const p = actionable[0];
    const actualBet = Math.max(...state.players.map((q) => q.streetBet));
    if (p && p.streetBet < actualBet) {
      // A lone remaining stack can call an outstanding wager, but cannot make
      // a side bet into opponents who are all already all-in.
      state.currentBet = actualBet;
      state.actor = p.id;
      return;
    }
    refundUncalled(state);
    while (dealStreet(state)) {
      /* All-in runout, one burn per street. */
    }
    settle(state, false);
    return;
  }
  const needsAction = (p) =>
    canAct(p) && (p.actedAt === null || p.streetBet < state.currentBet);
  const next = nextSeat(state, lastSeat, needsAction);
  if (next !== null) {
    state.actor = next;
    return;
  }
  refundUncalled(state);
  if (dealStreet(state)) state.actor = nextSeat(state, state.button, canAct);
  else settle(state, false);
}

/** Pot layers include folded contributions but never folded eligibility. */
export function buildPots(players) {
  const levels = [
    ...new Set(players.map((p) => p.totalBet).filter((n) => n > 0)),
  ].sort((a, b) => a - b);
  let previous = 0;
  return levels.map((level) => {
    const contributors = players.filter((p) => p.totalBet >= level);
    const pot = {
      amount: (level - previous) * contributors.length,
      cap: level,
      eligible: contributors.filter(isLive).map((p) => p.id),
    };
    previous = level;
    return pot;
  });
}

function settle(state, uncontested) {
  collectChips(state);
  const totalPot = state.pot;
  const live = state.players.filter(isLive);
  const scores = new Map(
    uncontested
      ? []
      : live.map((p) => [p.id, evaluateUnchecked([...p.hole, ...state.board])]),
  );
  const pots = uncontested
    ? [{ amount: totalPot, eligible: [live[0].id], cap: 0 }]
    : buildPots(state.players);
  const awards = new Map();
  for (const pot of pots) {
    if (!pot.eligible.length)
      throw new Error("Invalid pot: no eligible player.");
    const high = uncontested
      ? 0
      : Math.max(...pot.eligible.map((id) => scores.get(id).score));
    const winners = pot.eligible.filter(
      (id) => uncontested || scores.get(id).score === high,
    );
    winners.sort(
      (a, b) =>
        ((a - state.button - 1 + state.players.length) % state.players.length) -
        ((b - state.button - 1 + state.players.length) % state.players.length),
    );
    const each = Math.floor(pot.amount / winners.length);
    let odd = pot.amount % winners.length;
    pot.winners = [];
    for (const id of winners) {
      const amount = each + (odd-- > 0 ? 1 : 0);
      state.players[id].stack += amount;
      awards.set(id, (awards.get(id) ?? 0) + amount);
      pot.winners.push({ id, amount });
    }
  }
  const winners = [...awards].map(([id, amount]) => ({
    id,
    amount,
    hand: scores.get(id)?.name ?? "Everyone folded",
    cards: scores.get(id)?.cards ?? [],
  }));
  const summary = winners
    .map(
      (w) =>
        `${state.players[w.id].name} wins ${money(w.amount)}${uncontested ? "" : ` · ${w.hand}`}`,
    )
    .join(" / ");
  const contributions = state.players.map((p) => p.totalBet);
  const results = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    delta: p.stack - state.startStacks[p.id],
    won: awards.get(p.id) ?? 0,
    contribution: p.totalBet,
    folded: p.folded,
    revealed: !uncontested && !p.folded,
    hand: scores.get(p.id)?.name ?? null,
  }));
  state.opponentMemory ||= {};
  for (const p of state.players) {
    const memory = state.opponentMemory[p.id] ||= { hands: 0, vpip: 0, pfr: 0, responses: {} };
    const pre = state.actions.filter(a => a.id === p.id && a.street === "preflop");
    memory.hands++;
    if (pre.some(a => a.type === "call" || a.type === "raise")) memory.vpip++;
    if (pre.some(a => a.type === "raise")) memory.pfr++;
    memory.responses = recordResponses(memory.responses, state.actions, p.id);
  }
  (state.chipEvents ||= []).push({ type: "award", awards: winners.map(w => ({ seat: w.id, amount: w.amount })) });
  state.result = {
    summary,
    winners,
    pots,
    totalPot,
    contributions,
    players: results,
    uncontested,
  };
  state.history.push({
    handNumber: state.handNumber,
    board: [...state.board],
    heroHole: [...state.players[0].hole],
    heroDelta: results[0].delta,
    summary,
    totalPot,
    actions: clone(state.actions),
    heroStack: state.players[0].stack,
  });
  // Keep local state bounded. UI may persist session aggregates independently.
  if (state.history.length > 200)
    state.history.splice(0, state.history.length - 200);
  for (const p of state.players) {
    p.totalBet = 0;
    p.streetBet = 0;
    p.allIn = p.stack === 0;
  }
  state.pot = 0;
  state.currentBet = 0;
  state.actor = null;
  state.street = "showdown";
  appendLog(state, summary, { type: "result" });
}

/** Monte Carlo equity versus random unknown hands, tie shares included. */
export function estimateEquity(hole, board = [], opponents = 1, samples = 200) {
  validateCards(hole, 2, 2);
  validateCards([...hole, ...board], 2, 7);
  if (![0, 3, 4, 5].includes(board.length))
    throw new RangeError("Board must contain 0, 3, 4 or 5 cards.");
  if (!Number.isInteger(opponents) || opponents < 1 || opponents > 8)
    throw new RangeError("Choose 1–8 opponents.");
  if (!Number.isInteger(samples) || samples < 1 || samples > 100000)
    throw new RangeError("Invalid sample count.");
  return sampleEquity(hole, board, opponents, samples);
}

/** Monte Carlo equity versus opponents whose preflop ranges are inferred from
 * public action only (thresholds on preflopStrength; 0 = random hand). */
export function estimateEquityVsRanges(hole, board = [], thresholds = [], samples = 200) {
  validateCards(hole, 2, 2);
  validateCards([...hole, ...board], 2, 7);
  if (![0, 3, 4, 5].includes(board.length))
    throw new RangeError("Board must contain 0, 3, 4 or 5 cards.");
  if (!Array.isArray(thresholds) || thresholds.length < 1 || thresholds.length > 8)
    throw new RangeError("Choose 1–8 opponents.");
  if (!Number.isInteger(samples) || samples < 1 || samples > 100000)
    throw new RangeError("Invalid sample count.");
  return sampleEquity(hole, board, thresholds.length, samples, thresholds);
}

// Simulations use an independently seeded fast RNG. Game dealing itself always
// uses crypto rejection sampling above; these samples never consume the deck.
function simulationRng() {
  let seed = randomInt(0x100000000) || 1;
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0x100000000;
  };
}

function sampleEquity(hole, board, opponents, samples, rangeThresholds = []) {
  const known = new Set([...hole, ...board]);
  const unseen = createDeck().filter((c) => !known.has(c));
  const random = simulationRng();
  let equity = 0;
  for (let sample = 0; sample < samples; sample++) {
    const pool = [...unseen];
    const draw = () => {
      const at = Math.floor(random() * pool.length);
      const card = pool[at];
      pool[at] = pool[pool.length - 1];
      pool.pop();
      return card;
    };
    const rivals = [];
    for (let opponent = 0; opponent < opponents; opponent++) {
      let hand;
      const threshold = rangeThresholds[opponent] ?? 0;
      // Rejection-weighted preflop ranges inferred only from public action.
      // A small tail keeps bluff hands possible; never assume a known holding.
      for (let tries = 0; ; tries++) {
        hand = [draw(), draw()];
        if (
          !threshold ||
          preflopStrength(hand) >= threshold ||
          random() < 0.07 ||
          tries >= 12
        )
          break;
        pool.push(...hand);
      }
      rivals.push(hand);
    }
    const runout = [...board];
    while (runout.length < 5) runout.push(draw());
    const heroScore = evaluateUnchecked([...hole, ...runout]).score;
    let tied = 1,
      beaten = false;
    for (const rival of rivals) {
      const score = evaluateUnchecked([...rival, ...runout]).score;
      if (score > heroScore) {
        beaten = true;
        break;
      }
      if (score === heroScore) tied++;
    }
    if (!beaten) equity += 1 / tied;
  }
  return equity / samples;
}

export function observeSeat(state, seat = state.actor) {
  if (seat === null || !state.players[seat]) throw new Error("No acting seat.");
  return {
    actor: seat,
    difficulty: state.config.difficulty ?? 3,
    opponentMemory: clone(state.opponentMemory || {}),
    street: state.street,
    board: [...state.board],
    button: state.button,
    smallBlindSeat: state.smallBlindSeat,
    bigBlindSeat: state.bigBlindSeat,
    pot: state.pot,
    currentBet: state.currentBet,
    minRaise: state.minRaise,
    bigBlind: state.config.bigBlind,
    legal:
      seat === state.actor
        ? legalActions(state)
        : legalActions({ ...state, actor: null }),
    hole: [...state.players[seat].hole],
    players: state.players.map((p) => ({
      id: p.id,
      stack: p.stack,
      streetBet: p.streetBet,
      totalBet: p.totalBet,
      folded: p.folded,
      allIn: p.allIn,
      actedAt: p.actedAt,
      profile: p.profile,
    })),
    actions: state.actions.map((a) => ({
      id: a.id,
      type: a.type,
      amount: a.amount,
      to: a.to,
      street: a.street,
      board: a.board ? [...a.board] : undefined,
      potBefore: a.potBefore,
      facing: a.facing,
      opponents: a.opponents,
      context: a.context ? { ...a.context } : undefined,
    })),
  };
}

function rangeFeatures(hole, board) {
  const hand = evaluateUnchecked([...hole, ...board]);
  const counts = {};
  board.forEach((c) => { counts[c[0]] = (counts[c[0]] || 0) + 1; });
  const boardOnly = board.length === 5 && evaluateUnchecked(board).score === hand.score;
  const shared = (hand.category === 1 && counts[RANKS[hand.kickers[0] - 2]] >= 2)
    || (hand.category === 3 && counts[RANKS[hand.kickers[0] - 2]] >= 3)
    || (hand.category === 7 && counts[RANKS[hand.kickers[0] - 2]] >= 4)
    || (hand.category === 2 && hand.kickers.slice(0, 2).every((rank) => counts[RANKS[rank - 2]] >= 2));
  const top = Math.max(...board.map(rankOf));
  const topPair = hole.some((c) => rankOf(c) === top) && hand.category === 1;
  const overpair = hole[0][0] === hole[1][0] && rankOf(hole[0]) > top;
  const ranks = [...new Set([...hole, ...board].map(rankOf))];
  if (ranks.includes(14)) ranks.push(1);
  const draw = board.length < 5 && (
    [...SUITS].some((s) => [...hole, ...board].filter((c) => c[1] === s).length === 4 && hole.some((c) => c[1] === s))
    || (hand.category < 4 && Array.from({ length: 10 }, (_, i) => i + 1).some((low) => ranks.filter((r) => r >= low && r < low + 5).length === 4 && hole.some((c) => rankOf(c) >= low && rankOf(c) < low + 5)))
  );
  const quality = boardOnly || shared ? 0.15 : hand.category >= 4 ? 0.98 : hand.category === 3 ? 0.92 : hand.category === 2 ? 0.8 : overpair ? 0.72 : topPair ? 0.62 : hand.category === 1 ? 0.32 : 0.06;
  return { quality, draw, category: hand.category };
}

/** Approximate, action-conditioned ranges. These weights are authored model
 * assumptions, not measured population frequencies or solver probabilities. */
export function estimateObservationEquity(view, samples = 180, random = simulationRng()) {
  return sampleObservation(view, samples, random, false);
}

/** Separately report being beaten now and losing at showdown. Equity includes
 * split-pot shares, so 1 - equity is NOT the probability of a better hand. */
export function estimateObservationOutcomes(view, samples = 800, random = simulationRng()) {
  return sampleObservation(view, samples, random, true);
}

function sampleObservation(view, samples, random, detailed) {
  const { hole, board, actor } = view;
  validateCards(hole, 2, 2); validateCards([...hole, ...board], 2, 7);
  if (![0, 3, 4, 5].includes(board.length)) throw new RangeError("Invalid board length.");
  if (!Number.isInteger(samples) || samples < 1 || samples > 100000) throw new RangeError("Invalid sample count.");
  const opponents = view.players.filter((p) => p.id !== actor && !p.folded);
  if (!opponents.length || opponents.length > 8) throw new RangeError("Choose 1–8 opponents.");
  const known = new Set([...hole, ...board]), unseen = createDeck().filter((c) => !known.has(c));
  const combos = [];
  for (let i = 0; i < unseen.length; i++) for (let j = i + 1; j < unseen.length; j++) combos.push([unseen[i], unseen[j]]);
  const ranges = opponents.map((p) => {
    const line = view.actions.filter((a) => a.id === p.id);
    const style = BOT_PROFILES[profileKey(p.profile)] || BOT_PROFILES.owl;
    const prior = preflopPrior(view, p.id, style);
    return combos.map((cards) => {
      let weight = prior(cards);
      for (const a of line) {
        if (a.street === "preflop" || a.type === "fold") continue;
        const length = { flop: 3, turn: 4, river: 5 }[a.street];
        const visible = a.board?.length === length ? a.board : board.slice(0, length);
        if (visible.length < 3) continue;
        const f = rangeFeatures(cards, visible);
        if (a.type === "raise") {
          const before = view.actions.slice(0, view.actions.indexOf(a));
          const streetLine = before.filter(b => b.street === a.street);
          const facing = a.facing ?? Math.max(0, (streetLine.findLast(b => b.type === 'raise')?.to || 0)
            - (streetLine.findLast(b => b.id === p.id)?.to || 0));
          const reRaise = facing > 0;
          const fraction = (a.amount - facing) / Math.max(1, a.potBefore + facing);
          const big = fraction > .8;
          const multiway = (a.opponents ?? a.context?.opponents ?? opponents.length) > 1;
          const smallProbe = !reRaise && !multiway && fraction <= .4;
          const value = f.quality >= (big || reRaise ? .72 : .6) ? .9
            : f.quality >= .32 ? (big || reRaise ? .14 : smallProbe ? .65 : .38) : smallProbe ? .12 : .03;
          const bluff = (f.draw ? style.aggression * .65 : style.bluff * (visible.length === 5 ? .4 : .85))
            * (smallProbe ? 1.6 : 1) * (multiway ? .5 : 1) * (reRaise ? .6 : 1);
          weight *= Math.max(value, bluff);
        } else if (a.type === "call") {
          const price = a.amount / Math.max(1, a.potBefore + a.amount);
          const cheap = price <= .22;
          weight *= f.quality >= .6 ? .85 : f.draw ? (price <= .3 ? .8 : .4)
            : f.quality >= .3 ? (cheap ? .75 : .35) + style.stickiness
            : cheap && visible.length < 5 ? .2 : .06;
        } else if (a.type === "check") {
          // A check before others act protects strong hands more often than
          // checking back. Neither action removes traps from the range.
          weight *= f.quality >= .8 ? (a.context?.closesAction ? .45 : .8) : .9;
        }
      }
      return { cards, weight: Math.max(0.0001, weight) };
    });
  });
  const currentScore = detailed && board.length >= 3 ? evaluateUnchecked([...hole, ...board]).score : null;
  const currentHands = new Map();
  let betterExample = null, exampleWeight = -1;
  if (currentScore !== null) {
    combos.forEach((cards, i) => {
      const hand = evaluateUnchecked([...cards, ...board]);
      currentHands.set(cards.join(""), hand.score);
      if (hand.score > currentScore) {
        const weight = ranges.reduce((sum, range) => sum + range[i].weight, 0);
        if (weight > exampleWeight) {
          exampleWeight = weight;
          betterExample = { cards: [...cards], name: hand.name };
        }
      }
    });
  }
  let equity = 0, behindNow = 0, wins = 0, ties = 0, losses = 0;
  for (let trial = 0; trial < samples; trial++) {
    const used = new Set(known), rivals = [];
    for (const range of ranges) {
      const available = range.filter((entry) => entry.cards.every((c) => !used.has(c)));
      const total = available.reduce((sum, entry) => sum + entry.weight, 0);
      let target = random() * total, selected = available.at(-1).cards;
      for (const entry of available) { target -= entry.weight; if (target <= 0) { selected = entry.cards; break; } }
      rivals.push(selected); selected.forEach((c) => used.add(c));
    }
    if (currentScore !== null && rivals.some((cards) => currentHands.get(cards.join("")) > currentScore)) behindNow++;
    const pool = unseen.filter((c) => !used.has(c)), runout = [...board];
    while (runout.length < 5) runout.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
    const score = evaluateUnchecked([...hole, ...runout]).score;
    const scores = rivals.map((cards) => evaluateUnchecked([...cards, ...runout]).score);
    if (scores.some((rival) => rival > score)) losses++;
    else {
      const tied = scores.filter((rival) => rival === score).length;
      equity += 1 / (1 + tied);
      if (tied) ties++;
      else wins++;
    }
  }
  if (!detailed) return equity / samples;
  return {
    equity: equity / samples,
    behindNow: currentScore === null ? null : behindNow / samples,
    canBeBehindNow: currentScore === null ? null : betterExample !== null,
    betterExample,
    winAtShowdown: wins / samples,
    tieAtShowdown: ties / samples,
    loseAtShowdown: losses / samples,
    samples,
    opponents: opponents.length,
  };
}

export function chooseBotAction(state, options = {}) {
  return chooseFromObservation(observeSeat(state), options);
}

/** Mixed, positional, public-information strategy. Deliberately a heuristic AI. */
export function chooseFromObservation(view, options = {}) {
  const { legal, actor, hole, board } = view;
  const player = view.players[actor];
  const profile = BOT_PROFILES[profileKey(player.profile)] ?? BOT_PROFILES.owl;
  const opponents = view.players.filter((p) => p.id !== actor && !p.folded);
  const context = decisionContext(view);
  const random = options.random || simulationRng();
  const skill = difficultyFor(options.difficulty ?? view.difficulty);
  const passive = () => (legal.check ? { type: "check" } : { type: "call" });
  const effectiveMaximum = Math.max(
    ...opponents.map((p) => p.stack + p.streetBet),
  );
  const raise = (target) =>
    legal.raise
      ? {
          type: "raise",
          amount: Math.min(
            legal.maxRaiseTo,
            Math.max(
              legal.minRaiseTo,
              Math.min(effectiveMaximum, Math.round(target)),
            ),
          ),
        }
      : passive();
  // Side pots above this player's all-in cap do not improve its call price.
  const contributionCap = player.totalBet + legal.callAmount;
  const eligiblePot = view.players.reduce(
    (total, p) => total + Math.min(p.totalBet, contributionCap),
    0,
  );
  const callOdds =
    legal.callAmount / Math.max(1, eligiblePot + legal.callAmount);
  const streetActions = view.actions.filter((a) => a.street === view.street);
  const raises = streetActions.filter((a) => a.type === "raise").length;
  if (view.street === "preflop") return choosePreflop(view, { profile, skill, random, raise, callOdds });
  const rangeView = skill.range === "actions" ? view : {
    ...view,
    actions: skill.range === "preflop" ? view.actions.filter(a => a.street === "preflop") : [],
    players: view.players.map(p => ({ ...p, profile: skill.range === "random" ? "random" : p.profile })),
    randomRanges: skill.range === "random",
  };
  const equity = estimateObservationEquity(rangeView, skill.samples, random);
  const made = evaluateUnchecked([...hole, ...board]);
  // On a shared unbeatable river board, raw equity is only the tie share.
  // An aggression discount must never turn that guaranteed share into a fold.
  // Exhaustively check possible rival pairs using only publicly unknown cards.
  if (board.length === 5 && legal.call && made.category >= 4) {
    const unknown = createDeck().filter(
      (c) => !hole.includes(c) && !board.includes(c),
    );
    let unbeatable = true;
    outer: for (let i = 0; i < unknown.length - 1; i++)
      for (let j = i + 1; j < unknown.length; j++) {
        if (
          evaluateUnchecked([unknown[i], unknown[j], ...board]).score >
          made.score
        ) {
          unbeatable = false;
          break outer;
        }
      }
    if (unbeatable && equity < 0.83) return { type: "call" };
  }
  const suitCounts = {};
  for (const c of [...hole, ...board])
    suitCounts[c[1]] = (suitCounts[c[1]] ?? 0) + 1;
  const flushDraw =
    board.length < 5 &&
    Object.entries(suitCounts).some(
      ([s, n]) => n === 4 && hole.some((c) => c[1] === s),
    );
  const distinctRanks = [...new Set([...hole, ...board].map(rankOf))];
  if (distinctRanks.includes(14)) distinctRanks.push(1);
  let straightDraw = false;
  if (board.length < 5 && made.category < 4)
    for (let low = 1; low <= 10; low++) {
      if (
        distinctRanks.filter((r) => r >= low && r < low + 5).length === 4 &&
        hole.some((c) => rankOf(c) >= low && rankOf(c) < low + 5)
      )
        straightDraw = true;
    }
  const draw = flushDraw || straightDraw;
  const multiway = opponents.length > 1;
  const aggressionPenalty = skill.range !== "actions" && streetActions.some(
    (a) => a.id !== actor && a.type === "raise",
  )
    ? 0.055
    : 0;
  const adjustedEquity = Math.max(0, Math.min(1, equity - aggressionPenalty + (random() - 0.5) * skill.noise));
  const pot = Math.max(view.bigBlind, view.pot);
  const effectiveRemaining = context.effectiveRemaining;
  const spr = effectiveRemaining / pot;
  const noFutureBet = (board.length === 5 && context.closesAction) || legal.callAmount === player.stack || opponents.every(p => p.allIn);
  const features = rangeFeatures(hole, board);
  const boardSuits = Object.fromEntries(
    [...SUITS].map((s) => [s, board.filter((c) => c[1] === s).length]),
  );
  const boardRanks = board.map(rankOf).sort((a, b) => a - b);
  const connected = boardRanks.some(
    (r, i) => i >= 2 && r - boardRanks[i - 2] <= 4,
  );
  const dryBoard = Math.max(...Object.values(boardSuits)) < 3 && !connected;
  const inPosition = context.inPosition;
  let sizeFraction =
    profileKey(player.profile) === "fox"
      ? dryBoard
        ? 0.33
        : 0.6
      : draw
        ? 0.65
        : 0.5 + random() * 0.25;
  const lastPreflopRaiser = [...view.actions].reverse().find(a => a.street === "preflop" && a.type === "raise")?.id;
  const adaptiveStyle = ["goone", "carrel"].includes(player.profile);
  if (adaptiveStyle && inPosition && !multiway && dryBoard && board.length === 3) sizeFraction = 0.33;
  const actualBet = raise(pot * sizeFraction);
  const actualFraction = actualBet.type === "raise" ? (actualBet.amount - player.streetBet) / pot : sizeFraction;
  const read = responseRead(view, skill.level, actualFraction);
  // Stay within the observed size bucket; small-bet calls don't prove that
  // the opponent also calls large bets.
  if (read?.callsOften && adjustedEquity > 0.72) sizeFraction = actualFraction <= 0.4 ? 0.4 : 0.8;
  // With little left behind, strong made hands can commit cleanly. Deep
  // one-pair hands do not automatically build a stack-sized pot.
  if (spr <= 1.5 && adjustedEquity > .72 && features.quality >= .6) sizeFraction = Math.max(sizeFraction, spr);
  if (legal.check && !multiway && features.quality >= .8 && adjustedEquity > .82) {
    const geometric = geometricBetFraction(pot, effectiveRemaining, 6 - board.length);
    sizeFraction = Math.max(sizeFraction, Math.min(1.25, geometric));
  }
  const size = pot * sizeFraction;
  const value = adjustedEquity > (multiway ? 0.58 : 0.66);
  const strong = adjustedEquity > (spr <= 2 && features.quality >= .6 ? .74 : .83);
  if (legal.check) {
    // Strong hands remain in OOP checking ranges; checks never prove weakness.
    if (adaptiveStyle && !inPosition && !multiway && !strong && random() < 0.48) return { type: "check" };
    if (read?.overfolds && inPosition && !multiway && board.length === 3 && actor === lastPreflopRaiser && !value && random() < 0.7) return raise(size);
    if (
      value &&
      random() < (player.profile === "station" ? 0.55 : strong && profileKey(player.profile) === "fox" ? 0.65 : 0.9)
    )
      return raise(size);
    if (
      draw &&
      adjustedEquity > 0.22 &&
      random() < profile.aggression * (multiway ? 0.45 : 0.85)
    )
      return raise(size);
    const lastPreflopAggressor = [...view.actions]
      .reverse()
      .find((a) => a.street === "preflop" && a.type === "raise")?.id;
    // A river candidate should have little showdown value. Prefer holding the
    // ace of a three-card board suit: it removes opponents' nut-flush combos.
    // This modest blocker preference is a heuristic, not a solved bluff range.
    const nutFlushBlocker = hole.some(
      (c) => c[0] === "A" && boardSuits[c[1]] === 3,
    );
    const riverCandidate = board.length !== 5 || (made.category <= 1 && adjustedEquity < (skill.level >= 4 ? 0.28 : 0.4));
    const riverWeight = board.length !== 5 ? 1 : skill.level >= 4 && nutFlushBlocker ? 1.6 : 0.55;
    const bluffChance =
      profile.bluff * (read?.callsOften ? 0.15 : 1) *
      (multiway ? 0.15 : 1) *
      riverWeight *
      (actor === lastPreflopAggressor && board.length === 3 ? 1.5 : 1) *
      (context.checkedTo && inPosition && !multiway && skill.level >= 3 ? 1.35 : 1);
    if (!value && riverCandidate && random() < bluffChance) return raise(size);
    return { type: "check" };
  }
  if (strong && legal.raise && random() < profile.aggression + 0.12)
    return raise(
      view.currentBet +
        Math.max(view.minRaise, (pot + legal.callAmount) * 0.75),
    );
  if (
    draw &&
    legal.raise &&
    !multiway &&
    raises <= 1 &&
    random() < profile.bluff * 0.65
  )
    return raise(view.currentBet + (pot + legal.callAmount) * 0.65);
  const required = continuationThreshold(context, callOdds, noFutureBet);
  if (adjustedEquity + (noFutureBet ? 0 : profile.stickiness) + (skill.level <= 2 ? 0.06 : 0) > required)
    return { type: "call" };
  return { type: "fold" };
}
