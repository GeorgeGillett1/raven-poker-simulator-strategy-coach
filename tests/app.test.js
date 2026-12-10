import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { createTable, legalActions, startHand, act as pokerAct } from "../src/poker/engine.js";

// Real React components and engine, using a DOM rather than a browser renderer.
// Preferences accelerate only presentation delays; no game decisions are mocked.
test(
  "App: settings, bot timers, completed-hand accounting and rebuy integrate",
  { timeout: 45000 },
  async (t) => {
    const dom = new JSDOM(
      '<!doctype html><html><body><div id="root"></div></body></html>',
      {
        url: "http://127.0.0.1:5178",
        pretendToBeVisual: true,
      },
    );
    const previous = new Map();
    for (const key of [
      "window",
      "document",
      "navigator",
      "localStorage",
      "HTMLElement",
      "IS_REACT_ACT_ENVIRONMENT",
    ]) {
      previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
      Object.defineProperty(globalThis, key, {
        configurable: true,
        writable: true,
        value: key === "IS_REACT_ACT_ENVIRONMENT" ? true : dom.window[key],
      });
    }
    dom.window.HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    const config = {
      players: 5,
      smallBlind: 50,
      bigBlind: 100,
      buyIn: 10000,
      profiles: ["rock", "fox", "shark", "owl"],
    };
    localStorage.setItem(
      "raven-table-v2",
      JSON.stringify({
        version: 2,
        table: createTable(config),
        session: {
          id: "integration-session",
          startedAt: new Date().toISOString(),
          buyIns: 10000,
          decisions: [],
        },
        history: [],
        closedSessions: [],
        completed: [],
        preferences: {
          speed: 1,
          reducedMotion: true,
          sound: false,
          equity: false,
          autoDeal: false,
        },
      }),
    );
    const server = await createServer({
      server: { middlewareMode: true },
      appType: "custom",
      logLevel: "error",
    });
    let root;
    try {
      const React = await import("react");
      const { createRoot } = await import("react-dom/client");
      const { default: App } = await server.ssrLoadModule("/src/App.jsx");
      const { Seat, ShowdownHands } = await server.ssrLoadModule("/src/components/TableParts.jsx");
      const { renderToStaticMarkup } = await import("react-dom/server");
      root = createRoot(document.getElementById("root"));
      await React.act(async () => {
        root.render(React.createElement(App));
      });
      const saved = () => JSON.parse(localStorage.getItem("raven-table-v2"));
      const byText = (pattern, scope = document) =>
        [...scope.querySelectorAll("button")].find((b) =>
          pattern.test(b.textContent),
        );
      async function click(button) {
        assert.ok(button, "expected control is present");
        assert.equal(button.disabled, false, "expected control is enabled");
        await React.act(async () => {
          button.click();
        });
      }
      async function select(selector, value) {
        const element = document.querySelector(selector);
        assert.ok(element, `${selector} is present`);
        await React.act(async () => {
          element.value = String(value);
          element.dispatchEvent(
            new dom.window.Event("change", { bubbles: true }),
          );
        });
      }
      async function until(predicate, message, timeout = 8000) {
        const end = Date.now() + timeout;
        while (!predicate() && Date.now() < end)
          await React.act(async () => {
            await delay(15);
          });
        assert.ok(predicate(), message);
      }

      await t.test("human blind markers remain after acting and heads-up shows button plus small blind", () => {
        for (const players of [2, 3, 4, 5, 6, 7, 8, 9]) {
          let state = startHand(createTable({ players }));
          const renders = () => {
            const wrapper = document.createElement("div");
            wrapper.innerHTML = renderToStaticMarkup(React.createElement(Seat, {
              player: state.players[0], seat: 0, state,
            }));
            return wrapper;
          };
          if (players === 2) {
            assert(renders().querySelector(".button-badge"));
            assert(renders().querySelector(".small-blind-badge"));
          }
          for (let hand = 0; hand < players; hand++) {
            const blindClass = state.smallBlindSeat === 0 ? ".small-blind-badge"
              : state.bigBlindSeat === 0 ? ".big-blind-badge" : null;
            if (blindClass) assert(renders().querySelector(blindClass));
            while (!state.result) {
              const humanFold = state.actor === 0;
              state = pokerAct(state, { type: humanFold ? "fold" : legalActions(state).check ? "check" : "call" });
              if (humanFold && blindClass) {
                assert(renders().querySelector(`.folded ${blindClass}`), "blind marker survives the human folding");
              }
            }
            if (hand + 1 < players) state = startHand(state);
          }
        }
      });

      await t.test("called river bets reveal both surviving hands; folds and live hands stay hidden", () => {
        let state = startHand(createTable({ players: 3 }));
        state = pokerAct(state, { type: "call" });
        state = pokerAct(state, { type: "fold" }); // Seat 1 leaves before the flop.
        while (state.street !== "river") state = pokerAct(state, { type: legalActions(state).check ? "check" : "call" });
        const river = state;
        const markup = s => renderToStaticMarkup(React.createElement(ShowdownHands, { table: s }));
        assert.equal(markup(state), "");
        state = pokerAct(state, { type: "raise", amount: 1000 });
        assert.equal(markup(state), "", "a river bet alone does not expose cards");
        const folded = pokerAct(state, { type: "fold" });
        assert.equal(markup(folded), "", "winning through a fold does not expose the winner");
        state = pokerAct(state, { type: "call" });
        assert.equal(state.result.uncontested, false);
        assert.deepEqual(state.result.players.filter(p => p.revealed).map(p => p.id), [0, 2]);
        const holder = document.createElement("div"); holder.innerHTML = markup(state);
        assert.equal(holder.querySelectorAll(".showdown-player").length, 2);
        assert.equal(holder.querySelectorAll(".card-back").length, 0);
        assert.deepEqual([...holder.querySelectorAll(".card-face-image")].map(img => img.getAttribute("src")),
          [0, 2].flatMap(id => state.players[id].hole.map(card => `/cards/english/${card}.svg`)));
        assert(!holder.textContent.includes(state.players[1].name), "folded player is absent");
        let checked = pokerAct(river, { type: "check" });
        checked = pokerAct(checked, { type: "check" });
        assert(markup(checked).includes("showdown-cards"), "checking through also reveals the hands");
      });

      await t.test(
        "chip presentation finishes each phase and reduced motion skips flights",
        async () => {
          const { TableMoney, useChipPresentation } = await server.ssrLoadModule("/src/components/TableMoney.jsx");
          const holder=document.createElement("div");document.body.append(holder);
          const moneyRoot=createRoot(holder);
          const initial=startHand(createTable({players:2}));
          let rendered;
          function Harness({ state, reduced=false }) {
            rendered=useChipPresentation(state,reduced);
            return React.createElement(TableMoney,{table:state,presentation:rendered});
          }
          try {
            await React.act(async()=>{moneyRoot.render(React.createElement(Harness,{state:initial}));});
            assert.equal(rendered.busy,true);
            assert.equal(holder.querySelectorAll(".chip-flight.wager").length,2);
            assert.equal(rendered.chips.inFlight,150);
            assert.equal(holder.querySelector(".central-pot > strong").textContent,"Pot: £1.50");
            await React.act(async()=>{await delay(410);});
            assert.equal(rendered.busy,false);
            assert.match(holder.textContent,/SB · £0.50/);
            assert.match(holder.textContent,/BB · £1/);
            let flop=pokerAct(initial,{type:"call"});flop=pokerAct(flop,{type:"check"});
            await React.act(async()=>{moneyRoot.render(React.createElement(Harness,{state:flop}));});
            assert.equal(rendered.busy,true);
            assert.equal(rendered.chips.collected,0);
            await React.act(async()=>{await delay(610);});
            assert.equal(rendered.busy,false);
            assert.equal(rendered.chips.collected,200);
            const bet=pokerAct(flop,{type:"raise",amount:100});
            await React.act(async()=>{moneyRoot.render(React.createElement(Harness,{state:bet}));});
            assert.equal(rendered.busy,true);
            assert.equal(holder.querySelector(".central-pot > strong").textContent,"Pot: £3");
            await React.act(async()=>{moneyRoot.render(React.createElement(Harness,{state:bet,reduced:true}));});
            assert.equal(rendered.busy,false);
            assert.equal(holder.querySelectorAll(".chip-flight").length,0);
            assert.equal(rendered.chips.wagers[0].amount,100);
          } finally {
            await React.act(async()=>{moneyRoot.unmount();});holder.remove();
          }
        },
      );

      await t.test(
        "nine creature seats and a persistent difficulty slider work through settings",
        async () => {
          await click(document.querySelector('[aria-label="Open table settings"]'));
          await select("#players", 9);
          await click(byText(/^Start a new session with these settings/));
          assert.equal(saved().table.players.length,9);
          assert.equal(document.querySelectorAll(".table-stage .player-sprite").length,9);
          assert(document.querySelector('.table-stage [aria-label="Gengar pet"]'));
          assert(document.querySelector('.table-stage [aria-label="Garchomp pet"]'));
          const slider=document.querySelector("#difficulty");
          assert(slider);
          await React.act(async () => {
            Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,"value").set.call(slider,"5");
            slider.dispatchEvent(new dom.window.Event("input",{bubbles:true}));
          });
          assert.equal(saved().preferences.difficulty,5);
          assert.match(slider.getAttribute("aria-valuetext"),/Expert practice/);
          await click(document.querySelector('[aria-label="Open table settings"]'));
          assert.equal(document.querySelector("#settings-difficulty").value,"5");
          await select("#players",5);
          await click(byText(/^Start a new session with these settings/));
        },
      );

      await t.test(
        "five to four seats preserves the selected opponent profiles",
        async () => {
          await click(
            document.querySelector('[aria-label="Open table settings"]'),
          );
          await select("#players", 4);
          await click(byText(/^Start a new session with these settings/));
          assert.equal(saved().table.players.length, 4);
          assert.deepEqual(
            saved()
              .table.players.slice(1)
              .map((p) => p.profile),
            ["rock", "fox", "shark"],
          );
          assert.equal(saved().session.buyIns, 10000);
          assert.equal(saved().closedSessions.at(-1).profit, 0);
          // Restore all four personalities to include consecutive Charizard/Mewtwo timer turns.
          await click(
            document.querySelector('[aria-label="Open table settings"]'),
          );
          await select("#players", 5);
          await click(byText(/^Start a new session with these settings/));
          assert.deepEqual(
            saved()
              .table.players.slice(1)
              .map((p) => p.profile),
            ["rock", "fox", "shark", "owl"],
          );
        },
      );

      await t.test(
        "deal animation clears and consecutive bot turns reach the human",
        async () => {
          await click(document.querySelector('[aria-label="Open table settings"]'));
          await select("#speed", 3000);
          await click(document.querySelector('[aria-label="Close dialog"]'));
          await click(byText(/^Deal hand/));
          const dealtAt = Date.now();
          assert.equal(saved().table.handNumber, 1);
          assert.equal(saved().table.actor, 3);
          await React.act(async () => { await delay(300); });
          assert.equal(saved().table.actions.length, 0, "opponents do not rush their first turn");
          await until(() => saved().table.actions.length === 1, "first opponent acts after the slow delay");
          assert(Date.now() - dealtAt >= 3000, "the selected pace is respected");
          await click(document.querySelector('[aria-label="Pause play"]'));
          const pausedState = saved().table;
          assert.match(document.querySelector(".latest-action").textContent, /Charizard/);
          await React.act(async () => { await delay(350); });
          assert.deepEqual(saved().table, pausedState, "pause keeps the last action available to read");
          await click(document.querySelector('[aria-label="Open table settings"]'));
          await select("#speed", 300);
          await click(document.querySelector('[aria-label="Close dialog"]'));
          await click(document.querySelector('[aria-label="Resume play"]'));
          await until(
            () =>
              saved().table.actor === 0 &&
              !document.querySelector(".is-dealing"),
            "bots advance to the human",
          );
          assert.ok(saved().table.players[3].lastAction, "Charizard acted");
          assert.ok(saved().table.players[4].lastAction, "Mewtwo acted");
          assert.match(document.querySelector(".latest-action").textContent, /Mewtwo/);
          assert.ok(document.querySelector(".seat-0 .button-badge"));
          assert.ok(document.querySelector(".seat-1 .small-blind-badge"));
          assert.ok(document.querySelector(".seat-2 .big-blind-badge"));
          assert.ok(
            document.querySelector(".action-buttons button:not([disabled])"),
            "human actions are enabled",
          );
          const maths = document.querySelector(".maths-block");
          assert.ok(
            maths && maths.querySelectorAll(".maths-row").length >= 3,
            "the live decision shows the maths rows",
          );
          assert.ok(
            maths.querySelector(".verdict").textContent.length > 10,
            "the live decision includes a verdict",
          );
          assert.ok(maths.querySelector('[aria-label="Final verdict"]'));
          assert.equal(maths.querySelectorAll("button").length, 0, "short explanations are visible without a logic toggle");
          assert.ok(!document.body.textContent.includes("Why this action — and what could change it"));
          assert.match(
            document.querySelector(".hero-cards img").getAttribute("src"),
            /^\/cards\/english\/[2-9TJQKA][shdc]\.svg$/,
          );
        },
      );

      await t.test(
        "a complete hand records decisions, one history entry and correct money",
        async () => {
          let actions = 0;
          while (!saved().table.result && actions++ < 100) {
            await until(
              () => saved().table.actor === 0 || saved().table.result,
              "next human turn or completed hand",
            );
            if (saved().table.result) break;
            const legal = legalActions(saved().table);
            const before = saved().table;
            await click(
              byText(
                legal.check ? /^Check/ : legal.call ? /^Call / : /^Fold/,
                document.querySelector(".action-buttons"),
              ),
            );
            if (saved().table.street !== before.street && !saved().table.result) {
              assert.match(document.querySelector(".latest-action").textContent, /You:/,
                "the street-closing action remains readable after the new community cards appear");
            }
          }
          await until(
            () => saved().table.result && saved().history.length === 1,
            "completed result persists exactly once",
          );
          const state = saved(),
            entry = state.history[0];
          assert.equal(entry.sessionId, state.session.id);
          assert.equal(document.querySelectorAll(".showdown-player").length,
            state.table.result.players.filter(p => p.revealed).length);
          assert.ok(entry.decisions.length > 0);
          assert.ok(entry.decisions.every((d) => d.review?.snapshot && d.review.plan), "each new decision saves its pre-action explanation and public snapshot");
          assert.ok(entry.decisions.every((d) => d.review.snapshot.players.slice(1).every((p) => p.hole.length === 0)), "review records contain no hidden opponent cards");
          assert.equal(
            entry.net,
            state.table.players[0].stack - state.session.buyIns,
          );
          assert.equal(entry.sessionProfit, entry.net);
          assert.equal(
            state.table.players.reduce((sum, p) => sum + p.stack, 0),
            50000,
          );
          assert.equal(
            entry.players
              .filter((p) => p.id !== 0 && p.folded)
              .some((p) => p.hole.length),
            false,
            "folded private cards stay hidden in history",
          );
          await React.act(async () => {
            await delay(30);
          });
          assert.equal(
            saved().history.length,
            1,
            "effect rerenders do not duplicate history",
          );
        },
      );

      await t.test(
        "pasted-hand study gives explanations and saves locally without changing the table",
        async () => {
          const before = saved().table;
          await click(byText(/^History$/));
          await click(byText(/^Review a hand with Raven$/));
          await click(byText(/^Use example$/));
          await click(byText(/^Analyse hand$/));
          const report = document.querySelector('[aria-label="Imported hand review"]');
          assert.ok(report);
          assert.equal(report.querySelectorAll(".decision-review").length, 4);
          assert.match(report.textContent, /Verdict/);
          assert.equal(report.querySelectorAll(".review-facts").length, 4);
          assert(!/What to examine|Before acting, name|Why this action/.test(report.textContent));
          assert.match(report.textContent, /Poker terms explained/);
          assert.equal(saved().handStudies.length, 1);
          assert.deepEqual(saved().table, before);
          await click(document.querySelector('[aria-label="Close dialog"]'));
        },
      );

      await t.test(
        "adding a practice buy-in increases funding without changing profit",
        async () => {
          const before = saved(),
            profit = before.table.players[0].stack - before.session.buyIns;
          await click(byText(/^Results$/));
          const stats = document.querySelector(".tracker-stats");
          assert.match(stats.textContent, /Completed hands1/);
          await click(byText(/^Add a .* practice buy-in$/));
          const after = saved();
          assert.equal(
            after.table.players[0].stack,
            before.table.players[0].stack + 10000,
          );
          assert.equal(after.session.buyIns, before.session.buyIns + 10000);
          assert.equal(
            after.table.players[0].stack - after.session.buyIns,
            profit,
          );
          assert.equal(after.history.length, 1);
        },
      );
      await t.test("cleared hand history survives reload and can be restored without changing the game", async () => {
        await click(byText(/^Results$/));
        const before = saved();
        assert.equal(before.history.length, 1);
        await click(byText(/^Clear hand history$/));
        assert.equal(saved().history.length, 0);
        assert.deepEqual(saved().archivedHistory, before.history);
        assert.deepEqual(saved().table, before.table);
        assert.deepEqual(saved().stats, before.stats);
        assert.deepEqual(saved().session, before.session);
        assert.match(document.querySelector(".empty-state").textContent, /No saved hands/);

        await React.act(async () => root.unmount());
        const { default: ReloadedApp } = await server.ssrLoadModule("/src/App.jsx?history-reset-reload");
        root = createRoot(document.getElementById("root"));
        await React.act(async () => root.render(React.createElement(ReloadedApp)));
        assert.equal(saved().history.length, 0, "the completed hand must not reappear on reload");
        assert.deepEqual(saved().stats, before.stats, "reload does not count the hand twice");
        assert.ok(document.querySelector(".action-panel").compareDocumentPosition(document.querySelector(".table-stats")) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
        await click(byText(/^Results$/));
        await click(byText(/^Restore cleared history$/));
        assert.deepEqual(saved().history, before.history);
        assert.deepEqual(saved().archivedHistory, []);
        await click(document.querySelector('[aria-label="Close dialog"]'));
      });
      await t.test("dealing from reset funds exactly one buy-in through either button or the keyboard", async () => {
        for (const entry of ["centre", "actions", "keyboard"]) {
          await React.act(async () => root.unmount());
          const table = createTable({ ...config, players: 2 });
          table.players[0].stack = 0;
          table.players[0].invested = 0;
          table.totalDeposited -= config.buyIn;
          localStorage.setItem("raven-table-v2", JSON.stringify({
            version: 2, table,
            session: { id: `reset-${entry}`, startedAt: new Date().toISOString(), buyIns: 0, decisions: [] },
            history: [], closedSessions: [], stats: {},
            preferences: { speed: 3000, reducedMotion: true, sound: false, equity: false, autoDeal: false },
          }));
          const { default: ResetApp } = await server.ssrLoadModule(`/src/App.jsx?reset-deal-${entry}`);
          root = createRoot(document.getElementById("root"));
          await React.act(async () => root.render(React.createElement(ResetApp)));
          assert.equal(saved().session.buyIns, 0, "loading alone does not add funding");
          const button = document.querySelector(entry === "actions" ? ".next-hand-actions .primary-button" : ".deal-button");
          assert.match(button.textContent, /Buy in £100 & deal/);
          await React.act(async () => {
            if (entry === "keyboard") {
              window.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "d" }));
              window.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "d" }));
            } else { button.click(); button.click(); }
          });
          const state = saved(), hero = state.table.players[0];
          assert.equal(state.table.street, "preflop");
          assert.equal(state.table.handNumber, 1, "rapid repeat activation deals only once");
          assert.equal(state.session.buyIns, 10000, "the buy-in is recorded exactly once");
          assert.equal(hero.invested, 10000);
          assert.equal(hero.stack + hero.totalBet - state.session.buyIns, 0, "posting a blind is not a funding loss");
          assert.equal(state.table.totalDeposited, 20000);
          assert.equal(state.table.players.reduce((sum, p) => sum + p.stack, 0) + state.table.pot, 20000);
          assert.equal(state.history.length, 0);
          assert.equal(hero.hole.length, 2);
          assert.equal(document.querySelector('[role="alert"]'), null);
          await until(() => !document.querySelector('.is-dealing'), "the funded hand finishes its deal animation");
        }
      });
    } finally {
      if (root) {
        const { act } = await import("react");
        await act(async () => root.unmount());
      }
      await server.close();
      dom.window.close();
      for (const [key, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
      }
    }
  },
);
