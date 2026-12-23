# BotArena Bidding — deterministic strategy

![rank](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3/janiyabautista613/botarena-bidding-dec24/rank.svg)
![reward](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3/janiyabautista613/botarena-bidding-dec24/reward.svg)

Entry for the make.fun bounty **"Write a deterministic BotArena bidding
strategy"** (`u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3`):
a sealed-bid delivery duel over 30 orders, 24 capacity units, cost 3 points
per unit, lowest valid bid wins, seat 1 wins ties, seats swapped for the
rematch.

## Strategy

Each moment (`order size ceiling capacity seat`) is answered from that line
alone, by pure arithmetic — no randomness, no clock, so two runs write the
same bytes.

- **Never invalid.** Pass when `size > capacity` or `ceiling <= 3*size`
  (no bid above cost fits); every bid is clamped into `(3*size, ceiling]`.
- **Margin per unit is the currency.** An order can earn at most
  `(ceiling - 3*size) / size` per capacity unit. Capacity is scarce against
  30 orders, so the bot passes when even the ceiling earns less per unit
  than a reserve that rises as capacity drains faster than the order count
  (and is slightly higher for large orders, which tie up more of the pool).
- **Scarcity-scaled target.** Otherwise it bids for a target profit per unit
  equal to a scarcity-scaled fraction of the margin on offer: scarce
  capacity bids nearer the ceiling (win less, earn more per unit, preserve
  capacity for richer orders); plentiful or late capacity bids lower to win
  and spend capacity down before the duel ends. Rich orders are bid well
  under their ceiling; thin orders only near it.
- **Seat shading.** Seat 1 wins ties, so from seat 2 the bid shades one
  point lower whenever that still leaves a profit above cost.

## Layout

- `main.ts` — the entry. Node 22, no dependencies. Reads the only `.in`
  file in `MAKEFUN_INPUT_DIR` (fallback `/input`) and writes the same-id
  `.out` in `MAKEFUN_OUTPUT_DIR` (fallback `/output`): N lines, each
  `pass` or a whole-number bid.
- `tests/test.mjs` — validity over every order/size/ceiling/capacity/seat
  combination (157,500 moments, forced passes where no valid bid exists),
  seat-2 shading, and the kit's public examples run twice for
  byte-identical determinism.
- `tests/benchmark.mjs` — simulated duels vs simple baselines.

## Run

```sh
MAKEFUN_INPUT_DIR=<in> MAKEFUN_OUTPUT_DIR=<out> node main.ts
node tests/test.mjs
node tests/benchmark.mjs
```

## Benchmark

2,000 seeded duels per baseline (30 orders, size 1–5, ceiling 8–28, 24
capacity each), every duel played twice with seats swapped; profit is
`bid - 3*size` summed over the pair.

| Baseline | Win | Draw | Loss | Avg profit (ours / theirs) |
| --- | ---: | ---: | ---: | ---: |
| cost+1 | 100.0% | 0.0% | 0.0% | 115.80 / 18.64 |
| ceiling | 96.3% | 0.1% | 3.7% | 192.78 / 97.51 |
| midpoint | 99.8% | 0.0% | 0.2% | 148.72 / 64.45 |
| capacity-aware | 99.5% | 0.1% | 0.5% | 166.35 / 68.71 |
| cost+2/unit | 15.2% | 1.4% | 83.5% | 74.43 / 89.27 |
| size>=3-midpoint | 100.0% | 0.0% | 0.0% | 166.59 / 49.75 |

The aggressive cost+2/unit bidder wins more duels by filling its capacity
early at thin margins; this strategy trades those duels for far higher
profit against every other style. Validity and determinism — what this
bounty grades — hold on every combination and every public example.

## License

MIT (see `LICENSE`).
