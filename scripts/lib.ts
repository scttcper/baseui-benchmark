// Shared by the scripts: paths, the modes, and the Vitest command each mode runs.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, cpus, totalmem } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const checkout = join(root, "checkout");
export const manifest: { repository: string; commit: string; pinnedAt: string; project: string } = JSON.parse(
  readFileSync(join(root, "manifest.json"), "utf8"),
);

/**
 * What each mode runs. `dom` and `pool` are what the mode's config in configs/ sets; the table is
 * for reports and the probe. Every mode runs Base UI's own `packages/react` config with only those
 * two things changed.
 */
export const MODES = {
  jsdom: { dom: "jsdom", testingLibrary: "stock", pool: "forks" },
  "jsdom-latest": { dom: "jsdom 31", testingLibrary: "stock", pool: "forks" },
  "happy-dom": { dom: "happy-dom", testingLibrary: "stock", pool: "forks" },
  chrome: { dom: "Chrome", testingLibrary: "stock", pool: "browser mode" },
  "ctrl-dom": { dom: "@ctrl/dom", testingLibrary: "stock", pool: "forks" },
  "ctrl-dom-full": { dom: "@ctrl/dom", testingLibrary: "@ctrl/dom", pool: "forks" },
  "jsdom-fastforks": { dom: "jsdom", testingLibrary: "stock", pool: "fastforks" },
  "ctrl-dom-fastforks": { dom: "@ctrl/dom", testingLibrary: "stock", pool: "fastforks" },
  "ctrl-dom-full-fastforks": { dom: "@ctrl/dom", testingLibrary: "@ctrl/dom", pool: "fastforks" },
  "jsdom-vmthreads": { dom: "jsdom", testingLibrary: "stock", pool: "vmThreads" },
  "ctrl-dom-full-vmthreads": { dom: "@ctrl/dom", testingLibrary: "@ctrl/dom", pool: "vmThreads" },
} as const;

export type Mode = keyof typeof MODES;
export const ALL_MODES = Object.keys(MODES) as Mode[];

/** `--modes a,b` → the modes, in table order; unknown names throw. */
export function parseModes(value: string | undefined): Mode[] {
  if (!value) return ALL_MODES;
  const wanted = new Set(value.split(",").map((m) => m.trim()));
  for (const m of wanted) if (!(m in MODES)) throw new Error(`Unknown mode ${m}. Modes: ${ALL_MODES.join(", ")}`);
  return ALL_MODES.filter((m) => wanted.has(m));
}

/** Vitest's own default for `vitest run`: one worker per core, less one. */
export const DEFAULT_WORKERS = Math.max(1, availableParallelism() - 1);

export const vitestBin = join(checkout, "node_modules/vitest/vitest.mjs");

export function assertSetUp(): void {
  if (!existsSync(vitestBin) || !existsSync(join(checkout, "node_modules/@ctrl/dom")))
    throw new Error("Base UI is not set up. Run `pnpm setup-base-ui` first.");
}

/**
 * Copies configs/ into checkout/.bench/, so their imports (vitest, @ctrl/dom, the pool, Base UI's
 * own configs) resolve inside the checkout, against Base UI's single copy of React and Vitest.
 */
export function syncConfigs(): void {
  const target = join(checkout, ".bench");
  rmSync(target, { recursive: true, force: true });
  cpSync(join(root, "configs"), target, { recursive: true });
}

/**
 * The environment every run gets: Base UI's `test:jsdom` script (VITEST_ENV=jsdom TZ=UTC), and no
 * CI, which would turn on upstream's `retry: 1` and its JUnit reporter.
 */
export function runEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, VITEST_ENV: "jsdom", TZ: "UTC", ...extra };
  delete env.CI;
  delete env.GITHUB_ACTIONS;
  return env;
}

/** The checkout's installed version of `name`. */
function installed(name: string): string {
  for (const dir of ["node_modules", "packages/react/node_modules"]) {
    const pkg = join(checkout, dir, name, "package.json");
    if (existsSync(pkg)) return JSON.parse(readFileSync(pkg, "utf8")).version;
  }
  return "?";
}

/** Markdown lines naming what a run measured, for the top of a report. */
export function describeSetup({ workers, filters }: { workers: number; filters: string[] }): string[] {
  const head = execFileSync("git", ["log", "-1", "--format=%h %cs"], { cwd: checkout, encoding: "utf8" }).trim();
  const [sha, date] = head.split(" ");
  const cpu = cpus()[0]?.model ?? "unknown CPU";
  return [
    `- Base UI: [mui/base-ui@${sha}](https://github.com/mui/base-ui/tree/${manifest.commit}) (${date}), the \`${manifest.project}\` project${filters.length ? `, filtered to \`${filters.join(" ")}\`` : ""}`,
    `- vitest ${installed("vitest")}, jsdom ${installed("jsdom")}, @ctrl/dom ${installed("@ctrl/dom")}, vitest-pool-fastforks ${installed("vitest-pool-fastforks")}, React ${installed("react")}`,
    `- Node ${process.version}, ${cpu}, ${availableParallelism()} cores, ${Math.round(totalmem() / 2 ** 30)} GiB, ${process.platform} ${process.arch}`,
    `- \`--maxWorkers ${workers}\``,
  ];
}

/**
 * Where a run writes. Whole-suite runs build up results/ (and results/raw/<mode>/) mode by mode;
 * runs with Vitest filters go to results/raw/partial/ and never touch the whole-suite results.
 */
export function outputs(filters: string[]): { whole: boolean; reports: string; raw: string } {
  const whole = filters.length === 0;
  const partial = join(root, "results/raw/partial");
  return { whole, reports: whole ? join(root, "results") : partial, raw: whole ? join(root, "results/raw") : partial };
}

// Vitest keys its on-disk module cache on the config files' contents, the plugins, `resolve` and
// the environment, not on setupFiles, env or reporters. So a whole-suite `pnpm check` run (which
// adds the probe through env) warms exactly the cache `pnpm bench` reads, and so does any earlier
// bench. A marker per mode records what filled it.
const cacheRoot = join(checkout, "node_modules/.vitest-bench-cache");

/** Base UI's commit, Vitest's version and every config file: what a mode's warm cache depends on. */
function cacheStamp(): string {
  const hash = createHash("sha1").update(`${manifest.commit}\0${installed("vitest")}`);
  const files = readdirSync(join(root, "configs"), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
  for (const file of files) hash.update(`\0${relative(root, file)}\0`).update(readFileSync(file));
  return hash.digest("hex");
}

/** Whether a whole-suite run already filled `mode`'s module cache with the current configs. */
export function isWarm(mode: Mode): boolean {
  try {
    return readFileSync(join(cacheRoot, `${mode}.warm`), "utf8") === cacheStamp();
  } catch {
    return false;
  }
}

export function markWarm(mode: Mode): void {
  mkdirSync(cacheRoot, { recursive: true });
  writeFileSync(join(cacheRoot, `${mode}.warm`), cacheStamp());
}

/** "2026-12-02" or "2026-12-02 to 2026-12-04", from ISO timestamps. */
export function dateRange(isoDates: string[]): string {
  const days = [...new Set(isoDates.map((d) => d.slice(0, 10)))].sort();
  return days.length > 1 ? `${days[0]} to ${days.at(-1)}` : (days[0] ?? "");
}

/** "1.23 s" / "456 ms". */
export function formatSeconds(seconds: number): string {
  return seconds >= 1 ? `${seconds.toFixed(2)} s` : `${Math.round(seconds * 1000)} ms`;
}

/**
 * `vitest run` arguments for one mode, relative to the checkout. Each mode keeps its own on-disk
 * module cache: transforms embed resolved import ids, and the modes resolve imports differently.
 */
export function vitestArgs(mode: Mode, { workers, extra = [] }: { workers: number; extra?: string[] }): string[] {
  return [
    "node_modules/vitest/vitest.mjs",
    "run",
    "--config",
    `.bench/${mode}.config.mts`,
    "--maxWorkers",
    String(workers),
    "--fsModuleCachePath",
    `node_modules/.vitest-bench-cache/${mode}`,
    ...extra,
  ];
}
