# baseui-benchmark

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="results/chart-dark.svg">
  <img alt="Bar chart of Base UI's test suite wall time, slowest to fastest: Vitest with jsdom at the top, @ctrl/dom with its Testing Library on vitest-pool-fastforks at the bottom. The Results table has the numbers." src="results/chart-light.svg" width="760">
</picture>

Times [Base UI](https://github.com/mui/base-ui)'s own `@base-ui/react` Vitest suite (365 test files,
11,630 tests, unmodified) with each DOM and Vitest pool combination below.

| mode | DOM | Testing Library | pool |
| --- | --- | --- | --- |
| `jsdom` | jsdom (Base UI's own setup) | stock | `forks` (Vitest's default) |
| `ctrl-dom` | [@ctrl/dom](https://github.com/scttcper/dom) | stock | `forks` |
| `ctrl-dom-full` | @ctrl/dom | @ctrl/dom's (`@testing-library/{react,dom,user-event,jest-dom}` aliased to it) | `forks` |
| `jsdom-fastforks` | jsdom | stock | [vitest-pool-fastforks](https://github.com/magurotuna/vitest-pool-fastforks) |
| `ctrl-dom-fastforks` | @ctrl/dom | stock | vitest-pool-fastforks |
| `ctrl-dom-full-fastforks` | @ctrl/dom | @ctrl/dom's | vitest-pool-fastforks |

## Results

<!-- results:start -->
`pnpm bench`, 2026-12-02: 1 warmup + 3 timed runs of `vitest run` per mode, warm module cache.

- Base UI: [mui/base-ui@1fa660f](https://github.com/mui/base-ui/tree/1fa660f54c03fe2e6cbd16e1dcc7946daabc19d4) (2026-12-02), the `@base-ui/react` project
- vitest 5.1.2, jsdom 27.4.0, @ctrl/dom 0.4.8, vitest-pool-fastforks 0.1.5, React 19.3.1
- Node v26.14.0, Apple M4 Max, 14 cores, 36 GiB, darwin arm64
- `--maxWorkers 13`

| mode | DOM | Testing Library | pool | wall time (median) | mean ± σ | vs jsdom | CPU time | peak RSS | failed runs |
| --- | --- | --- | --- | --: | --: | --: | --: | --: | --: |
| jsdom | jsdom | stock | forks | 50.85 s | 51.10 s ± 474 ms | – | 558.47 s | 387 MiB | 0 |
| ctrl-dom | @ctrl/dom | stock | forks | 28.41 s | 28.12 s ± 672 ms | **1.79× faster** | 313.42 s | 317 MiB | 2 of 3 |
| ctrl-dom-full | @ctrl/dom | @ctrl/dom | forks | 23.17 s | 22.91 s ± 523 ms | **2.20× faster** | 241.63 s | 313 MiB | 1 of 3 |
| jsdom-fastforks | jsdom | stock | fastforks | 35.76 s | 35.35 s ± 1.17 s | **1.42× faster** | 397.86 s | 526 MiB | 0 |
| ctrl-dom-fastforks | @ctrl/dom | stock | fastforks | 17.11 s | 17.50 s ± 861 ms | **2.97× faster** | 199.35 s | 482 MiB | 3 of 3 |
| ctrl-dom-full-fastforks | @ctrl/dom | @ctrl/dom | fastforks | 14.43 s | 14.74 s ± 564 ms | **3.53× faster** | 175.97 s | 450 MiB | 2 of 3 |

**CPU time**: Vitest's and all its workers', the total work. **peak RSS**: the largest single process. Both medians.

[results/bench.md](results/bench.md) has the latest run, [results/bench.json](results/bench.json) every measurement.
<!-- results:end -->

From the 2026-12-02 run:

- **Each change helps on its own, and they stack.** fastforks alone takes jsdom from 50.9 s to
  35.8 s (1.42×). @ctrl/dom alone gets 1.79×, or 2.20× with its Testing Library. Together:
  2.97× and 3.53×, at 14.4 s.
- **CPU time falls more than wall time**: 558 s on jsdom, 176 s for ctrl-dom-full-fastforks.
- **fastforks raises peak memory.** Its processes live for the whole run instead of one file, so
  the largest process grows (jsdom 387 → 526 MiB, ctrl-dom-full 313 → 450 MiB).
- **The failed runs are flaky tests, not crashes** (see [Flaky tests](#flaky-tests)). Every failed
  run finished the suite, so its time counts.

## Same tests in every mode

`pnpm check` runs each mode once and compares it with `jsdom`: the same test files and tests, the
same skips, the same results, and the DOM and Testing Library each mode names in every file. Its
wall times are from a single run and only a rough guide. The [Results](#results) above are the
benchmark.

<!-- check:start -->
`pnpm check`, 2026-12-02

- Base UI: [mui/base-ui@1fa660f](https://github.com/mui/base-ui/tree/1fa660f54c03fe2e6cbd16e1dcc7946daabc19d4) (2026-12-02), the `@base-ui/react` project
- vitest 5.1.2, jsdom 27.4.0, @ctrl/dom 0.4.8, vitest-pool-fastforks 0.1.5, React 19.3.1
- Node v26.14.0, Apple M4 Max, 14 cores, 36 GiB, darwin arm64
- `--maxWorkers 13`

| mode | DOM | Testing Library | pool | files | passed | failed | skipped | processes | wall time | peak RSS |
| --- | --- | --- | --- | --: | --: | --: | --: | --: | --: | --: |
| jsdom | jsdom | stock | forks | 365 | 9,929 | 0 | 1,701 | 365 | 48.92 s | 339 MiB |
| ctrl-dom | @ctrl/dom | stock | forks | 365 | 9,928 | 1 | 1,701 | 365 | 27.95 s | 337 MiB |
| ctrl-dom-full | @ctrl/dom | @ctrl/dom | forks | 365 | 9,927 | 2 | 1,701 | 365 | 21.21 s | 322 MiB |
| jsdom-fastforks | jsdom | stock | fastforks | 365 | 9,929 | 0 | 1,701 | 13 | 33.56 s | 528 MiB |
| ctrl-dom-fastforks | @ctrl/dom | stock | fastforks | 365 | 9,929 | 0 | 1,701 | 13 | 16.98 s | 462 MiB |
| ctrl-dom-full-fastforks | @ctrl/dom | @ctrl/dom | fastforks | 365 | 9,928 | 1 | 1,701 | 13 | 16.11 s | 443 MiB |

**processes**: the distinct worker pids the probe saw. `forks` starts one process per test file;
fastforks reuses a few.

**peak RSS**: the largest single process (macOS `/usr/bin/time -l`).

### Differences

- **ctrl-dom**: fails (passes on jsdom): packages/react/src/popover/root/PopoverRoot.test.tsx › &lt;Popover.Root /&gt; when using detached triggers focus management with focusable elements between the trigger and the popup closes and moves focus before the trigger when tabbing backward from the focused trigger — AssertionError: expected element to have focus
- **ctrl-dom-full**: fails (passes on jsdom): packages/react/src/popover/root/PopoverRoot.test.tsx › &lt;Popover.Root /&gt; when using detached triggers focus management with focusable elements between the trigger and the popup closes and moves focus before the trigger when tabbing backward from the focused trigger — AssertionError: expected element to have focus
- **ctrl-dom-full**: fails (passes on jsdom): packages/react/src/popover/root/PopoverRoot.test.tsx › &lt;Popover.Root /&gt; when using multiple detached triggers focus management with focusable elements between the trigger and the popup closes and moves focus before the trigger when tabbing backward from the focused trigger — AssertionError: expected element to have focus
- **ctrl-dom-full-fastforks**: fails (passes on jsdom): packages/react/src/popover/root/PopoverRoot.test.tsx › &lt;Popover.Root /&gt; when using detached triggers focus management with focusable elements between the trigger and the popup closes and moves focus before the trigger when tabbing backward from the focused trigger — AssertionError: expected element to have focus
<!-- check:end -->

### Flaky tests

- **Popover, on every @ctrl/dom mode, never on jsdom.** "closes and moves focus before the trigger
  when tabbing backward from the focused trigger", the same test under contained, detached and
  multiple detached triggers, fails with "expected element to have focus". Run on its own,
  `PopoverRoot.test.tsx` fails 1–3 of the three on every run. In the whole suite the extra load
  mostly hides it, so a run may show it in any @ctrl/dom mode or in none.
- **Menu, seen once.** `MenuFilterRoot.scoping.test.tsx` › "does not extend to a plain submenu
  inside the filterable menu" failed once in a whole-suite `ctrl-dom-fastforks` run. Run on its
  own, it passed 4 of 4 times in every mode.

Together they are at most 4 of 11,630 tests, so they don't change the timings. They are why some
@ctrl/dom benchmark runs show as failed.

## Run it

Needs Node `^26.11.0` (fastforks' requirement; @ctrl/dom needs 26+), pnpm, git, and
[hyperfine](https://github.com/sharkdp/hyperfine) 2 (`brew install hyperfine`).

```sh
pnpm install
pnpm setup-base-ui   # clone Base UI at manifest.json's commit into checkout/ and install it (~30 s)
pnpm check           # run every mode once: same tests, same results, right DOM and pool?
pnpm bench           # time every mode with hyperfine; writes results/, the chart and this README
```

Options, for `check` and `bench`:

```sh
pnpm bench --modes jsdom,ctrl-dom-fastforks   # some modes only
pnpm bench --runs 5 --warmup 2                # default: 1 warmup + 3 timed runs per mode
pnpm bench --workers 4                        # Vitest --maxWorkers (default: cores - 1, Vitest's own default)
pnpm bench -- packages/react/src/menu         # Vitest file filters and flags after --
```

One mode by hand, with Vitest's normal output:

```sh
pnpm vitest ctrl-dom-full-fastforks -- packages/react/src/button
```

To move to a newer Base UI, change `commit` in `manifest.json` and rerun `pnpm setup-base-ui`.

## How it works

- **Base UI unmodified.** `pnpm setup-base-ui` shallow-clones the pinned commit into `checkout/`
  and installs its frozen lockfile with the exact pnpm it pins, filtered to what `@base-ui/react`'s
  tests need. No Base UI file is edited.
- **One config per mode** in [`configs/`](configs). Each wraps Base UI's own
  `packages/react/vitest.config.mts` with `mergeConfig` and changes only the DOM and the pool
  ([`configs/lib/base-ui.mts`](configs/lib/base-ui.mts)). The `ctrlDom()` options are in
  [`configs/lib/ctrl-dom.mts`](configs/lib/ctrl-dom.mts). The configs are copied into
  `checkout/.bench/` before each run, so their imports resolve inside Base UI's install.
- **@ctrl/dom and fastforks** are installed in this repository and copied into
  `checkout/node_modules`, with their peers (React, React DOM, Vitest) linked to Base UI's own
  copies: one React and one Vitest. `pnpm add` inside the checkout would refuse them, because Base
  UI's `pnpm-workspace.yaml` sets `minimumReleaseAge` to 3 days.
- **Every run uses Base UI's `test:jsdom` environment**: `VITEST_ENV=jsdom TZ=UTC`, and `CI` unset
  (it would turn on upstream's `retry: 1`).
- **Warm module cache.** Each mode has its own Vitest module cache
  (`checkout/node_modules/.vitest-bench-cache/<mode>`). hyperfine's warmup run fills it, so the
  timed runs measure a repeat `vitest run`, not the first transform of Base UI's sources.
- **`pnpm check`** runs [`configs/lib/probe.ts`](configs/lib/probe.ts) first in every test file.
  It fails the file if the DOM isn't the mode's, or if `@mui/internal-test-utils` renders with the
  wrong Testing Library. It also records each worker's pid, so the report shows fastforks reusing
  processes. The probe is never part of timed runs. The report also lists every test whose result
  differs from `jsdom`'s.

## Caveats

- **The @ctrl/dom userAgent contains "jsdom".** Base UI and `@mui/internal-test-utils` skip
  layout-dependent tests and install a `setTimeout` requestAnimationFrame when
  `/jsdom/.test(navigator.userAgent)`. With that userAgent, every mode runs the same tests and
  branches; `pnpm check` confirms the sets match.
- **@ctrl/dom's warm workers only apply to `forks`.** `ctrlDom()` forks the next workers ahead of
  time on cores Vitest leaves idle, so ctrl-dom on `forks` is faster with `--workers` well below
  the core count. Under fastforks the plugin leaves the pool alone. With the default
  `--workers` (cores − 1) there are few idle cores, so this matters little.
- **fastforks is set to `fallback: 'error'`**, so a missing requirement fails the run rather than
  quietly measuring `forks`.
- **hyperfine runs each mode's runs back to back**, not interleaved. Close other heavy work while
  benchmarking.
