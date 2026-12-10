import React, { useEffect, useState } from "react";
import { money } from "../coach.js";
import { seatPoint, betPoint } from "../data/table-pets.js";
import { chipTimeline, chipLedger, presentedChips } from "../poker/chip-flow.js";

export function ChipPile({ amount, small = false }) {
  const count = Math.max(1, Math.min(small ? 5 : 9, Math.ceil(Math.log2(Math.max(1, amount / 25))) + 1));
  return <span className={`chip-pile ${small ? "compact" : ""}`} aria-hidden="true">
    {Array.from({ length: count }, (_, i) => <i key={i} style={{ "--chip-i": i, "--chip-column": Math.floor(i / 4), "--chip-row": i % 4 }} />)}
  </span>;
}

export function useChipPresentation(table, reducedMotion) {
  const [systemReduced, setSystemReduced] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!media) return;
    const changed = () => setSystemReduced(media.matches);
    media.addEventListener?.("change", changed);
    return () => media.removeEventListener?.("change", changed);
  }, []);
  const skipAnimation = reducedMotion || systemReduced;
  const key = `${table.handNumber}:${table.actions.length}:${table.street}`;
  const timeline = chipTimeline(table.chipEvents);
  const [clock, setClock] = useState({ key, elapsed: Infinity });
  useEffect(() => {
    if (skipAnimation || table.street === "idle") { setClock({ key, elapsed: Infinity }); return; }
    setClock({ key, elapsed: 0 });
    const times = [...new Set([timeline.collectAt, timeline.collectedAt, timeline.awardAt, timeline.duration])].filter(n => n > 0);
    const timers = times.map(ms => setTimeout(() => setClock({ key, elapsed: ms }), ms));
    return () => timers.forEach(clearTimeout);
  }, [key, skipAnimation]);
  const elapsed = skipAnimation ? Infinity : clock.key === key ? clock.elapsed : 0;
  return { key, elapsed, timeline, chips: presentedChips(table, elapsed), busy: elapsed < timeline.duration };
}

function Flight({ from, to, amount, delay, duration = 540, type }) {
  return <span className={`chip-flight ${type}`} aria-hidden="true" style={{
    "--from-x": `${from.x}%`, "--from-y": `${from.y}%`, "--to-x": `${to.x}%`, "--to-y": `${to.y}%`,
    animationDelay: `${delay}ms`, animationDuration: `${duration}ms`,
  }}><ChipPile amount={amount} small /><span>{money(amount)}</span></span>;
}

export function TableMoney({ table, presentation }) {
  if (table.street === "idle") return null;
  const { timeline: t, elapsed, key } = presentation, ledger = chipLedger(table);
  const center = { x: 50, y: 34 }, count = table.players.length;
  const awaitingCollection = t.collections.length > 0 && elapsed < t.collectedAt;
  const { collected: collectedNow, wagers: bets } = presentation.chips || presentedChips(table, elapsed);
  const awarded = !!table.result && elapsed >= t.duration;
  return <div className="table-money" aria-label="Table chip accounting">
    <div className="central-pot" style={{ left: `${center.x}%`, top: `${center.y}%` }}>
      {collectedNow > 0 && !awarded && <ChipPile amount={collectedNow} />}
      <strong title="Includes every committed bet, including chips still in front of players">Pot: {money(ledger.total)}</strong>
      {!awaitingCollection && ledger.pots.length > 1 && <details className="side-pot-details">
        <summary>{ledger.pots.length} pots · eligibility</summary>
        {ledger.pots.map(p => <p key={p.label}><b>{p.label} {money(p.amount)}</b><span>Can win: {p.eligible.map(i => table.players[i].name).join(", ")}</span></p>)}
      </details>}
    </div>
    {bets.map((bet, i) => { const point = betPoint(count, bet.seat);
      const blind = !table.actions.some(a => a.id === bet.seat) && table.street === "preflop"
        ? bet.seat === table.smallBlindSeat ? "SB · " : bet.seat === table.bigBlindSeat ? "BB · " : "" : "";
      return <div className="felt-wager" data-seat={bet.seat} key={`${bet.seat}-${i}`} style={{ left: `${point.x}%`, top: `${point.y}%` }}>
        <ChipPile amount={bet.amount} small /><span>{blind}{money(bet.amount)}</span>
      </div>;
    })}
    {presentation.busy && <div key={key} className="chip-flights">
      {t.wagers.map((e,i) => <Flight key={`w${i}`} from={seatPoint(count,e.seat)} to={betPoint(count,e.seat)} amount={e.amount} delay={0} duration={340} type="wager" />)}
      {t.refunds.map((e,i) => <Flight key={`r${i}`} from={betPoint(count,e.seat)} to={seatPoint(count,e.seat)} amount={e.amount} delay={t.wagers.length ? 380 : 0} duration={340} type="refund" />)}
      {t.collections.flatMap(e => e.bets).map((e,i) => <Flight key={`c${i}`} from={betPoint(count,e.seat)} to={center} amount={e.amount} delay={t.collectAt} type="collect" />)}
      {t.awards.map((e,i) => <Flight key={`a${i}`} from={center} to={seatPoint(count,e.seat)} amount={e.amount} delay={t.awardAt} type="award" />)}
    </div>}
  </div>;
}
