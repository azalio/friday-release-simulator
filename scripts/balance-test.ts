import { buildSolvableRun, hasSafePath, simulateMonotone } from "../lib/deck";
import cardsModule from "../lib/cards.json";
import type { EventCardData } from "../lib/data";

const CARDS: EventCardData[] = (cardsModule as { cards: EventCardData[] })
  .cards;

const TOTAL_WIN_MINUTES = 3860;
const MAX_SEED = 1000;

let passed = 0;
let failed = 0;
const failures: number[] = [];
let totalRetries = 0;
let retryCounted = 0;

for (let seed = 1; seed <= MAX_SEED; seed++) {
  const result = buildSolvableRun(seed);
  const { run: runIds, retries } = result;
  const run = runIds.map((id) => CARDS.find((c) => c.id === id)!);
  const totalTime = run.reduce((sum, c) => sum + c.timeMinutes, 0);

  if (totalTime < TOTAL_WIN_MINUTES) {
    console.error(
      `SEED=${seed}: total time ${totalTime} < ${TOTAL_WIN_MINUTES}`
    );
    failed++;
    failures.push(seed);
    continue;
  }

  if (runIds[0] !== "c001" || runIds[1] !== "c002" || runIds[2] !== "c003") {
    console.error(
      `SEED=${seed}: first three cards not c001→c002→c003, got ${runIds[0]}→${runIds[1]}→${runIds[2]}`
    );
    failed++;
    failures.push(seed);
    continue;
  }

  if (!hasSafePath(run)) {
    console.error(`SEED=${seed}: hasSafePath returned false`);
    failed++;
    failures.push(seed);
    continue;
  }

  if (!simulateMonotone(run, "left")) {
    console.error(`SEED=${seed}: monotone left did not lose`);
    failed++;
    failures.push(seed);
    continue;
  }

  if (!simulateMonotone(run, "right")) {
    console.error(`SEED=${seed}: monotone right did not lose`);
    failed++;
    failures.push(seed);
    continue;
  }

  passed++;
  totalRetries += retries;
  retryCounted++;
}

const avgRetries = retryCounted > 0 ? totalRetries / retryCounted : 0;

console.log(`\nBalance test results (seeds 1..${MAX_SEED}):`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);
console.log(`  Avg retries: ${avgRetries.toFixed(2)}`);
if (failures.length > 0) {
  console.log(`  Failed seeds: ${failures.join(", ")}`);
  process.exit(1);
}
if (avgRetries >= 10) {
  console.error(`  Average retries ${avgRetries} >= 10, FAIL`);
  process.exit(1);
}
console.log("  All seeds produce a valid solvable run. \u2713");
