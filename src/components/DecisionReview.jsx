import React from "react";
import { termsIn } from "../data/poker-terms.js";
import { compactReview } from "../decision-review.js";
import { money } from "../coach.js";

export function TermNotes({ text }) {
  const terms = termsIn(text);
  if (!terms.length) return null;
  return <details className="term-notes"><summary>Poker terms explained ({terms.length})</summary>
    <dl>{terms.map((entry) => <React.Fragment key={entry.term}><dt>{entry.term}</dt><dd>{entry.definition}</dd></React.Fragment>)}</dl>
  </details>;
}

export function StrategyExplanation({ plan }) {
  if (!plan) return null;
  return <details className="strategy-explanation"><summary>Why this action — and what could change it</summary>
    <p><strong>Purpose:</strong> {plan.purpose}</p>
    {plan.sizeWhy && <p>{plan.sizeWhy}</p>}
    {plan.risks.map((text) => <p key={text}>{text}</p>)}
    {plan.alternatives.map((text) => <p key={text}>{text}</p>)}
    <p className="muted">{plan.confidence}. {plan.assumptions.join(" ")}</p>
    <TermNotes text={[plan.purpose, plan.sizeWhy, ...plan.risks, ...plan.alternatives, ...plan.assumptions].join(" ")} />
  </details>;
}

export function DecisionReview({ decision }) {
  const r = decision.review;
  if (!r) return <article className="decision-review"><span className="eyebrow">{decision.street} · older hand</span>
    <h4>You chose to {decision.type}{decision.amount ? ` ${money(decision.amount)}` : ""}</h4>
    <p>{decision.explanation}</p><small>This older hand has the original advice, but no full decision snapshot. It cannot be reliably regraded.</small>
    <TermNotes text={decision.explanation || ""} /></article>;
  const summary = compactReview(r);
  return <article className="decision-review">
    <span className="eyebrow">{r.street}</span>
    <h4>You chose to {r.action.type}{r.action.amount ? ` ${r.action.type === "raise" ? "to " : ""}${money(r.action.amount)}` : ""}</h4>
    <dl className="review-facts">
      <div><dt>Hand</dt><dd>{summary.hand}</dd></div>
      <div><dt>Price</dt><dd>{summary.price}</dd></div>
      <div className={summary.certain ? "review-mistake" : ""}><dt>Verdict</dt><dd><strong>{summary.title}</strong>{summary.reason}</dd></div>
    </dl>
    {summary.basis && <small>{summary.basis}</small>}
    <TermNotes text={[summary.reason, summary.price].join(" ")} />
  </article>;
}
