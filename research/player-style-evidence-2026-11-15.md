# Player-inspired opponent evidence

Research date: 15 November 2026. Scope: public, primary accounts of Charlie Carrel and Marc Goone (Hungry Horse Poker), with implementation guidance for Raven’s cash-game practice opponents. This is an evidence map, not a claim to reproduce either person’s complete strategy or current playing strength.

## What was actually inspected

- Original PokerNews interview coverage of Carrel explaining his own hand against David Peters.
- Card Player’s original interview with Adrian Mateos about a hand he played against Carrel; complete street-by-street account and Mateos’s reasoning.
- PokerStars’ own event reporters’ account of another Carrel/Peters hand.
- PokerNews’s original 2022 WSOP live report of a Goone/Brand hand, compared with its separate news recap.
- The complete Goone interview in Card Player volume 37, issue 23, printed pages 38–40. The publisher’s PDF was downloaded and its text read locally because the article page was intermittently inaccessible.
- Hungry Horse’s official program description, official YouTube episode metadata, and the original episode’s public storyboard frames around its first cash hand.

No private course was accessed. No entire professional hand database was obtained. Searches found many reposts, automated summaries and commentary articles; these were discovery aids, not substitutes for reading the primary account. YouTube’s public page for Goone’s first low-stakes episode loaded, but its advertised captions endpoint returned no caption text and its transcript endpoint returned an error. Original public storyboard frames were subsequently retrieved and visually inspected. These verify selected displayed cash-hand actions, not uninterrupted footage or spoken explanations. Do not turn chapter labels or gaps between frames into invented action histories.

## Actual hand C1: Carrel plans pressure across two streets

**Primary account:** [PokerNews’s interview with Charlie Carrel, 5 May 2017](https://www.pokernews.com/strategy/charlie-carrel-analyzes-bluff-100k-super-high-roller-27842.htm). The hand occurred on the last hand of Day 1 of the €100,000 Monte Carlo Super High Roller.

Carrel held A♠6♠ in the hijack, opened, then called Peters’s button three-bet. A K–7–4 flop with two hearts checked through. On a 3 turn creating a second, non-spade flush draw, Carrel bet two-thirds pot and Peters called. A river 7 completed the backdoor flush; Carrel’s line included a shove. He explained the turn bet as preparation for river pressure, considered how his value hands would be perceived, and considered the blocker effects in the pocket pairs he assigned Peters.

The article does not give full exact suits, effective stacks, preflop amounts or a clear final outcome; these must stay unspecified. Carrel himself described the preflop call as loose and context-dependent. This supports reasoning about ranges and consistent betting sequences, not automatic suited-ace calls or mandatory river shoves. Tournament incentives and the end-of-day context do not transfer unchanged to Raven’s cash game.

## Actual hand C2: Carrel’s pressure gets called

**Primary account:** [Card Player’s original Adrian Mateos interview, 10 August 2017](https://www.cardplayer.com/cardplayer-poker-magazines/66362-scott-blumstein-wins-2017-wsop-30-17/articles/23137-final-table-takedown-adrian-mateos-becomes-youngest-player-to-win-three-world-series-of-poker-gold-bracelets), first hand, 2017 WSOP $10,000 heads-up semifinal.

Mateos opened the button to 50,000 with J♥8♥. Carrel three-bet to 175,000 with 7♦3♦; Mateos called. On 9♣8♠4♦, Carrel bet 150,000 into 350,000 and was called. He bet 300,000 into 650,000 on the 2♣ turn and was called again. On Q♠, Carrel shoved, putting Mateos’s remaining 648,000 at risk into 1,250,000. Mateos called and won. Mateos described expecting a wide aggressive range while acknowledging insufficient heads-up history to know its exact composition.

The call price is 648,000 / (1,250,000 + 648,000 + 648,000) ≈ 25.45%. That is a break-even showdown share, not proof that the read was correct beforehand. This is a useful counterexample to “more aggression equals more skill.” Preserve value hands in aggressive ranges, avoid indiscriminate bluffing, and adjust when opponents keep calling. One disclosed bluff cannot establish a long-run bluff frequency.

## Actual hand C3: an unshown hand is not evidence of a bluff

**Primary account:** [PokerStars’ Monte Carlo Day 1 live report, 27 April 2017](https://www.pokerstars.com/poker/learn/news/shr-day1-pokerstars-championship-monte-carlo-166100/), the entry immediately before “6:10pm: Three small pots.”

On Q♥J♦7♣, Peters checked and called Carrel’s 6,000. Peters check-called 13,000 on J♣. On 4♠ he checked, Carrel bet 42,000, and Peters folded. The report does not reveal Carrel’s cards, starting pot, preflop line or exact effective stack. This verifies a sequence of increasing wagers and a fold, but does not establish whether Carrel was bluffing. Raven must likewise distinguish observed actions from guessed holdings.

## Actual hand G1: Goone commits with aces

**Primary account:** [Matt O’Halloran’s original PokerNews live report, 4 July 2022](https://www.pokernews.com/tours/wsop/2022-wsop/main-event/day1b/?page=24), “Goone Scores Early Knockout,” Level 1: 100/200 with a 200 ante.

The reporter picked up action with over 15,000 in the pot on 5♦6♦8♥. Dennis Brand shoved from the cutoff; Goone considered and called with A♣A♦ against K♦K♠. The turn was 8♠ and the river a 4; Goone reached 120,000 and Brand was eliminated. Exact preflop sizing and Goone’s seat are absent. This is evidence of strong-value commitment, not a sufficient basis for a calling-frequency model.

**Source conflict:** The [separate PokerNews recap](https://www.pokernews.com/news/2022/07/aces-kings-wsop-main-event-41574.htm) reports 4♦ on the river, while the live report has 4♥. The rank and outcome agree; the suit is unresolved. Do not publish a fully specified replay or a suit-sensitive analysis from these accounts. The post-outcome knowledge that Brand held kings must never enter a simulated decision.

## Actual cash hand G2: Goone applies turn pressure with king-high

**Primary source:** [Hungry Horse Poker’s original episode, 22 August 2024, starting around 1:40](https://www.youtube.com/watch?v=TKA83V4UBFo&t=100s), “$100/hr at LOW STAKES Poker?! | Ep 1.” Inspected the original video’s public 320×180 storyboard frames at ten-second intervals, with enlarged crops for card reading.

The overlays identify Goone as the lojack with K♥Q♣ and the opponent as the big blind. Around 1:40, a raise and call are displayed. At 2:00, T♣8♦5♠ is displayed with Goone’s $50 bet. At 2:10–2:20, the board gains 3♠ and the displayed pot is $190. At 2:30–2:40, Goone’s $200 bet appears, followed by the opponent’s fold and a winning highlight for Goone. No river or opponent’s cards are shown.

This documents a turn wager slightly larger than the displayed pot with unpaired king-high, followed by a fold. The increased pot is consistent with a called flop bet; the call and intervening checks were not separately visible in sampled frames. Effective stacks, exact blinds/rake and spoken rationale were not verified. This supports conditional pressure as an observed behaviour, not a universal instruction to overbet missed overcards or proof of the opponent’s range.

## Goone’s first-person strategy teaching

**Primary source:** [Craig Tapscott’s original Goone interview, 24 October 2024](https://www.cardplayer.com/cardplayer-poker-magazines/66553-tyler-ninja-blevins-37-23/articles/25224-marc-goone-explains-how-to-properly-size-your-bets); full [publisher PDF, printed pp. 38–40](https://media.cardplayer.com/assets/magazines/000/066/553/pdf/37_23_web.pdf).

Goone describes heads-up in-position flop sizing aimed at opponents who raise strong hands and call weaker ones. Out of position, he describes checking more often, including strong hands, to take advantage of excessive stabs and weak check-backs. He explicitly qualifies this as adapting to mistakes, not an instruction to always check or always bet.

The interview’s 7♦4♦3♥ and J♦9♦2♣ boards are teaching/test scenarios, not sufficiently documented casino hands Goone played. His reported player samples and hours were not independently audited. Assertions about population behaviour are his observations, not universally verified probabilities. In Raven, checking must retain some strong hands; a check cannot categorically erase sets, two pair or top pair.

**Identity/context:** [Hungry Horse’s official program description](https://www.hungryhorsepoker.com/program-details) identifies Marc Goone and Gethen Jacobs as its operators and focuses on live cash-game learning. This establishes source identity, not independently verified winnings or simulator strength.

## Mapping evidence into Raven

The following are **original implementation recommendations**, not measured professional frequencies:

| Practice tendency | Behaviour worth implementing | Necessary condition or limit |
| --- | --- | --- |
| Carrel-inspired pressure | Wider candidate bluffs; consider the public betting sequence, blockers and the opponent’s likely continuing hands | Do not automatically barrel; reduce bluffs against observed callers and in multiway pots; a successful fold does not reveal the folded cards |
| Goone-inspired adaptation | More heads-up in-position pressure when comparable evidence shows folds; more out-of-position checking, including strong hands | Do not infer capped ranges from a single check; preserve traps and react to position, board and size |
| Value focus | Choose a larger legal value size against repeatedly observed calls when worse hands can plausibly continue | Hand strength is relative to a range and board, not simply a hand-category number |
| Stronger difficulty | Improve position awareness, equity estimation, price discipline, public-history range inference and conservative response to repeated patterns | Higher aggression alone is not higher skill; sampling more hands alone is not calibrated strategic competence |
| Weaker difficulty | Reduce history use and introduce bounded, legal strategic errors | Never alter deck randomness, expose hidden cards or permit illegal actions |

Observed behaviour should use opportunities and denominators: calls/folds facing comparable bets, voluntary preflop entries, raises, and known public betting sequences. Sparse samples should stay close to a baseline. Simulated bots cannot see facial expressions, physical tells or intentions. Do not infer bluffs from unrevealed cards or from a short-session win rate. Difficulty should affect all seats consistently while preserving individual style.

## Acceptance and remaining evidence work

This review verifies three Carrel hand accounts, one Goone tournament account with a flagged suit discrepancy, selected displayed actions from one original Goone cash hand, and detailed first-person Goone teaching. It does **not** satisfy a claim to have exhaustively analyzed either player or verified two complete Goone cash hands. Before stronger claims, inspect uninterrupted original cash footage and narration, transcribe action amounts and positions, cross-check displayed cards, include unsuccessful hands, and test independent scenarios. Selected dramatic hands have selection bias and cannot supply a full frequency model.

The simulator should say that styles are inspired by researched tendencies. It should not call any difficulty a professional clone, solver, or guarantee of a particular win rate. Validation must cover legal play, conservation of chips, privacy, 2–9-seat action order, identical-state difficulty differences, and adaptation to controlled public histories. Runtime and win-rate diagnostics against simple opponents are useful but cannot certify professional playing strength.
