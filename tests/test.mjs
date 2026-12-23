// Validity + determinism tests. Run: node tests/test.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decide } from "../main.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let checks = 0;
function assert(cond, msg) {
  checks++;
  if (!cond) throw new Error("FAIL: " + msg);
}
function checkAnswer(ans, size, ceiling, capacity, label) {
  if (ans === "pass") return;
  assert(/^[0-9]+$/.test(ans), `${label}: not pass/integer: ${ans}`);
  const bid = Number(ans);
  assert(bid > 3 * size, `${label}: bid ${bid} <= cost ${3 * size}`);
  assert(bid <= ceiling, `${label}: bid ${bid} > ceiling ${ceiling}`);
  assert(size <= capacity, `${label}: size ${size} > capacity ${capacity}`);
}

// 1. Every size/ceiling/capacity/seat/order combination is valid, and pass
//    is used exactly where no valid bid exists OR the margin is too thin
//    (pass is always legal); where no valid bid exists it MUST pass.
let bids = 0, passes = 0, forcedPasses = 0;
for (let order = 1; order <= 30; order++)
  for (let size = 1; size <= 5; size++)
    for (let ceiling = 8; ceiling <= 28; ceiling++)
      for (let capacity = 0; capacity <= 24; capacity++)
        for (let seat = 1; seat <= 2; seat++) {
          const ans = decide(order, size, ceiling, capacity, seat);
          checkAnswer(ans, size, ceiling, capacity, `o${order} s${size} c${ceiling} cap${capacity} seat${seat}`);
          const noValid = size > capacity || ceiling <= 3 * size;
          if (noValid) {
            forcedPasses++;
            assert(ans === "pass", `must pass o${order} s${size} c${ceiling} cap${capacity}, got ${ans}`);
          }
          if (ans === "pass") passes++; else bids++;
        }
assert(bids > 0, "strategy never bids on the full sweep");
console.log(`sweep: ${bids} bids, ${passes} passes (${forcedPasses} forced), all valid`);

// 2. Seat 2 shades one lower than seat 1 when profitable; never below cost+1.
for (let size = 1; size <= 5; size++)
  for (let ceiling = 8; ceiling <= 28; ceiling++) {
    const a = decide(10, size, ceiling, 24, 1);
    const b = decide(10, size, ceiling, 24, 2);
    if (a !== "pass" && b !== "pass")
      assert(Number(b) === Math.max(3 * size + 1, Number(a) - 1), `seat shade s${size} c${ceiling}: ${a} vs ${b}`);
  }
console.log("seat-2 shading: ok");

// 3. Run the real program on the kit examples (if present): validity,
//    at least one bid on the sweep, and byte-identical reruns.
const kitExamples = join(root, "..", "botarena-bidding-dec24-kit",
  "u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3-kit", "examples", "input");
let exampleFiles = [];
try { exampleFiles = readdirSync(kitExamples).filter((f) => f.endsWith(".in")).sort(); } catch {}
for (const file of exampleFiles) {
  const input = readFileSync(join(kitExamples, file), "utf8");
  const run = () => {
    const inDir = mkdtempSync(join(tmpdir(), "ba-in-"));
    const outDir = mkdtempSync(join(tmpdir(), "ba-out-"));
    writeFileSync(join(inDir, file), input);
    execFileSync(process.execPath, [join(root, "main.ts")], {
      env: { ...process.env, MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: outDir },
    });
    return readFileSync(join(outDir, file.replace(/\.in$/, ".out")));
  };
  const first = run();
  const second = run();
  assert(first.equals(second), `${file}: two runs differ`);
  const inLines = input.trim().split("\n");
  const n = Number(inLines[0]);
  const outLines = first.toString("utf8").trim().split("\n");
  assert(outLines.length === n, `${file}: ${outLines.length} answers for N=${n}`);
  let fileBids = 0;
  outLines.forEach((ans, i) => {
    const [, size, ceiling, capacity] = inLines[i + 1].split(" ").map(Number);
    checkAnswer(ans, size, ceiling, capacity, `${file} line ${i + 1}`);
    if (ans !== "pass") fileBids++;
  });
  assert(fileBids > 0, `${file}: no bids at all`);
  console.log(`example ${file}: ${n} answers, ${fileBids} bids, deterministic, all valid`);
}

console.log(`ALL TESTS PASSED (${checks} assertions)`);
