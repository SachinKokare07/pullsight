import "dotenv/config";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  reviewFile,
  modelName,
  type ReviewedFinding,
} from "../review/reviewCode.js";

type Expected = { line: number; category: string };
type Case = {
  name: string;
  set: string;
  file: string;
  code: string;
  expected: Expected[];
};
type Score = { tp: number; fp: number; fn: number; dup: number; ms: number };
type Detail = {
  case: string;
  run: number;
  kind: "false_alarm" | "missed";
  line: number;
  category: string;
  message: string;
};

const CASES_DIR = join(process.cwd(), "eval", "cases");
const RESULTS_DIR = join(process.cwd(), "eval", "results");
const TOLERANCE = 1; // a finding may be this many lines away from the expected line
// "Something is missing" problems apply to a whole block, so allow a wider window.
const WIDE_CATEGORIES = new Set([
  "missing_error_handling",
  "missing_validation",
  "missing_index",
  "missing_tests",
]);
const WIDE_TOLERANCE = 3;
const DELAY_MS = 4000; // pause between model calls, to respect free-tier limits

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const repeats = Number(arg("repeats", "3"));
const label = arg("label", "unlabeled");
const onlySet = arg("set", "all");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Turn a whole file into the same patch format GitHub sends for a newly added file.
function toPatch(code: string): string {
  const lines = code.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
  return (
    `@@ -0,0 +1,${lines.length} @@\n` + lines.map((l) => `+${l}`).join("\n")
  );
}

function loadCases(): Case[] {
  return readdirSync(CASES_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      const def = JSON.parse(readFileSync(join(CASES_DIR, f), "utf8"));
      return {
        name: f.replace(/\.json$/, ""),
        set: def.set ?? "tuning",
        file: def.file,
        code: readFileSync(join(CASES_DIR, def.file), "utf8"),
        expected: def.expected as Expected[],
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function score(findings: ReviewedFinding[], expected: Expected[]) {
  const matched: boolean[] = expected.map(() => false);
  const near = (e: Expected, f: { line: number; category: string }) =>
    e.category === f.category &&
    Math.abs(e.line - f.line) <=
      (WIDE_CATEGORIES.has(e.category) ? WIDE_TOLERANCE : TOLERANCE);
  let tp = 0;
  let fp = 0;
  let dup = 0;
  const falseAlarms: ReviewedFinding[] = [];
  for (const f of findings) {
    const idx = expected.findIndex((e, i) => !matched[i] && near(e, f));
    if (idx >= 0) {
      matched[idx] = true;
      tp++;
    } else if (expected.some((e) => near(e, f))) {
      dup++; // same problem reported twice; the worker's dedupe removes these
    } else {
      fp++;
      falseAlarms.push(f);
    }
  }
  const missed = expected.filter((_, i) => !matched[i]);
  return { tp, fp, fn: missed.length, dup, falseAlarms, missed };
}

async function reviewWithRetry(file: string, patch: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await reviewFile(file, patch);
    } catch (err) {
      if (attempt >= 3) throw err;
      await sleep(10_000 * attempt);
    }
  }
}

const ratio = (a: number, b: number) =>
  b === 0 ? "n/a" : `${((a / b) * 100).toFixed(0)}%`;

async function main() {
  const cases = loadCases().filter(
    (c) => onlySet === "all" || c.set === onlySet,
  );
  console.log(
    `model=${modelName} label=${label} repeats=${repeats} cases=${cases.length} set=${onlySet}\n`,
  );

  const total: Score = { tp: 0, fp: 0, fn: 0, dup: 0, ms: 0 };
  let runs = 0;
  let failedRuns = 0;
  const perCase: Record<string, Score & { runs: number }> = {};
  const details: Detail[] = [];

  for (const c of cases) {
    const patch = toPatch(c.code);
    const sum: Score & { runs: number } = {
      tp: 0,
      fp: 0,
      fn: 0,
      dup: 0,
      ms: 0,
      runs: 0,
    };
    for (let r = 1; r <= repeats; r++) {
      const t0 = Date.now();
      try {
        const { findings } = await reviewWithRetry(c.file, patch);
        const s = score(findings, c.expected);
        sum.tp += s.tp;
        sum.fp += s.fp;
        sum.fn += s.fn;
        sum.dup += s.dup;
        sum.ms += Date.now() - t0;
        sum.runs++;
        for (const f of s.falseAlarms) {
          details.push({
            case: c.name,
            run: r,
            kind: "false_alarm",
            line: f.line,
            category: f.category,
            message: f.message,
          });
        }
        for (const m of s.missed) {
          details.push({
            case: c.name,
            run: r,
            kind: "missed",
            line: m.line,
            category: m.category,
            message: "",
          });
        }
      } catch (err) {
        failedRuns++;
        console.warn(
          `  ${c.name} run ${r} failed: ${(err as Error).message.slice(0, 120)}`,
        );
      }
      await sleep(DELAY_MS);
    }
    perCase[c.name] = sum;
    for (const k of ["tp", "fp", "fn", "dup", "ms"] as const)
      total[k] += sum[k];
    runs += sum.runs;
    console.log(
      `${c.name.padEnd(22)} [${c.set}] runs=${sum.runs} found=${sum.tp} missed=${sum.fn} false_alarms=${sum.fp} duplicates=${sum.dup}`,
    );
  }

  const report = {
    label,
    model: modelName,
    repeats,
    cases: cases.length,
    runs,
    failedRuns,
    precision: ratio(total.tp, total.tp + total.fp),
    recall: ratio(total.tp, total.tp + total.fn),
    falseAlarmsPerFile: runs ? (total.fp / runs).toFixed(2) : "n/a",
    avgSeconds: runs ? (total.ms / runs / 1000).toFixed(1) : "n/a",
    totals: total,
    perCase,
    details,
  };
  console.log("\n--- summary ---");
  console.log(`precision            ${report.precision}`);
  console.log(`recall               ${report.recall}`);
  console.log(`false alarms / file  ${report.falseAlarmsPerFile}`);
  console.log(`avg seconds / file   ${report.avgSeconds}`);
  console.log(`failed runs          ${failedRuns}`);

  console.log("\n--- details (check these by hand against the code) ---");
  if (details.length === 0) console.log("none");
  for (const d of details) {
    console.log(
      `${d.case} run ${d.run} ${d.kind.toUpperCase()} line ${d.line} ${d.category}${d.message ? ": " + d.message : ""}`,
    );
  }

  mkdirSync(RESULTS_DIR, { recursive: true });
  const out = join(
    RESULTS_DIR,
    `${label}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
  );
  writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(`\nsaved ${out}`);
}

await main();
