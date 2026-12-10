# Raven coaching development plan

Raven Table will teach live cash-game Hold’em through the existing simulator, explain the reasoning behind each decision, and review pasted hands without using information that was hidden when the decision was made. Its name, raven character, and visual identity stay unchanged.

## Strategy foundation

Hungry Horse’s public teaching is a source for conditional adjustments to opponents, not a complete machine-readable strategy or a solved equilibrium. The first verified source is [the author’s five-point strategy post](https://www.linkedin.com/posts/hungryhorsepoker_poker-pokerstrategy-activity-7177786625194651649-tOgf). It discusses preflop aggression, position-dependent betting and checking, caution against value-heavy turn raises, and river pressure when stronger hands are unlikely. Each adjustment needs its conditions and exceptions. The [official program description](https://www.hungryhorsepoker.com/program-details) supports teaching a repeatable reasoning process for live cash games.

Full private courses, the claimed underlying hand database, and an official video transcript were not available for this implementation. “Knows all Hungry Horse strategy” remains an acceptance target requiring an approved source library, extraction, and review. Do not claim it is already achieved. A future source library should record URL or supplied file, author, date, exact location, original paraphrase, applicable game/stacks/positions, assumptions, exceptions, and verification status. Unread video titles and third-party summaries are discovery leads only.

## Implementation sequence

1. **Correctness audit.** Separate exact rules and arithmetic from uncertain strategy. Remove unsupported solver, profit, and minimum-defence claims. Keep chip conservation, side pots, short all-ins, blind rotation, and card privacy covered by tests.
2. **Decision records.** Save the public state before each learner action, the recommendation and its version, legal alternatives, actual size, opponent evidence, and a structured review. Never grade with later cards or the actual hidden holdings.
3. **Explanation and terminology.** Explain the purpose, why it can work, what can go wrong, alternatives, size, and what would change the advice. Define the poker terms used. Matching Raven is not proof of optimal play; disagreement is not automatically a mistake.
4. **External hand review.** Accept a documented readable hand format, validate cards, amounts, order and street progression using the same betting engine, and review every learner decision. Unknown cards remain unknown in the report. Flag partial histories and reject missing required actions or unsupported information instead of silently inventing actions. Preserve the live session while reviewing imports.
5. **Opponent realism.** Model public betting history when sampling plausible hands, distinguish position after the flop, reduce multiway bluffs, retain strong hands in checking ranges, and include a loose passive practice opponent. Bots receive only their own cards and public information. They remain heuristic opponents, not professional-strength replicas.
6. **Evidence-based adjustments.** Record comparable opportunities, including the street and bet size. Use denominators and conservative evidence thresholds. Do not infer an underbluffing range from a few selective showdowns or mistake low VPIP for a measured fold-to-bet rate.
7. **Validation and delivery.** Regression tests for rules, imported hands, decision snapshots, terminology, ranges, opponent differentiation, and contradictory advice. Run the existing integration suite, a bounded seeded bot benchmark, build, and inspect the local app.

## Next milestones after this implementation

- Ingest a user-selected Hungry Horse playlist or supplied course notes into the source registry; map each supported concept to positive and negative example hands.
- Add additional poker-room hand-history formats without relaxing validation, and support straddles, antes and rake through explicit engine changes and tests. Two-to-nine-player cash tables and readable imports are now supported.
- Add replay/branch practice from imported decisions using clearly labelled sampled opponent ranges; never represent sampled cards as the real opponents’ holdings.
- Add a calibrated range editor and compare reviews against independently checked solver scenarios under matched assumptions. A solver result applies to its ranges, sizes, stacks, rake and game tree.
- Track recurring learning themes across reviews, with practice scenarios selected from observed mistakes rather than short-session profit.
- If a language model is later connected, use it to phrase explanations from validated facts and retrieved sources. Keep betting legality and arithmetic in deterministic code, retain source provenance, and make unsupported questions explicit.

## Accuracy gates

An exact claim must be reproducible from cards or arithmetic. A strategic judgement must identify assumptions, confidence and alternatives. Imported reviews cannot reveal unknown cards or use future board cards. A bluff against several players must consider that everyone must fold. Raw equity is an expected showdown share, not a prediction of action profit with future betting. No guarantee of profit or complete mastery is implied by passing tests.

Supporting references: [mathematical misconceptions](https://blog.gtowizard.com/mathematical-misconceptions-in-poker/), [MDF and alpha](https://blog.gtowizard.com/mdf-alpha/), [multiway pots](https://blog.gtowizard.com/10-tips-multiway-pots-in-poker/), [PokerStars rules](https://www.pokerstars.com/help/articles/poker-rules-master/), and [Poker TDA rules](https://www.pokertda.com/view-poker-tda-rules/). Raven uses the documented house rules in its engine; cash rooms can differ.

## Delivery record

Delivered locally on 13 November 2026:

- Clear button, small-blind and big-blind markers, corrected seat order and verified learner blind rotation. Opponent actions default to three seconds, with a five-second option and additional time to read the result.
- Structured live explanations and saved decision reviews covering purpose, sizing, strengths, concerns, alternatives, assumptions and confidence. Reviews use a public snapshot taken before the learner acts; later cards and opponents’ hidden cards cannot affect the judgement.
- **History → Review a hand with Raven** accepts the documented 2–5-player cash-game format. It validates action order, amounts and cards through the betting engine, supports explicitly marked partial hands, and saves the latest 30 studies in the same browser. Native poker-room exports, rake, antes and straddles are not yet supported.
- Expandable poker-term definitions and contextual chat answers. Raven remains an offline rules-based coach with the existing name and appearance.
- Opponent range estimates respond to public actions; position and multiway conditions influence play. Added Lena Park, a loose passive opponent. Exploit adjustments require comparable response evidence instead of assuming a low entry rate proves frequent folds.
- Replaced unsupported solver and profit claims with explicit model assumptions. The authored ranges, strategy thresholds and sampled equity are heuristics; this release does not establish optimal play or mastery of the full Hungry Horse curriculum.

Validation: **67 tests passed, zero failures**; production build passed; `git diff --check` passed. A seeded **1,000-hand** diagnostic covered five profiles against two simple policies, with average decision times of approximately 2–5.4 ms and a maximum of 24.71 ms. This checks legal play, runtime and differentiation in those scenarios, not competitive strength or profitability. Logs are retained locally in `test-results/coach-upgrade-tests.log`, `test-results/coach-upgrade-build.log` and `test-results/coach-upgrade-benchmark.log`.

The production app is served at `http://127.0.0.1:5178`. The final Safari visual check could not be completed: its controller continued to report an explicitly stopped session after the user authorised resuming and the controller was reset. Automated UI integration checks passed, but this release has not received a final Safari visual inspection. The previous implementation is backed up in `archive/before-coach-upgrade-2026-11-13.tar.gz`.

### Creature tables and difficulty, 15 November 2026

- Expanded rules, seating, equity sampling, position references and readable imports to **2–9 players**. Blind rotation and action order are tested at every supported count, including the human posting both blinds.
- Replaced invented human opponent names with Tyranitar, Zoroark, Charizard, Mewtwo, Lucario, Rayquaza, Umbreon and Garchomp. The human is Gengar. All nine sprite sheets are original downloads from the user's Codex pet library, retained intact with provenance. Garchomp supplies the additional opponent needed beyond the user's seven named choices; this assumption can be changed in Settings. Raven branding and its existing sprite are preserved.
- Added a persistent **1–5 Difficulty** slider. Lower settings use simpler range models and bounded decision noise; higher settings use betting-line inference, more sampling, more selective river bluff candidates and conservative learned response adjustments. Levels 3/4/5 need at least 40/30/20 comparable responses and a Wilson confidence-bound check. No level sees the learner's cards, changes the deal or reads physical tells. Greater difficulty is an intended practice progression, not an independently calibrated win-rate ranking.
- Lucario and Rayquaza use conditional Carrel/Goone-inspired tendencies. The [evidence audit](player-style-evidence-2026-11-15.md) records the actual hands and original teaching inspected, source conflicts, missing details and implementation limits. Selected public examples do not establish complete professional strategies or measured frequencies. The full Hungry Horse curriculum remains a future source-ingestion milestone.
- Added visible blind wagers and live bets, animated collection at the end of each betting round, uncalled-bet returns and winner payouts. One central pot area exposes main/side-pot amounts and eligible players. The presentation ledger conserves every penny across stacks, bets, collected pots and travelling chips. Exact numeric labels accompany decorative chip piles; next actions wait for transfers to finish. App and system reduced-motion preferences skip movement.
- Saved active sessions migrate display identities while preserving cards, stacks and turn order. Historical retained reviews remain historical records. New table sessions reset the opponents' learned response memory.

Validation: **79 tests passed, zero failures**, production build passed, whitespace check passed. Tests include real React slider persistence and nine-seat settings, chip phase timing/reduced motion, imported nine-seat hands, privacy at all difficulties, same-state learned-read changes, main/side-pot eligibility and animation conservation. The complete engine suite exercises **1,200 random legal hands** across 2–9 players. A further **300 seeded bot hands** cover 2/6/9 seats at every difficulty, with no illegal action, chip loss or non-terminating hand. Configuration means were 0.49–5.17 ms per decision, maximum 36.66 ms on this machine. These diagnostics establish correctness for tested cases and runtime, not professional strength or strategic optimality.

The local production app responds successfully at `http://127.0.0.1:5178`. Safari inspection remains blocked by **“Sky Computer Use native pipe startup failed”** on both connection attempts; no successful Safari tab opening or rendered visual inspection is claimed. Logs are `test-results/pets-upgrade-tests.log`, `test-results/pets-upgrade-build.log` and `test-results/pets-upgrade-benchmark.log`. The pre-upgrade source is retained in `archive/before-pets-upgrade-2026-11-15.tar.gz`.


### 17 November follow-up: realism and review clarity

Delivered: separate wager/turn-label space; compact Hand / Price / Verdict reviews; public, deterministic decision-time range estimates; hand-class preflop policy with priced blind defence, mixed re-raises and stack-sensitive speculative calls; stack-to-pot-aware commitments and reduced double-counting of aggression. Regression and diagnostic results are recorded in poker-research.md.

Remaining validation work: larger independently sourced cash-game samples; calibration of ranges and action likelihoods; evaluation against a stronger independent strategy rather than self-play frequency targets. Tournament practice remains a separate milestone requiring explicit payouts, eliminations, antes, blind progression and tested ICM/continuation logic. High-stakes anecdotes do not validate a professional replica.
