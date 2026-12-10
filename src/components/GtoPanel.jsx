import React, { useState } from "react";
import {
  RFI,
  VS_OPEN,
  POSITION_NAMES,
  POSITION_NOTES,
  SIZING_TABLE,
  gridRows,
  handClass,
  handPercentile,
  positionKey,
  preflopRead,
  rangePercent,
  mdf,
  bluffBreakEven,
} from "../gto.js";
import { money } from "../coach.js";

const pct = (x) => `${Math.round(x * 100)}%`;
const CHART_POSITIONS = ["UTG", "FR_UTG", "UTG1", "UTG2", "LJ", "HJ", "CO", "BTN", "SB", "HU"];
const CHART_LABELS = { UTG: "UTG · 5 seats", FR_UTG: "UTG · 6–9", UTG1: "UTG+1", UTG2: "UTG+2", LJ: "Lojack", HJ: "Hijack", CO: "Cutoff", BTN: "Button", SB: "Small blind", HU: "Heads-up" };

export function RangeGrid({ range, highlight, secondary }) {
  return (
    <div className="gto-grid" role="img" aria-label="Starting-hand range chart">
      {gridRows().map((row) =>
        row.map((cls) => {
          const inRange = range?.has(cls);
          const second = secondary?.has(cls);
          return (
            <span
              key={cls}
              className={`gto-cell ${cls.length === 2 ? "pair" : cls.endsWith("s") ? "suited" : "offsuit"} ${inRange ? "in" : second ? "second" : ""} ${highlight === cls ? "you" : ""}`}
              title={cls}
            >
              {cls}
            </span>
          );
        }),
      )}
    </div>
  );
}

export function GtoPanel({ table, style = "solid", stats = null }) {
  const hero = table.players[0];
  const live = table.street !== "idle" && !table.result;
  const pos = positionKey(table, 0);
  const read = live && table.street === "preflop" ? preflopRead(table, { style, stats }) : null;
  const cls = hero.hole?.length === 2 ? handClass(hero.hole) : null;
  const [chartPos, setChartPos] = useState(
    pos && CHART_POSITIONS.includes(pos) ? pos : "BTN",
  );
  const [view, setView] = useState("open");
  const bb = table.config.bigBlind;
  const chartRange =
    view === "open"
      ? RFI[chartPos]
      : view === "call"
        ? VS_OPEN.callIP
        : new Set([...VS_OPEN.threeBetValue, ...VS_OPEN.threeBetBluff]);
  const secondary = view === "call" ? new Set([...VS_OPEN.threeBetValue, ...VS_OPEN.threeBetBluff]) : null;

  return (
    <div className="gto-panel">
      <section className="gto-now">
        <span className="eyebrow">Your spot now</span>
        {!live || !cls ? (
          <p className="muted">Deal a hand and this box reads your position and cards against the reference ranges.</p>
        ) : read ? (
          <>
            <h3>
              {read.cls} · {POSITION_NAMES[read.pos]}
            </h3>
            <p>
              {read.reason.replace("{hand}", read.cls)}{" "}
              <strong>
                {read.style === "action" ? "Action style" : "Teaching baseline"}: {read.recommend === "raise" ? (read.spot === "unopened" || read.spot === "bb-vs-limp" ? "raise" : "3-bet") : read.recommend}.
              </strong>
              {read.adjustNote ? <> {read.adjustNote}</> : null}
              {read.style === "action" && read.spot === "unopened" && read.inOpen && !read.solidInOpen ? " The solid chart folds this hand." : null}
            </p>
            <div className="gto-chips">
              <span>Heuristic rank: top {Math.max(1, Math.round(handPercentile(hero.hole) * 100))}%</span>
              <span>{POSITION_NAMES[read.pos]} opens {pct(read.openPct)}</span>
              {read.defend ? <span>MDF {pct(read.defend)}</span> : null}
            </div>
          </>
        ) : (
          <>
            <h3>
              {cls} · {POSITION_NAMES[pos]} · {table.street}
            </h3>
            <p>
              A range is a group of plausible hands. Pot {money(table.pot)}.
              Postflop decisions depend on the betting line, board, position, stack and opponent.
              Raw equity estimates do not measure the profit of a call when more betting remains.
            </p>
          </>
        )}
      </section>

      <section className="gto-chart">
        <div className="gto-chart-head">
          <span className="eyebrow">Preflop ranges · 100 BB</span>
          <div className="gto-views">
            {[
              ["open", "Open"],
              ["call", "Vs raise"],
            ].map(([id, label]) => (
              <button key={id} className={view === id ? "active" : ""} onClick={() => setView(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {view === "open" ? (
          <div className="gto-positions">
            {CHART_POSITIONS.map((p) => (
              <button key={p} className={chartPos === p ? "active" : ""} onClick={() => setChartPos(p)}>
                {CHART_LABELS[p]}
                <small>{pct(rangePercent(RFI[p]))}</small>
              </button>
            ))}
          </div>
        ) : (
          <p className="gto-note">
            Facing one open raise in position: <b>gold</b> = call, <b>outlined</b> = 3-bet (QQ+, AK, AQs for value; A5s–A4s as bluffs). The big blind calls wider because it already paid; the small blind mostly 3-bets or folds.
          </p>
        )}
        <RangeGrid range={chartRange} secondary={secondary} highlight={cls} />
        <p className="gto-note">
          {view === "open"
            ? `${POSITION_NAMES[chartPos]}: ${POSITION_NOTES[chartPos]}. Gold marks a teaching reference, not a solver prescription. Adjust for raise size, stacks and opponents. Your current hand is outlined.`
            : "Suited hands sit above the diagonal, offsuit below, pairs on it."}
        </p>
      </section>

      <section className="gto-table">
        <span className="eyebrow">Bet size → the three numbers</span>
        <table>
          <thead>
            <tr>
              <th>Bet (% pot)</th>
              <th>Caller needs</th>
              <th>MDF</th>
              <th>Bluff must work</th>
            </tr>
          </thead>
          <tbody>
            {SIZING_TABLE.map((r) => (
              <tr key={r.pct} className={live && table.pot && Math.abs((table.currentBet - hero.streetBet) / Math.max(1, table.pot - (table.currentBet - hero.streetBet)) - r.pct / 100) < 0.08 ? "now" : ""}>
                <td>{r.pct}%</td>
                <td>{pct(r.callEquity)}</td>
                <td>{pct(r.mdf)}</td>
                <td>{pct(r.bluff)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="gto-note">
          For a simple heads-up bet with no future betting: caller needs = bet ÷ (pot + 2 × bet), including ties. MDF = pot ÷ (pot + bet) is a whole-range toy-game reference, not a compulsory call rate. A pure bluff with no winning chance when called needs folds above bet ÷ (pot + bet). Raises, side pots and multiway pots need their actual risk and reward.
        </p>
      </section>

      <section className="gto-guide">
        <span className="eyebrow">Theory and practical adjustments</span>
        <article><h4>What GTO means</h4><p>Game-theory optimal play refers to an equilibrium for a specified game. In a two-player zero-sum game, neither player can improve by changing strategy alone. It does not guarantee winning each hand or a profit after rake. Multiway games have additional complications. Raven’s charts and opponents are authored heuristics, not solved equilibria.</p></article>
        <article><h4>Ranges and position</h4><p>A range is a set of possible hands, with weights for how often each is played. Position means when you act. Acting last gives information, but the board favours different ranges in different spots. A preflop raise does not automatically mean a large flop bet is best.</p></article>
        <article><h4>Value and bluffs</h4><p>A value bet wants calls from worse hands. A bluff wants better hands to fold. A semi-bluff uses a draw that can improve if called. A polarised range contains very strong hands and bluffs; a merged range includes more medium-strength value hands. Size depends on the target’s response, not a fixed rule that every flop needs half pot.</p></article>
        <article><h4>Adjust to evidence</h4><p>An exploit changes your strategy to benefit from an opponent’s tendency. Bluff less against someone who calls too often; consider more pressure against someone who demonstrably folds too often. Record opportunities as well as actions, and compare similar positions and sizes. A check does not prove weakness, and a few showdowns do not establish a bluffing frequency.</p></article>
        <article><h4>Use the numbers honestly</h4><p>Equity is an expected share at showdown, including ties. Expected value is the average gain or loss of a decision under stated assumptions. Future bets affect how much equity you realise. Minimum defence frequency (MDF) describes an idealised whole range, not a requirement to call against an opponent who rarely bluffs.</p></article>
        <article><h4>Review the decision</h4><p>First record what you knew, what your action was meant to achieve, and which opposing hands could respond. Compare alternatives before viewing the outcome. The reference ranges assume roughly 100 big blinds and no rake; live cash games often use different stacks, rake, sizes and player counts.</p></article>
      </section>
    </div>
  );
}
