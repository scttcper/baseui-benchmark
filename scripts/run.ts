// pnpm vitest <mode> [--workers N] [-- <vitest args>]: one mode's `vitest run` in the checkout,
// for trying a mode by hand. Filters and flags after `--` go to Vitest, e.g.
//
//   pnpm vitest ctrl-dom-fastforks -- packages/react/src/button
//   pnpm vitest jsdom -- packages/react/src/menu -t "keyboard"

import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { ALL_MODES, DEFAULT_WORKERS, assertSetUp, checkout, parseModes, runEnv, syncConfigs, vitestArgs } from "./lib.ts";

const { values, positionals } = parseArgs({
  options: { workers: { type: "string", default: String(DEFAULT_WORKERS) } },
  allowPositionals: true,
});
const [mode, ...extra] = positionals;
if (!mode) throw new Error(`Usage: pnpm vitest <mode> [--workers N] [-- <vitest args>]. Modes: ${ALL_MODES.join(", ")}`);
const [parsed] = parseModes(mode);

assertSetUp();
syncConfigs();
const result = spawnSync(process.execPath, vitestArgs(parsed, { workers: Number(values.workers), extra }), {
  cwd: checkout,
  env: runEnv(),
  stdio: "inherit",
});
process.exitCode = result.status ?? 1;
