import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Flag,
  Home,
  Lightbulb,
  Maximize2,
  MessageCircle,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  Send,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  createTable,
  BOT_PROFILES,
  startHand,
  act,
  legalActions,
  chooseBotAction,
  rebuy,
  evaluate,
  cardLabel,
  observeSeat,
} from "./poker/engine.js";
import { recordResponses } from "./poker/reads.js";
import { reviewDecision } from "./decision-review.js";
import { DecisionReview, TermNotes } from "./components/DecisionReview.jsx";
import { ImportHandModal } from "./components/ImportHandModal.jsx";
import {
  OPPONENTS,
  LESSONS,
  GLOSSARY,
  SOURCES,
  PRO_STUDIES,
  FAMOUS_HANDS,
} from "./data/learning.js";
import {
  money,
  signedMoney,
  startingHand,
  positionLabel,
  getAdvice,
  answerLocally,
  callMath,
  decisionMaths,
  handReview,
  rangeThresholds,
} from "./coach.js";
import {
  RavenMark,
  Card,
  Seat,
  ShowdownHands,
  TableStats,
  Chip,
  Modal,
  ProfitChart,
  SourceLink,
} from "./components/TableParts.jsx";

import { RavenSprite } from "./components/RavenSprite.jsx";
import { GtoPanel } from "./components/GtoPanel.jsx";
import { DEFAULT_PREFS, restorePreferences } from "./preferences.js";

import { PlayerSprite } from "./components/PlayerSprite.jsx";
import { TableMoney, useChipPresentation } from "./components/TableMoney.jsx";
import { difficultyFor } from "./poker/difficulty.js";
import { DEFAULT_PROFILES } from "./data/table-pets.js";

const STORAGE_KEY = "raven-table-v2";
const DEFAULT_CONFIG = {
  players: 5,
  smallBlind: 50,
  bigBlind: 100,
  buyIn: 10000,
  profiles: DEFAULT_PROFILES,
};
const makeSession = (buyIn) => ({
  id: crypto.randomUUID(),
  startedAt: new Date().toISOString(),
  buyIns: buyIn,
  decisions: [],
});
function boot() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (
      saved?.version === 2 &&
      saved.table?.players?.length >= 2 &&
      saved.session?.id
    ) {
      // Keep active stacks, cards and hand order; only migrate display identities.
      const renamed = [];
      for (const p of saved.table.players) {
        const old = p.name, base = p.id === 0 ? "You" : BOT_PROFILES[p.profile]?.name || p.name;
        const duplicate = saved.table.players.slice(0, p.id).filter(q => q.profile === p.profile).length;
        p.name = base + (duplicate ? ` ${duplicate + 1}` : "");
        if (old !== p.name && saved.stats?.[old] && !saved.stats[p.name]) saved.stats[p.name] = saved.stats[old];
        if (old !== p.name) renamed.push([old,p.name]);
      }
      const renameText = text => renamed.reduce((value,[old,name]) => value.replaceAll(old,name),text);
      for (const entry of saved.table.log || []) if (entry.text) entry.text = renameText(entry.text);
      if (saved.table.result) {
        saved.table.result.summary = renameText(saved.table.result.summary);
        for (const p of saved.table.result.players) p.name = saved.table.players[p.id].name;
      }
      saved.table.config.difficulty ??= 3;
      saved.table.chipEvents = [];
      return saved;
    }
  } catch {}
  return {
    version: 2,
    table: createTable(DEFAULT_CONFIG),
    session: makeSession(DEFAULT_CONFIG.buyIn),
    history: [],
    closedSessions: [],
    preferences: DEFAULT_PREFS,
    stats: {},
    notes: {},
  };
}
const INITIAL = boot();
const PROF = (id) => OPPONENTS.find((x) => x.id === id) || OPPONENTS[0];
function downloadFile(filename, content, type = "application/json") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function sound(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 1, 2].slice(0, type === "deal" ? 3 : 1).forEach((_, i) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = type === "deal" ? 700 - i * 130 : 430;
      g.gain.setValueAtTime(0, ctx.currentTime + i * 0.09);
      g.gain.linearRampToValueAtTime(0.045, ctx.currentTime + i * 0.09 + 0.01);
      g.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + i * 0.09 + 0.07,
      );
      o.connect(g);
      g.connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.09);
      o.stop(ctx.currentTime + i * 0.09 + 0.09);
    });
    setTimeout(() => ctx.close(), 600);
  } catch {}
}

export default function App() {
  const [table, setTable] = useState(INITIAL.table),
    [session, setSession] = useState(INITIAL.session),
    [history, setHistory] = useState(INITIAL.history || []),
    [archivedHistory, setArchivedHistory] = useState(INITIAL.archivedHistory || []),
    [closedSessions, setClosedSessions] = useState(
      INITIAL.closedSessions || [],
    );
  const [prefs, setPrefs] = useState(restorePreferences(INITIAL.preferences)),
    [stats, setStats] = useState(INITIAL.stats || {}),
    [notes, setNotes] = useState(INITIAL.notes || {});
  const [handStudies, setHandStudies] = useState(INITIAL.handStudies || []);
  const [screen, setScreen] = useState("table"),
    [modal, setModal] = useState(null),
    [paused, setPaused] = useState(false),
    [dealing, setDealing] = useState(false),
    [error, setError] = useState(""),
    [storageError, setStorageError] = useState(false);
  const [raiseAmount, setRaiseAmount] = useState("3"),
    [equity, setEquity] = useState(null),
    [chat, setChat] = useState([
      {
        role: "raven",
        text: "Ask me about your hand, a betting decision, or the maths behind it.",
      },
    ]);
  const [question, setQuestion] = useState(""),
    [coachTab, setCoachTab] = useState("coach"),
    [autoAction, setAutoAction] = useState(null),
    [selectedHistory, setSelectedHistory] = useState(null),
    [tourStep, setTourStep] = useState(0);
  const tableRef = useRef(table),
    workerRef = useRef(null),
    chatEnd = useRef(null),
    lastSavedResult = useRef(null);
  tableRef.current = table;
  const chipPresentation = useChipPresentation(table, prefs.reducedMotion);
  const hero = table.players[0],
    live = table.street !== "idle" && !table.result,
    heroTurn =
      table.actor === 0 && !dealing && !chipPresentation.busy && !paused && screen === "table" && !modal;
  const legal = legalActions(table),
    coachOpts = { style: prefs.style, stats },
    advice = getAdvice(table, equity, coachOpts),
    maths = decisionMaths(table, equity, advice, coachOpts),
    review = handReview(table, session.decisions),
    thresholds = rangeThresholds(table).join(),
    hand = startingHand(hero.hole),
    sessionHands = history.filter((h) => h.sessionId === session.id);
  const profit =
    hero.stack + (table.result ? 0 : hero.totalBet) - session.buyIns;
  const completedHandCount = Math.max(0, table.handNumber - (live ? 1 : 0));
  const lifetimeProfit =
    closedSessions.reduce((sum, s) => sum + s.profit, 0) + profit;
  const currentReview = selectedHistory || sessionHands.at(-1);
  const latestAction = table.log.findLast((entry) =>
    ["blind", "fold", "check", "call", "raise"].includes(entry.type),
  );
  const heroBlind = table.log.find((entry) => entry.type === "blind" && entry.id === 0);
  const nextButton = (table.button + 1) % table.players.length;
  const nextSmallBlind = table.players.length === 2 ? nextButton : (nextButton + 1) % table.players.length;
  const nextBigBlind = (nextSmallBlind + 1) % table.players.length;
  const nextPosition = positionLabel({ ...table, street: "preflop", button: nextButton, smallBlindSeat: nextSmallBlind, bigBlindSeat: nextBigBlind });

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 2,
          table,
          session,
          history,
          archivedHistory,
          closedSessions,
          preferences: prefs,
          stats,
          notes,
          handStudies,
        }),
      );
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [table, session, history, archivedHistory, closedSessions, prefs, stats, notes, handStudies]);
  // HUD statistics per player name, counted once per completed hand.
  useEffect(() => {
    if (!table.result) return;
    const id = `${session.id}:${table.handNumber}`;
    setStats((prev) => {
      if (prev.__last === id) return prev;
      const next = { ...prev, __last: id };
      for (const p of table.players) {
        const mine = (table.actions || []).filter((a) => a.id === p.id);
        const pre = mine.filter((a) => a.street === "preflop");
        const st = { hands: 0, vpip: 0, pfr: 0, aggr: 0, calls: 0, ...(prev[p.name] || {}) };
        st.hands += 1;
        if (pre.some((a) => a.type === "call" || a.type === "raise")) st.vpip += 1;
        if (pre.some((a) => a.type === "raise")) st.pfr += 1;
        st.aggr += mine.filter((a) => a.street !== "preflop" && a.type === "raise").length;
        st.calls += mine.filter((a) => a.street !== "preflop" && a.type === "call").length;
        st.responses = recordResponses(st.responses, table.actions, p.id);
        next[p.name] = st;
      }
      return next;
    });
  }, [table.result, table.handNumber, session.id]);
  // Pre-selected action (Check/Fold, Check, Call any) fires when the turn arrives.
  useEffect(() => setAutoAction(null), [table.street, table.handNumber]);
  useEffect(() => {
    if (!heroTurn || !autoAction) return;
    const l = legalActions(table);
    let type = null;
    if (autoAction === "checkfold") type = l.check ? "check" : "fold";
    else if (autoAction === "check") type = l.check ? "check" : null;
    else if (autoAction === "callany") type = l.call ? "call" : l.check ? "check" : null;
    setAutoAction(null);
    if (!type) return;
    const t = setTimeout(() => move(type), 250);
    return () => clearTimeout(t);
  }, [heroTurn, autoAction]);
  // Keyboard: D deal · F fold · C check/call · R raise.
  useEffect(() => {
    const onKey = (e) => {
      if (modal || screen !== "table" || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = document.activeElement?.tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      const k = e.key.toLowerCase();
      if (k === "d" && !live && !dealing) return deal();
      if (!heroTurn) return;
      if (k === "f" && legal.fold) move("fold");
      else if (k === "c" && legal.check) move("check");
      else if (k === "c" && legal.call) move("call");
      else if (k === "r" && legal.raise) move("raise");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => {
    document.documentElement.classList.toggle(
      "reduce-motion",
      prefs.reducedMotion,
    );
  }, [prefs.reducedMotion]);
  useEffect(() => {
    if (!table.result) return;
    const id = `${session.id}:${table.handNumber}`;
    if (lastSavedResult.current === id || history.some((h) => h.id === id) || archivedHistory.some((h) => h.id === id))
      return;
    lastSavedResult.current = id;
    const entry = {
      id,
      sessionId: session.id,
      number: table.handNumber,
      at: new Date().toISOString(),
      net: table.result.players?.find((p) => p.id === 0)?.delta ?? 0,
      sessionProfit: profit,
      stack: hero.stack,
      pot: table.result.totalPot,
      board: [...table.board],
      hole: [...hero.hole],
      summary: table.result.summary,
      result: table.result,
      log: table.log,
      decisions: session.decisions.filter(
        (d) => d.handNumber === table.handNumber,
      ),
      players: table.players.map((p) => ({
        id: p.id,
        name: p.name,
        folded: p.folded,
        hole:
          p.id === 0 ||
          table.result.players?.find((r) => r.id === p.id)?.revealed
            ? p.hole
            : [],
      })),
    };
    setHistory((prev) => [...prev, entry].slice(-2000));
  }, [table.result, table.handNumber, session, history, archivedHistory, profit]);
  useEffect(() => {
    if (
      !live ||
      chipPresentation.busy ||
      table.actor === null ||
      table.actor === 0 ||
      paused ||
      dealing ||
      modal ||
      screen !== "table"
    )
      return;
    const timer = setTimeout(() => {
      try {
        if (tableRef.current !== table) return;
        const next = act(table, chooseBotAction(table, { difficulty: prefs.difficulty }));
        setTable(next);
      } catch (e) {
        setError(e.message);
        setPaused(true);
      }
    }, prefs.speed);
    return () => clearTimeout(timer);
  }, [table, paused, dealing, modal, screen, prefs.speed, prefs.difficulty, chipPresentation.busy]);
  useEffect(() => {
    if (
      !table.result ||
      !prefs.autoDeal ||
      paused ||
      modal ||
      screen !== "table" ||
      hero.stack <= 0
    )
      return;
    const timer = setTimeout(() => deal(), Math.max(6000, prefs.speed * 2));
    return () => clearTimeout(timer);
  }, [table.result, prefs.autoDeal, paused, modal, screen, hero.stack, prefs.speed]);
  useEffect(() => {
    if (table.actor === 0) {
      const l = legalActions(table);
      setRaiseAmount(
        (
          Math.min(
            l.maxRaiseTo,
            Math.max(
              l.minRaiseTo,
              table.currentBet
                ? table.currentBet * 3
                : table.config.bigBlind * 3,
            ),
          ) / 100
        ).toFixed(2),
      );
    }
  }, [table.actor, table.street, table.currentBet, table.handNumber]);
  useEffect(() => {
    setEquity(null);
    if (
      typeof Worker === "undefined" ||
      hero.hole?.length !== 2 ||
      hero.folded ||
      table.street === "idle" ||
      table.result
    )
      return;
    const opponents = table.players.filter(
      (p) => p.id !== 0 && !p.folded,
    ).length;
    if (!opponents) return;
    const worker = new Worker(new URL("./equity-worker.js", import.meta.url), {
      type: "module",
    });
    workerRef.current = worker;
    const key = `${table.handNumber}:${hero.hole.join()}:${table.board.join()}:${table.actions.length}:${thresholds}`;
    let current = true;
    worker.onmessage = ({ data }) => {
      if (current && data.key === key) setEquity(data.value);
    };
    worker.postMessage({
      key,
      hole: hero.hole,
      board: table.board,
      opponents,
      thresholds: thresholds.split(",").map(Number),
      observation: observeSeat(table, 0),
      samples: 800,
    });
    return () => { current = false; worker.terminate(); };
  }, [table.handNumber, hero.hole.join(), table.board.join(), table.actions.length, hero.folded, thresholds, !!table.result]);
  useEffect(() => {
    const panel = chatEnd.current?.parentElement;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [chat.length]);

  function betPresets() {
    const bb = table.config.bigBlind,
      base = hero.streetBet + legal.callAmount,
      potAfterCall = table.pot + legal.callAmount,
      min = Math.min(legal.minRaiseTo, legal.maxRaiseTo);
    const raised = table.currentBet > bb;
    const list =
      table.street === "preflop"
        ? [
            { label: "Min", amount: min },
            { label: raised ? "3×" : "2.5 BB", amount: raised ? table.currentBet * 3 : Math.round(bb * 2.5) },
            { label: raised ? "4×" : "3 BB", amount: raised ? table.currentBet * 4 : bb * 3 },
          ]
        : [
            { label: "Min", amount: min },
            { label: "⅓ pot", amount: base + Math.round(potAfterCall / 3) },
            { label: "½ pot", amount: base + Math.round(potAfterCall / 2) },
            { label: "¾ pot", amount: base + Math.round((potAfterCall * 3) / 4) },
            { label: "Pot", amount: base + potAfterCall },
          ];
    return [...list, { label: "All-in", amount: legal.maxRaiseTo }];
  }
  function deal() {
    const current = tableRef.current;
    if ((current.street !== "idle" && !current.result) || dealing || chipPresentation.busy) return;
    try {
      setError("");
      setPaused(false);
      const buyIn = current.players[0].stack <= 0 ? current.config.buyIn : 0;
      const next = startHand(buyIn ? rebuy(current, 0, buyIn) : current);
      // Commit funding and the deal together, once, even on a rapid double click.
      tableRef.current = next;
      if (buyIn) setSession((s) => ({ ...s, buyIns: s.buyIns + buyIn }));
      setDealing(true);
      setTable(next);
      if (prefs.sound) sound("deal");
      setTimeout(() => setDealing(false), prefs.reducedMotion ? 100 : 1250);
    } catch (e) {
      setDealing(false);
      setError(e.message);
    }
  }
  function move(type) {
    if (!heroTurn) return;
    try {
      const amount = Math.round(Number(raiseAmount) * 100);
      if (
        type === "raise" &&
        (!Number.isFinite(amount) ||
          amount < Math.min(legal.minRaiseTo, legal.maxRaiseTo) ||
          amount > legal.maxRaiseTo)
      ) {
        setError(
          `Choose a total between ${money(Math.min(legal.minRaiseTo, legal.maxRaiseTo))} and ${money(legal.maxRaiseTo)}.`,
        );
        return;
      }
      const decision = {
        handNumber: table.handNumber,
        street: table.street,
        type,
        amount:
          type === "raise" ? amount : type === "call" ? legal.callAmount : 0,
        board: [...table.board],
        pot: table.pot,
        toCall: legal.callAmount,
        guide: advice.action,
        explanation: advice.text,
        review: reviewDecision(table, { type, ...(type === "raise" ? { amount } : {}) }, { ...coachOpts, equity }),
      };
      const next = act(table, {
        type,
        ...(type === "raise" ? { amount } : {}),
      });
      setSession((s) => ({
        ...s,
        decisions: [...s.decisions, decision].slice(-1000),
      }));
      setTable(next);
      setError("");
      if (prefs.sound) sound("chip");
    } catch (e) {
      setError(e.message);
    }
  }
  function ask(value) {
    const q = (value || question).trim();
    if (!q) return;
    setChat((c) =>
      [
        ...c,
        { role: "you", text: q },
        {
          role: "raven",
          text: answerLocally(q, table, equity, LESSONS, GLOSSARY, { ...coachOpts, decisions: session.decisions }),
        },
      ].slice(-40),
    );
    setQuestion("");
    setCoachTab("coach");
  }
  function newSession(config) {
    if (live) return;
    try {
      const next = createTable({
        ...config,
        profiles: Array.from(
          { length: config.players - 1 },
          (_, i) => config.profiles?.[i] || OPPONENTS[i]?.id || "owl",
        ),
      });
      setClosedSessions((c) => [
        ...c,
        {
          id: session.id,
          startedAt: session.startedAt,
          endedAt: new Date().toISOString(),
          profit,
          buyIns: session.buyIns,
          hands: completedHandCount,
        },
      ]);
      setTable(next);
      setSession(makeSession(config.buyIn));
      setPaused(false);
      setModal(null);
      setError("");
      setDealing(false);
    } catch (e) {
      setError(e.message);
    }
  }
  function addBuyIn() {
    try {
      const next = rebuy(tableRef.current, 0, table.config.buyIn);
      setTable(next);
      setSession((s) => ({ ...s, buyIns: s.buyIns + table.config.buyIn }));
      setModal(null);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  function clearHandHistory() {
    setArchivedHistory((previous) => [...previous, ...history]);
    setHistory([]);
    setSelectedHistory(null);
  }
  function restoreHandHistory() {
    setHistory([...archivedHistory, ...history].sort((a, b) => a.at.localeCompare(b.at)));
    setArchivedHistory([]);
  }
  function exportHistory() {
    downloadFile(
      "raven-table-hand-history.json",
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          game: "No-limit Texas Hold’em · practice money",
          closedSessions,
          session: { ...session, profit, hands: completedHandCount },
          hands: history,
        },
        null,
        2,
      ),
    );
  }
  function exportCSV() {
    const quote = (x) => '"' + String(x).replaceAll('"', '""') + '"';
    downloadFile(
      "raven-table-results.csv",
      [
        "Date,Session,Hand,Net GBP,Session profit GBP,Stack GBP,Summary",
        ...history.map((h) =>
          [
            h.at,
            h.sessionId,
            h.number,
            (h.net / 100).toFixed(2),
            (h.sessionProfit / 100).toFixed(2),
            (h.stack / 100).toFixed(2),
            h.summary,
          ]
            .map(quote)
            .join(","),
        ),
      ].join("\n"),
      "text/csv",
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          className="brand"
          onClick={() => {
            setScreen("home");
            setPaused(true);
          }}
          aria-label="Raven Table home"
        >
          <span className="brand-icon">
            <RavenSprite
              size={38}
              motion={prefs.reducedMotion ? "reduced" : "full"}
            />
          </span>
          <span>
            raven<span className="brand-thin">table</span>
            <small>TEXAS HOLD’EM</small>
          </span>
        </button>
        <nav className="main-nav" aria-label="Main navigation">
          <button
            className={screen === "table" && coachTab !== "gto" ? "selected" : ""}
            onClick={() => {
              setScreen("table");
              setCoachTab("coach");
              setPaused(false);
            }}
          >
            <span className="nav-dot" />
            Play
          </button>
          <button
            className={screen === "table" && coachTab === "gto" ? "selected" : ""}
            onClick={() => {
              setScreen("table");
              setCoachTab("gto");
            }}
          >
            <Target size={15} />
            GTO
          </button>
          <button onClick={() => setModal("tracker")}>
            <TrendingUp size={15} />
            Results
          </button>
        </nav>
        <div className="header-right">
          <button
            className="icon-button"
            aria-label="Open table settings"
            onClick={() => setModal("settings")}
          >
            <Settings2 size={19} />
          </button>
        </div>
      </header>

      {screen === "home" ? (
        <main className="home-screen">
          <div className="home-copy">
            <span className="eyebrow">NO-LIMIT TEXAS HOLD’EM</span>
            <h1>
              Practise poker.
              <br />
              <em>Understand each decision.</em>
            </h1>
            <p>
              Play against eight creature opponents. Learn the rules, probabilities
              and betting decisions with explanations from Raven.
            </p>
            <div className="home-actions">
              <button
                className="primary-button"
                onClick={() => {
                  setScreen("table");
                  setPaused(false);
                }}
              >
                {table.handNumber ? "Resume game" : "Play"}
                <ArrowRight size={18} />
              </button>
              <button
                className="secondary-button"
                onClick={() => {
                  setScreen("table");
                  setCoachTab("gto");
                }}
              >
                How GTO works
                <Target size={17} />
              </button>
            </div>
            <div className="home-facts">
              <span>
                <ShieldCheck size={17} />
                Fair, independent dealing
              </span>
              <span>
                <Users size={17} />
                2–9 players
              </span>
              <span>
                <Lightbulb size={17} />
                Learn as you play
              </span>
            </div>
          </div>
          <div className="home-art">
            <div className="home-table">
              <RavenSprite
                size={160}
                state="waving"
                motion={prefs.reducedMotion ? "reduced" : "full"}
              />

              <div className="home-card-pair">
                <Card card="As" />
                <Card card="Kh" />
              </div>
              <div className="home-chips">
                <Chip />
                <Chip color="green" />
                <Chip />
              </div>
            </div>
          </div>
        </main>
      ) : (
        <>
          <div className="workspace">
            <main className="play-column">
              <section className="table-controls" aria-label="Game controls">
                <div className="control-cluster">
                  <button
                    title="Return home and pause"
                    className="icon-button home-control"
                    onClick={() => {
                      setScreen("home");
                      setPaused(true);
                    }}
                  >
                    <Home size={17} />
                  </button>
                  <span className="control-divider" />
                  <button
                    className="control-item"
                    onClick={() => setModal("settings")}
                  >
                    <span>GAME</span>
                    <strong>
                      No-limit Hold’em
                      <ChevronDown size={12} />
                    </strong>
                  </button>
                  <button
                    className="control-item"
                    onClick={() => setModal("settings")}
                  >
                    <span>BLINDS</span>
                    <strong>
                      {money(table.config.smallBlind)} /{" "}
                      {money(table.config.bigBlind)}
                      <ChevronDown size={12} />
                    </strong>
                  </button>
                  <button
                    className="control-item"
                    onClick={() => setModal("settings")}
                  >
                    <span>BUY-IN</span>
                    <strong>
                      {money(table.config.buyIn)}
                      <ChevronDown size={12} />
                    </strong>
                  </button>
                  <button
                    className="control-item player-control"
                    onClick={() => setModal("settings")}
                  >
                    <span>PLAYERS</span>
                    <strong>
                      <Users size={13} />
                      {table.players.length} / 5<ChevronDown size={12} />
                    </strong>
                  </button>
                </div>
                <div className="control-end">
                  <button
                    className={`icon-button ${paused ? "is-on" : ""}`}
                    title={paused ? "Resume play" : "Pause play"}
                    aria-label={paused ? "Resume play" : "Pause play"}
                    onClick={() => setPaused((p) => !p)}
                  >
                    {paused ? <Play size={16} /> : <Pause size={16} />}
                  </button>
                  <button
                    className="icon-button"
                    title="Restart / new session"
                    aria-label="Restart or create a new session"
                    onClick={() => setModal("restart")}
                  >
                    <RotateCcw size={16} />
                  </button>
                  <button
                    className="icon-button"
                    title="Table options"
                    aria-label="Table options"
                    onClick={() => setModal("settings")}
                  >
                    <SlidersHorizontal size={16} />
                  </button>
                </div>
              </section>

              <section
                className={`table-stage seats-${table.players.length} ${dealing ? "is-dealing" : ""} ${table.street === "idle" ? "idle-table" : ""}`}
                aria-label="Poker table"
              >
                <div className="stage-heading">
                  <span>
                    <span className={`live-dot ${paused ? "is-paused" : ""}`} />
                    {paused
                      ? "TABLE PAUSED"
                      : live
                        ? "IN PLAY"
                        : "PRACTICE TABLE"}
                  </span>
                  <DifficultyControl compact id="difficulty" level={prefs.difficulty} onChange={level => setPrefs(p => ({ ...p, difficulty: level }))} />
                  <button onClick={() => setModal("opponents")}>
                    Opponents
                    <Users size={13} />
                  </button>
                </div>
                <div className="table-rail">
                  <div className="table-felt">
                    <div className="felt-line" />
                    <div className="felt-brand">
                      <RavenMark size={24} />
                      <span>RAVEN TABLE</span>
                    </div>
                  </div>
                </div>
                <div className="table-centre">
                  {table.street === "idle" ? (
                    <div className="empty-table">
                      <span className="eyebrow">
                        {table.players.length} PLAYERS ·{" "}
                        {money(table.config.smallBlind)} /{" "}
                        {money(table.config.bigBlind)}
                      </span>
                      <h2>Texas Hold’em</h2>
                      <button className="deal-button" onClick={deal} disabled={dealing || chipPresentation.busy}>
                        {hero.stack <= 0 ? `Buy in ${money(table.config.buyIn)} & deal` : "Deal hand"}
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="community-cards">
                        {Array.from({ length: 5 }, (_, i) => (
                          <Card
                            key={`${table.handNumber}-${i}-${table.board[i] || "empty"}`}
                            card={table.board[i]}
                            ghost={!table.board[i]}
                            index={i}
                          />
                        ))}
                      </div>
                      <div className="street-label">
                        <span />
                        {dealing
                          ? "Shuffling & dealing"
                          : table.result
                            ? "Hand complete"
                            : `${table.street} · ${table.board.length === 0 ? "Your two private cards" : table.board.length === 3 ? "Three shared cards" : table.board.length === 4 ? "The fourth shared card" : "The final shared card"}`}
                        <span />
                      </div>
                    </>
                  )}
                </div>
                <TableMoney table={table} presentation={chipPresentation} />
                {table.players.map((p, i) => (
                  <Seat
                    key={p.id}
                    player={p}
                    seat={i}
                    state={table}
                    profile={i ? PROF(p.profile) : null}
                    reveal={!!table.result && !table.result.uncontested}
                    dealing={dealing}
                    paused={paused || !!modal || screen !== "table"}
                    showBB={prefs.showBB}
                    reducedMotion={prefs.reducedMotion}
                    displayStack={chipPresentation.chips.stacks[i]}
                  />
                ))}
                {dealing && (
                  <div className="shuffle-deck" aria-label="Shuffling the deck">
                    <div />
                    <div />
                    <div />
                    <RavenMark size={27} />
                  </div>
                )}
                <div className="table-bottom-label">
                  <span>
                    <ShieldCheck size={12} />
                    52-card deck · Fair shuffle
                  </span>
                  <div>
                    <button
                      onClick={() => setPrefs((p) => ({ ...p, showBB: !p.showBB }))}
                      aria-pressed={prefs.showBB}
                      title="Show stacks in pounds or big blinds"
                    >
                      {prefs.showBB ? "Show £" : "Show BB"}
                    </button>
                    <button onClick={() => setModal("ranks")}>
                      Hand rankings
                      <ArrowUpRight size={12} />
                    </button>
                  </div>
                </div>
              </section>

              <ShowdownHands table={table} />

              <section className="action-panel" aria-label="Your poker actions">
                <div className="action-heading">
                  <div>
                    <span
                      className={`turn-indicator ${heroTurn ? "your-turn" : ""}`}
                    />
                    <strong>
                      {dealing
                        ? "Dealing your cards…"
                        : paused
                          ? "Paused"
                          : table.result
                            ? "Hand complete"
                            : table.street === "idle"
                              ? "Ready to deal"
                              : heroTurn
                                ? "Your turn"
                                : hero.folded
                                  ? "You folded."
                                  : hero.allIn
                                    ? "You’re all-in."
                                    : `${table.players[table.actor]?.name || "The table"} is thinking…`}
                    </strong>
                  </div>
                  <span>
                    Hand #{String(table.handNumber || 1).padStart(3, "0")}
                  </span>
                </div>
                {table.street !== "idle" && (
                  <div className="hand-context">
                    <div className="position-summary">
                      <span>Your position: <strong>{positionLabel(table)}</strong>
                        {heroBlind && <span> · {money(heroBlind.amount)} posted automatically</span>}
                      </span>
                      <span>Next hand: <strong>{nextPosition}</strong></span>
                    </div>
                    <div className="latest-action" role="status" aria-live="polite" aria-atomic="true">
                      <span>Latest action <i>{latestAction?.street}</i></span>
                      <strong>{latestAction?.text || "Waiting for the first action."}</strong>
                    </div>
                  </div>
                )}
                {table.result || table.street === "idle" ? (
                  <div className="next-hand-actions">
                    <div>
                      <span className="eyebrow">
                        {table.result ? "RESULT" : "NEW HAND"}
                      </span>
                      {table.result && (
                        <strong className="settled-summary">
                          {table.result.summary}
                        </strong>
                      )}
                      <p>
                        {table.result
                          ? `Your hand result: ${signedMoney(table.result.players.find((p) => p.id === 0)?.delta || 0)}`
                          : hero.stack <= 0
                            ? `Buy in ${money(table.config.buyIn)} and deal your first hand.`
                            : "Choose Deal hand to start."}
                      </p>
                    </div>
                    <div>
                      {table.result && (
                        <button
                          className="secondary-button"
                          onClick={() => {
                            setSelectedHistory(null);
                            setModal("review");
                          }}
                        >
                          Review hand
                          <BookOpen size={15} />
                        </button>
                      )}
                      <button
                        className="primary-button"
                        onClick={deal}
                        disabled={dealing || chipPresentation.busy}
                      >
                        {hero.stack <= 0
                          ? `${session.buyIns ? "Rebuy" : "Buy in"} ${money(table.config.buyIn)} & deal`
                          : table.result
                            ? "Deal next hand"
                            : "Deal hand"}
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="bet-sizing">
                      <label htmlFor="raise-input">
                        {table.currentBet ? "Raise to" : "Bet amount"}
                        <span>Total this betting round</span>
                      </label>
                      <div className="amount-input">
                        <span>£</span>
                        <input
                          id="raise-input"
                          type="number"
                          step="0.01"
                          min={
                            Math.min(
                              legal.minRaiseTo || 0,
                              legal.maxRaiseTo || 0,
                            ) / 100
                          }
                          max={(legal.maxRaiseTo || 0) / 100}
                          value={raiseAmount}
                          onChange={(e) => setRaiseAmount(e.target.value)}
                          disabled={!heroTurn || !legal.raise}
                        />
                      </div>
                      <input
                        className="bet-slider"
                        type="range"
                        aria-label="Raise amount"
                        min={Math.min(legal.minRaiseTo || 0, legal.maxRaiseTo || 0)}
                        max={legal.maxRaiseTo || 0}
                        step={table.config.smallBlind}
                        value={Math.min(legal.maxRaiseTo || 0, Math.max(0, Math.round(Number(raiseAmount) * 100) || 0))}
                        onChange={(e) => setRaiseAmount((Number(e.target.value) / 100).toFixed(2))}
                        disabled={!heroTurn || !legal.raise}
                      />
                      <div className="bet-presets">
                        {betPresets().map((p) => (
                          <button
                            key={p.label}
                            disabled={!heroTurn || !legal.raise}
                            onClick={() =>
                              setRaiseAmount(
                                (
                                  Math.min(
                                    legal.maxRaiseTo,
                                    Math.max(
                                      Math.min(
                                        legal.minRaiseTo,
                                        legal.maxRaiseTo,
                                      ),
                                      p.amount,
                                    ),
                                  ) / 100
                                ).toFixed(2),
                              )
                            }
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="action-buttons">
                      <button
                        className="fold-action"
                        disabled={!heroTurn || !legal.fold}
                        onClick={() => move("fold")}
                      >
                        <Flag size={17} />
                        <span>
                          Fold<small>Give up this hand</small>
                        </span>
                        <kbd>F</kbd>
                      </button>
                      <button
                        disabled={!heroTurn || !legal.check}
                        onClick={() => move("check")}
                      >
                        <CheckCheck size={19} />
                        <span>
                          Check
                          <small>
                            {legal.check
                              ? "Stay in for free"
                              : "A bet needs matching"}
                          </small>
                        </span>
                        <kbd>C</kbd>
                      </button>
                      <button
                        disabled={!heroTurn || !legal.call}
                        onClick={() => move("call")}
                      >
                        <ArrowDown size={18} />
                        <span>
                          Call {legal.call ? money(legal.callAmount) : ""}
                          <small>
                            {legal.callAmount >= hero.stack && legal.call
                              ? "All-in call"
                              : "Match the current bet"}
                          </small>
                        </span>
                        <kbd>C</kbd>
                      </button>
                      <button
                        className="raise-action"
                        disabled={!heroTurn || !legal.raise}
                        onClick={() => move("raise")}
                      >
                        <TrendingUp size={18} />
                        <span>
                          {table.currentBet ? "Raise to" : "Bet"}{" "}
                          {Number.isFinite(Number(raiseAmount))
                            ? money(Math.round(Number(raiseAmount) * 100))
                            : ""}
                          <small>
                            {Math.round(Number(raiseAmount) * 100) ===
                            legal.maxRaiseTo
                              ? "All-in"
                              : "Set the total bet"}
                          </small>
                        </span>
                        <kbd>R</kbd>
                      </button>
                    </div>
                  </>
                )}
                {live && !heroTurn && !hero.folded && !hero.allIn && !dealing && (
                  <div className="auto-actions" aria-label="Pre-select your next action">
                    <span>Next action</span>
                    {[
                      ["checkfold", "Check / Fold"],
                      ["check", "Check"],
                      ["callany", "Call any"],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        className={autoAction === id ? "active" : ""}
                        aria-pressed={autoAction === id}
                        onClick={() => setAutoAction((a) => (a === id ? null : id))}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {error && (
                  <p role="alert" className="error-text">
                    {error}
                    <button
                      onClick={() => setError("")}
                      aria-label="Dismiss error"
                    >
                      <X size={14} />
                    </button>
                  </p>
                )}
              </section>

              {prefs.hud && <TableStats players={table.players} stats={stats} />}

              <section className="session-strip">
                <button
                  className="session-label"
                  onClick={() => setModal("tracker")}
                >
                  <span className="small-icon">
                    <TrendingUp size={18} />
                  </span>
                  <span>SESSION</span>
                </button>
                <div>
                  <span>Profit / loss</span>
                  <strong className={profit >= 0 ? "positive" : "negative"}>
                    {signedMoney(profit)}
                    <small>{live ? " · in play" : ""}</small>
                  </strong>
                </div>
                <div>
                  <span>Hands played</span>
                  <strong>{completedHandCount}</strong>
                </div>
                <div className="buyin-stat">
                  <span>Total buy-ins</span>
                  <strong>{money(session.buyIns)}</strong>
                </div>
                <button
                  className="icon-button"
                  aria-label="View full session tracker"
                  onClick={() => setModal("tracker")}
                >
                  <ArrowUpRight size={18} />
                </button>
              </section>
            </main>

            <aside className="raven-panel" aria-label="Raven poker coach">
              <div className="raven-header">
                <span className="raven-avatar">
                  <RavenSprite
                    size={78}
                    state={
                      paused
                        ? "idle"
                        : dealing
                          ? "waiting"
                          : table.result?.winners.some((w) => w.id === 0)
                            ? "jumping"
                            : heroTurn
                              ? "review"
                              : "idle"
                    }
                    motion={prefs.reducedMotion ? "reduced" : "full"}
                  />
                </span>
                <div>
                  <h2>Raven</h2>
                  <p>Poker coach</p>
                </div>
                <button
                  className="icon-button"
                  aria-label="About Raven and research"
                  onClick={() => setModal("research")}
                >
                  <MoreHorizontal size={19} />
                </button>
              </div>
              <div className="coach-tabs">
                <button
                  className={coachTab === "coach" ? "active" : ""}
                  onClick={() => setCoachTab("coach")}
                >
                  <Sparkles size={14} />
                  Tips
                </button>
                <button
                  className={coachTab === "gto" ? "active" : ""}
                  onClick={() => setCoachTab("gto")}
                >
                  <Target size={14} />
                  GTO
                </button>
                <button
                  className={coachTab === "log" ? "active" : ""}
                  onClick={() => setCoachTab("log")}
                >
                  <BookOpen size={14} />
                  History
                </button>
              </div>
              {coachTab === "log" ? (
                <div className="hand-log">
                  <button className="secondary-button" onClick={() => setModal("import-hand")}>Review a hand with Raven</button>
                  <div className="eyebrow">
                    HAND #{table.handNumber || 1} · ACTION LOG
                  </div>
                  {table.log?.length ? (
                    table.log.map((entry, i) => (
                      <div className="log-entry" key={i}>
                        <span>{String(i + 1).padStart(2, "0")}</span>
                        <p>{entry.text || String(entry)}</p>
                      </div>
                    ))
                  ) : (
                    <p className="muted">
                      Actions appear here once a hand starts.
                    </p>
                  )}
                  <button
                    className="secondary-button"
                    onClick={() => setModal("tracker")}
                  >
                    All saved hands
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              ) : coachTab === "gto" ? (
                <GtoPanel table={table} style={prefs.style} stats={stats} />
              ) : (
                <>
                  <div className="live-coaching">
                    <div className="insight-heading">
                      <span>
                        <Lightbulb size={14} />
                        {advice.topic}
                      </span>
                      <button
                        className={`tiny-toggle ${prefs.hints ? "on" : ""}`}
                        onClick={() =>
                          setPrefs((p) => ({ ...p, hints: !p.hints }))
                        }
                        aria-label={`${prefs.hints ? "Hide" : "Show"} tips`}
                        aria-pressed={prefs.hints}
                      >
                        <i />
                      </button>
                    </div>
                    {prefs.hints && !review && (
                      <div className="style-switch" role="group" aria-label="Raven’s style">
                        {[
                          ["solid", "Solid", "reference ranges"],
                          ["action", "Action", "one seat wider, more flops"],
                        ].map(([id, label, hint]) => (
                          <button
                            key={id}
                            type="button"
                            className={prefs.style === id ? "active" : ""}
                            aria-pressed={prefs.style === id}
                            onClick={() => setPrefs((p) => ({ ...p, style: id }))}
                          >
                            {label}
                            <small>{hint}</small>
                          </button>
                        ))}
                      </div>
                    )}
                    {!prefs.hints ? (
                      <p className="muted">
                        Tips are off. Turn them on for Raven’s read and the maths behind it.
                      </p>
                    ) : review ? (
                      <div className="hand-review">
                        <h3>
                          {review.net > 0
                            ? `You won ${money(review.net)}`
                            : review.net < 0
                              ? `You lost ${money(-review.net)}`
                              : "No change to your stack"}
                        </h3>
                        <p>{review.summary}</p>
                        {review.decisions.length ? (
                          <div>{session.decisions.filter((d) => d.handNumber === table.handNumber).map((d, i) => <DecisionReview key={i} decision={d} />)}</div>
                        ) : (
                          <p className="muted">No decision was needed from you this hand.</p>
                        )}
                        {review.shown.length > 0 && (
                          <p className="muted">Showdown · {review.shown.join(" · ")}</p>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className={`decision-card action-${advice.action || "none"}`}>
                          <h3>{advice.title}</h3>
                          <p>{advice.text}</p>
                        </div>
                        {maths && (
                          <div className="maths-block">
                            <div className="maths-head">
                              <span>The maths</span>
                            </div>
                            {maths.rows.map((r) => (
                              <div className="maths-row" key={r.label}>
                                <span className="maths-label">{r.label}</span>
                                <span className="maths-body">
                                  <strong>{r.value}</strong>
                                  {r.detail && <small>{r.detail}</small>}
                                  {r.bar && (
                                    <span className="equity-bar" aria-hidden="true">
                                      <i style={{ width: `${Math.round(r.bar.equity * 100)}%` }} />
                                      {r.bar.required !== null && (
                                        <b style={{ left: `${Math.round(r.bar.required * 100)}%` }} />
                                      )}
                                    </span>
                                  )}
                                </span>
                              </div>
                            ))}
                            <section className="final-verdict" aria-label="Final verdict">
                              <h4>Final verdict · {maths.verdictTitle}</h4>
                              <p className="verdict">{maths.verdict}</p>
                            </section>
                          </div>
                        )}
                        <TermNotes text={[advice.title, advice.text, ...(maths?.rows || []).map((r) => [r.label, r.value, r.detail].join(" ")), maths?.verdictTitle, maths?.verdict].filter(Boolean).join(" ")} />
                      </>
                    )}
                  </div>
                  <div className="chat-section">
                    <div className="chat-label">
                      <span>
                        <MessageCircle size={14} />
                        TALK TO RAVEN
                      </span>
                      <small>Offline guide</small>
                    </div>
                    <div
                      className="chat-messages"
                      role="log"
                      aria-label="Conversation with Raven"
                    >
                      {chat.map((m, i) => (
                        <div className={`chat-message ${m.role}`} key={i}>
                          {m.role === "raven" && <RavenMark size={18} />}
                          <div><p>{m.text}</p>{m.role === "raven" && <TermNotes text={m.text} />}</div>
                        </div>
                      ))}
                      <div ref={chatEnd} />
                    </div>
                    <div className="quick-questions">
                      {[
                        "What should I do?",
                        "Explain my hand",
                        "Pot odds?",
                      ].map((q) => (
                        <button key={q} onClick={() => ask(q)}>
                          {q}
                        </button>
                      ))}
                    </div>
                    <form
                      className="chat-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        ask();
                      }}
                    >
                      <input
                        aria-label="Ask Raven a poker question"
                        placeholder="Ask about cards, bets or position…"
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        maxLength={500}
                      />
                      <button
                        type="submit"
                        disabled={!question.trim()}
                        aria-label="Send question to Raven"
                      >
                        <Send size={17} />
                      </button>
                    </form>
                  </div>
                </>
              )}
            </aside>
          </div>
          <footer className="page-footer">
            <span>No-limit Hold’em · No rake</span>
            <div>
              <button onClick={() => setModal("research")}>
                Research & fair play
                <ArrowUpRight size={12} />
              </button>
              <span>·</span>
              <button
                onClick={() => setPrefs((p) => ({ ...p, sound: !p.sound }))}
              >
                {prefs.sound ? <Volume2 size={13} /> : <VolumeX size={13} />}
                Sound {prefs.sound ? "on" : "off"}
              </button>
              <span>·</span>
              <span>Saved on this device</span>
            </div>
          </footer>
        </>
      )}
      {storageError && (
        <div className="save-warning" role="alert">
          Browser storage is full or unavailable. Export your hand history to
          keep this session. <button onClick={exportHistory}>Export now</button>
        </div>
      )}

      {modal === "settings" && (
        <SettingsModal
          table={table}
          prefs={prefs}
          setPrefs={setPrefs}
          live={live}
          onApply={newSession}
          onClose={() => setModal(null)}
        />
      )}
      {modal === "restart" && (
        <Modal
          title="New session"
          eyebrow="NEW SESSION"
          onClose={() => setModal(null)}
        >
          <p>
            Start again with {money(table.config.buyIn)} and the same table
            settings. Your completed hands and session result stay in the
            tracker.
          </p>
          <div className="modal-stat">
            <span>Current session</span>
            <strong className={profit >= 0 ? "positive" : "negative"}>
              {signedMoney(profit)}
            </strong>
          </div>
          {live ? (
            <p className="notice">
              Finish the current hand before starting a new session so every
              chip is accounted for.
            </p>
          ) : (
            <button
              className="primary-button full"
              onClick={() => newSession(table.config)}
            >
              Start a new session
              <RotateCcw size={17} />
            </button>
          )}
          <button className="text-button" onClick={() => setModal(null)}>
            Return to the table
            <ArrowRight size={16} />
          </button>
        </Modal>
      )}
      {modal === "opponents" && (
        <Modal
          title="Opponent styles"
          eyebrow="YOUR TABLE"
          wide
          onClose={() => setModal(null)}
        >
          <p>
            Learn to adapt to the player in front of you. These are fictional,
            research-informed opponents with mixed strategies.
          </p>
          <div className="opponent-grid">
            {OPPONENTS.map((o) => (
              <article className="opponent-card" key={o.id}>
                <div className="opponent-title">
                  <PlayerSprite profile={o.id} paused={prefs.reducedMotion} />
                  <div>
                    <h3>{o.name}</h3>
                    <span>{o.style}</span>
                  </div>
                </div>
                <p>{o.description}</p>
                <div className="trait-list">
                  {o.traits.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <div className="opponent-lesson">
                  <Lightbulb size={16} />
                  <p>{o.lesson}</p>
                </div>
                <label className="opponent-note">
                  <span>Your notes on {o.name.split(" ")[0]}</span>
                  <textarea
                    rows={2}
                    placeholder="e.g. 3-bets light from the button, gives up on the river"
                    value={notes[o.id] || ""}
                    onChange={(e) =>
                      setNotes((n) => ({ ...n, [o.id]: e.target.value }))
                    }
                  />
                </label>
                <details>
                  <summary>Strategy influences & sources</summary>
                  <p>{o.inspiredBy}</p>
                  <p className="muted">{o.modelNote}</p>
                  {o.sources.map((s, i) => (
                    <SourceLink key={i} source={s} />
                  ))}
                </details>
              </article>
            ))}
          </div>
        </Modal>
      )}
      {modal === "ranks" && (
        <Modal
          title="Hand rankings"
          eyebrow="STRONGEST TO WEAKEST"
          wide
          onClose={() => setModal(null)}
        >
          <HandRankings />
        </Modal>
      )}
      {modal === "tracker" && (
        <Modal
          title="Results"
          eyebrow="SESSION TRACKER"
          wide
          onClose={() => setModal(null)}
        >
          <div className="tracker-stats">
            <div>
              <span>Session profit / loss</span>
              <strong className={profit >= 0 ? "positive" : "negative"}>
                {signedMoney(profit)}
              </strong>
            </div>
            <div>
              <span>All sessions</span>
              <strong className={lifetimeProfit >= 0 ? "positive" : "negative"}>
                {signedMoney(lifetimeProfit)}
              </strong>
            </div>
            <div>
              <span>Completed hands</span>
              <strong>{completedHandCount}</strong>
            </div>
            <div>
              <span>Total session buy-ins</span>
              <strong>{money(session.buyIns)}</strong>
            </div>
          </div>
          <p className="small-note">
            Profit = stack + chips currently committed − all buy-ins. In-play
            results are provisional. Completed hands appear below. No rake; all
            pounds are simulated.
          </p>
          <ProfitChart hands={sessionHands} />
          <div className="tracker-subtitle">
            <h3>Hand history</h3>
            <div>
              <button className="text-button" onClick={clearHandHistory} disabled={!history.length}>
                Clear hand history
              </button>
              <button className="text-button" onClick={exportCSV}>
                <Download size={14} />
                CSV
              </button>
              <button className="text-button" onClick={exportHistory}>
                <Download size={14} />
                Full history
              </button>
            </div>
          </div>
          {archivedHistory.length > 0 && (
            <p className="small-note" role="status">
              Hand history cleared. Your session totals and player stats are kept.{" "}
              <button className="text-button" onClick={restoreHandHistory}>
                Restore cleared history
              </button>
            </p>
          )}
          {history.length ? (
            <div className="history-table">
              <table>
                <thead>
                  <tr>
                    <th>Hand</th>
                    <th>Your cards</th>
                    <th>Result</th>
                    <th>Stack</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {[...history]
                    .reverse()
                    .slice(0, 100)
                    .map((h) => (
                      <tr key={h.id}>
                        <td>
                          #{h.number}
                          <small>
                            {new Date(h.at).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                            })}
                            {h.sessionId !== session.id
                              ? " · previous session"
                              : ""}
                          </small>
                        </td>
                        <td>{h.hole.map(cardLabel).join("  ")}</td>
                        <td className={h.net >= 0 ? "positive" : "negative"}>
                          {signedMoney(h.net)}
                        </td>
                        <td>{money(h.stack)}</td>
                        <td>
                          <button
                            className="text-button"
                            onClick={() => {
                              setSelectedHistory(h);
                              setModal("review");
                            }}
                          >
                            Review
                            <ArrowUpRight size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <BookOpen size={30} />
              <h3>No saved hands</h3>
              <p>
                Completed hands will appear here, with the cards, actions and
                your result.
              </p>
            </div>
          )}
          <p className="small-note">
            Recent 100 hands shown; export includes up to 2,000 retained hands.
            Your total session results are retained separately. A short winning
            or losing run does not establish your skill.
          </p>
          {!live && (
            <button className="secondary-button" onClick={addBuyIn}>
              Add a {money(table.config.buyIn)} practice buy-in
            </button>
          )}
        </Modal>
      )}
      {modal === "import-hand" && <ImportHandModal onClose={() => setModal(null)} saved={handStudies}
        onSave={(report) => setHandStudies((previous) => [report, ...previous].slice(0, 30))} />}
      {modal === "review" && (
        <Modal
          title="Hand review"
          eyebrow="HAND REVIEW"
          wide
          onClose={() => setModal(null)}
        >
          {currentReview ? (
            <>
              <div className="review-summary">
                <div>
                  <span className="eyebrow">HAND #{currentReview.number}</span>
                  <h3>{currentReview.summary}</h3>
                  <p>
                    Your result{" "}
                    <strong
                      className={
                        currentReview.net >= 0 ? "positive" : "negative"
                      }
                    >
                      {signedMoney(currentReview.net)}
                    </strong>
                  </p>
                </div>
                <div className="review-hole">
                  {currentReview.hole.map((c) => (
                    <Card key={c} card={c} small />
                  ))}
                </div>
              </div>
              <div className="review-board">
                {currentReview.board.map((c) => (
                  <Card key={c} card={c} small />
                ))}
              </div>
              <div className="review-columns">
                <section>
                  <h3>Your decisions</h3>
                  {currentReview.decisions.length ? (
                    currentReview.decisions.map((d, i) => (
                      <DecisionReview key={i} decision={d} />
                    ))
                  ) : (
                    <p className="muted">
                      No voluntary decision was recorded; you may have been
                      all-in from the blinds.
                    </p>
                  )}
                  <div className="lesson-example">
                    <span className="eyebrow">ASK YOURSELF</span>
                    <p>
                      What worse hands could call my bet? What better hands
                      could fold? Did I have a reason before seeing the next
                      card?
                    </p>
                  </div>
                </section>
                <section>
                  <h3>The action</h3>
                  <div className="review-log">
                    {currentReview.log.map((l, i) => (
                      <p key={i}>{l.text || String(l)}</p>
                    ))}
                  </div>
                  <h3>Showdown</h3>
                  {currentReview.players
                    .filter((p) => p.hole.length && p.id !== 0)
                    .map((p) => (
                      <p key={p.id}>
                        {p.name}:{" "}
                        <strong>{p.hole.map(cardLabel).join(" ")}</strong>
                      </p>
                    ))}
                  {currentReview.result.uncontested && (
                    <p className="muted">
                      Everyone else folded. Opponents’ cards stay private.
                    </p>
                  )}
                </section>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <p>Finish a hand to review your decisions.</p>
            </div>
          )}
        </Modal>
      )}
      {modal === "research" && (
        <Modal
          title="Research & how it works"
          eyebrow="RESEARCH, MODELS & FAIR PLAY"
          wide
          onClose={() => setModal(null)}
        >
          <div className="research-intro">
            <ShieldCheck size={30} />
            <div>
              <h3>Rules and model limits</h3>
              <p>
                The dealing and betting engine follows documented Hold’em rules,
                with explicit no-rake cash-table house rules. Opponent strategy
                and Raven’s suggestions are researched heuristics, not a solved
                poker strategy or certified professional-level play.
              </p>
            </div>
          </div>
          <div className="research-grid">
            <article>
              <h3>The cards</h3>
              <p>
                52 unique cards, a cryptographic Fisher–Yates shuffle with
                rejection sampling, no replacement, and a burn card before each
                board street. The engine handles ties, short all-ins, side pots
                and uncalled bets in integer pence.
              </p>
            </article>
            <article>
              <h3>The opponents</h3>
              <p>
                Position-aware opening ranges, response to public betting,
                sampled equity, value bets, semi-bluffs and occasional pure
                bluffs. Each style mixes actions. Bot decisions receive only
                their own cards and public information.
              </p>
            </article>
            <article>
              <h3>Your coach</h3>
              <p>
                Raven is an offline, contextual practice guide with a curated
                lesson library. It does not use a language-model service.
                Suggestions explain beginner defaults and do not claim exact
                optimal actions.
              </p>
            </article>
            <article>
              <h3>Your data</h3>
              <p>
                Saved in this browser on this device. Changing browser or
                clearing its storage removes access to that local record. Export
                your hand history to keep a copy. No real-money transactions are
                connected.
              </p>
            </article>
          </div>
          <h3>Learning from professionals</h3>
          <div className="pro-studies">
            {PRO_STUDIES?.map((p, i) => (
              <article key={i}>
                <h4>{p.name || p.player || p.title}</h4>
                <p>{p.summary || p.behaviour || p.finding || p.description}</p>
                {p.application && (
                  <p>
                    <strong>At this table:</strong> {p.application}
                  </p>
                )}
                {p.sources?.map((s, j) => (
                  <SourceLink source={s} key={j} />
                ))}
              </article>
            ))}
          </div>
          <h3>Famous hands are stories, not starting ranges</h3>
          <div className="famous-hands">
            {FAMOUS_HANDS?.map((h, i) => (
              <article key={i}>
                <strong>
                  {h.hand} · {h.player || h.name}
                </strong>
                <p>{h.story || h.description || h.note}</p>
                {(h.caveat || h.lesson) && (
                  <small>{h.caveat || h.lesson}</small>
                )}
                {h.sources?.map((s, j) => (
                  <SourceLink source={s} key={j} />
                ))}
              </article>
            ))}
          </div>
          <h3>Read the evidence</h3>
          <div className="sources-list">
            {SOURCES.map((s, i) => (
              <div key={i}>
                <SourceLink source={s} />
                {s.note && <p>{s.note}</p>}
              </div>
            ))}
          </div>
          <p className="small-note">
            The full research report and source-to-model mapping are in the
            Desktop project’s research folder. Public teaching describes ideas;
            it cannot prove a player’s current private strategy or reproduce
            their decisions.
          </p>
        </Modal>
      )}
      {modal === "tour" && (
        <Modal
          title={
            [
              "How a hand works",
              "Meet the four choices.",
              "Make your best five-card hand.",
              "Review your decisions",
            ][tourStep]
          }
          eyebrow={`A 60-SECOND START · ${tourStep + 1} OF 4`}
          onClose={() => setModal(null)}
        >
          <div className="tour-illustration">
            {tourStep === 0 ? (
              <RavenMark size={80} />
            ) : tourStep === 1 ? (
              <div className="tour-chips">
                <Chip />
                <Chip color="green" />
                <Chip />
              </div>
            ) : (
              <div className="tour-cards">
                <Card card="As" />
                <Card card="Kh" />
              </div>
            )}
          </div>
          <p>
            {
              [
                "This is a practice table with pretend pounds. You start with two private cards. There’s no time limit, and Raven is beside you whenever something feels unfamiliar.",
                "Fold: give up the hand. Check: stay in without paying, if nobody has bet. Call: match the bet. Bet or raise: put more chips in. Only legal choices will be available.",
                "Five shared cards arrive in stages: flop (three), turn (one), river (one). Make the best five-card hand from your two cards and the five on the table. You can also win if everyone else folds.",
                "Read the hint before you act. Ask Raven why. After the hand, open the review to look at your decisions. You can learn from a loss and question a win — the aim is better choices over time.",
              ][tourStep]
            }
          </p>
          <div className="tour-pagination">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i === tourStep ? "active" : ""} />
            ))}
          </div>
          <button
            className="primary-button full"
            onClick={() =>
              tourStep < 3 ? setTourStep((s) => s + 1) : setModal(null)
            }
          >
            {tourStep < 3 ? "Got it. What’s next?" : "Let’s take a seat"}
            <ArrowRight size={17} />
          </button>
        </Modal>
      )}
    </div>
  );
}

function SettingsModal({ table, prefs, setPrefs, live, onApply, onClose }) {
  const [config, setConfig] = useState({ ...table.config }),
    [small, setSmall] = useState((table.config.smallBlind / 100).toFixed(2)),
    [big, setBig] = useState((table.config.bigBlind / 100).toFixed(2)),
    [buy, setBuy] = useState((table.config.buyIn / 100).toFixed(2));
  const sb = Math.round(Number(small) * 100),
    bb = Math.round(Number(big) * 100),
    bi = Math.round(Number(buy) * 100),
    valid =
      Number.isSafeInteger(sb) &&
      Number.isSafeInteger(bb) &&
      Number.isSafeInteger(bi) &&
      sb > 0 &&
      bb >= sb * 2 &&
      bi >= bb * 2 &&
      bi <= 100000000;
  return (
    <Modal title="Table settings" eyebrow="TABLE SETTINGS" onClose={onClose}>
      <h3>The game</h3>
      <div className="settings-row">
        <label htmlFor="players">
          Players<small>You + {config.players - 1} AI opponents</small>
        </label>
        <select
          id="players"
          value={config.players}
          onChange={(e) =>
            setConfig((c) => ({ ...c, players: Number(e.target.value) }))
          }
        >
          {[2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <option key={n} value={n}>
              {n} players
            </option>
          ))}
        </select>
      </div>
      <div className="money-settings">
        <label>
          Small blind (£)
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={small}
            onChange={(e) => setSmall(e.target.value)}
          />
        </label>
        <label>
          Big blind (£)
          <input
            type="number"
            min="0.02"
            step="0.01"
            value={big}
            onChange={(e) => setBig(e.target.value)}
          />
        </label>
        <label>
          Buy-in (£)
          <input
            type="number"
            min="0.04"
            step="0.01"
            value={buy}
            onChange={(e) => setBuy(e.target.value)}
          />
        </label>
      </div>
      <div className="preset-stakes">
        {[
          ["Micro", 10, 20, 2000],
          ["Classic", 50, 100, 10000],
          ["Deep", 100, 200, 40000],
          ["High", 500, 1000, 100000],
          ["Nosebleed", 5000, 10000, 1000000],
        ].map(([label, s, b, v]) => (
          <button
            key={label}
            onClick={() => {
              setSmall((s / 100).toFixed(2));
              setBig((b / 100).toFixed(2));
              setBuy((v / 100).toFixed(2));
            }}
          >
            {label}
            <small>
              {money(s)}/{money(b)} · {money(v)}
            </small>
          </button>
        ))}
      </div>
      <p className="small-note">
        {valid
          ? `${(bi / bb).toFixed(0)} big blinds deep. 100 big blinds is a useful starting point.`
          : "Use a positive small blind, a big blind at least twice as large, and a buy-in of at least 2 big blinds (maximum £1,000,000)."}{" "}
        No antes or rake.
      </p>
      <h3>Your opponents</h3>
      {Array.from({ length: config.players - 1 }, (_, i) => (
        <div className="settings-row" key={i}>
          <label htmlFor={`opponent-${i}`}>Seat {i + 2}</label>
          <select
            id={`opponent-${i}`}
            value={config.profiles?.[i] || OPPONENTS[i]?.id || "owl"}
            onChange={(e) => {
              const value = e.target.value;
              setConfig((c) => {
                const profiles = [
                  ...(c.profiles || ["rock", "fox", "shark", "owl"]),
                ];
                profiles[i] = value;
                return { ...c, profiles };
              });
            }}
          >
            {OPPONENTS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} · {o.style}
              </option>
            ))}
          </select>
        </div>
      ))}
      {live && (
        <p className="notice">
          Finish this hand to change stakes, seats or buy-in. Your learning and
          display preferences below apply immediately.
        </p>
      )}
      <button
        className="primary-button full"
        disabled={live || !valid}
        onClick={() =>
          onApply({ ...config, smallBlind: sb, bigBlind: bb, buyIn: bi })
        }
      >
        Start a new session with these settings
        <ArrowRight size={16} />
      </button>
      <h3 className="settings-subheading">Preferences</h3>
      <DifficultyControl id="settings-difficulty" level={prefs.difficulty} onChange={level => setPrefs(p => ({ ...p, difficulty: level }))} />
      <div className="settings-row">
        <label htmlFor="speed">Opponent pace<small>Time between computer opponents’ actions. Pause the table whenever you need longer.</small></label>
        <select
          id="speed"
          value={prefs.speed}
          onChange={(e) =>
            setPrefs((p) => ({ ...p, speed: Number(e.target.value) }))
          }
        >
          <option value={5000}>Very slow · 5 seconds</option>
          <option value={3000}>Slow · 3 seconds</option>
          <option value={1700}>Relaxed · 1.7 seconds</option>
          <option value={1000}>Natural · 1 second</option>
          <option value={300}>Quick · 0.3 seconds</option>
        </select>
      </div>
      <div className="settings-row">
        <label htmlFor="style">
          Raven’s style
          <small>Solid uses approximate teaching ranges. Action plays wider ranges for practice; neither is a verified solver strategy.</small>
        </label>
        <select
          id="style"
          value={prefs.style}
          onChange={(e) => setPrefs((p) => ({ ...p, style: e.target.value }))}
        >
          <option value="solid">Solid (reference)</option>
          <option value="action">Action (looser)</option>
        </select>
      </div>
      {[
        ["hints", "Tips", "Raven’s read and the maths before every decision."],
        ["hud", "Player stats below the table", "How often players join, raise and call, with plain-English explanations."],
        ["showBB", "Stacks in big blinds", "Show stacks as big blinds, as pros do."],
        [
          "autoDeal",
          "Automatically deal the next hand",
          "Leave the result visible for at least 6 seconds, longer at the slowest pace.",
        ],
        ["sound", "Table sounds", "Soft dealing and chip sounds."],
        [
          "reducedMotion",
          "Reduce motion",
          "Minimise shuffling and card animations.",
        ],
      ].map(([id, label, desc]) => (
        <div className="settings-row" key={id}>
          <label htmlFor={id}>
            {label}
            <small>{desc}</small>
          </label>
          <input
            id={id}
            type="checkbox"
            className="switch-input"
            checked={prefs[id]}
            onChange={(e) =>
              setPrefs((p) => ({ ...p, [id]: e.target.checked }))
            }
          />
        </div>
      ))}
    </Modal>
  );
}

function HandRankings() {
  const ranks = [
    [
      "Royal flush",
      "As Ks Qs Js Ts",
      "The ace-high straight flush: the highest possible hand.",
    ],
    [
      "Straight flush",
      "9h 8h 7h 6h 5h",
      "Five consecutive ranks in the same suit.",
    ],
    [
      "Four of a kind",
      "Ac Ad Ah As Kd",
      "Four cards of one rank, plus the best kicker.",
    ],
    ["Full house", "Kh Kd Ks 7h 7d", "Three of one rank and two of another."],
    [
      "Flush",
      "Ad Jd 8d 6d 2d",
      "Five cards in one suit; compare highest cards in order.",
    ],
    [
      "Straight",
      "9s 8d 7c 6h 5s",
      "Five consecutive ranks. An ace can be high or low.",
    ],
    [
      "Three of a kind",
      "Qc Qd Qh 9s 5d",
      "Three matching ranks, with two kickers.",
    ],
    ["Two pair", "Jh Jc 8s 8d Ah", "Two pairs; compare the higher pair first."],
    ["One pair", "Th Ts Ac 9d 4s", "One pair, then the three best kickers."],
    [
      "High card",
      "As Jd 9c 7h 3s",
      "No pair or better; compare all five ranks in order.",
    ],
  ];
  return (
    <>
      <p>
        Strongest to weakest. Always compare the best <strong>five</strong>{" "}
        cards. Suits have equal value; an exact five-card tie splits the pot.
      </p>
      <div className="hand-rankings">
        {ranks.map(([name, cards, description], i) => (
          <article key={name}>
            <span className="rank-number">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="rank-cards">
              {cards.split(" ").map((c) => (
                <Card key={c} card={c} small />
              ))}
            </div>
            <div>
              <h3>{name}</h3>
              <p>{description}</p>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

function DifficultyControl({ id, level, onChange, compact = false }) {
  const skill = difficultyFor(level);
  return <div className={`difficulty-control ${compact ? "compact" : ""}`}>
    <label htmlFor={id}>Difficulty <output>{skill.level}/5 · {skill.label}</output></label>
    <input id={id} aria-label="Opponent difficulty" type="range" min="1" max="5" step="1" value={skill.level}
      aria-valuetext={`${skill.label}: ${skill.description}`} onChange={e => onChange(Number(e.target.value))} />
    {!compact && <p>{skill.description} Reads are learned from public actions in this table session. All levels use the same fair deal and never see your cards.</p>}
  </div>;
}
