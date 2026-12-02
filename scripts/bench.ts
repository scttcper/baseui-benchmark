// pnpm bench [--modes a,b] [--runs N] [--warmup N] [--workers N] [-- <vitest args>]
//
// Times `vitest run` of Base UI's `@base-ui/react` project in each mode with hyperfine. The warmup
// runs fill each mode's on-disk module cache, so the timed runs all start from a warm cache, the
// way a second `vitest run` on a developer's machine does. hyperfine invokes Vitest directly (no
// shell, no wrapper script). Writes results/bench.md and results/bench.json.
//
// hyperfine keeps going when a run fails (a flaky test): failed runs are counted in the table, and
// `pnpm check` is the place to see which tests fail.

import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  ALL_MODES,
  DEFAULT_WORKERS,
  MODES,
  type Mode,
  assertSetUp,
  checkout,
  describeSetup,
  formatSeconds,
  parseModes,
  root,
  runEnv,
  syncConfigs,
  vitestArgs,
} from "./lib.ts";
import { writeCharts } from "./chart.ts";

const { values, positionals: filters } = parseArgs({
  options: {
    modes: { type: "string" },
    runs: { type: "string", default: "3" },
    warmup: { type: "string", default: "1" },
    workers: { type: "string", default: String(DEFAULT_WORKERS) },
  },
  allowPositionals: true,
});
const modes = parseModes(values.modes);
const workers = Number(values.workers);

assertSetUp();
syncConfigs();
mkdirSync(join(root, "results/raw"), { recursive: true });

const rawJson = join(root, "results/raw/hyperfine.json");
const quote = (arg: string) => (/[\s"']/.test(arg) ? JSON.stringify(arg) : arg);
const commands = modes.flatMap((mode) => [
  "--command-name",
  mode,
  [process.execPath, ...vitestArgs(mode, { workers, extra: filters })].map(quote).join(" "),
]);
const hyperfine = spawnSync(
  "hyperfine",
  [
    "--warmup",
    values.warmup!,
    "--runs",
    values.runs!,
    "--shell=none",
    "--ignore-failure",
    // CPU time is Vitest's and every worker it reaps: the total work, whatever the parallelism.
    // Peak RSS is the largest single process.
    "--metrics",
    "time_wall_clock,time_cpu,memory_peak_resident",
    "--export-json",
    rawJson,
    ...commands,
  ],
  { cwd: checkout, env: runEnv(), stdio: "inherit" },
);
if (hyperfine.error) throw new Error(`Could not run hyperfine (brew install hyperfine): ${hyperfine.error.message}`);
if (hyperfine.status !== 0) throw new Error(`hyperfine exited ${hyperfine.status ?? hyperfine.signal}`);

// hyperfine 2's JSON export.
interface Stats {
  mean: number;
  stddev: number | null;
  median: number;
  min: number;
  max: number;
}
interface HyperfineResult {
  name: Mode;
  command: string;
  summary: { time_wall_clock: Stats; time_cpu: Stats; memory_peak_resident: Stats };
  measurements: Array<{ exit_code: number }>;
}
const { results }: { results: HyperfineResult[] } = JSON.parse(readFileSync(rawJson, "utf8"));
const baseline = results.find((r) => r.name === "jsdom") ?? results[0];

const md = [
  "# Base UI test suite: wall time",
  "",
  `\`pnpm bench${process.argv.slice(2).length ? ` ${process.argv.slice(2).join(" ")}` : ""}\`, ${new Date().toISOString().slice(0, 10)}: ${values.warmup} warmup + ${values.runs} timed runs of \`vitest run\` per mode, warm module cache.`,
  "",
  ...describeSetup({ workers, filters }),
  "",
  `| mode | DOM | Testing Library | pool | wall time (median) | mean ± σ | vs ${baseline.name} | CPU time | peak RSS | failed runs |`,
  "| --- | --- | --- | --- | --: | --: | --: | --: | --: | --: |",
  ...results.map((r) => {
    const { dom, testingLibrary, pool } = MODES[r.name];
    const wall = r.summary.time_wall_clock;
    const speedup = baseline.summary.time_wall_clock.median / wall.median;
    const vs =
      r === baseline ? "–" : speedup >= 1 ? `**${speedup.toFixed(2)}× faster**` : `${(1 / speedup).toFixed(2)}× slower`;
    const failed = r.measurements.filter((m) => m.exit_code !== 0).length;
    const rss = `${Math.round(r.summary.memory_peak_resident.median / 2 ** 20)} MiB`;
    return `| ${r.name} | ${dom} | ${testingLibrary} | ${pool} | ${formatSeconds(wall.median)} | ${formatSeconds(wall.mean)} ± ${formatSeconds(wall.stddev ?? 0)} | ${vs} | ${formatSeconds(r.summary.time_cpu.median)} | ${rss} | ${failed ? `${failed} of ${r.measurements.length}` : "0"} |`;
  }),
  "",
  "**CPU time**: Vitest's and all its workers', the total work. **peak RSS**: the largest single process. Both medians.",
];

writeFileSync(join(root, "results/bench.md"), `${md.join("\n")}\n`);
writeFileSync(
  join(root, "results/bench.json"),
  `${JSON.stringify(
    {
      date: new Date().toISOString(),
      argv: process.argv.slice(2),
      setup: describeSetup({ workers, filters }),
      results: results.map(({ name, command, summary, measurements }) => ({ name, command, summary, measurements })),
    },
    null,
    2,
  )}\n`,
);

// The README tracks whole-suite runs of every mode; a filtered or partial run only writes results/.
const whole = filters.length === 0 && modes.length === ALL_MODES.length;
if (whole) {
  writeCharts();
  const readme = join(root, "README.md");
  const body = md.slice(2).join("\n");
  writeFileSync(
    readme,
    readFileSync(readme, "utf8").replace(
      /(<!-- results:start -->\n)[\s\S]*?(\n<!-- results:end -->)/,
      `$1${body}\n\n[results/bench.md](results/bench.md) has the latest run, [results/bench.json](results/bench.json) every measurement.$2`,
    ),
  );
}
console.log(
  `\n${md.slice(md.findIndex((l) => l.startsWith("| mode"))).join("\n")}\n\nWrote results/bench.md, results/bench.json${whole ? ", the charts and README.md" : ""}`,
);
