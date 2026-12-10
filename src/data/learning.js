// Original teaching copy informed by the linked sources. Research reviewed 2026-10-16.
// Opponents are fictional heuristic models, not simulations endorsed by real players.
export const SOURCES = [
  {
    id: "rules",
    title: "PokerStars · Texas Hold’em rules",
    url: "https://www.pokerstars.com/poker/games/texas-holdem/",
    note: "Game structure, betting rounds and no-limit betting.",
  },
  {
    id: "betting",
    title: "PokerStars · Betting, side pots and heads-up",
    url: "https://www.pokerstars.com/help/articles/poker-rules-master/229153/",
    note: "Table stakes, split pots, kickers and heads-up action.",
  },
  {
    id: "tda",
    title: "Poker TDA · 2026 rules, version 1.1",
    url: "https://www.pokertda.com/view-poker-tda-rules/",
    note: "Tournament rules; shared betting conventions inform this cash-game simulator. Rules 21, 23, 36, 45 and 49.",
  },
  {
    id: "hands",
    title: "PokerStars Learn · Hand rankings",
    url: "https://www.pokerstars.com/poker/learn/lesson/poker-hand-rankings/",
    note: "Best five cards, kickers and equal-valued suits.",
  },
  {
    id: "position",
    title: "PokerStars Learn · Position",
    url: "https://www.pokerstars.uk/poker/learn/lesson/position/",
    note: "Information advantage and position-dependent hand selection.",
  },
  {
    id: "starting",
    title: "PokerStars Learn · Starting hands",
    url: "https://www.pokerstars.com/poker/learn/lesson/poker-starting-hands/",
    note: "Hand families; nine-handed chart examples are not copied into short-handed practice.",
  },
  {
    id: "potodds",
    title: "GTO Wizard · Pot odds",
    url: "https://blog.gtowizard.com/what-are-pot-odds-in-poker/",
    note: "Call / final pot; why future betting changes equity realization.",
  },
  {
    id: "outs",
    title: "PokerStars Learn · Pot odds and outs",
    url: "https://www.pokerstars.com/poker/learn/lesson/pot-odds/",
    note: "Draws and the approximate rule of two and four.",
  },
  {
    id: "implied",
    title: "GTO Wizard · The trouble with implied odds",
    url: "https://blog.gtowizard.com/the-trouble-with-implied-odds/",
    note: "Not every improving card wins; future payoff is not guaranteed.",
  },
  {
    id: "blockers",
    title: "GTO Wizard · Understanding blockers",
    url: "https://blog.gtowizard.com/understanding-blockers-in-poker/",
    note: "Card removal helps close decisions; opponent tendencies usually matter more.",
  },
  {
    id: "multiway",
    title: "GTO Wizard · Playing against two callers",
    url: "https://blog.gtowizard.com/playing-in-position-against-two-callers/",
    note: "Three-way examples: more checking and changed sizing, not automatic continuation betting.",
  },
  {
    id: "negreanu",
    title: "Daniel Negreanu · Bet sizing",
    url: "https://www.masterclass.com/classes/daniel-negreanu-teaches-poker/chapters/bet-sizing",
    note: "First-person lesson preview: reasons to bet and smaller bets on dry boards.",
  },
  {
    id: "thinking",
    title: "Daniel Negreanu · How to think at the table",
    url: "https://www.masterclass.com/classes/daniel-negreanu-teaches-poker/chapters/thinking-about-thinking",
    note: "First-person preview: structured decisions and avoiding results-oriented thinking.",
  },
  {
    id: "ivey",
    title: "Phil Ivey · Bluffing",
    url: "https://www.masterclass.com/classes/phil-ivey-teaches-poker-strategy/chapters/bluffing",
    note: "First-person preview: credible bluff lines, blockers and opponent response.",
  },
  {
    id: "polk",
    title: "Doug Polk · Bluffing explained",
    url: "https://upswingpoker.com/bluffing-in-poker-explained/",
    note: "Authored strategy: drawing bluffs, planning and a value/bluff mixture.",
  },
  {
    id: "selbst",
    title: "Vanessa Selbst · Improving your game",
    url: "https://www.pokerstars.com/poker/learn/news/vanessa-selbst-on-how-to-improve-your-ga-087924/",
    note: "2011 direct interview: adapting to position and opponents, understanding why a play works.",
  },
  {
    id: "little",
    title: "Jonathan Little · Cash-game study checklist",
    url: "https://jlsecrets.s3.amazonaws.com/cheatsheet/cash-game-cheat-sheet.pdf",
    note: "Own training material: ranges, effective stacks, value targets and hand review.",
  },
  {
    id: "cash",
    title: "PokerStars Learn · Cash games and tournaments",
    url: "https://www.pokerstars.com/poker/learn/lesson/tournaments-or-cash-games/",
    note: "Fixed cash stakes differ from escalating blinds and tournament payouts.",
  },
  {
    id: "variance",
    title: "PokerStars Learn · Bad beats and variance",
    url: "https://www.pokerstars.com/poker/learn/lesson/bad-beats-and-variance/",
    note: "Short-term results fluctuate even when decisions are sound.",
  },
  {
    id: "bankroll",
    title: "PokerStars Learn · Bankroll management",
    url: "https://www.pokerstars.com/poker/learn/lesson/poker-bankroll-management/",
    note: "Separate playing funds and understand risk; no fixed buy-in count guarantees safety.",
  },
  {
    id: "t7",
    title: "PokerGO / PGT · Negreanu’s ten-seven",
    url: "https://www.pgt.com/news/throwback-hands-daniel-negreanu-defends-his-favorite-hand",
    note: "Broadcaster identifies T7 as a personal favourite while reviewing a 2015 hand.",
  },
  {
    id: "t2",
    title: "World Poker Tour · Brunson’s ten-deuce",
    url: "https://www.worldpokertour.com/event/prime-wpt-prime-madrid-season-2023/updates/day-1B",
    note: "Official event coverage connects T2 to both of Brunson’s Main Event winning hands.",
  },
  {
    "id": "conditional",
    "title": "UC Berkeley · Conditional probability and Bayes’ rule",
    "url": "https://www.stat.berkeley.edu/~stark/SticiGui/Text/probabilityAxioms.htm",
    "note": "Primary statistics text: conditioning, complements, combinations and updating beliefs. Poker examples here are independently constructed."
  },
  {
    "id": "information",
    "title": "GTO Wizard · Poker as a battle for information",
    "url": "https://blog.gtowizard.com/poker-the-battle-for-information/",
    "note": "Ranges change with actions and card removal; public evidence is not knowledge of hidden cards."
  },
  {
    "id": "chen",
    "title": "Bill Chen at MIT · Game theory and poker algorithms",
    "url": "https://ocw.mit.edu/courses/15-s50-poker-theory-and-analytics-january-iap-2015/resources/mit15_s50iap15_l7_gametheor/",
    "note": "2015 guest lecture: equilibrium and mixed strategies in simplified games; not a solved strategy for this no-limit table."
  },
  {
    "id": "hawrilenko",
    "title": "Matt Hawrilenko at MIT · Game theory for humans",
    "url": "https://ocw.mit.edu/courses/15-s50-poker-theory-and-analytics-january-iap-2015/resources/mit15_s50iap15_l8_decisions/",
    "note": "Primary guest lecture: value/bluff balance, whole-range reasoning and conditioning on earlier actions."
  },
  {
    "id": "expected",
    "title": "Will Ma / MIT · Poker study materials",
    "url": "https://ocw.mit.edu/courses/15-s50-how-to-win-at-texas-holdem-poker-january-iap-2016/pages/study-materials/",
    "note": "Expected-value study material; Raven’s pound examples and arithmetic are independently calculated."
  },
  {
    "id": "duke",
    "title": "Annie Duke · Decisions and outcomes",
    "url": "https://www.annieduke.com/playing-the-cards-youre-dealt-the-art-of-decision-making-with-ex-poker-pro-annie-duke/",
    "note": "2018 interview transcript on her own site: a fortunate result can follow poor reasoning; opponent responses matter."
  },
  {
    "id": "tendler",
    "title": "Jared Tendler · Surprising facts about tilt",
    "url": "https://jaredtendler.com/surprising-facts-about-tilt/",
    "note": "Mental-game coach’s framework for anger and subtle frustration in performance; practical teaching, not a clinical finding."
  },
  {
    "id": "sunk",
    "title": "Arkes & Blumer · The psychology of sunk cost",
    "url": "https://www.sciencedirect.com/science/article/abs/pii/0749597885900494",
    "note": "Original 1985 experimental paper, publisher abstract. General decision research; the poker application is our inference."
  },
  {
    "id": "variance-model",
    "title": "GTO Wizard · Variance and bankroll management",
    "url": "https://blog.gtowizard.com/variance-and-bankroll-management/",
    "note": "Expected returns and the spread of outcomes; short samples do not certify skill or a future profit."
  },
];

const sources = (...ids) =>
  ids.map((id) => SOURCES.find((source) => source.id === id));

export const OPPONENTS = [
  {
    id: "rock",
    name: "Tyranitar",
    initials: "ES",
    style: "Patient value player",
    color: "#9eabbd",
    description:
      "Tyranitar enters fewer pots and usually wants a strong reason to build a big one. Practise taking inexpensive pots when he is cautious, then respecting sustained aggression.",
    traits: [
      "Selective starting hands",
      "Value-led betting",
      "Fewer speculative bluffs",
    ],
    inspiredBy:
      "Selective cash-game fundamentals; Jonathan Little’s discussion of ranges and value targets.",
    sources: sources("little", "starting"),
    lesson:
      "A quiet player can still bluff. Use the size, position and betting history to narrow a range; one raise does not reveal two exact cards.",
    modelNote:
      "Original conservative archetype. Not a claim that Jonathan Little always plays tightly.",
  },
  {
    id: "fox",
    name: "Zoroark",
    initials: "MF",
    style: "Creative small-pot player",
    color: "#e3ae77",
    description:
      "Zoroark explores more hands in position and uses smaller bets to contest pots. A cheap bet is not automatically weak: strong hands and bluffs can use the same size.",
    traits: [
      "Wider in late position",
      "Smaller bets",
      "Mixes draws and made hands",
    ],
    inspiredBy:
      "Daniel Negreanu’s dry-board sizing lessons and Vanessa Selbst’s position-aware adaptation.",
    sources: sources("negreanu", "selbst"),
    lesson:
      "Ask whether a small bet achieves the same purpose as a large one. With a medium-strength hand, checking can keep worse hands involved.",
    modelNote:
      "Original small-pot archetype. No measured frequency or literal copy of either professional.",
  },
  {
    id: "shark",
    name: "Charizard",
    initials: "KM",
    style: "Aggressive pressure player",
    color: "#bc9ee8",
    description:
      "Charizard competes for pots with value hands and selected bluffs. Expect more raises, but avoid responding by calling everything. Your price and the story of the hand still matter.",
    traits: ["More pressure", "Draws can become bluffs", "Larger value bets"],
    inspiredBy:
      "Phil Ivey’s purposeful bluffing lessons and Doug Polk’s use of drawing hands as bluff candidates.",
    sources: sources("ivey", "polk"),
    lesson:
      "Before bluffing, name a better hand that can fold. Before calling, identify plausible value hands as well as bluffs.",
    modelNote:
      "Original aggressive archetype. Its ability is not equivalent to Phil Ivey or Doug Polk.",
  },
  {
    id: "owl",
    name: "Mewtwo",
    initials: "NV",
    style: "Measured mixed strategy",
    color: "#7dc9bc",
    description:
      "Mewtwo mixes caution and aggression, considers price, and avoids using one action for every hand type. Practise decisions against a range rather than a single guessed holding.",
    traits: ["Price-aware calls", "Mixed actions", "Position matters"],
    inspiredBy:
      "Doug Polk’s value/bluff planning and GTO Wizard’s pot-odds and blocker explanations.",
    sources: sources("polk", "potodds", "blockers"),
    lesson:
      "A mixed strategy can check strong hands and bet weak ones. Look for the whole range that fits the action.",
    modelNote:
      "Heuristic mixture, not a solved equilibrium strategy or proven professional-strength opponent.",
  },
  {
    id: "station", name: "Umbreon", initials: "LP", style: "Loose passive caller", color: "#7dc9bc",
    description: "Umbreon enters many cheap pots, calls readily and seldom makes large bluffs. Practise finding value targets and avoiding unnecessary bluffs.",
    traits: ["Frequent cheap calls", "Less raising", "Few pure bluffs"],
    inspiredBy: "General opponent-specific value betting and bluff selection.",
    sources: sources("potodds", "polk"),
    lesson: "A player who calls frequently may pay your strong hands. That tendency does not prove every call is weak, or that a rare raise is always the nuts.",
    modelNote: "Original practice archetype with authored frequencies, not a measured population or professional replica.",
  },
  {
    id: "carrel", name: "Lucario", initials: "LU", style: "Range detective", color: "#7db9e6",
    description: "Lucario weighs the betting sequence and selects pressure with attention to position and blockers. It cuts back on bluffs when enough comparable public responses show frequent calls.",
    traits: ["Reads the betting line", "Selected pressure", "Protects checking hands"],
    inspiredBy: "Charlie Carrel’s own A♠6♠ hand explanation, balanced against Adrian Mateos’s account of calling Carrel’s 7♦3♦ bluff. These tournament examples inform reasoning, not a literal cash-game strategy or physical tells.",
    sources: [
      { title: "Carrel explains a planned bluff", url: "https://www.pokernews.com/strategy/charlie-carrel-analyzes-bluff-100k-super-high-roller-27842.htm" },
      { title: "Mateos describes calling Carrel’s bluff", url: "https://www.cardplayer.com/cardplayer-poker-magazines/66362-scott-blumstein-wins-2017-wsop-30-17/articles/23137-final-table-takedown-adrian-mateos-becomes-youngest-player-to-win-three-world-series-of-poker-gold-bracelets" },
    ],
    lesson: "A bluff needs a plausible target that folds. A blocker removes some possible opposing hands; it does not guarantee a fold. Selected dramatic hands cannot establish someone’s long-run frequencies.",
    modelNote: "An authored practice model inspired by verified accounts, not a Carrel replica. Its frequencies and ability have not been calibrated to his play.",
  },
  {
    id: "goone", name: "Rayquaza", initials: "RQ", style: "Adaptive pressure", color: "#7fcda0",
    description: "Rayquaza applies more heads-up pressure in position when observed responses support it. It checks some strong hands out of position and seeks value against frequent callers.",
    traits: ["Position-aware betting", "Evidence before exploits", "Strong hands can check"],
    inspiredBy: "Marc Goone / Hungry Horse Poker’s first-person bet-sizing interview. The implementation uses conditional teaching and an original evidence threshold; it does not assume every opponent shares the tendencies he describes.",
    sources: [
      { title: "Marc Goone explains bet sizing", url: "https://www.cardplayer.com/cardplayer-poker-magazines/66553-tyler-ninja-blevins-37-23/articles/25224-marc-goone-explains-how-to-properly-size-your-bets" },
      { title: "Full publisher interview · pages 38–40", url: "https://media.cardplayer.com/assets/magazines/000/066/553/pdf/37_23_web.pdf" },
      { title: "Original cash footage · K♥Q♣ from 1:40", url: "https://www.youtube.com/watch?v=TKA83V4UBFo&t=100s" },
    ],
    lesson: "In position means acting after your opponent on that betting round. A check can contain a strong hand. Change your strategy when comparable observations support a tendency, not because one hand fits a story.",
    modelNote: "Public teaching and a limited documented hand sample only. Complete cash-game footage and the private curriculum have not been ingested. This is not a Goone replica.",
  },
  {
    id: "sentinel", name: "Garchomp", initials: "GC", style: "Disciplined value", color: "#94a4d2",
    description: "Garchomp uses tighter early-position selection, measured bets and occasional drawing-hand pressure. A useful reference opponent as the table grows.",
    traits: ["Tighter early seats", "Value first", "Price-aware calls"],
    inspiredBy: "General public range and pot-odds teaching; an original practice archetype.",
    sources: sources("potodds", "starting"),
    lesson: "With more players still to act, weak starting hands are more likely to face stronger hands or a raise. Position and the price still matter.",
    modelNote: "No claim to copy a specific professional or solve the game.",
  },
];

export const LESSONS = [
  {
    id: "first-hand",
    title: "Your first hand",
    level: "Start here",
    body: "You receive two private cards. Up to five shared cards arrive: three on the flop, one on the turn and one on the river. Betting happens before the flop and after each stage. Win by making every opponent fold, or by having the best five-card hand at showdown.",
    example:
      "The board shows K♣ 8♦ 3♠, then 2♥, then Q♠. Everyone may use these same five cards.",
    takeaway:
      "Follow the action one street at a time. You do not have to play every hand.",
    sources: sources("rules"),
  },
  {
    id: "best-five",
    title: "Only your best five cards count",
    level: "Start here",
    body: "From weakest to strongest: high card, pair, two pair, three of a kind, straight, flush, full house, four of a kind, straight flush. A royal flush is the highest straight flush. Use zero, one or both hole cards. Suits have equal rank; compare kickers only when they belong to the best five.",
    example:
      "On A♠ K♦ Q♣ J♥ 10♠, every remaining player has an ace-high straight. A pair in your hand cannot improve it, so the pot is shared.",
    takeaway:
      "Compare complete five-card hands, never just your two private cards.",
    sources: sources("hands"),
  },
  {
    id: "actions",
    title: "Fold, check, call or raise",
    level: "Start here",
    body: "Fold gives up this pot. Check passes without paying and is available only when nothing is owed. Call matches what you owe, up to your stack. A bet starts the wagering; a raise increases an existing wager. “Raise to £6” means your total contribution on this street becomes £6.",
    example:
      "You have already posted £1. An opponent raises to £3. Calling costs £2 more. If that raise increased the wager by £2, a full re-raise must reach at least £5.",
    takeaway: "Read the amount to call and the total raise size before acting.",
    sources: sources("rules", "betting"),
  },
  {
    id: "position",
    title: "Acting last is an advantage",
    level: "Foundation",
    body: "The dealer button moves around the table. After the flop, the first active player left of the button acts first. Acting later gives you more information, so you can usually play more starting hands. With two players, the button posts the small blind, acts first before the flop and last afterwards.",
    example:
      "On the button, everyone checks to you. You can take a free card with a draw or bet when your hand benefits from it.",
    takeaway:
      "Notice your position before looking for a reason to enter the pot.",
    sources: sources("position", "betting"),
  },
  {
    id: "ranges",
    title: "Choose hands, then think in ranges",
    level: "Foundation",
    body: "A range is a collection of plausible hands. Big pairs and strong high-card combinations are easier to play than disconnected low cards. Suited connectors can make strong draws, but need an appropriate price and stack depth. Widen selectively in later position; tighten when the action becomes stronger.",
    example:
      "An early raise and a re-raise should usually make you more cautious with A9 than a single button opening raise would.",
    takeaway:
      "“They might have AK” is a possibility, not a complete hand-reading plan.",
    sources: sources("starting", "little"),
  },
  {
    id: "pot-odds",
    title: "Know the price of a call",
    level: "Foundation",
    body: "Divide your call by the pot after your call. That is the break-even share you need when no future betting remains and there is no rake. Your chance depends on the opponent’s range. Before the river, future bets can prevent you from realizing all of your raw equity.",
    example:
      "There is £12 in the middle. An opponent bets £6. You call £6 to make a £24 final pot: £6 / £24 = 25%.",
    takeaway:
      "A half-pot bet offers 25%; a pot-size bet offers about 33%. These are prices, not your actual chances.",
    sources: sources("potodds"),
  },
  {
    id: "draws",
    title: "Count clean outs",
    level: "Foundation",
    body: "An out is an unseen card that improves you to a winning hand. A four-card flush draw has nine cards of that suit left unseen, but some can still lose to a better hand. As a quick approximation, multiply clean outs by two for one card, or by four for both turn and river.",
    example:
      "Nine flush outs on the flop give about 19% to hit on the turn and about 35% by the river. You only get both cards for one price when further betting cannot force another payment.",
    takeaway:
      "Do not use the two-card draw chance to justify a one-card call automatically.",
    sources: sources("outs", "implied"),
  },
  {
    id: "value",
    title: "Bet with a purpose",
    level: "Build your game",
    body: "A value bet aims to get called by worse hands. A bluff aims to make better hands fold. Before the river, bets can also deny equity or combine immediate folds with a chance to improve. Having the best hand is not enough reason to bet if every worse hand will fold.",
    example:
      "With a strong top pair, ask which weaker pairs or draws might call. If you cannot name a realistic target, consider checking.",
    takeaway: "Before moving chips, finish the sentence: “I want them to …”",
    sources: sources("negreanu", "little"),
  },
  {
    id: "bluff",
    title: "Bluff with a reason",
    level: "Build your game",
    body: "Useful bluff candidates often have little showdown value but can improve, such as flush or straight draws. A credible bluff follows the same betting story as your strong hands. River bluffs need better hands to fold; merely holding a weak hand does not make betting good.",
    example:
      "A♠ 5♠ on K♠ 8♠ 2♦ can win by making an opponent fold or by improving to a flush. That is a semi-bluff, not a guaranteed winning play.",
    takeaway:
      "Name your target fold. Against players who rarely fold, favour getting paid with value hands.",
    sources: sources("ivey", "polk"),
  },
  {
    id: "board",
    title: "Read the board, not just your pair",
    level: "Build your game",
    body: "A dry board has fewer obvious draws; a connected or suited board offers more ways to improve. The same pair can be comfortable on one board and vulnerable on another. With several opponents, more ranges can connect with the board, so automatic continuation bets become less attractive.",
    example:
      "K♣ 7♦ 2♠ is much drier than J♠ 10♠ 9♦. A large bet means something different on each, especially into multiple opponents.",
    takeaway: "Ask which hands improved when each new community card arrives.",
    sources: sources("negreanu", "multiway"),
  },
  {
    id: "stacks",
    title: "Stack depth changes the plan",
    level: "Build your game",
    body: "The effective stack heads-up is the smaller stack available at the start of the decision. Deep stacks allow larger future wins and losses; short stacks leave less room to manoeuvre. Implied odds are possible future winnings when you improve. Reverse implied odds are future losses when you improve but remain second best.",
    example:
      "You hold £200 and your opponent £30 at £0.50/£1. Only £30 each can be contested between you, so you are effectively 30 big blinds deep.",
    takeaway:
      "Speculative hands need a realistic payoff, not just the hope of making something pretty.",
    sources: sources("implied", "little"),
  },
  {
    id: "opponents",
    title: "Observe, then adapt",
    level: "Think ahead",
    body: "Notice who enters many pots, who raises and who continues against pressure. An aggressive opponent can still hold a strong hand; a quiet opponent can bluff. Blockers remove possible cards from an opponent’s range, but they do not outweigh strong evidence that an opponent rarely bluffs.",
    example:
      "If you hold A♠ on a three-spade board, nobody else holds A♠. That removes ace-high flushes from their range, but they can still have many strong hands.",
    takeaway:
      "Start with price, range and observed tendencies. Add blocker details after the basics.",
    sources: sources("selbst", "blockers"),
  },
  {
    id: "review",
    title: "Judge decisions before results",
    level: "Think ahead",
    body: "Good calls can lose and bad calls can win. Review what was knowable when you acted: your hand, position, stacks, opponents’ actions and price. A later miracle card cannot make an earlier fold wrong. Choose one decision to understand after each practice session.",
    example:
      "You fold a weak hand and the flop would have made you trips. That is not evidence that playing it was profitable before the flop.",
    takeaway: "Ask “Was my reasoning sound?” before asking “Did I win?”",
    sources: sources("thinking", "duke", "variance"),
  },
  {
    id: "money",
    title: "Understand your £ tracker",
    level: "Think ahead",
    body: "Raven Table uses practice pounds. Your profit is cash returned plus your remaining stack, minus all buy-ins and top-ups. A top-up is new capital, not a win. Short sessions are noisy, and winning against these practice opponents does not establish a real-world edge. Cash-game blinds stay fixed until you change settings.",
    example:
      "Buy in for £100, add £50, then finish with £135: £135 − £150 = a £15 loss.",
    takeaway:
      "Keep results honest and review decisions separately from the balance.",
    sources: sources("cash", "bankroll", "variance"),
  },
  {
    "id": "exact-outs",
    "title": "Calculate draw chances exactly",
    "level": "Practise the reasoning",
    "body": "Put the cards you can see to one side. On the flop, 47 are unknown; on the turn, 46 are unknown. For a fixed set of improving cards, divide that count by the unknown cards for the next-card chance. Two-card probability is one minus the chance of missing twice. These calculations count completions, not necessarily wins.",
    "example": "With nine nominal flush outs: next turn = 9/47 = 19.1%. From the turn to the river = 9/46 = 19.6%. From the flop through both cards = 1 − (38/47 × 37/46) = 35.0%.",
    "takeaway": "Outs × 2 and × 4 are rough memory aids. A normal flop call may buy only one card; a later bet can cost more.",
    sources: sources("outs", "conditional"),
  },
  {
    "id": "expected-value",
    "title": "Calculate the value of a call",
    "level": "Practise the reasoning",
    "body": "Expected value means the average gain or loss if an equivalent decision were repeated. With no further bets and no rake: EV(call) = equity × final eligible pot − call. Equity is your average share, including ties. Folding has zero additional cost from this decision point; chips already committed are in the pot.",
    "example": "Assume 30% equity, a £6 call and a £24 final pot. EV = 0.30 × £24 − £6 = +£1.20. If equity were only 20%, EV would be −£1.20. The uncertain range matters.",
    "takeaway": "The arithmetic can be exact while the assumed equity is uncertain. A positive average does not guarantee this hand wins.",
    sources: sources("expected"),
  },
  {
    "id": "bluff-price",
    "title": "Calculate how often a bluff must work",
    "level": "Practise the reasoning",
    "body": "For a pure bluff with no chance of winning when called, you either win the existing pot or lose the new bet. Break-even fold probability = bet / (pot + bet). This threshold concerns the opponent folding; it is different from how often you should choose to bluff.",
    "example": "Bet £5 into £10. Break-even folds = £5/£15 = 33.3%. If everyone folds 40% of the time, EV = 0.40 × £10 − 0.60 × £5 = +£1. Those are assumed response rates, not a prediction about this table.",
    "takeaway": "A profitable bluff needs a realistic folding response. A draw adds other outcomes when called.",
    sources: sources("hawrilenko", "polk"),
  },
  {
    "id": "update-beliefs",
    "title": "Update a range when someone bets",
    "level": "Practise the reasoning",
    "body": "Conditional probability means a chance after considering new evidence. Bayes’ rule weights the hands a player could start with by how likely each hand is to take the observed action. A bet can make strong hands more likely without proving that the player has one.",
    "example": "Assume 20% strong hands and 80% other hands. Strong hands bet 80%; other hands bet 20%. After a bet: (0.20 × 0.80) / [(0.20 × 0.80) + (0.80 × 0.20)] = 50% strong hands.",
    "takeaway": "The example’s frequencies are assumptions. Use position, actions and repeated observations to improve them; never treat a guess as hidden-card knowledge.",
    sources: sources("conditional", "information"),
  },
  {
    "id": "combinations",
    "title": "Count hands a card removes",
    "level": "Practise the reasoning",
    "body": "A hand type can have several card combinations. Before seeing any cards there are six combinations of AA, four of suited AK and twelve of offsuit AK. Cards in your hand and on the board remove impossible combinations. That changes what an opponent can hold, not whether they must fold.",
    "example": "Before seeing an ace, AA has 4 × 3 / 2 = 6 combinations. Holding one ace leaves 3 × 2 / 2 = 3. AK falls from 4 × 4 = 16 combinations to 3 × 4 = 12.",
    "takeaway": "Count only combinations that also fit the opponent’s actions; equally possible cards do not imply equally likely betting hands.",
    sources: sources("conditional", "blockers"),
  },
  {
    "id": "sample-size",
    "title": "Three folds do not prove a habit",
    "level": "Practise the reasoning",
    "body": "Track both the action and how many comparable opportunities you observed. Position, opponent count and bet size change the situation, so do not merge every fold into one certainty. Short winning or losing sessions also contain substantial chance variation.",
    "example": "If someone folds 50% of the time in identical, independent situations, three folds in a row happen 0.5 × 0.5 × 0.5 = 12.5% of the time. Seeing three folds does not prove their true rate is 100%.",
    "takeaway": "Treat early reads as tentative. Describe the evidence: “folded three of three times to this size,” not “always folds.”",
    sources: sources("conditional", "variance-model"),
  },
  {
    "id": "sunk-cost",
    "title": "Already-paid chips are not a reason to call",
    "level": "Practise the reasoning",
    "body": "A sunk cost is a cost that cannot be recovered simply by refusing the next payment. In poker, your earlier chips are already in the pot. They change the available reward, but the next decision still compares the extra cost with your chance of winning. This applies general decision research to poker.",
    "example": "Whatever you paid earlier, a £5 call that makes a £25 final eligible pot needs £5/£25 = 20% equity with no later bets. “I already put in £10” does not replace that calculation.",
    "takeaway": "Ask whether the next payment is worthwhile from here, not whether folding makes the earlier payment feel wasted.",
    sources: sources("sunk", "potodds"),
  },
  {
    "id": "tilt",
    "title": "Notice when emotion changes your play",
    "level": "Practise the reasoning",
    "body": "Frustration can show up as revenge raises, rushed calls or losing interest in the price. Mental-game coach Jared Tendler discusses both obvious anger and quieter forms of frustration. Identify the change in your decisions rather than calling every loss “tilt.”",
    "example": "After losing with aces, you want to call the next big bet just to get even. Stop before the next hand, take a break, then return when you can name your cards, the price and a plausible opposing range.",
    "takeaway": "This is a practice routine, not a diagnosis. The previous loss does not make you more likely to win the next independent hand.",
    sources: sources("tendler", "duke"),
  },
  {
    "id": "mixed-strategy",
    "title": "Why the same action can hide different hands",
    "level": "Practise the reasoning",
    "body": "If every bet means a strong hand, opponents can fold their weaker hands easily. Including selected bluffs gives them harder decisions. Game-theory lectures by Bill Chen and Matt Hawrilenko explain mixed strategies through simplified games and whole ranges. Randomly clicking buttons is not a balanced strategy.",
    "example": "A player may bet both a strong pair and a missed draw on the river. When deciding whether to call, compare how many plausible value hands and bluffs take that line, then consider the price.",
    "takeaway": "Raven’s opponents mix actions using rules and randomness; their frequencies are not a solved equilibrium.",
    sources: sources("chen", "hawrilenko"),
  },
];

export const GLOSSARY = [
  {
    term: "All-in",
    definition:
      "Committing every chip currently in your stack. You can win only pots you contributed to.",
  },
  {
    term: "Ante",
    definition:
      "A forced contribution separate from the blinds. This cash-practice game uses no ante.",
  },
  {
    term: "Big blind (BB)",
    definition:
      "The larger forced bet before the cards are played. Also a useful unit for stack size.",
  },
  {
    term: "Small blind (SB)",
    definition:
      "The smaller forced bet, normally left of the button. Heads-up, the button posts it.",
  },
  {
    term: "Bluff",
    definition: "A bet or raise intended to make a better hand fold.",
  },
  {
    term: "Blocker",
    definition:
      "A card you hold that removes combinations from another player’s possible hands.",
  },
  {
    term: "Board",
    definition: "The shared community cards: flop, turn and river.",
  },
  {
    term: "Button",
    definition:
      "The dealer marker. Its seat acts last after the flop when still in the hand.",
  },
  {
    term: "Buy-in",
    definition: "The practice money you put on the table to start playing.",
  },
  {
    term: "Check",
    definition:
      "Pass the action without betting when no additional chips are owed.",
  },
  {
    term: "Continuation bet",
    definition:
      "A bet on the flop by the player who took the final aggressive action before the flop.",
  },
  {
    term: "Draw",
    definition:
      "A hand that needs future cards to make a straight, flush or another stronger holding.",
  },
  {
    term: "Effective stack",
    definition:
      "Heads-up, the smaller of the two stacks that can be wagered against each other.",
  },
  {
    term: "Equity",
    definition:
      "Your expected share of the pot at showdown against specified hands or ranges, including ties.",
  },
  {
    term: "Expected value (EV)",
    definition:
      "The average gain or loss of a decision over repeated equivalent situations.",
  },
  {
    term: "Flop",
    definition:
      "The first three community cards, dealt together after preflop betting.",
  },
  {
    term: "Fold equity",
    definition:
      "The value gained from the possibility that opponents fold to your bet.",
  },
  {
    term: "Heads-up",
    definition:
      "Two players at the table, or two players still contesting a pot.",
  },
  {
    term: "Hole cards",
    definition: "Your two private cards in Texas Hold’em.",
  },
  {
    term: "Implied odds",
    definition:
      "Possible future winnings if your hand improves, in addition to the money already in the pot.",
  },
  {
    term: "Kicker",
    definition:
      "A card outside a matched group that breaks a tie when it belongs to the best five-card hand.",
  },
  { term: "Multiway", definition: "A pot contested by three or more players." },
  { term: "Nuts", definition: "The best possible hand on the current board." },
  {
    term: "Out",
    definition:
      "An unseen card that would improve your hand to a winner. Some apparent outs are not clean.",
  },
  {
    term: "Pot odds",
    definition:
      "The price of a call compared with the pot you can win. Break-even share = call / pot after calling.",
  },
  {
    term: "Range",
    definition:
      "A collection of hands a player could plausibly hold, sometimes with different frequencies.",
  },
  {
    term: "Rake",
    definition:
      "A real cardroom’s fee taken from pots. Raven Table practice has no rake.",
  },
  { term: "River", definition: "The fifth and final community card." },
  {
    term: "Semi-bluff",
    definition: "A bluff with a drawing hand that can improve if called.",
  },
  {
    term: "Showdown",
    definition:
      "Comparing eligible hands after betting is complete to determine who wins each pot.",
  },
  {
    term: "Side pot",
    definition:
      "An additional pot among players who contributed more than an all-in opponent.",
  },
  {
    term: "Three-bet / 3-bet",
    definition:
      "A re-raise. Before the flop, the big blind is the first bet, an open-raise the second, and a re-raise the third.",
  },
  {
    term: "Tilt",
    definition:
      "Emotions changing decisions in ways that undermine your usual reasoning.",
  },
  { term: "Turn", definition: "The fourth community card." },
  { term: "Value bet", definition: "A bet seeking calls from worse hands." },
  {
    term: "Variance",
    definition:
      "The natural spread of results around their long-run expectation.",
  },
  {"term": "Conditional probability", "definition": "The chance of an event after taking specified evidence into account; for example, a hand being strong given that its owner bet."},
  {"term": "Bayes’ rule", "definition": "A way to update beliefs: weight each possibility by how likely it was to produce the evidence, then compare those weights."},
  {"term": "Nominal out", "definition": "A card that completes an identified draw, but may still tie or lose; it is not automatically a winning out."},
  {"term": "Sunk cost", "definition": "A past payment that cannot be recovered by changing the current decision. Previous chips are part of the pot, not a separate reason to call."},
  {"term": "Outcome bias", "definition": "Judging a decision mainly by its result instead of the information and reasoning available when it was made."},
  {"term": "Combination / combo", "definition": "One specific pair of hole cards. A hand family such as AK contains multiple combinations."},
  {"term": "Sample size", "definition": "How many relevant observations support an estimate. A few hands rarely justify a confident opponent label."},
  {"term": "Mixed strategy", "definition": "Choosing different actions with specified probabilities. A mixture is not necessarily an equilibrium or a good strategy."},
];

export const PRO_STUDIES = [
  {
    name: "Daniel Negreanu",
    focus: "Size bets with a purpose",
    finding:
      "In his published lesson preview, Negreanu distinguishes value bets from bluffs and explains why smaller bets can suffice on dry boards. His thinking lesson stresses a repeatable process and judging decisions without hindsight.",
    application:
      "Informs Zoroark’s small-pot identity and Raven’s decision-first teaching. It does not establish fixed betting frequencies.",
    sources: sources("negreanu", "thinking"),
  },
  {
    name: "Phil Ivey",
    focus: "Make the bluff believable",
    finding:
      "Ivey’s lesson preview asks which better hands can fold and whether the betting sequence represents the strength claimed. Blockers and stack awareness appear in his lesson.",
    application:
      "Informs Charizard’s purposeful pressure identity. No private hand histories, tell recognition or claim of Ivey-level performance.",
    sources: sources("ivey"),
  },
  {
    name: "Doug Polk",
    focus: "Plan a value-and-bluff mixture",
    finding:
      "Polk’s authored article explains why a betting range needs bluffs and why drawing hands make useful candidates earlier in a hand.",
    application:
      "Informs Mewtwo’s mixed actions and the semi-bluff lesson. Published general ideas are not a solved strategy for this table.",
    sources: sources("polk"),
  },
  {
    name: "Vanessa Selbst",
    focus: "Adapt to the actual table",
    finding:
      "In a 2011 direct interview, Selbst describes playing tighter with aggressive opponents on her left and expanding play in favourable position. She stresses understanding why a line works.",
    application:
      "Supports position-dependent play and avoiding the misleading stereotype that an aggressive professional always attacks.",
    sources: sources("selbst"),
  },
  {
    name: "Jonathan Little",
    focus: "Find realistic value targets",
    finding:
      "His cash-game checklist asks players to consider ranges, effective stacks, the worse hands that can call, opponent tendencies and post-session review.",
    application:
      "Informs Tyranitar’s teaching identity and the lessons on value, stacks and review. Tyranitar is not a model of Little’s personal style.",
    sources: sources("little"),
  },
  {
    "name": "Annie Duke",
    "focus": "Review reasoning before the outcome",
    "finding": "In a first-person interview she describes winning a hand after misjudging how an opponent would respond. She distinguishes the quality of the decision from the luck of the result.",
    "application": "Informs the review exercise: reconstruct the available evidence before judging the final cards. This is teaching, not an opponent model.",
    sources: sources("duke"),
  },
  {
    "name": "Bill Chen",
    "focus": "Use game theory with clear limits",
    "finding": "His 2015 MIT lecture introduces equilibrium and mixed strategies through simplified poker games, then discusses computer-solving methods.",
    "application": "Supports explaining why value and bluffs can share an action. Raven does not implement the algorithms or equilibrium strategy described in the lecture.",
    sources: sources("chen"),
  },
  {
    "name": "Matt Hawrilenko",
    "focus": "Think about the whole range",
    "finding": "His MIT lecture derives betting trade-offs in toy games, then considers how actions and card removal change the distribution of possible hands.",
    "application": "Supports range-based explanations and worked bluff mathematics. Original examples are recalculated; a simplified game is not a universal betting chart.",
    sources: sources("hawrilenko"),
  },
  {
    "name": "Jared Tendler · mental-game coach",
    "focus": "Identify the decision affected by frustration",
    "finding": "His own article describes anger that becomes reckless aggression as well as quieter frustration that disrupts focus. He recommends identifying the specific pattern.",
    "application": "Informs a brief pause-and-review routine. Tendler is included as a coach, not represented as a professional-player archetype or clinical authority for the app.",
    sources: sources("tendler"),
  },
];

export const FAMOUS_HANDS = [
  {
    player: "Daniel Negreanu",
    hand: "10–7",
    kind: "Documented favourite",
    story:
      "PokerGO’s 2018 review calls ten-seven one of Negreanu’s personal favourites and examines a hand from the 2015 Super High Roller Bowl.",
    lesson:
      "A personal favourite has no special probability. Position, price and ranges still decide whether to play it.",
    sources: sources("t7"),
  },
  {
    player: "Doyle Brunson",
    hand: "10–2",
    kind: "Famous winning hand",
    story:
      "WPT’s official event coverage connects ten-deuce to Brunson’s two consecutive WSOP Main Event winning hands. This is a historical association, not a recommended opening hand.",
    lesson:
      "A memorable winner can still be a weak starting hand. Do not copy a highlight without its context.",
    sources: sources("t2"),
  },
];
