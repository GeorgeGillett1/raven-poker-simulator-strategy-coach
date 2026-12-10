import { createTable, createDeck, startHand, act, legalActions } from "./poker/engine.js";
import { reviewDecision } from "./decision-review.js";

export const EXAMPLE_HAND = `Blinds: 0.50/1
Button: You
Hero: You
Seat: You | 100
Seat: Mewtwo | 100
Cards: As Kd
Preflop:
You raises to 3
Mewtwo calls 2
Flop: Ah 7c 2d
Mewtwo checks
You bets 4
Mewtwo calls 4
Turn: 9s
Mewtwo checks
You checks
River: 2c
Mewtwo bets 10
You calls 10`;

function amount(text) {
  const clean = text.trim().replace(/^[£$€]/, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(clean)) throw new Error(`Invalid chip amount “${text}”. Use a positive amount with at most two decimal places.`);
  const [whole, fraction = ""] = clean.split(".");
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(value) || value > 1000000000) throw new Error("Chip amount is too large.");
  return value;
}
function cards(text, count) {
  const list = text.trim().split(/\s+/).filter(Boolean).map((c) => c.replace(/^10/i, "T").replace(/^([2-9tjqka])([cdhs])$/i, (_, rank, suit) => rank.toUpperCase() + suit.toLowerCase()));
  if (list.length !== count || list.some((c) => !/^[2-9TJQKA][cdhs]$/.test(c))) throw new Error(`Expected ${count} card${count === 1 ? "" : "s"}, such as As Kd (s = spades, h = hearts, d = diamonds, c = clubs).`);
  return list;
}

export function analyseImportedHand(text, opts = {}) {
  if (typeof text !== "string" || text.length > 50000) throw new Error("Use one hand of at most 50,000 characters.");
  const lines = text.split(/\r?\n/).map((text, i) => ({ text: text.trim(), number: i + 1 })).filter((l) => l.text && !l.text.startsWith("#"));
  if (lines.length > 300) throw new Error("Use one hand with at most 300 lines.");
  const seats = [], events = [], headers = new Map(), board = [];
  let heroName, buttonName, hole, smallBlind, bigBlind, began = false, declared = -1;
  const streets = ["preflop", "flop", "turn", "river"];
  for (const line of lines) {
    try {
      const header = line.text.match(/^(Blinds|Button|Hero|Cards|Seat|Preflop|Flop|Turn|River):\s*(.*)$/i);
      if (header) {
        const key = header[1].toLowerCase(), value = header[2];
        if (streets.includes(key)) {
          const index = streets.indexOf(key);
          if (index !== declared + 1) throw new Error("Street headings must appear once, in order: Preflop, Flop, Turn, River.");
          declared = index; began = true;
          const streetCards = index === 0 ? [] : cards(value, index === 1 ? 3 : 1);
          if (index === 0 && value) throw new Error("Preflop has no community cards.");
          board.push(...streetCards);
          events.push({ ...line, type: "street", street: key, cards: streetCards });
          continue;
        }
        if (began) throw new Error("Put the blinds, seats, button and private cards before Preflop.");
        if (key !== "seat" && headers.has(key)) throw new Error(`Duplicate ${header[1]} heading.`);
        headers.set(key, value);
        if (key === "blinds") {
          const parts = value.split("/");
          if (parts.length !== 2) throw new Error("Write Blinds: 0.50/1.");
          [smallBlind, bigBlind] = parts.map(amount);
        } else if (key === "hero") heroName = value;
        else if (key === "button") buttonName = value;
        else if (key === "cards") hole = cards(value, 2);
        else if (key === "seat") {
          const match = value.match(/^(.+?)\s*\|\s*(.+)$/);
          if (!match || !match[1].trim() || match[1].length > 40) throw new Error("Write Seat: Name | starting stack (for example Seat: You | 100). List seats clockwise.");
          seats.push({ name: match[1].trim(), stack: amount(match[2]) });
        }
      } else {
        if (!began) throw new Error("Use the hand template, with a Preflop heading before actions.");
        events.push({ ...line, type: "action", street: streets[declared] });
      }
    } catch (error) { throw new Error(`Line ${line.number}: ${error.message}`); }
  }
  if (!hole || !heroName || !buttonName || !smallBlind || !bigBlind || !began) throw new Error("Include Blinds, Button, Hero, Cards, seats and Preflop. Use the example as a template.");
  if (seats.length < 2 || seats.length > 9) throw new Error("This simulator currently supports 2–9 seats. Do not remove players from a larger hand to make it fit.");
  if (new Set(seats.map((p) => p.name.toLowerCase())).size !== seats.length) throw new Error("Seat names must be unique.");
  if (seats.some((p) => p.stack <= 0)) throw new Error("Every listed player must start with chips.");
  const heroIndex = seats.findIndex((p) => p.name.toLowerCase() === heroName.toLowerCase());
  if (heroIndex < 0) throw new Error("Hero must match a seat name.");
  const ordered = [...seats.slice(heroIndex), ...seats.slice(0, heroIndex)];
  const button = ordered.findIndex((p) => p.name.toLowerCase() === buttonName.toLowerCase());
  if (button < 0) throw new Error("Button must match a seat name.");
  if (new Set([...hole, ...board]).size !== hole.length + board.length) throw new Error("The same card appears twice in the hand.");
  const n = ordered.length;
  let state = createTable({ players: n, smallBlind, bigBlind, buyIn: Math.max(bigBlind, ...ordered.map((p) => p.stack)) });
  state.players.forEach((p, i) => Object.assign(p, { name: ordered[i].name, stack: ordered[i].stack, invested: ordered[i].stack, profile: i === 0 ? "human" : "unknown" }));
  state.totalDeposited = ordered.reduce((total, p) => total + p.stack, 0);
  state.button = (button - 1 + n) % n;
  const draws = Array(52).fill(null);
  for (let round = 0; round < 2; round++) for (let offset = 1; offset <= n; offset++) {
    if ((button + offset) % n === 0) draws[round * n + offset - 1] = hole[round];
  }
  [2 * n + 1, 2 * n + 2, 2 * n + 3, 2 * n + 5, 2 * n + 7].forEach((at, i) => { draws[at] = board[i] || null; });
  const unknown = createDeck().filter((c) => !hole.includes(c) && !board.includes(c));
  const replayDeck = draws.map((c) => c || unknown.shift()).reverse();
  state = startHand(state, { deck: replayDeck });
  const decisions = [], log = [];
  let publishedBoard = [], actionCount = 0;
  for (const event of events) {
    try {
      if (event.type === "street") {
        if (!state.result && state.street !== event.street) throw new Error(`The betting has not reached ${event.street}; ${state.players[state.actor]?.name || "the table"} still needs to act on ${state.street}.`);
        publishedBoard.push(...event.cards);
        if (publishedBoard.some((c, i) => state.board[i] !== c)) throw new Error("Board progression does not match the completed betting rounds.");
        log.push(event.text);
        continue;
      }
      if (++actionCount > 200) throw new Error("Too many actions for one hand.");
      if (state.result || state.actor === null) throw new Error("The hand has already ended; no further betting is allowed.");
      if (state.street !== event.street) throw new Error(`Add the ${state.street} heading and cards before this action.`);
      const match = event.text.match(/^(.+?)\s+(folds|checks|calls|bets|raises to)\s*(.*)$/i);
      if (!match) throw new Error("Use Name folds, checks, calls 2, bets 4, or raises to 12. All-in amounts use the same syntax.");
      const seat = ordered.findIndex((p) => p.name.toLowerCase() === match[1].toLowerCase());
      if (seat !== state.actor) throw new Error(`Expected ${state.players[state.actor].name} to act, not ${match[1]}. Check clockwise seat order and the button.`);
      const verb = match[2].toLowerCase(), l = legalActions(state);
      const type = ({ folds: "fold", checks: "check", calls: "call", bets: "raise", "raises to": "raise" })[verb];
      if (["fold", "check"].includes(type) && match[3]) throw new Error("Checks and folds do not take an amount.");
      const chips = ["call", "raise"].includes(type) ? amount(match[3]) : 0;
      if (type === "call" && chips !== l.callAmount) throw new Error(`The additional call must be ${(l.callAmount / 100).toFixed(2)}. Calls are extra chips, while raises are the total for this street.`);
      if (verb === "bets" && state.currentBet !== 0) throw new Error("There is already a bet; use raises to followed by the total for the street.");
      const action = { type, ...(type === "raise" ? { amount: chips } : {}) };
      if (seat === 0) {
        const review = reviewDecision(state, action, opts);
        decisions.push({ street: state.street, type, amount: chips, review });
      }
      state = act(state, action);
      log.push(event.text);
    } catch (error) { throw new Error(`Line ${event.number}: ${error.message}`); }
  }
  // The replay engine fills unknown slots solely to validate state transitions.
  // Never return that deck, those holdings, its synthetic payout or showdown log.
  return {
    id: crypto.randomUUID(), at: new Date().toISOString(),
    title: `${heroName} · ${hole.join(" ")} · ${decisions.length} decisions`,
    hole, board: publishedBoard, decisions, log,
    complete: !!state.result,
    note: "Reviewed from the information available at each decision. Opponent cards and actual winnings are not inferred. Amounts use the app’s £ display as chip units; no rake, straddles or antes are modelled.",
  };
}
