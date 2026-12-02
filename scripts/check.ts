// pnpm check [--modes a,b] [--workers N] [-- <vitest args>]
//
// Runs each mode once and checks it is a fair comparison: every mode runs the same tests with the
// same results, each test file loads the DOM and Testing Library its mode names (configs/lib/
// probe.ts), and the fastforks modes really reuse processes.
//
// Each mode's log, JSON report and run summary go to results/raw/<mode>/, and the comparison is
// rendered from those. So `--modes x` runs only x and still compares it with every other mode's
// saved whole-suite run (from the same setup). Once every mode has one, results/check.md and the
// README are rewritten. A whole-suite run also leaves the mode's module cache warm, so `pnpm bench`
// skips that mode's warmup. Runs with Vitest filters go to results/raw/partial/ and touch nothing
// else.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";
import {
  ALL_MODES,
  DEFAULT_WORKERS,
  MODES,
  type Mode,
  assertSetUp,
  checkout,
  dateRange,
  describeSetup,
  formatSeconds,
  markWarm,
  outputs,
  parseModes,
  root,
  runEnv,
  syncConfigs,
  vitestArgs,
} from "./lib.ts";

const { values, positionals: filters } = parseArgs({
  options: {
    modes: { type: "string" },
    workers: { type: "string", default: String(DEFAULT_WORKERS) },
  },
  allowPositionals: true,
});
const modes = parseModes(values.modes);
const workers = Number(values.workers);
const out = outputs(filters);

assertSetUp();
syncConfigs();

type Status = "passed" | "failed" | "skipped";

interface ModeResult {
  mode: Mode;
  date: string;
  code: number | null;
  wallSeconds: number;
  peakRssBytes: number | null;
  files: number;
  failedFiles: Array<{ file: string; message: string }>;
  tests: Map<string, { status: Status; message?: string }>;
  probes: number;
  processes: number;
}

/** Vitest's JSON report (Jest's format) → one entry per test, keyed by file and full name. */
function readReport(path: string): Pick<ModeResult, "files" | "failedFiles" | "tests"> {
  const report = JSON.parse(readFileSync(path, "utf8"));
  const tests = new Map<string, { status: Status; message?: string }>();
  const failedFiles: ModeResult["failedFiles"] = [];
  for (const file of report.testResults) {
    const name = relative(checkout, file.name);
    // A file that failed outside its tests (an import error, a failing probe).
    if (file.status === "failed" && file.message) failedFiles.push({ file: name, message: file.message });
    for (const test of file.assertionResults) {
      const status: Status = test.status === "passed" || test.status === "failed" ? test.status : "skipped";
      // Some files repeat a full name (shared conformance suites, `it.each`): number the repeats.
      let key = `${name} › ${test.fullName}`;
      for (let n = 2; tests.has(key); n++) key = `${name} › ${test.fullName} #${n}`;
      tests.set(key, { status, message: test.failureMessages?.[0] });
    }
  }
  return { files: report.testResults.length, failedFiles, tests };
}

// One mode's run, saved next to its report so later runs can compare against it without rerunning it.
interface RunInfo {
  date: string;
  setup: string[];
  code: number | null;
  wallSeconds: number;
  peakRssBytes: number | null;
  probes: number;
  processes: number;
}

const started = new Date().toISOString();
const setup = describeSetup({ workers, filters });

for (const mode of modes) {
  const dir = join(out.raw, mode);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const report = join(dir, "report.json");
  const probe = join(dir, "probe.jsonl");
  const log = join(dir, "vitest.log");

  const args = vitestArgs(mode, {
    workers,
    extra: ["--reporter", "default", "--reporter", "json", "--outputFile", report, ...filters],
  });
  // macOS's /usr/bin/time -l reports the peak RSS of Vitest and the workers it reaps.
  const timed = process.platform === "darwin" && existsSync("/usr/bin/time");
  process.stdout.write(`${mode}: running… `);
  const start = performance.now();
  const fd = openSync(log, "w");
  const run = spawnSync(timed ? "/usr/bin/time" : process.execPath, timed ? ["-l", process.execPath, ...args] : args, {
    cwd: checkout,
    env: runEnv({ BENCH_PROBE: probe }),
    stdio: ["ignore", fd, fd],
  });
  const wallSeconds = (performance.now() - start) / 1000;
  const rss = /(\d+)\s+maximum resident set size/.exec(readFileSync(log, "utf8"));
  const pids = existsSync(probe)
    ? readFileSync(probe, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line).pid as number)
    : [];
  if (!existsSync(report)) throw new Error(`${mode}: Vitest wrote no report (exit ${run.status}). See ${relative(root, log)}`);
  const info: RunInfo = {
    date: started,
    setup,
    code: run.status,
    wallSeconds,
    peakRssBytes: rss ? Number(rss[1]) : null,
    probes: pids.length,
    processes: new Set(pids).size,
  };
  writeFileSync(join(dir, "run.json"), `${JSON.stringify(info, null, 2)}\n`);
  // A whole-suite run, failing tests or not, leaves the mode's module cache full for `pnpm bench`.
  if (out.whole) markWarm(mode);

  const tests = readReport(report).tests;
  const count = (s: Status) => [...tests.values()].filter((t) => t.status === s).length;
  console.log(
    `${count("passed")} passed, ${count("failed")} failed, ${count("skipped")} skipped, ${formatSeconds(wallSeconds)}`,
  );
}

/** A mode's saved run, if it has one from this setup. */
function load(mode: Mode): ModeResult | undefined {
  const dir = join(out.raw, mode);
  if (!existsSync(join(dir, "run.json")) || !existsSync(join(dir, "report.json"))) return undefined;
  const info: RunInfo = JSON.parse(readFileSync(join(dir, "run.json"), "utf8"));
  if (JSON.stringify(info.setup) !== JSON.stringify(setup)) return undefined;
  return { mode, ...info, ...readReport(join(dir, "report.json")) };
}

// Whole-suite runs compare every mode that has a saved whole-suite run, so `--modes x` reruns only
// x. Filtered runs compare only the modes they ran.
const results = (out.whole ? ALL_MODES : modes).flatMap((mode) => load(mode) ?? []);
const complete = out.whole && results.length === ALL_MODES.length;

// ---------------------------------------------------------------------------------------------
// Compare every mode with jsdom (or the first mode, if jsdom has no run).

const baseline = results.find((r) => r.mode === "jsdom") ?? results[0];
const problems: string[] = [];
const md: string[] = [
  "# Base UI: does every mode run the same tests?",
  "",
  `\`pnpm check${out.whole ? "" : ` ${process.argv.slice(2).join(" ")}`}\`, ${dateRange(results.map((r) => r.date))}`,
  "",
  ...setup,
  "",
  "| mode | DOM | Testing Library | pool | files | passed | failed | skipped | processes | wall time | peak RSS |",
  "| --- | --- | --- | --- | --: | --: | --: | --: | --: | --: | --: |",
];
for (const r of results) {
  const count = (s: Status) => [...r.tests.values()].filter((t) => t.status === s).length;
  const { dom, testingLibrary, pool } = MODES[r.mode];
  const rss = r.peakRssBytes === null ? "–" : `${Math.round(r.peakRssBytes / 2 ** 20)} MiB`;
  md.push(
    `| ${r.mode} | ${dom} | ${testingLibrary} | ${pool} | ${r.files} | ${count("passed").toLocaleString("en")} | ${count("failed")} | ${count("skipped").toLocaleString("en")} | ${r.processes} | ${formatSeconds(r.wallSeconds)} | ${rss} |`,
  );
}
md.push(
  "",
  "**processes**: the distinct worker pids the probe saw. `forks` starts one process per test file;",
  "fastforks reuses a few; `vmThreads` runs every file on worker threads inside Vitest's own process.",
  "",
  "**peak RSS**: the largest single process (macOS `/usr/bin/time -l`). With `vmThreads` that process",
  "holds all the workers, so it is the whole run's memory, not one worker's.",
);

// Test names such as `<Popover.Root />` would otherwise render as HTML tags.
const escape = (text: string) => text.replaceAll("<", "&lt;").replaceAll(">", "&gt;");

// A mode with a few differences gets them in one shared list; one with many (happy-dom fails over a
// hundred tests) gets them folded into its own <details>, so they don't bury the rest.
const FOLD_OVER = 5;
const listed: string[] = [];
const folded: string[] = [];
for (const r of results) {
  const notes: string[] = [];
  if (r.probes !== r.files) notes.push(`the probe ran in ${r.probes} of ${r.files} files`);
  if (MODES[r.mode].pool === "forks" && r.processes !== r.files)
    notes.push(`forks ran ${r.files} files in ${r.processes} processes (expected one each)`);
  if (MODES[r.mode].pool === "fastforks" && r.processes >= r.files && r.files > workers)
    notes.push(`fastforks used ${r.processes} processes for ${r.files} files: no process was reused`);
  for (const f of r.failedFiles) notes.push(`\`${f.file}\` failed to run: ${f.message.split("\n")[0]}`);

  const failing = [...r.tests].filter(([, t]) => t.status === "failed");
  for (const [key, t] of failing) {
    const was = baseline.tests.get(key)?.status;
    notes.push(`fails${was === "passed" && r !== baseline ? ` (passes on ${baseline.mode})` : ""}: ${key} — ${(t.message ?? "").split("\n")[0].slice(0, 200)}`);
  }
  if (r !== baseline) {
    const missing = [...baseline.tests.keys()].filter((k) => !r.tests.has(k));
    const extra = [...r.tests.keys()].filter((k) => !baseline.tests.has(k));
    const skipDiff = [...r.tests].filter(
      ([k, t]) => baseline.tests.has(k) && (t.status === "skipped") !== (baseline.tests.get(k)!.status === "skipped"),
    );
    if (missing.length) notes.push(`${missing.length} tests ${baseline.mode} ran are missing, e.g. ${missing[0]}`);
    if (extra.length) notes.push(`${extra.length} tests ${baseline.mode} did not run, e.g. ${extra[0]}`);
    if (skipDiff.length) notes.push(`${skipDiff.length} tests are skipped in only one of ${baseline.mode} and ${r.mode}, e.g. ${skipDiff[0][0]}`);
  }
  if (notes.length > FOLD_OVER) {
    const other = notes.length - failing.length;
    const summary = `<b>${r.mode}</b>: ${failing.length} failing tests${other ? `, ${other} other difference${other === 1 ? "" : "s"}` : ""}`;
    folded.push("", "<details>", `<summary>${summary}</summary>`, "", ...notes.map((n) => `- ${escape(n)}`), "", "</details>");
  } else {
    listed.push(...notes.map((n) => `- **${r.mode}**: ${escape(n)}`));
  }
  if (notes.length) problems.push(`${r.mode}: ${notes.length} note(s)`);
}
md.push(
  ...(listed.length || folded.length
    ? ["", "### Differences", ...(listed.length ? ["", ...listed] : []), ...folded]
    : ["", "No differences: every mode ran the same tests, all passing, on the DOM and pool it names."]),
);

// results/check.md and the README track every mode on the whole suite.
const target = join(out.reports, "check.md");
if (complete || !out.whole) writeFileSync(target, `${md.join("\n")}\n`);
if (complete) {
  const readme = join(root, "README.md");
  writeFileSync(
    readme,
    readFileSync(readme, "utf8").replace(
      /(<!-- check:start -->\n)[\s\S]*?(\n<!-- check:end -->)/,
      `$1${md.slice(2).join("\n")}$2`,
    ),
  );
  console.log("Updated README.md");
}
console.log(`\n${md.slice(md.findIndex((l) => l.startsWith("| mode"))).join("\n")}`);
const missing = out.whole ? ALL_MODES.filter((m) => !results.some((r) => r.mode === m)) : [];
console.log(
  missing.length
    ? `\nNo whole-suite check yet for ${missing.join(", ")}, so results/check.md is unchanged.`
    : `\nWrote ${relative(root, target)}`,
);
if (problems.length) console.log(`Differences: ${problems.join(", ")}`);
if (problems.length) process.exitCode = 1;
