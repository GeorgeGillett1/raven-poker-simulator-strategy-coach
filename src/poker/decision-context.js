// Public betting context shared by the opponents and coach. Folded chips stay
// in the pot; folded seats cannot win. All-in seats can win but cannot respond.
export function decisionContext(view, seat = view.actor) {
  const me = view.players[seat];
  const opponents = view.players.filter(p => p.id !== seat && !p.folded);
  const responders = opponents.filter(p => !p.allIn && p.stack > 0);
  const street = (view.actions || []).filter(a => a.street === view.street);
  const lastAction = id => street.findLast(a => a.id === id);
  const pending = responders.filter(p => {
    if (p.streetBet < view.currentBet) return true;
    // Older observations did not retain actedAt; public actions supply the
    // same distinction between a free check and a player yet to act.
    return p.actedAt === undefined ? !lastAction(p.id) : p.actedAt === null;
  });
  const order = Array.from({ length: view.players.length }, (_, i) => (view.button + 1 + i) % view.players.length)
    .filter(id => !view.players[id].folded && !view.players[id].allIn && view.players[id].stack > 0);
  const checked = responders.filter(p => lastAction(p.id)?.type === 'check');
  const effective = Math.min(me.stack + me.streetBet,
    Math.max(0, ...opponents.map(p => p.stack + p.streetBet)));
  const effectiveRemaining = Math.min(me.stack, Math.max(0, ...responders.map(p => p.stack)));
  return {
    opponents: opponents.length, responders: responders.length,
    folded: view.players.filter(p => p.folded).length,
    allIn: opponents.length - responders.length,
    pending: pending.length, closesAction: pending.length === 0,
    inPosition: order.at(-1) === seat,
    checkedTo: responders.length > 0 && checked.length === responders.length && !street.some(a => a.type === 'raise'),
    checks: checked.length, calls: street.filter(a => a.type === 'call' && !view.players[a.id]?.folded).length,
    raises: street.filter(a => a.type === 'raise').length,
    effective, effectiveRemaining,
    spr: effectiveRemaining / Math.max(1, view.pot),
  };
}

// Conservative equity-realization allowance, not an EV calculation. Final
// calls use their actual price. A player still to respond can reopen betting.
export function continuationThreshold(context, price, finalCall = false) {
  if (finalCall) return price;
  const realization = context.inPosition ? .98 : context.spr <= 2 ? .96 : .91;
  const future = context.opponents > 1 ? .025 : .012;
  const reopen = context.closesAction ? 0 : Math.min(.045, context.pending * .015);
  return Math.min(1, (price + future + reopen) / realization);
}

// Equal-fraction, heads-up pot growth over the remaining streets. Use only for
// strong value candidates, never as a reason to stack off with an ordinary pair.
export function geometricBetFraction(pot, effectiveRemaining, streets) {
  if (!(pot > 0) || !(effectiveRemaining > 0) || streets < 1) return 0;
  return ((1 + 2 * effectiveRemaining / pot) ** (1 / streets) - 1) / 2;
}
