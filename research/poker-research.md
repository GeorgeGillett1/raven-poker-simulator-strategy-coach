# Raven Table: evidence, teaching design and opponent models

Research completed 16 October 2026. All linked pages were accessed on that date. Scope: a beginner-friendly, two-to-five-player, no-limit Texas Hold’em cash-game practice table, using fictional pounds. The purpose is repeated decisions with understandable feedback.

This report separates three things: rules that the simulator must implement; documented professional teaching or historical observations; and original implementation choices inferred from that evidence. The last category is not measured professional behaviour. A working rules engine can be accurate while its opponents and advice remain approximations.

## 1. What the research establishes

Professional poker is not one permanent personality. Position, stack depth, opponents, board and bet size change which actions are reasonable. A beginner needs exposure to different tendencies, but a professional’s name should not disguise a simplistic fixed policy. The proposed opponents are therefore original characters: Elias Stone, Mara Fox, Kai Mercer and Nora Vale. They draw on published teaching principles, with no endorsement or claim to reproduce a professional’s decisions.

The source selection prioritised players speaking in their own teaching material or direct interviews, the game operator’s rules and lessons, Poker TDA’s current rulebook, and the solver developer’s explanations. Broadcaster/event-organiser material is used for historical hand anecdotes. Forum posts are used only to clarify a narrow rule edge case and are labelled accordingly. Marketing superlatives, tournament earnings and outdated bracelet totals are not evidence of what an opponent policy should do.

Public previews were used for MasterClass material. Paid lessons were not viewed. These sources establish what a player chose to teach publicly; they do not supply complete ranges, numerical action frequencies or a current private strategy. An article’s historical example also does not describe every game that player plays today.

## 2. Professional-player studies

### Daniel Negreanu: sizing and a repeatable thought process

Negreanu’s bet-sizing preview explains smaller bets on dry boards when they achieve the intended goal. It also asks the player to know whether a bet seeks calls or folds. This supports Mara’s preference for smaller pots and the teaching prompt to name the purpose of a bet. It does not imply that small bets are always best. [First-person bet-sizing lesson](https://www.masterclass.com/classes/daniel-negreanu-teaches-poker/chapters/bet-sizing)

His thinking preview recommends a consistent sequence of questions and warns against judging a fold by the cards that subsequently arrive. Raven should evaluate the information available at the decision, before revealing results. [First-person thinking lesson](https://www.masterclass.com/classes/daniel-negreanu-teaches-poker/chapters/thinking-about-thinking)

**Original model inference:** a character can open more playable hands in late position and choose smaller sizes, while still folding weak hands against major pressure. That is a teaching archetype, not a reconstruction of Negreanu’s small-ball system. His course advertises cash, tournament and online coverage; a lesson drawn from it still needs the current table’s context.

### Phil Ivey: pressure needs a plausible story

Ivey’s bluffing preview discusses the better hands an opponent may fold, blockers and consistency with earlier actions. The lesson outline also names stack awareness. It supports teaching deliberate bluff selection, rather than equating aggression with random large bets. [First-person bluffing lesson](https://www.masterclass.com/classes/phil-ivey-teaches-poker-strategy/chapters/bluffing)

**Original model inference:** Kai can apply pressure more frequently than the patient character, with draws as useful early-street candidates and fewer unstructured river bluffs. A strong hand must sometimes take similar actions. None of this provides Ivey’s true frequencies, live tells or ability to adapt. The model should never be called “Phil Ivey AI.” The course also includes a [seven-card stud chapter](https://www.masterclass.com/classes/phil-ivey-teaches-poker-strategy/chapters/bonus-chapter-seven-card-stud); those rules are outside Raven’s Hold’em scope.

### Doug Polk: bluffs belong in a coherent betting range

Polk’s authored article explains the need for bluffs and the usefulness of hands that can improve earlier in a hand. It asks the player to plan beyond the current street. [Bluffing in Poker Explained](https://upswingpoker.com/bluffing-in-poker-explained/)

**Original model inference:** Nora should mix actions, and Kai should sometimes bet draws. Neither should choose a bluff solely because a uniform random number crosses a personality threshold. Hand features and context should qualify candidates first. Numerical mixing rates are engineering choices, not values measured from Polk. The article’s author biography describes heads-up no-limit experience: heads-up concepts should not be imported unchanged into a five-player pot.

### Vanessa Selbst: aggression changes with the table

In a direct 2011 interview, Selbst describes tightening when aggressive players are on her left and expanding play when position and opponents suit it. She also distinguishes understanding a play’s reason from memorising its label. This is stronger evidence than describing her as permanently fearless or always bluffing. [PokerStars interview](https://www.pokerstars.com/poker/learn/news/vanessa-selbst-on-how-to-improve-your-ga-087924/)

**Original model inference:** position should modify every opponent’s entry decisions; a “loose” character should still respond to strong prior action. Raven’s explanations should teach the reason an action changes. Her interview discusses live tournaments and a historical PLO title; neither licenses copying tournament risk preferences into no-rake cash practice. The dated interview is evidence of her stated method then, not a statistical profile of current play.

### Jonathan Little: practical value and review

Little’s own cash-game checklist stresses ranges, effective stacks, opponents who can pay with worse hands, and reviewing difficult decisions after a session. [Cash-game checklist](https://jlsecrets.s3.amazonaws.com/cheatsheet/cash-game-cheat-sheet.pdf)

**Original model inference:** Elias provides a conservative value-focused opponent against which to practise patience and selective pressure. This is not a claim that Little personally plays a permanently tight style. The checklist supports adapting, not attaching every professional to an unchanging stereotype.

## 3. Favourite hands and memorable hands

**Negreanu’s ten-seven:** PokerGO/PGT’s April 2018 review identifies T7 as one of his personal favourites while introducing a hand from the 2015 Super High Roller Bowl. This is broadcaster documentation of an association, rather than a direct quoted declaration in the material reviewed. [PokerGO/PGT hand review](https://www.pgt.com/news/throwback-hands-daniel-negreanu-defends-his-favorite-hand)

**Brunson’s ten-deuce:** official WPT event coverage ties T2 to his consecutive WSOP Main Event winning hands. It is safely described as a famous winning hand. This report does not infer that he preferred it in every situation or that it has profitable properties in isolation. [WPT official coverage](https://www.worldpokertour.com/event/prime-wpt-prime-madrid-season-2023/updates/day-1B)

These anecdotes belong in the learning library, never in the dealing probabilities. A favourite cannot make a card more likely to arrive. The policy should not grant weak hands imaginary equity or force a character to play them. No well-supported favourite was established from the selected primary material for Ivey, Polk or Selbst, so none is invented. Professional highlights are a selected sample, often missing all the routine folds between them.

## 4. From evidence to four original opponents

| Character / ID | Training purpose | Evidence connection | Original policy direction | Interpretation limit |
| --- | --- | --- | --- | --- |
| Elias Stone / `rock` | Recognise value-heavy pressure; practise folding and selective stealing | Little’s value targets; starting-hand fundamentals | Tighter entry choices; strong value preference; fewer speculative bluffs | No literal “Little style”; patient does not mean incapable of bluffing |
| Mara Fox / `fox` | Respond to small bets without assuming weakness | Negreanu sizing; Selbst positional adaptation | Wider late-position play; smaller common sizes; occasional drawing bluffs | No proven small-ball strategy or measured professional frequencies |
| Kai Mercer / `shark` | Defend against pressure with price and ranges | Ivey’s credible bluffs; Polk’s drawing candidates | More raises and selected semi-bluffs; larger value sizes | Higher aggression does not mean greater verified strength |
| Nora Vale / `owl` | Think beyond “bet = strong, check = weak” | Polk’s mixtures; GTO Wizard’s odds and blockers | Mixed actions with price and position sensitivity | “Mixed” does not mean Nash equilibrium or solver accuracy |

These are design recommendations. The engine is the source of truth for implemented features; a source citation is not proof that a particular feature exists. Later versions can add separate observations of each opponent’s actual play. A sensible adaptation feature needs sample counts and uncertainty: two folds are weak evidence of an exploitable tendency.

The action selector should receive its own cards, public board, stacks, positions, legal actions and public action history. It must not receive the deck order or other private cards as decision features. A sampled equity routine may generate *hypothetical* opponents from an unseen-card pool and an inferred range. It must not quietly substitute their actual hidden hands. This distinction is essential both to fairness and to meaningful practice.

Use independent random draws for mixing and shuffling. Animation timing and coach requests must not advance or resample the actual deck. Make aggression a conditional tendency rather than an unconditional bet probability. Downweight bluff opportunities when several opponents must fold. If an equity estimate uses uniformly random opponents rather than inferred ranges, label that assumption; random-hand equity can substantially overstate a marginal hand’s prospects against a tight raise.

## 5. Rules and accounting specification

### Game and table conventions

Texas Hold’em uses two hole cards, five community cards across flop/turn/river and the best five available cards. Zero, one or two hole cards can play. Suits do not break showdown ties. A-2-3-4-5 is a five-high straight; Q-K-A-2-3 is not a straight. [PokerStars rules](https://www.pokerstars.com/poker/games/texas-holdem/) and [hand rankings](https://www.pokerstars.com/poker/learn/lesson/poker-hand-rankings/)

The game is cash practice: fixed blinds until a settings change, practice-pound chip values, no tournament payouts, no ICM, no increasing blind clock and no rake. Changing buy-in or blinds should take effect between hands or begin a clearly new session. Tournament prize pressure and cash profit are different objectives. [Cash games versus tournaments](https://www.pokerstars.com/poker/learn/lesson/tournaments-or-cash-games/)

Heads-up, button = small blind; button acts first before the flop and last afterwards. In larger games, action starts left of the big blind preflop and left of the button postflop. The big blind retains its preflop option when everyone merely calls. [PokerStars betting and heads-up explanation](https://www.pokerstars.com/help/articles/poker-rules-master/229153/)

### Raises, all-ins and pot distribution

The current TDA page identifies **2026 version 1.1, 21 September 2026**. Its relevant conventions are: the minimum full raise uses the last full increment; short all-ins can cumulatively reopen action on a player-by-player basis; the odd chip in a tied board-game pot goes to the first eligible winner left of the button; side pots are settled separately. TDA is a tournament association, so Raven adopts these shared mechanics without claiming to implement tournament administration. [Current TDA rules, especially 21, 23, 36, 45 and 49](https://www.pokertda.com/view-poker-tda-rules/)

Constructed example: A bets £2, B calls, C moves all-in for £2.50. A and B cannot re-raise solely because of the extra 50p. If another short all-in then takes the wager to £4, A now faces a full £2 increase since acting and can raise; someone who last acted at £2.50 faces only £1.50. The last complete increment remains £2. A fresh actor still retains a raising option subject to normal rules.

A historical TDA forum discussion treats checking as an action for a later *under-minimum opening all-in*: at a £1 minimum, check/check/all-in 60p does not reopen the checkers. An unacted player can raise by a full £1 over that 60p. This is a deliberately documented table convention; other house rules may differ. [TDA forum clarification](https://www.pokertda.com/forum/index.php?topic=663.0)

Only contributed amounts can be won. Return any unmatched part of a bet. Folded players’ contributions remain in the pot, but they cannot win it. A short stack competes for its eligible main pot, while deeper players may contest additional side pots. [PokerStars side-pot explanation](https://www.pokerstars.com/help/articles/poker-rules-master/229153/)

### Money ledger

The accounting identity is original product design:

`session profit = cash returned + current stack − cumulative buy-ins and top-ups`

During an unsettled hand, show the stack and committed chips distinctly; do not describe a temporary stack reduction as a final realised loss. Track contributions in integer pence. Award a tied odd penny by the documented seat rule. Never round money on each individual transfer using floating-point pounds. A restart must not silently pretend previous buy-ins were winnings. If the current session is reset, label the reset and preserve any intended session history separately.

Example: start with £100, rebuy £50 and end with £135. Profit is −£15. Winning a £40 pot after contributing £20 gives a £20 gain from that hand, not £40 profit. These are bookkeeping facts, not estimates of skill.

## 6. Teaching the decision, with correct mathematics

### Price, equity and realization

For a no-rake all-in decision, let `P` be the entire contestable pot before the call and `C` the additional call. The break-even share is `C / (P + C)`. If an opponent bets £6 into £12, `P = £18`, so £6 / £24 = 25%. Already committed chips are not counted again as a new cost. If a side pot is inaccessible, its money must not inflate the reward shown to a short caller. Future betting can prevent raw showdown equity from being realized. [GTO Wizard pot-odds explanation](https://blog.gtowizard.com/what-are-pot-odds-in-poker/)

Equity includes the fractional share of ties. An estimate against random hands is not a solver verdict against a betting range. The coach should say “estimated,” state assumptions, and never announce that a precise action is optimal merely because one approximate percentage exceeds the pot-odds threshold.

### Draws and improving cards

For nine nominal flush outs on the flop, one-card probability is 9/47 ≈ 19.15%. The chance of at least one such card by the river is `1 − (38/47 × 37/46)` ≈ 34.97%. These are independently calculated deck probabilities before accounting for specific opponent holdings. “Outs × 2” and “outs × 4” are memory aids, not exact probabilities. The two-card chance does not automatically justify a call that only buys the turn. [PokerStars outs lesson](https://www.pokerstars.com/poker/learn/lesson/pot-odds/)

A card that completes a draw may make an opponent a stronger hand. Future payoff is limited by remaining stacks and willingness to pay. Calling with a small pair “to hit a set” needs more than counting unseen cards. [GTO Wizard on implied-odds pitfalls](https://blog.gtowizard.com/the-trouble-with-implied-odds/)

### Value, bluffs and size

Begin with two plain questions: “What worse hand calls?” and “What better hand folds?” Before the river, denial of equity and improvement potential complicate that simple split. A small bet can be sufficient on a dry board; a big bet needs a range and purpose that justify the risk. The app’s fraction-of-pot buttons are conveniences, not recommended sizes for every holding. [Negreanu sizing](https://www.masterclass.com/classes/daniel-negreanu-teaches-poker/chapters/bet-sizing)

For a constructed pure river bluff with no showdown value, risk `B` to win existing pot `P`; break-even folds are `B/(P+B)`. A £5 bluff into £10 needs folds more than one third of the time. That does **not** mean the bettor should bluff one third of all hands. Opponent response, candidate selection and the ratio of bluffs to value matter. This algebra is a teaching illustration, not a policy frequency.

### Board, opponents and blockers

Holding A♠ on an unpaired three-spade board removes ace-high flushes from an opponent’s range. It does not remove every strong hand or guarantee a successful bluff. GTO Wizard emphasises that strong evidence of under- or over-bluffing is more consequential than a marginal blocker difference. [Blocker explanation](https://blog.gtowizard.com/understanding-blockers-in-poker/)

A 2026 GTO Wizard study of particular three-way spots finds more checking by the preflop raiser and changed sizing compared with a single caller. That supports caution about automatic bets into several players; it is not a universal numerical adjustment for all boards or stack depths. [Playing against two callers](https://blog.gtowizard.com/playing-in-position-against-two-callers/)

## 7. Beginner progression and feedback

The learning module begins with fourteen core lessons: hand flow; best-five rankings; action costs; position; starting ranges; pot odds; clean outs; value; bluffs; board texture; effective stacks; opponent observations; decision review; and practice-pound accounting. The order keeps arithmetic and terminology ahead of advanced bluff selection.

Suggested practice loop:

1. Before acting, name the hand category, amount owed and position.
2. State one plausible opponent value hand and one plausible weaker hand.
3. Choose a purpose: preserve chips, realize equity, get value or create a fold.
4. Act, then let the hand finish without changing the deck for a lesson.
5. Review the original information and choose one concept to practise next.

Feedback should not reward a lucky winner as automatically correct. A sensible fold does not become a mistake because the later board would have helped. Keep outcome and reasoning in separate sentences. [Negreanu on results-oriented thinking](https://www.masterclass.com/classes/daniel-negreanu-teaches-poker/chapters/thinking-about-thinking)

Variance produces runs of wins and losses even with sound decisions. Practice profits against a small set of heuristics are not evidence of a real-money edge. Different bankroll pages offer different buy-in counts, so Raven should teach the underlying exposure and variance concepts rather than promise that one number prevents ruin. [PokerStars variance](https://www.pokerstars.com/poker/learn/lesson/bad-beats-and-variance/) and [bankroll management](https://www.pokerstars.com/poker/learn/lesson/poker-bankroll-management/)

## 8. Validation priorities and honest limits

These are engineering acceptance criteria, not a claim that a research document itself verifies implementation:

- A 52-card deck with no duplicates; unbiased selection for each Fisher–Yates step; no lesson or opponent may control future cards.
- Best-five evaluation for every category, wheel straights, shared-board ties and all kicker positions.
- Heads-up and multiway action order, big-blind option, full raises, short all-ins and cumulative reopening.
- Main/side-pot eligibility, folded contributions, unmatched returns, ties and conservation of every penny.
- Bot choices invariant to replacing unknown actual hole cards or the actual undealt sequence while retaining the same public observation and decision RNG.
- Equity calculation validated against simple known cases; samples and assumptions surfaced honestly.
- The win/loss tracker reconciles initial capital, top-ups, withdrawals and current stack after every settled hand.

Sampling does not make a heuristic opponent GTO. A secure shuffle does not by itself prove the whole application fair. A long profitable practice session does not prove transferable skill. The appropriate description is an accurate-rules practice simulator with research-informed heuristic opponents and local guided teaching, followed by the actual test results supplied with the implementation.

## 9. Source register

The 31 sources surfaced in the app are exported as `SOURCES` in `src/data/learning.js`, with titles, direct URLs and scope notes. That module also includes per-opponent and per-lesson citations, nine `PRO_STUDIES` records (eight poker professionals and one explicitly identified mental-game coach) and two carefully labelled `FAMOUS_HANDS` records. Supplemental sources linked in this report are Ivey’s stud chapter and the historical TDA forum clarification. No commercial affiliation or professional endorsement is implied.

Some operator beginner pages compress concepts too far. Their broad starting-hand percentages describe particular table assumptions and were not copied as universal 2–5-player opening ranges. Their short all-in help summary also omits cumulative reopening and actor-specific rights, so the detailed TDA rule takes priority for that edge case. This is why the implementation needs explicit tests and a written table convention, not just a link labelled “official poker rules.”


## 10. Expanded statistical and behavioural review

**Additional review: 16 October 2026.** The library now contains 23 lessons: the fourteen core lessons above plus exact draw arithmetic, expected value, bluff pricing, conditional probability, combinations, sample size, sunk costs, tilt and mixed strategies. The purpose is to make practical advice explainable without putting a textbook paragraph in front of every action. This is a selective, substantive review of public teaching, not a claim to cover every professional, infer private strategy, or reproduce a training course.

### Audit of the original 22 sources

| Source IDs | Retained use and boundary |
| --- | --- |
| `rules`, `betting`, `tda`, `hands`, `cash` | Core game mechanics, hand comparison and cash/tournament distinction. Detailed TDA reopening mechanics take priority over compressed operator summaries. Cash practice does not inherit tournament payout strategy. |
| `position`, `starting` | Position and hand families. No full-ring chart or operator starting-hand percentage is relabelled a correct short-handed opening range. |
| `potodds`, `outs`, `implied` | Calling price, draw counting and limits of future payoff. All live formulae are independently derived. The operator outs page includes simplified examples; its three-quarter-pot ratio is not copied. Use `call / final eligible pot`, not a ratio conversion copied without checking its units. |
| `blockers`, `multiway` | Card removal and caution about automatic betting into several players. Neither a blocker nor a single solver example determines every decision. |
| `negreanu`, `thinking`, `ivey`, `polk`, `selbst`, `little` | First-person/authored teaching and public lesson previews. Preview access supports only the visible claims. No invented favourite hands, pro-specific aggression percentages or private databases. |
| `variance`, `bankroll` | Separate expectation from short-run outcomes. No guarantee that a buy-in count prevents loss or that enough practice hands establish a real-money edge. |
| `t7`, `t2` | One documented favourite and one famous winning-hand association. These anecdotes do not alter card probabilities or starting-hand advice. |

### Probability, ranges and conditional information

Berkeley’s primary probability text supplies conditioning, multiplication, complements and Bayes’ rule. The poker examples below are original applications, not measurements of the bots. [UC Berkeley, Probability Axioms](https://www.stat.berkeley.edu/~stark/SticiGui/Text/probabilityAxioms.htm)

Assume a player starts with strong hands 20% of the time, bets 80% of those, and bets 20% of other hands. Then `P(strong | bet) = (0.20 × 0.80) / [(0.20 × 0.80) + (0.80 × 0.20)] = 50%`. The bet changes a belief without proving a holding. Position and previous actions determine which initial assumptions are sensible. GTO Wizard’s information discussion likewise treats a range as something informed by cards and earlier decisions. [Poker: The Battle for Information](https://blog.gtowizard.com/poker-the-battle-for-information/)

Card removal is exact: AA has `choose(4,2) = 6` combinations before any ace is visible and `choose(3,2) = 3` after one is visible. AK goes from 16 to 12 combinations when you hold an ace. The frequency with which those combinations reach a betting line is a separate, uncertain quantity. Raven does not claim to fit a Bayesian opponent model from the user’s session; this lesson teaches the reasoning that a more elaborate model would require.

The draw counter counts each unseen card once even when it completes both a straight and a flush. With two private cards and three board cards visible, there are 47 unseen cards. A fixed nine-card set gives `9/47 = 19.1489%` on the turn and `1 − (38/47 × 37/46) = 34.9676%` by the river. With one card left, `9/46 = 19.5652%`. These are exact under a uniform unseen-card model based on the visible cards, before conditioning on any inferred hidden holdings. The count does not include every possible runner-runner improvement and is not the probability of winning. An opponent may have a better draw, share a completed straight, or improve to a full house. Ordinary flop calls do not guarantee a river card for one payment.

### Expected value and bluff pricing

MIT’s Will Ma course includes expected-value study material. Raven’s example is independently computed: with an assumed 30% equity, a £6 call and a £24 eligible final pot, `EV(call) = 0.30 × £24 − £6 = +£1.20`. Folding has zero additional cost at the current decision point. At 20% equity the same call has EV −£1.20. Exact arithmetic does not make the assumed equity accurate. [MIT, How to Win at Texas Hold’em Poker, study materials](https://ocw.mit.edu/courses/15-s50-how-to-win-at-texas-holdem-poker-january-iap-2016/pages/study-materials/)

Matt Hawrilenko’s original MIT lecture develops simplified betting games and whole-range reasoning. A pure bluff risking `B` into existing pot `P` has `EV = fP − (1−f)B` when it always loses if called. Thus its break-even fold probability is `B/(P+B)`. For £5 into £10 this is one third; at an assumed 40% folding rate, EV is £1. Distinguish that threshold from a defender’s required equity and from a bettor’s balanced bluff fraction. They answer different questions. The lesson examples were recalculated rather than copied from slide numerals. [Hawrilenko, Game Theory for Humans, MIT](https://ocw.mit.edu/courses/15-s50-poker-theory-and-analytics-january-iap-2015/resources/mit15_s50iap15_l8_decisions/)

Bill Chen’s MIT lecture supplies a primary explanation of equilibrium and mixing in simplified poker games, along with historical computer-solving methods. That supports teaching why different hand types can use the same action. It does not support labelling these heuristic bots “GTO,” treating random action selection as equilibrium, or applying two-player toy-game frequencies unchanged to multiway no-limit poker. [Chen, Game Theory and Poker Algorithms, MIT](https://ocw.mit.edu/courses/15-s50-poker-theory-and-analytics-january-iap-2015/resources/mit15_s50iap15_l7_gametheor/)

### Evidence about opponents, variance and decisions

Three folds from three chances do not establish a permanent 100% fold rate. Under an assumed 50% rate and independent identical situations, that observation occurs with probability `0.5³ = 12.5%`. Actual poker opportunities often differ by position, board and size, so independence and a single fixed rate are modelling assumptions. The UI encourages observations with denominators and context, rather than mind-reading or personality labels.

Short-session profit combines decision quality with a spread of possible outcomes. GTO Wizard’s variance article illustrates that spread, but Raven does not infer a confidence interval or future win rate from an arbitrary number of hands. A positive benchmark against a simple bot is also only evidence about that test. [GTO Wizard, Variance and Bankroll Management](https://blog.gtowizard.com/variance-and-bankroll-management/)

In the interview hosted on her own site, Annie Duke describes a winning hand she regarded as badly played because she misjudged how her opponent would respond. She uses that distinction to explain why results alone do not reconstruct decision quality. The resulting exercise asks the learner to write the price, plausible opposing hands and reason for acting before evaluating the runout. [Annie Duke, Playing the Cards You’re Dealt, 2018 interview transcript](https://www.annieduke.com/playing-the-cards-youre-dealt-the-art-of-decision-making-with-ex-poker-pro-annie-duke/)

The sunk-cost lesson connects a general behavioural result to a poker decision. Arkes and Blumer’s original experimental paper reports greater continuation after prior investment; the publisher abstract, rather than an inaccessible full text, was reviewed. Our application is explicit inference: past contributions affect the pot and information but do not justify a future negative-value payment. A £5 call into a £25 final eligible pot needs 20% equity with no further betting, regardless of how much the caller paid earlier. [Arkes & Blumer, The Psychology of Sunk Cost, 1985, DOI 10.1016/0749-5978(85)90049-4](https://www.sciencedirect.com/science/article/abs/pii/0749597885900494)

Jared Tendler’s own article describes anger expressed through reckless action or quieter frustration and recommends identifying specific patterns. He is identified as a mental-game coach, not a professional-player model. Raven’s practical routine is original: notice a rushed call or revenge raise, stop before the next hand, take a break, and return when you can again state the cards, price and plausible range. This is teaching about decision habits, not a clinical diagnosis or a promise that one routine solves emotional difficulty. [Jared Tendler, Surprising Facts About Tilt, 2023](https://jaredtendler.com/surprising-facts-about-tilt/)

### What the live coach implements

Each recommendation begins with a short action: Fold, Check, Call, Bet or Raise. One or two sentences describe the relevant hand and price. The expandable explanation contains the actual private/public cards, specific reasons, and independent formulae where useful:

- Calling price uses only the final pot the player can contest, including folded contributions and excluding inaccessible side pots.
- A draw shows its distinct nominal completions and next-card calculation. Two-card maths appears in live advice when the caller is all-in or every opponent is already all-in, so a later bet cannot force another payment or fold.
- Board-only or shared made hands are distinguished from private-card improvements. Unbeatable river hands are checked against every legal opposing pair from public information, without reading actual hidden cards.
- The random-opponent equity display never determines the advice. No exact profit is claimed for a current call without a defensible betting-range model.
- The chat guide has direct explanations for expected value, conditional ranges, sample size, sunk costs and frustration, along with contextual legality and hand questions. It is a local deterministic guide, not a general language model.

The coach’s opening families and postflop thresholds remain transparent, conservative heuristics. The apparent precision of a percentage is not presented as proof that the selected action is optimal. In particular, completion chance is not clean equity; considering a draw call from that count is a beginner guideline with explicit caveats, not a solved expected-value comparison. More advanced coaching would need validated range inference, future-action modelling and uncertainty estimates, followed by independent strategic evaluation.

### Coaching upgrade — 13 November 2026

The [saved development plan](raven-coach-plan.md) records the full roadmap and delivery checks. This release draws conditional teaching from Hungry Horse’s [public five-principle strategy post](https://www.linkedin.com/posts/hungryhorsepoker_poker-pokerstrategy-activity-7177786625194651649-tOgf) and [official program description](https://www.hungryhorsepoker.com/program-details). These support position-aware aggression, attention to opponent tendencies and explanations of why a play works under specified conditions. They do not establish a universal betting recipe. No private course or complete official video transcript was ingested; unread video titles and third-party summaries were not used as detailed strategy evidence.

The new strategy layer states a decision’s purpose, sizing, risks, alternatives, assumptions and confidence. Aggressive adjustments require matching observed response opportunities and conservative evidence checks. Low voluntary entry frequency is no longer treated as direct proof that a player overfolds to a bet. The precise thresholds and confidence gates are Raven’s implementation choices, not frequencies attributed to Hungry Horse.

New simulator and imported-hand reviews use snapshots from before the learner’s action. A disagreement with the reference strategy is conditional feedback, not an automatic mistake; a favourable result cannot establish that an action was good. Unknown opponent holdings and future board cards are excluded from the judgement. The importer validates a documented cash-game format through the rules engine and reports only supplied information.

The equity worker and opponents now model plausible holdings from public betting history, alongside the random-hand baseline. These authored likelihood weights are uncalibrated. They are useful for conditional practice but do not identify an opponent’s true range or prove profitable decisions. The earlier random-equity-only description above documents the previous implementation. Arithmetic explanations distinguish pot odds from expected profit and restrict minimum-defence discussion to its appropriate simplified setting; see GTO Wizard’s [mathematical misconceptions](https://blog.gtowizard.com/mathematical-misconceptions-in-poker/), [MDF and alpha](https://blog.gtowizard.com/mdf-alpha/) and [multiway guidance](https://blog.gtowizard.com/10-tips-multiway-pots-in-poker/).
# Compact live decision panel — 17 November 2026

The live table separates expected showdown share (fractional credit for ties) from the probability that at least one opponent holds a strictly better current hand. Before the flop only future showdown outcomes are shown. Estimates use authored, public-action-conditioned ranges and 800 sampled deals; they are not calibrated measurements of an opponent or solver outputs. All legal unknown two-card combinations are checked before saying no better current hand is possible. An example holding is labelled possible, not observed.

Call-price arithmetic includes the call in the final eligible pot and assumes no further betting. Different side-pot eligibilities require separate equities, so the UI suppresses the direct overall-equity comparison in those situations. Draw-completion percentages are not winning probabilities. Two-card completion is shown only when the player can see both cards without paying again.

Primary references checked for the wording and arithmetic: [PokerStars Learn: Pot Odds](https://www.pokerstars.com/poker/learn/lesson/pot-odds/), including future payments and implied odds; [PokerStars Learn: Calculating Outs](https://www.pokerstars.com/poker/learn/lesson/calculating-outs/), including the possibility that a completed draw still loses. The simulator’s separate win/tie/loss accounting is independently checked by exhaustive river enumeration in `tests/outcomes.test.js`.


## Opponent realism and shorter reviews — 17 November 2026

The latest research pass revisited [preflop range composition](https://blog.gtowizard.com/preflop-range-morphology/), [button calls](https://blog.gtowizard.com/playing-calls-from-the-button-in-cash-games/), [stack-to-pot ratio](https://blog.gtowizard.com/stack-to-pot-ratio/), and [multiway play](https://blog.gtowizard.com/10-tips-multiway-pots-in-poker/). Their common implication is contextual play: position, raise size, players still involved and effective remaining stacks change which combinations can continue. A single high-card strength cutoff misses small pairs, suited connectors, blind discounts and meaningful re-raises. Deeper stacks can support cheap speculative calls, but do not make all suited hands profitable. Multiway defence and bluffing should remain more selective. The exact ranges, mixtures and likelihood weights below are Raven's authored approximations, not frequencies copied from a professional or calibrated solver strategy.

The bot now uses hand-class ranges, distinct early-position baselines by table size, mixed value/light re-raises, normal-size blind defence, and explicit limits on expensive speculative calls. Short stacks can commit strong hands without leaving a token amount behind. Stronger levels condition their equity on public actions without subtracting a second blanket aggression penalty. Final calls use the actual eligible price; earlier-street calls retain a future-betting allowance. The public range sampler includes suited opening combinations, distinguishes opens from re-raises and keeps premiums possible in calling ranges. No rule chooses a winner, biases a deck, reads hidden opponent cards or targets a large pot.

The [PokerStars EPT Grand Final high-roller report](https://www.pokerstars.com/poker/learn/news/ept-grand-final-10k-single-entry-high-ro-161314/) includes both Kornuth's five-bet shove with Q♣T♠ into Nitsche's A♣K♠ and a three-way re-raised pot checked down on Q♥9♦6♥J♣2♦, where two A9 hands shared against 55. These observations demonstrate that aggressive and passive lines both occur at high stakes. They are individual hands, not a basis for inferring population frequencies or recreating either player's policy.

[Tournament ICM](https://blog.gtowizard.com/icm-basics/) depends on payouts and all relevant stacks; survival pressure often tightens calls, while covering stacks can apply pressure. [Ante-game guidance](https://blog.gtowizard.com/how_to_crush_ante_cash_games/) also depends on dead money actually being posted. Raven remains a no-ante, no-rake cash simulator with rebuys. It does not model payouts, eliminations, blind levels or tournament ICM. Those require a separate mode in the development plan; merely widening cash ranges would not implement them. The ICM article's example has a subtraction inconsistency (47% minus 37.5% is 9.5 percentage points); no implementation uses its stated 12-point difference.

Reviews now show Hand, Price and Verdict. New reviews preserve the decision-time range estimate, or compute a reproducible estimate from a redacted snapshot when the worker has not finished or a hand is imported. A loss does not grade the decision. Free-check folds remain clear errors; reasonable top-pair value bets are recognised as alternatives to checking; excessively large raises are flagged for size review rather than approved solely because the action was a raise. Final-call advice compares estimated equity and the price in both directions, with a margin and no direct comparison across differing side-pot eligibilities. Unknown ranges remain an uncertainty. The generic next-time paragraph and result slogan have been removed.

Validation: 93 automated checks pass, including 1,200 random legal hands, hidden-card isolation at all difficulty levels, side-pot/chip conservation, snapshot replay, priced blind defence, small-pair stack depth, AK re-raises and AA facing a huge three-bet. A separate 750-hand diagnostic uses the same shuffled deals before and after at 2/5/9 seats and 25/100/200 big-blind depths. It is a regression diagnostic, not professional-strength validation. In this small sample, heads-up flop frequency changed from 15.3% to 40.7%; five-seat/100bb postflop fold-to-bet changed from 58.3% to 48.7%, and the 90th-percentile pot from 16.02bb to 21bb. Five-seat/100bb preflop re-raise frequency did not increase in this sample (1.9% to 1.5%); individual policy cases, rather than a target frequency, verify the added re-raises. Full-ring preflop entry is tighter than before. No claim is made that every game configuration is looser or that these percentages match high-stakes professionals. Logs and full metrics are in ignored test-results/realism-* files.

## Remaining opponents, action order and stack planning — 17 November 2026

This follow-up distinguishes two useful pieces of information: being last in the postflop betting order and having a call that closes the current round. A big blind can close a preflop call while acting first after the flop. Another player still to respond creates a risk of a further raise. Earlier checks and calls change a plausible range without proving weakness. [GTO Wizard's response-to-squeezes analysis](https://blog.gtowizard.com/responding-to-bb-squeezes/) illustrates how position, folds and closing action affect continuation. Its examples are tournament-specific: Raven applies the concepts, not those exact ranges, to its no-ante cash game. The original opener's position is retained after folds.

The shared public-context calculation now records remaining contenders, active responders, pending actions, checks, position and effective stacks. Folded players are excluded from winning-hand comparisons while their contributions remain in the pot. All-in opponents remain contenders. The model never reads their actual cards. Cheap closing big-blind calls against late opens have wider authored defences; expensive calls retain their price and stack limits. Limps, small bets, large bets, calls and re-raises have different range weights. A larger bet can represent a more polarised range, so it does not universally imply that every bluff-catcher has less equity.

Checks retain strong holdings and possible traps. [GTO Wizard's capped-range discussion](https://blog.gtowizard.com/punish_the_unstudied_capped_ranges_and_bluffing_imbalances/) supports caution about assuming that a passive line excludes strong hands. Higher difficulty bots modestly increase selected heads-up pressure after checks; observed response adjustments still require matching opportunities and enough evidence. The precise weights and thresholds are authored choices, not measured professional frequencies.

The coach now uses a sufficiently sampled public range estimate to reconsider a conservative fold on the flop or turn, including modest pairs. Earlier-street continuation retains an allowance for position, future betting and players behind. A river call is no longer described as the final payment when another player can still raise. The compact table shows action context, effective stack, the chance someone is ahead now, and expected showdown share against those still involved. Terms are defined in the existing glossary.

Strong heads-up value hands can use a pot-growth sizing plan, limited by callable effective stacks. For pot P, remaining stack S and n remaining streets, the equal-fraction starting point is `((1 + 2S/P)^(1/n) - 1)/2`. Raven caps the proposed fraction and requires a strong value candidate; it does not automatically commit ordinary pairs. [Pot geometry](https://blog.gtowizard.com/pot-geometry/) motivates planning across streets, especially for strong polarised ranges. Weaker hands must still be willing to continue for a value bet to earn more.

The [fold-equity experiment](https://blog.gtowizard.com/the-value-of-fold-equity-experiment/) explains why fold percentage alone is insufficient: which hands fold and the value of checking both matter. Raven has no complete future-action search or explicit estimate of every size's continuing range, so its betting recommendations remain conditional. It does not force calls or large pots to hit a target statistic. Folded-card inference also remains incomplete: [HoldemResources' card-bunching explanation](https://www.holdemresources.net/blog/card-bunching-effects/) describes indirect information in folds; Raven does not model this distributional effect or subtract actual folded cards. The [Pluribus research paper](https://noambrown.com/papers/19-Science-Superhuman.pdf) describes trained strategies, search and empirical evaluation; Raven's heuristics do not establish comparable strength. Tournament ICM remains outside this cash-mode implementation.

Validation: 103 automated checks pass, including the existing 1,200 legal-hand regression and new closing-action, blind-price, remaining-opponent, small-bet/check-raise, earlier-street range-call and stack-sizing cases. Private-card isolation and exact side-pot settlement remain covered. The production build passes. Safari was refreshed and the 370px decision panel and final verdict inspected without overlapping text. The user's tracker was verified at zero hands, zero buy-ins and £0 results; fixtures and benchmarks did not add live hands.

The follow-up fixed-deal diagnostic used 150 hands per configuration (750 total). Full metrics: `test-results/context-realism-before.json` and `context-realism-after.json`. These small-sample comparisons are diagnostics, not accuracy targets or estimates of real-world player frequencies:

| Seats / depth | Flop reached, before → after | Fold to postflop bet | Showdown | 90th-percentile pot (bb) |
| --- | --- | --- | --- | --- |
| 2 / 100bb | 40.7% → 40.7% | 66.2% → 57.1% | 12.0% → 16.7% | 5.00 → 10.28 |
| 5 / 25bb | 24.0% → 26.0% | 55.6% → 47.3% | 7.3% → 8.7% | 6.00 → 12.10 |
| 5 / 100bb | 32.0% → 34.0% | 48.7% → 48.3% | 10.7% → 10.0% | 21.00 → 21.02 |
| 5 / 200bb | 32.7% → 34.7% | 50.0% → 51.7% | 10.0% → 8.7% | 21.02 → 28.00 |
| 9 / 100bb | 34.7% → 35.3% | 45.6% → 39.6% | 10.7% → 14.7% | 28.82 → 26.72 |

The changes do not uniformly reduce folds or increase pots: the deep five-seat sample folded more after bets, and nine-seat upper-tail pots were smaller. Targeted decision cases, chip conservation and privacy checks carry more weight than a desired aggregate outcome.
