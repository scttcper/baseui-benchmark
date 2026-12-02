// pnpm bench [--modes a,b] [--runs N] [--warmup N] [--workers N] [-- <vitest args>]
// pnpm bench --render: regenerate the reports and charts from results/bench.json.
//
// Times `vitest run` of Base UI's `@base-ui/react` project in each mode with hyperfine, one mode at
// a time. Every timed run starts from a warm on-disk module cache, the way a second `vitest run` on
// a developer's machine does. A mode whose cache a whole-suite `pnpm check` or `pnpm bench` already
// filled (same configs, Vitest and Base UI) skips the warmup; any other gets one warmup run.
// `--warmup N` overrides that. hyperfine invokes Vitest directly (no shell, no wrapper script).
//
// Whole-suite runs merge into results/bench.json one mode at a time, as each finishes. So timing a
// mode again, or a new one, runs only that mode, and a stopped run keeps the modes it finished.
// Once every mode has a result, results/bench.md, the chart and the README are rewritten from all
// of them. A result from a different setup (Base UI commit, versions, machine, workers) is dropped.
// Runs with Vitest filters go to results/raw/partial/ and touch nothing else.
//
// hyperfine keeps going when a run fails (a flaky test): failed runs are counted in the table, and
// `pnpm check` is the place to see which tests fail.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
  isWarm,
  markWarm,
  outputs,
  parseModes,
  root,
  runEnv,
  syncConfigs,
  vitestArgs,
} from "./lib.ts";
import { writeCharts } from "./chart.ts";

const { values, positionals: filters } = parseArgs({
  options: {
    render: { type: "boolean" },
    modes: { type: "string" },
    runs: { type: "string" },
    warmup: { type: "string" },
    workers: { type: "string" },
  },
  allowPositionals: true,
});
if (values.render && (Object.keys(values).length > 1 || filters.length))
  throw new Error("--render must be used on its own.");

const out = outputs(filters);
const store = join(out.reports, "bench.json");

// hyperfine 2's JSON export.
interface Stats {
  mean: number;
  stddev: number | null;
  median: number;
  min: number;
  max: number;
}
interface Result {
  name: Mode;
  command: string;
  /** When the `pnpm bench` that timed this mode started. */
  date: string;
  summary: { time_wall_clock: Stats; time_cpu: Stats; memory_peak_resident: Stats };
  measurements: Array<{ exit_code: number }>;
}

interface Benchmark {
  setup: string[];
  results: Result[];
}

function readBenchmark(): Benchmark {
  const stored: Benchmark & { date?: string } = JSON.parse(readFileSync(store, "utf8"));
  return {
    setup: stored.setup,
    results: stored.results.filter((r) => r.name in MODES).map((r) => ({ ...r, date: r.date ?? stored.date! })),
  };
}

function benchmark(): Benchmark {
  const modes = parseModes(values.modes);
  const workers = Number(values.workers ?? DEFAULT_WORKERS);
  const runs = values.runs ?? "3";

  assertSetUp();
  syncConfigs();
  mkdirSync(out.raw, { recursive: true });

  const started = new Date().toISOString();
  const setup = describeSetup({ workers, filters });

  // Earlier whole-suite results from the same setup carry over.
  const merged = new Map<Mode, Result>();
  if (out.whole && existsSync(store)) {
    const stored = readBenchmark();
    if (JSON.stringify(stored.setup) === JSON.stringify(setup)) {
      for (const r of stored.results) merged.set(r.name, r);
    } else {
      console.log(`${relative(root, store)} is from a different setup; starting over.`);
    }
  }
  const inOrder = () => ALL_MODES.filter((m) => merged.has(m)).map((m) => merged.get(m)!);

  const quote = (arg: string) => (/[\s"']/.test(arg) ? JSON.stringify(arg) : arg);
  for (const mode of modes) {
    const warmup = values.warmup ?? (out.whole && isWarm(mode) ? "0" : "1");
    console.log(`\n${mode}: ${warmup === "0" ? "no warmup (module cache already warm)" : `${warmup} warmup`} + ${runs} timed runs`);
    const json = join(out.raw, `hyperfine-${mode}.json`);
    const hyperfine = spawnSync(
      "hyperfine",
      [
        "--warmup",
        warmup,
        "--runs",
        runs,
        "--shell=none",
        "--ignore-failure",
        // CPU time is Vitest's and every worker it reaps: the total work, whatever the parallelism.
        // Peak RSS is the largest single process.
        "--metrics",
        "time_wall_clock,time_cpu,memory_peak_resident",
        "--export-json",
        json,
        "--command-name",
        mode,
        [process.execPath, ...vitestArgs(mode, { workers, extra: filters })].map(quote).join(" "),
      ],
      { cwd: checkout, env: runEnv(), stdio: "inherit" },
    );
    if (hyperfine.error) throw new Error(`Could not run hyperfine (brew install hyperfine): ${hyperfine.error.message}`);
    if (hyperfine.status !== 0) throw new Error(`hyperfine exited ${hyperfine.status ?? hyperfine.signal}`);

    const [{ command, summary, measurements }]: Result[] = JSON.parse(readFileSync(json, "utf8")).results;
    // Saved as `node …`, not this machine's Node path.
    merged.set(mode, { name: mode, command: command.replace(process.execPath, "node"), date: started, summary, measurements });
    if (out.whole) markWarm(mode);
    writeFileSync(
      store,
      `${JSON.stringify({ updated: new Date().toISOString(), setup, results: inOrder() }, null, 2)}\n`,
    );
  }

  return { setup, results: inOrder() };
}

const { setup, results } = values.render ? readBenchmark() : benchmark();
if (!results.length) throw new Error(`No benchmark results in ${relative(root, store)}.`);

const missing = out.whole ? ALL_MODES.filter((m) => !results.some((r) => r.name === m)) : [];
const complete = out.whole && !missing.length;
const baseline = results.find((r) => r.name === "jsdom") ?? results[0];
const runs = results.map((r) => r.measurements.length);
const sessions = new Set(results.map((r) => r.date)).size;
const dates = dateRange(results.map((r) => r.date));
const runCount = Math.min(...runs) === Math.max(...runs) ? runs[0] : `${Math.min(...runs)}–${Math.max(...runs)}`;

const rows = results.map((r) => {
  const { dom, testingLibrary, pool } = MODES[r.name];
  const mode = `${r.name} | ${dom} | ${testingLibrary} | ${pool}`;
  const wall = r.summary.time_wall_clock;
  const median = formatSeconds(wall.median);
  const speedup = baseline.summary.time_wall_clock.median / wall.median;
  const vs =
    r === baseline ? "–" : speedup >= 1 ? `**${speedup.toFixed(2)}× faster**` : `${(1 / speedup).toFixed(2)}× slower`;
  const failed = r.measurements.filter((m) => m.exit_code !== 0).length;
  const failures = failed ? `${failed} of ${r.measurements.length}` : "0";
  const rss = `${Math.round(r.summary.memory_peak_resident.median / 2 ** 20)} MiB`;
  // The README's table: one DOM column ("full" = @ctrl/dom with its Testing Library, as in the
  // chart), plain numbers, sorted like the chart. results/bench.md keeps every column.
  const domLabel = testingLibrary === "@ctrl/dom" ? `${dom} full` : dom;
  const poolLabel = pool === "browser mode" ? "browser" : pool;
  const mib = Math.round(r.summary.memory_peak_resident.median / 2 ** 20).toLocaleString("en");
  return {
    seconds: wall.median,
    short: `| ${domLabel} | ${poolLabel} | ${wall.median.toFixed(1)} s | ${r === baseline ? "–" : `${speedup.toFixed(1)}×`} | ${mib} MiB | ${failed ? `${failed}/${r.measurements.length}` : "0"} |`,
    full: `| ${mode} | ${median} | ${formatSeconds(wall.mean)} ± ${formatSeconds(wall.stddev ?? 0)} | ${vs} | ${formatSeconds(r.summary.time_cpu.median)} | ${rss} | ${failures} |`,
  };
});

const md = [
  "# Base UI test suite: wall time",
  "",
  `\`pnpm bench${out.whole ? "" : ` ${process.argv.slice(2).join(" ")}`}\`, ${dates}: ${runCount} timed runs of \`vitest run\` per mode, each from a warm module cache${sessions > 1 ? `, over ${sessions} \`pnpm bench\` runs (bench.json has when each mode was timed)` : ""}.`,
  "",
  ...setup,
  "",
  `| mode | DOM | Testing Library | pool | wall time (median) | mean ± σ | vs ${baseline.name} | CPU time | peak RSS | failed runs |`,
  "| --- | --- | --- | --- | --: | --: | --: | --: | --: | --: |",
  ...rows.map((r) => r.full),
  "",
  "**CPU time**: Vitest's and all its workers', the total work. **peak RSS**: the largest single process (with",
  "`vmThreads`, Vitest's own, which holds every worker thread; in browser mode, one Chrome or Node process",
  "of the many the run uses). Both medians.",
];
const report = join(out.reports, "bench.md");
writeFileSync(report, `${md.join("\n")}\n`);

// The chart and README track every mode on the whole suite.
if (complete) {
  writeCharts();
  const readme = join(root, "README.md");
  const [baseUi, ...restOfSetup] = setup;
  const summary = [
    "| DOM | Pool | Wall time | vs jsdom | Peak RSS | Failed runs |",
    "| --- | --- | --: | --: | --: | --: |",
    ...rows.toSorted((a, b) => b.seconds - a.seconds).map((r) => r.short),
    "",
    "Slowest to fastest. Wall time and peak RSS are medians of the timed runs. \"full\" is @ctrl/dom with its",
    "own Testing Library; every other row uses the stock one.",
    "",
    "Peak RSS is the largest single process. With `vmThreads` that covers the whole run, because Vitest",
    "holds every worker in one process. In browser mode Chrome spreads a run across many processes.",
    "",
    `\`pnpm bench\` on ${dates}. ${runCount} timed runs per mode with a warm module cache.`,
    "",
    baseUi.replace(/, the `[^`]+` project$/, ""),
    ...restOfSetup,
    "",
    "See [the full benchmark report](results/bench.md) and [raw measurements](results/bench.json).",
  ].join("\n");
  writeFileSync(
    readme,
    readFileSync(readme, "utf8").replace(
      /(?<=<!-- results:start -->\n)[\s\S]*?(?=\n<!-- results:end -->)/,
      () => summary,
    ),
  );
}

const written = [relative(root, report)];
if (!values.render) written.push(relative(root, store));
if (complete) written.push("the charts and README.md");
console.log(
  `\n${md.slice(md.findIndex((l) => l.startsWith("| mode"))).join("\n")}\n\nWrote ${written.join(", ")}${missing.length ? `\nNot timed yet, so the chart and README are unchanged: ${missing.join(", ")}` : ""}`,
);
