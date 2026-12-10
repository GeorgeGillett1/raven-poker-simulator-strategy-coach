# Raven: Poker simulator & strategy coach

Raven is a JavaScript practice table for no-limit Texas Hold’em. Play against up to eight computer opponents, then replay a hand with a coach that explains each decision using only the information you had at the time.

## Inside a hand

Suppose an opponent bets £6 into a £12 pot. Calling costs £6 to contest a final pot of £24, so you need 25% equity to break even if the call closes the action and there is no further betting. Raven shows that calculation and uses Monte Carlo sampling to estimate your share of the pot against plausible opponent hands. Earlier bets affect which hands it considers likely.

The eight opponents use different opening ranges, bet sizes and bluffing frequencies. The coach teaches game theory optimal (GTO) concepts such as minimum defence frequency with worked examples and positional range charts. The charts are authored teaching references. All chips at the practice table are simulated.

## Run it locally

Install Node.js 22.13 or later, then run:

```sh
npm ci
npm run dev
```

Open [the practice table](http://127.0.0.1:5178) and choose **Deal hand**. To explore the coach without playing a full hand, choose **History → Review a hand with Raven → Use example**. The app runs locally and saves hand histories in your browser.

## Explore the implementation

- [Poker engine](src/poker/engine.js) handles betting rounds, legal actions, side pots and showdowns
- [Preflop policy](src/poker/preflop-policy.js) models opening ranges and responses to raises by position
- [Equity worker](src/equity-worker.js) estimates equity off the main browser thread
- [Decision review](src/decision-review.js) reconstructs the information available at each decision and explains alternative plays
- [Tests](tests/) cover game rules, opponent behaviour and coaching feedback. Run them with `npm test`. For a production build, run `npm run build`

See the [research notes](research/poker-research.md) for the assumptions behind the strategies. Card artwork credits and font licences are included in [public/cards/english](public/cards/english/) and [public/fonts](public/fonts/).
