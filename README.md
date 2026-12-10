# Raven: Poker simulator & strategy coach

Raven is a JavaScript practice table for no-limit Texas Hold’em. Play against up to eight computer opponents, then replay a hand with a coach that explains each decision using only the information you had at the time.

![The nine-seat Raven Table with Gengar in the player's seat and all eight opponent sprites around the table](docs/gallery/nine-seat-table.png)

## Meet the table

Gengar sits at the bottom of the table. Starting on Gengar’s left and moving clockwise, each opponent gives you a different habit to practise reading.

| | | |
|:---|:---|:---|
| ![Gengar](docs/gallery/gengar.png)<br>**Gengar · Your seat**<br>You choose when to fold, call or raise. | ![Tyranitar](docs/gallery/tyranitar.png)<br>**Tyranitar · Patient**<br>Waits for stronger hands and bets mainly for value. | ![Zoroark](docs/gallery/zoroark.png)<br>**Zoroark · Tricky**<br>Mixes bet sizes, check-raises and slow-plays strong hands. |
| ![Charizard](docs/gallery/charizard.png)<br>**Charizard · Aggressive**<br>Opens more hands in late position and semi-bluffs with draws. | ![Mewtwo](docs/gallery/mewtwo.png)<br>**Mewtwo · Balanced**<br>Chooses starting hands carefully and mixes value bets with occasional bluffs. | ![Lucario](docs/gallery/lucario.png)<br>**Lucario · Range detective**<br>Uses the betting so far to narrow likely hands and sometimes checks a strong hand. |
| ![Rayquaza](docs/gallery/rayquaza.png)<br>**Rayquaza · Adaptive**<br>Adjusts aggression to its position and how opponents respond to bets. | ![Umbreon](docs/gallery/umbreon.png)<br>**Umbreon · Loose and passive**<br>Calls to see cheap flops and rarely makes a big bluff. | ![Garchomp](docs/gallery/garchomp.png)<br>**Garchomp · Disciplined**<br>Plays tight in early position and applies pressure with strong hands and selected draws. |

## Inside the coach

Raven sits beside the table. **Tips** explains the current decision using your cards, position, price to call and estimated equity. Switch to **GTO** to see where your hand falls in a starting range and how the range changes by seat.

| Live advice and the maths behind it | Positional starting-hand chart |
|:---|:---|
| ![Raven's Tips panel showing its suggested action, the price to call and an equity estimate](docs/gallery/live-coach.png) | ![Raven's GTO panel with a positional range selector and a grid of starting hands](docs/gallery/range-guide.png) |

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
