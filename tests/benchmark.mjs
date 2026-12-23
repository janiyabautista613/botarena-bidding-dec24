// Simulated-duel benchmark: our strategy vs simple baselines.
// Each duel: 30 orders (size 1-5, ceiling 8-28, seeded PRNG), both bots start
// with 24 capacity, lowest valid bid wins, seat 1 wins ties, winner spends
// the order's size and earns bid - 3*size. Every duel is played twice with
// seats swapped. Deterministic: fixed seed, no clock.
import { decide } from "../main.ts";

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const valid = (bid, size, ceiling, capacity) =>
  bid !== null && bid > 3 * size && bid <= ceiling && size <= capacity;

// Baselines receive the same moment our bot sees (order, size, ceiling,
// own capacity, own seat) and return a bid number or null for pass.
const baselines = {
  "cost+1": (o, size, ceiling, capacity) =>
    valid(3 * size + 1, size, ceiling, capacity) ? 3 * size + 1 : null,
  ceiling: (o, size, ceiling, capacity) =>
    valid(ceiling, size, ceiling, capacity) ? ceiling : null,
  midpoint: (o, size, ceiling, capacity) => {
    const bid = Math.floor((3 * size + ceiling) / 2) + (ceiling - 3 * size > 1 ? 0 : 1);
    return valid(bid, size, ceiling, capacity) ? bid : null;
  },
  "capacity-aware": (o, size, ceiling, capacity) => {
    const frac = capacity / 24;
    const bid = 3 * size + Math.max(1, Math.round((ceiling - 3 * size) * (1 - frac * 0.7)));
    return valid(bid, size, ceiling, capacity) ? bid : null;
  },
  "cost+2/unit": (o, size, ceiling, capacity) =>
    valid(5 * size, size, ceiling, capacity) ? 5 * size : null,
  "size>=3-midpoint": (o, size, ceiling, capacity) => {
    if (size < 3) return null;
    const bid = Math.floor((3 * size + ceiling) / 2) + (ceiling - 3 * size > 1 ? 0 : 1);
    return valid(bid, size, ceiling, capacity) ? bid : null;
  },
};

function playDuel(orders, baseline, ourSeat) {
  let ourCap = 24, theirCap = 24, ourProfit = 0, theirProfit = 0;
  orders.forEach(({ size, ceiling }, i) => {
    const order = i + 1;
    const theirSeat = ourSeat === 1 ? 2 : 1;
    const oursRaw = decide(order, size, ceiling, ourCap, ourSeat);
    const ours = oursRaw === "pass" ? null : Number(oursRaw);
    const theirs = baseline(order, size, ceiling, theirCap, theirSeat);
    const oValid = valid(ours, size, ceiling, ourCap);
    const tValid = valid(theirs, size, ceiling, theirCap);
    if (!oValid && !tValid) return;
    let weWin;
    if (oValid && !tValid) weWin = true;
    else if (!oValid && tValid) weWin = false;
    else if (ours !== theirs) weWin = ours < theirs;
    else weWin = ourSeat === 1; // seat 1 wins ties
    if (weWin) { ourCap -= size; ourProfit += ours - 3 * size; }
    else { theirCap -= size; theirProfit += theirs - 3 * size; }
  });
  return { ourProfit, theirProfit };
}

const DUELS = 2000;
for (const [name, baseline] of Object.entries(baselines)) {
  const rand = rng(20261224);
  let wins = 0, draws = 0, losses = 0, ourTotal = 0, theirTotal = 0;
  for (let d = 0; d < DUELS; d++) {
    const orders = Array.from({ length: 30 }, () => ({
      size: 1 + Math.floor(rand() * 5),
      ceiling: 8 + Math.floor(rand() * 21),
    }));
    // Same orders twice, seats swapped; the pair counts as one duel result.
    const a = playDuel(orders, baseline, 1);
    const b = playDuel(orders, baseline, 2);
    const ours = a.ourProfit + b.ourProfit;
    const theirs = a.theirProfit + b.theirProfit;
    ourTotal += ours; theirTotal += theirs;
    if (ours > theirs) wins++; else if (ours === theirs) draws++; else losses++;
  }
  console.log(
    `vs ${name.padEnd(18)} win ${(100 * wins / DUELS).toFixed(1)}% ` +
    `draw ${(100 * draws / DUELS).toFixed(1)}% loss ${(100 * losses / DUELS).toFixed(1)}% ` +
    `avg profit ours ${(ourTotal / DUELS).toFixed(2)} theirs ${(theirTotal / DUELS).toFixed(2)} ` +
    `(per seat-swapped pair, ${DUELS} duels)`,
  );
}
