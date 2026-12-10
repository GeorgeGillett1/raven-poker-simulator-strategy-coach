// Authored cash-game policy, informed by the sources in poker-research.md.
// Mixed actions are modelling choices, not measured professional frequencies.
import { RFI, ACTION_RFI, VS_OPEN, VS_3BET, handClass, positionKey, parseRange } from '../gto.js';
import { decisionContext } from './decision-context.js';

const PREMIUM = parseRange('QQ+, AKs, AKo');
const SHORT_LATE = parseRange('99+, AJs+, AQo+');
const SHORT_EARLY = parseRange('JJ+, AQs+, AKo');
const BROADWAY = parseRange('TT+, AJs+, KQs, AQo+');
const CONNECTORS = parseRange('JTs, T9s, 98s, 87s, 76s, 65s, 54s');
const EARLY = {
  6: parseRange('55+, A2s+, KTs+, QTs+, JTs, T9s, 98s, ATo+, KJo+, QJo'),
  7: parseRange('55+, A8s+, A5s, A4s, KTs+, QTs+, JTs, T9s, AJo+, KQo'),
  8: parseRange('66+, A9s+, A5s, KTs+, QTs+, JTs, T9s, AJo+, KQo'),
  9: parseRange('66+, ATs+, A5s, KTs+, QTs+, JTs, T9s, AJo+, KQo'),
};
const LIGHT_THREE_BET = parseRange('A2s, A3s, A4s, A5s, KJs, QJs');

export function openingRange(view, seat, wide = false) {
  let pos = positionKey(view, seat);
  if (pos === 'UTG' && view.players.length >= 6) return EARLY[wide ? Math.max(6, view.players.length - 1) : view.players.length];
  return (wide ? ACTION_RFI : RFI)[pos] || RFI.UTG;
}

// A public-action prior for the equity sampler, including suited hands that a
// scalar high-card score used to largely remove. These weights remain estimates.
export function preflopPrior(view, seat, style) {
  if (view.randomRanges) return () => 1;
  const line = view.actions.filter(a => a.street === 'preflop');
  const own = line.filter(a => a.id === seat), last = own.at(-1);
  if (!last || !['raise', 'call'].includes(last.type)) return () => 1;
  const raiseCount = line.slice(0, line.indexOf(last) + 1).filter(a => a.type === 'raise').length;
  const opener = line.find(a => a.type === 'raise');
  const openerPos = opener ? positionKey(view, opener.id) : null;
  const lateOpen = ['CO', 'BTN', 'SB', 'HU'].includes(openerPos);
  const open = openingRange(view, seat), wide = openingRange(view, seat, true);
  const cache = new Map();
  return cards => {
    const cls = handClass(cards);
    if (cache.has(cls)) return cache.get(cls);
    let weight;
    if (last.type === 'raise') {
      weight = raiseCount >= 3 ? (PREMIUM.has(cls) ? 1 : VS_OPEN.threeBetBluff.has(cls) ? .08 : .015)
        : raiseCount === 2 ? (VS_OPEN.threeBetValue.has(cls) ? 1 : VS_OPEN.threeBetWideExtra.has(cls) ? .4 : VS_OPEN.threeBetBluff.has(cls) ? .2 : .035)
        : open.has(cls) ? 1 : wide.has(cls) ? .3 + style.looseness : .06;
    } else if (raiseCount === 0) {
      // A cheap limp does not announce the much narrower range used to call
      // an open raise. In particular, preserve a passive player's weak hands.
      const limp = seat === view.smallBlindSeat ? RFI.HU : wide;
      weight = PREMIUM.has(cls) ? .2 : limp.has(cls) ? 1 : style.looseness >= .1 ? .3 : .12;
    } else if (raiseCount >= 2) weight = PREMIUM.has(cls) || VS_3BET.call.has(cls) ? 1 : .06;
    else {
      const cheap = last.amount / Math.max(1, last.potBefore + last.amount) <= .23;
      const defend = seat === view.bigBlindSeat
        ? (view.players.length === 2 || openerPos === 'SB' || (lateOpen && cheap)) ? VS_OPEN.callBBHU
          : lateOpen ? VS_OPEN.callBBWide : VS_OPEN.callBB
        : VS_OPEN.callIP;
      weight = defend.has(cls) ? 1 : PREMIUM.has(cls) ? .35 : .1 + Math.max(0, style.looseness);
    }
    cache.set(cls, weight); return weight;
  };
}

export function choosePreflop(view, { profile, skill, random, raise, callOdds }) {
  const { actor, legal, hole, bigBlind: bb } = view, me = view.players[actor];
  const cls = handClass(hole), pos = positionKey(view, actor), headsUp = view.players.length === 2;
  const line = view.actions.filter(a => a.street === 'preflop');
  const raises = line.filter(a => a.type === 'raise');
  const opener = raises[0]?.id, openerPos = opener == null ? null : positionKey(view, opener);
  const lateOpen = ['CO', 'BTN', 'SB', 'HU'].includes(openerPos);
  const rivals = view.players.filter(p => p.id !== actor && !p.folded);
  const aggressor = view.players[raises.at(-1)?.id];
  const effective = Math.min(me.stack + me.streetBet,
    aggressor ? aggressor.stack + aggressor.streetBet : Math.max(...rivals.map(p => p.stack + p.streetBet)));
  const depth = effective / bb, cost = legal.callAmount;
  const pair = cls.length === 2, smallPair = pair && '2345678'.includes(cls[0]);
  const suitedConnector = CONNECTORS.has(cls), premium = PREMIUM.has(cls);
  const postOrder = id => (id - view.button - 1 + view.players.length) % view.players.length;
  const inPosition = !!aggressor && postOrder(actor) > postOrder(aggressor.id);
  const passive = () => ({ type: legal.check ? 'check' : 'call' });
  const fold = () => ({ type: legal.check ? 'check' : 'fold' });
  const station = me.profile === 'station';
  const context = decisionContext(view);
  const loose = profile.looseness >= .07;
  // Difficulty changes marginal mistakes, never the dealt cards. Strong tiers
  // retain mixed actions; tight and loose personalities remain distinct.
  const marginalError = skill.level <= 2 ? (3 - skill.level) * .06 : 0;

  if (view.currentBet <= bb) {
    const limpers = line.filter(a => a.type === 'call').length;
    const core = openingRange(view, actor).has(cls);
    const expanded = openingRange(view, actor, true).has(cls);
    const open = core || (expanded && random() < (loose ? .75 : marginalError));
    if (legal.check) {
      return open && random() < (station ? .25 : .8) ? raise(bb * (3 + limpers)) : passive();
    }
    if (open) {
      // Cheap limps are most defensible on the heads-up button; ordinary
      // unopened full-ring pots mostly use raise/fold, with a passive archetype.
      const limp = station ? .78 : headsUp ? .22 : limpers && (smallPair || suitedConnector) && depth >= 60 ? .35 : 0;
      if (!premium && random() < limp) return passive();
      if (!premium && profile.looseness < 0 && !BROADWAY.has(cls) && random() < .18) return fold();
      return raise(bb * ((pos === 'SB' ? 3 : 2.5) + limpers));
    }
    if ((headsUp || (pos === 'SB' && limpers) || station) && expanded && callOdds <= .3 && random() < .5) return passive();
    return fold();
  }

  // A shove or huge open has a different price from a normal small open.
  if (raises.length <= 1 && (view.currentBet > 10 * bb || cost > effective * .4)) {
    const short = lateOpen ? SHORT_LATE : SHORT_EARLY;
    if (depth <= 35 && short.has(cls)) return passive();
    if (cls === 'AA' || cls === 'KK') return legal.raise && depth < 150 ? raise(effective) : passive();
    if (premium && cost <= Math.min(35 * bb, effective * .35)) return passive();
    return fold();
  }

  if (raises.length >= 3) {
    if (cls === 'AA') return raise(effective);
    if (cls === 'KK' && (depth <= 120 || cost <= Math.min(100 * bb, effective * .6))) return passive();
    if (premium && depth <= 50) return passive();
    return fold();
  }
  if (raises.length === 2) {
    if (cls === 'AA' || (cls === 'KK' && depth <= 120)) {
      const target = view.currentBet * (inPosition ? 2.3 : 2.7);
      return legal.raise && random() < .82 ? raise(target >= effective * .4 ? effective : target) : passive();
    }
    const valueFourBet = cls === 'AA' || cls === 'KK' || (premium && (lateOpen || headsUp));
    if (valueFourBet && random() < (cls === 'AA' || cls === 'KK' ? .82 : .35)) {
      const target = view.currentBet * (inPosition ? 2.3 : 2.7);
      return raise(target >= effective * .4 ? effective : target);
    }
    if (premium && cost <= Math.min(25 * bb, effective * .3)) return passive();
    if (VS_3BET.call.has(cls) && cost <= Math.min(15 * bb, effective * .18)) return passive();
    // Speculative calls need position, a small price and money left to win.
    if (inPosition && depth >= 100 && (smallPair || suitedConnector) && cost <= effective * .05 && random() < .4) return passive();
    return fold();
  }

  const callers = line.filter(a => a.type === 'call' && line.indexOf(a) > line.indexOf(raises[0])).length;
  const value = VS_OPEN.threeBetValue.has(cls);
  const merged = VS_OPEN.threeBetWideExtra.has(cls);
  const bluff = LIGHT_THREE_BET.has(cls) && !callers && depth >= 60 && view.currentBet <= 3.5 * bb;
  const reRaise = value ? (station ? .35 : .86) : merged ? profile.aggression * (lateOpen ? .9 : .45) : bluff ? profile.bluff * (lateOpen ? 1.1 : .55) : 0;
  if (legal.raise && random() < reRaise) {
    const target = view.currentBet * ((inPosition ? 3 : 4) + callers);
    return raise(premium && target >= effective * .4 ? effective : target);
  }
  if (value || (merged && view.currentBet <= 4 * bb)) return passive();
  let defend = actor === view.bigBlindSeat
    ? headsUp || openerPos === 'SB' ? VS_OPEN.callBBHU : lateOpen ? VS_OPEN.callBBWide : VS_OPEN.callBB
    : pos === 'SB' ? VS_OPEN.callSB : inPosition ? VS_OPEN.callIP : VS_OPEN.callTight;
  let playable = defend.has(cls);
  // A minimum late open gives the closing big blind a better price than a
  // 3–4bb open. This is not permission to cold-call the same hands elsewhere.
  if (!playable && actor === view.bigBlindSeat && lateOpen && context.closesAction
    && context.opponents === 1 && callOdds <= .23 && cost <= bb && depth >= 25) {
    playable = VS_OPEN.callBBHU.has(cls) || (RFI.HU.has(cls) && random() < .55);
  }
  if (loose && !playable && view.currentBet <= 3 * bb && random() < .35 + marginalError) playable = VS_OPEN.callBB.has(cls);
  if (!playable) return fold();
  // Stack-sensitive implied odds; being suited never licenses an expensive call.
  if ((smallPair || suitedConnector) && cost > effective / (smallPair ? 15 : 20) && cost > bb) return fold();
  if (view.currentBet > 4 * bb && !BROADWAY.has(cls) && !(smallPair && effective >= cost * 20)) return fold();
  if (callOdds > .36 && !BROADWAY.has(cls) && !((smallPair || suitedConnector) && effective >= cost * 20)) return fold();
  return passive();
}
