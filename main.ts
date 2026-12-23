// Strategy note (deterministic BotArena bidding):
// Each moment is judged on its own line: order, size, ceiling, capacity, seat.
// Cost is 3 points per capacity unit, so the most an order can earn per unit
// is (ceiling - 3*size) / size. Capacity (24) is scarce against 30 orders, so
// this bot guards it: it passes when even the ceiling earns too little per
// unit for how scarce capacity is against the orders left, and otherwise bids
// for a target profit per unit that rises with scarcity (bid higher, win less
// often, earn more per unit and keep capacity for better orders) and falls
// late or when capacity is plentiful (bid lower to actually spend capacity
// before the duel ends). The target is a fraction of the available margin, so
// rich orders are bid well under their ceiling (winning matters) while thin
// orders are only taken near their ceiling. Seat 1 wins ties, so from seat 2
// the bid shades one point lower when that still leaves a profit. No valid
// bid (size over capacity, or ceiling at or below cost) always passes.
// Pure arithmetic on the five input numbers: no randomness, no clock.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export function decide(
  order: number,
  size: number,
  ceiling: number,
  capacity: number,
  seat: number,
): string {
  const cost = 3 * size;
  const maxProfit = ceiling - cost;
  // Never invalid: no room in capacity, or no bid above cost fits the ceiling.
  if (size > capacity || maxProfit <= 0) return "pass";

  const ordersLeft = Math.max(1, 31 - order); // including this order
  const maxPerUnit = maxProfit / size;

  // Scarcity of capacity against the orders still to come. Early with a full
  // 24 units this is moderate; it rises as capacity drains faster than the
  // order count, and collapses when capacity could cover most of what is left.
  const cover = capacity / (ordersLeft * 1.2);
  const scarcity = Math.min(1, Math.max(0, 1 - cover));
  // Late in the duel unused capacity is worthless, so both the reserve and
  // the target margin ease off as the last orders approach.
  const lateFactor = 0.45 + 0.55 * Math.min(1, ordersLeft / 12);

  // Reserve: minimum profit per unit worth spending scarce capacity on.
  // Big orders tie up more of the pool, so they must clear a slightly
  // higher bar per unit than small, flexible ones.
  const reservePerUnit =
    (0.6 + 3.4 * scarcity) * lateFactor + 0.08 * (size - 1);
  if (maxPerUnit < reservePerUnit) return "pass";

  // Target profit per unit: a scarcity-scaled fraction of the margin on
  // offer. Scarce capacity bids nearer the ceiling; plentiful or late
  // capacity bids lower to win and spend down.
  const alpha = (0.34 + 0.4 * scarcity) * lateFactor;
  let targetPerUnit = alpha * maxPerUnit + 0.6;
  // Never aim below the reserve when the ceiling itself can pay it, and
  // never aim above what the ceiling can pay.
  targetPerUnit = Math.max(targetPerUnit, Math.min(reservePerUnit, maxPerUnit));
  targetPerUnit = Math.min(targetPerUnit, maxPerUnit);

  let bid = cost + Math.round(targetPerUnit * size);
  // Seat 2 loses ties, so shade one point to turn a tie into a win,
  // as long as the bid stays above cost.
  if (seat === 2 && bid - 1 > cost) bid -= 1;

  // Final clamp: the bid that leaves here is always valid.
  bid = Math.max(cost + 1, Math.min(ceiling, bid));
  return String(bid);
}

function main(): void {
  const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const files = readdirSync(inputDir).filter((f) => f.endsWith(".in")).sort();
  if (files.length === 0) return;
  const name = files[0];
  const text = readFileSync(join(inputDir, name), "utf8");
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  const n = Number.parseInt(lines[0], 10);
  const answers: string[] = [];
  for (let i = 0; i < n; i++) {
    const parts = (lines[i + 1] || "").trim().split(/\s+/).map(Number);
    const [order, size, ceiling, capacity, seat] = parts;
    answers.push(decide(order, size, ceiling, capacity, seat));
  }
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, name.replace(/\.in$/, ".out")), answers.join("\n") + "\n");
}

// Run only when executed directly (node main.ts), not when tests import decide.
if (process.argv[1] && process.argv[1].endsWith("main.ts")) {
  main();
}
