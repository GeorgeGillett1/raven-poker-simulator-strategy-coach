import React, { useState } from "react";
import { Modal, Card } from "./TableParts.jsx";
import { DecisionReview } from "./DecisionReview.jsx";
import { analyseImportedHand, EXAMPLE_HAND } from "../hand-import.js";

export function ImportHandModal({ onClose, saved = [], onSave }) {
  const [text, setText] = useState("");
  const [report, setReport] = useState(null), [error, setError] = useState("");
  const analyse = () => {
    try {
      const next = analyseImportedHand(text);
      setReport(next); setError(""); onSave(next);
    } catch (e) { setReport(null); setError(e.message); }
  };
  return <Modal title="Review a hand with Raven" eyebrow="HAND STUDY" wide onClose={onClose}>
    <p>Paste one hand using the format below. List 2–9 seats clockwise with their stacks before the blinds. Calls are additional chips; raises are totals for that betting round.</p>
    <p className="muted">Cards use s, h, d, c for spades, hearts, diamonds and clubs. The example is editable. Other poker-room exports need converting to this format first.</p>
    <div className="import-controls"><button className="secondary-button" onClick={() => { setText(EXAMPLE_HAND); setReport(null); setError(""); }}>Use example</button>
      {saved.length > 0 && <select aria-label="Saved hand studies" value={report?.id || ""} onChange={(e) => { setReport(saved.find((r) => r.id === e.target.value) || null); setError(""); }}>
        <option value="">Saved hand studies</option>{saved.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
      </select>}
    </div>
    <label className="hand-import-label" htmlFor="hand-history">Hand history</label>
    <textarea id="hand-history" className="hand-import-input" rows={13} maxLength={50000} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE_HAND} />
    <button className="primary-button" disabled={!text.trim()} onClick={analyse}>Analyse hand</button>
    {error && <p className="error-message" role="alert">{error}</p>}
    {report && <section className="import-report" aria-label="Imported hand review"><h3>{report.title}</h3>
      <p>{report.note}</p>{!report.complete && <p className="muted">This history stops before the hand ends. Only the decisions supplied are reviewed.</p>}
      <div className="review-hole">{report.hole.map((c) => <Card key={c} card={c} small />)}</div>
      {report.decisions.length ? report.decisions.map((d, i) => <DecisionReview key={i} decision={d} />) : <p>No voluntary learner decision was present.</p>}
      <details><summary>Validated action history</summary>{report.log.map((line, i) => <p key={i}>{line}</p>)}</details>
    </section>}
  </Modal>;
}
