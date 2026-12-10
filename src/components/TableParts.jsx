import React, { useEffect, useRef } from "react";
import { X, ArrowUpRight } from "lucide-react";
import { money, signedMoney, positionLabel } from "../coach.js";

import { PlayerSprite } from "./PlayerSprite.jsx";
import { ChipPile } from "./TableMoney.jsx";
import { seatPoint } from "../data/table-pets.js";

export function RavenMark({ size = 32, className = "" }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
    >
      <path
        d="M10 47 23 30 20 14 33 23 41 15 49 23 60 28 46 33 43 46 21 55 28 41Z"
        fill="currentColor"
      />
      <path
        d="m24 32 15 3-12 11"
        fill="none"
        stroke="var(--bird-detail,#24212e)"
        strokeWidth="2"
      />
      <circle cx="43" cy="25" r="2" fill="var(--bird-detail,#24212e)" />
    </svg>
  );
}
export function Card({
  card,
  hidden = false,
  small = false,
  index = 0,
  ghost = false,
}) {
  const rank = card?.[0] === "T" ? "10" : card?.[0];
  const validCard = /^[2-9TJQKA][shdc]$/.test(card || "");
  return (
    <div
      className={`playing-card ${small ? "small" : ""} ${hidden ? "card-back" : ""} ${ghost ? "ghost-card" : ""} ${!hidden && ["h", "d"].includes(card?.[1]) ? "red" : ""}`}
      style={{ "--card-index": index }}
      aria-label={
        hidden
          ? "Hidden card"
          : validCard && !ghost
            ? `${rank} of ${{ s: "spades", h: "hearts", d: "diamonds", c: "clubs" }[card[1]]}`
            : "Undealt community card"
      }
    >
      {hidden ? (
        <RavenMark size={small ? 21 : 32} />
      ) : ghost || !validCard ? (
        <span className="ghost-suit">{["♠", "♥", "♣", "♦", "♠"][index]}</span>
      ) : (
        <img
          className="card-face-image"
          src={`/cards/english/${card}.svg`}
          alt=""
          aria-hidden="true"
          draggable={false}
          width="360"
          height="540"
        />
      )}
    </div>
  );
}
export function Chip({ color = "purple", small = false }) {
  return (
    <span className={`chip ${color} ${small ? "small" : ""}`}>
      <span />
    </span>
  );
}

export function ShowdownHands({ table }) {
  if (!table.result || table.result.uncontested) return null;
  const shown = table.result.players.filter(p => p.revealed);
  if (!shown.length) return null;
  return <section className="showdown-hands" aria-label="Showdown hands">
    <h3>Showdown</h3>
    <div className="showdown-players">
      {shown.map(result => {
        const player = table.players.find(p => p.id === result.id);
        return <article key={result.id} className="showdown-player" aria-label={`${player.name} at showdown`}>
          <strong>{player.id === 0 ? "You" : player.name}</strong>
          <div className="showdown-cards">{player.hole.map(card => <Card key={card} card={card} />)}</div>
          <span>{result.hand}</span>
        </article>;
      })}
    </div>
  </section>;
}
export function Seat({
  player,
  seat,
  state,
  profile,
  reveal,
  dealing,
  paused,
  showBB = false,
  reducedMotion = false,
  displayStack = player.stack,
}) {
  const bb = state.config?.bigBlind || 100;
  const stack = showBB
    ? `${(displayStack / bb).toFixed(displayStack / bb >= 20 ? 0 : 1)} BB`
    : money(displayStack);
  const isHero = seat === 0,
    isActor = state.actor === seat && !state.result,
    winner = state.result?.winners?.some((x) => x.id === player.id),
    showCards = isHero || (reveal && !player.folded);
  const point = seatPoint(state.players.length, seat);
  const side = seat === 0 ? "bottom" : point.y < 30 ? "top" : point.x < 50 ? "left" : "right";
  return (
    <div
      style={{ left: `${point.x}%`, top: `${point.y}%` }}
      className={`seat pet-seat seat-${seat} seat-${side} ${point.y >= 65 ? "seat-lower" : ""} ${isHero ? "hero-seat" : ""} ${player.folded ? "folded" : ""} ${isActor ? "active-seat" : ""} ${winner ? "winning-seat" : ""}`}
    >
      {!isHero && (
        <div className="seat-cards">
          {[0, 1].map((i) => (
            <Card
              key={`${state.handNumber}-${i}`}
              card={player.hole?.[i]}
              hidden={!showCards || !player.hole?.[i]}
              small
              index={i}
            />
          ))}
        </div>
      )}
      <div className="player-label">
        <PlayerSprite profile={isHero ? "human" : player.profile} active={isActor} winner={winner} paused={paused || reducedMotion || player.folded} />
        <div className="player-meta">
          <strong>{isHero ? "You · Gengar" : player.name}</strong>
          <span className="player-stack" title="Chips remaining in this player's stack">{displayStack > 0 && <ChipPile amount={displayStack} small />}{stack}</span>
        </div>
      </div>
      <div className="seat-roles" aria-label={`${player.name} position`}>
        {seat === state.button && (
          <span className="position-badge button-badge" title="Dealer button — moves clockwise after each hand">
            <b>D</b><span>Button</span>
          </span>
        )}
        {seat === state.smallBlindSeat && (
          <span className="position-badge small-blind-badge" title={`Small blind · ${money(state.config.smallBlind)}`}>
            <b>SB</b><span>Small blind</span>
          </span>
        )}
        {seat === state.bigBlindSeat && (
          <span className="position-badge big-blind-badge" title={`Big blind · ${money(state.config.bigBlind)}`}>
            <b>BB</b><span>Big blind</span>
          </span>
        )}
      </div>
      {isHero && state.street !== "idle" && (
        <div className={`hero-cards ${dealing ? "dealing" : ""}`}>
          {[0, 1].map((i) => (
            <Card
              key={`${state.handNumber}-${i}`}
              card={player.hole?.[i]}
              hidden={!player.hole?.[i]}
              index={i}
            />
          ))}
        </div>
      )}
      <div className={`seat-status ${isActor ? "thinking" : ""}`}>
        {winner
          ? "Pot winner"
          : isActor
            ? paused
              ? "Paused"
              : isHero
                ? "Your turn"
                : "Thinking…"
            : player.lastAction || ""}
      </div>

    </div>
  );
}
export function TableStats({ players, stats }) {
  const observed = players.filter(p => stats[p.name]?.hands > 0);
  if (!observed.length) return null;
  return <details className="table-stats" open>
    <summary>Player stats <span>Based on completed hands</span></summary>
    <div className="stats-table-scroll" tabIndex={0} role="region" aria-label="Scrollable player statistics">
      <table className="player-stats-table" aria-label="Player statistics comparison">
        <thead>
          <tr>
            <th scope="col">Player</th>
            <th scope="col">Chose to play before flop</th>
            <th scope="col">Raised before flop</th>
            <th scope="col">Bets + raises per call<small>After the flop</small></th>
          </tr>
        </thead>
        <tbody>
          {observed.map(p => { const s = stats[p.name];
            return <tr key={p.id}>
              <th scope="row">{p.name}</th>
              <td><b>{Math.round(s.vpip / s.hands * 100)}%</b><small>{s.vpip} of {s.hands} hands</small></td>
              <td><b>{Math.round(s.pfr / s.hands * 100)}%</b><small>{s.pfr} of {s.hands} hands</small></td>
              <td><b>{s.calls ? `${(s.aggr / s.calls).toFixed(1)}×` : "No calls yet"}</b><small>{s.aggr} bets/raises · {s.calls} {s.calls === 1 ? "call" : "calls"}</small></td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
    <details className="stats-help">
      <summary>What do these stats mean?</summary>
      <p><b>Before the flop</b> means before the first three shared cards are dealt. After the flop includes all betting from those cards onwards.</p>
      <p><b>Chose to play before flop (VPIP: voluntarily put money in pot)</b> counts hands where the player called (matched a bet) or raised (increased it) before those cards appeared. Forced blinds and checking for free don’t count. 33% means roughly one in three recorded hands.</p>
      <p><b>Raised before flop (PFR: pre-flop raise)</b> counts hands with at least one raise before those cards appeared. These hands also count towards VPIP, so the two percentages overlap.</p>
      <p><b>Bets + raises per call (AF: aggression factor)</b> divides the number of bets and raises by the number of calls after the flop. 2.0× means two bets or raises for every call. Checks and folds are excluded. With zero calls, there’s no ratio to calculate: “No calls yet” replaces the old ∞ symbol.</p>
    </details>
    <p className="stats-sample-note">These describe habits, not skill. A small number of hands can give a misleading impression.</p>
  </details>;
}
export function Modal({ title, eyebrow, children, onClose, wide = false }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    const close = (e) => {
      e.preventDefault();
      onClose();
    };
    el.addEventListener("cancel", close);
    return () => el.removeEventListener("cancel", close);
  }, []);
  return (
    <dialog
      className={`modal ${wide ? "wide" : ""}`}
      ref={dialog}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
      aria-label={title}
    >
      <header className="modal-header">
        <div>
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
        </div>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={20} />
        </button>
      </header>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
export function ProfitChart({ hands }) {
  const points = [0, ...hands.map((h) => h.sessionProfit)];
  const min = Math.min(0, ...points),
    max = Math.max(0, ...points),
    range = max - min || 100;
  const coords = points.map(
    (p, i) =>
      `${12 + (i / Math.max(1, points.length - 1)) * 576},${115 - ((p - min) / range) * 95}`,
  );
  const zero = 115 - ((0 - min) / range) * 95,
    positive = (points.at(-1) || 0) >= 0;
  return (
    <div className="profit-chart">
      <svg
        viewBox="0 0 600 145"
        role="img"
        aria-label={`Cumulative session profit over ${hands.length} hands: ${signedMoney(points.at(-1) || 0)}`}
      >
        <line
          x1="12"
          x2="588"
          y1={zero}
          y2={zero}
          stroke="#bdcdbd"
          strokeDasharray="4 5"
        />
        <polyline
          points={coords.join(" ")}
          fill="none"
          stroke={positive ? "#128358" : "#c04c43"}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {coords.map((p, i) => {
          const [cx, cy] = p.split(",");
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={points.length < 40 ? 3 : 0}
              fill={positive ? "#128358" : "#c04c43"}
            />
          );
        })}
        <text x="12" y="140" fill="#667b63" fontSize="11">
          First hand
        </text>
        <text x="588" y="140" textAnchor="end" fill="#667b63" fontSize="11">
          Latest hand
        </text>
      </svg>
    </div>
  );
}
export function SourceLink({ source }) {
  return (
    <a
      className="source-link"
      href={source.url}
      target="_blank"
      rel="noreferrer"
    >
      {source.title}
      <ArrowUpRight size={14} />
    </a>
  );
}
