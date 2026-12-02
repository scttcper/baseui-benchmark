# baseui-benchmark

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="results/chart-dark.svg">
  <img alt="Bar chart of Base UI's test suite wall time, slowest to fastest: Vitest with jsdom on its default forks pool at the top, @ctrl/dom with its Testing Library on Vitest's vmThreads pool at the bottom. The Results table has the numbers." src="results/chart-light.svg" width="760">
</picture>

- [Base UI](https://github.com/mui/base-ui) supplies the unmodified `@base-ui/react` suite (365 files, 11,630 tests).
- [Vitest](https://vitest.dev) runs the tests and includes the [`forks` and `vmThreads` pools](https://vitest.dev/config/pool), with `forks` as the default.
- [jsdom](https://github.com/jsdom/jsdom) is the DOM Base UI uses for its tests, pinned at 27.4.0. The `jsdom-latest` mode runs Vitest's same jsdom environment on jsdom 31.0.1.
- [happy-dom](https://github.com/capricorn86/happy-dom) is an alternative DOM.
- [Vitest browser mode](https://vitest.dev/guide/browser/) runs the tests in a real browser. The `chrome` mode drives the installed Google Chrome (158) through [Playwright](https://playwright.dev), the setup Base UI's own `pnpm test` uses with Playwright's Chromium.
- [@ctrl/dom](https://github.com/scttcper/dom) is a test DOM that also replaces `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, and `@testing-library/jest-dom` with its own versions in the `full` modes.
- [vitest-pool-fastforks](https://github.com/magurotuna/vitest-pool-fastforks) is a Vitest pool that reuses child processes and gives each test file a fresh Node environment.

The eleven [mode configs](configs) wrap Base UI's Vitest config. The chart leaves out `jsdom-latest` and `ctrl-dom-fastforks`.

## Results

<!-- results:start -->
| Mode | DOM | Testing Library | Pool | Median wall time | Peak RSS | Failed runs |
| --- | --- | --- | --- | --: | --: | --: |
| jsdom | jsdom | stock | forks | 50.74 s | 376 MiB | 0 |
| jsdom-latest | jsdom 31 | stock | forks | 45.24 s | 464 MiB | 0 |
| happy-dom | happy-dom | stock | forks | 36.48 s | 333 MiB | 3 of 3 |
| chrome | Chrome | stock | browser mode | 42.37 s | 794 MiB | 2 of 3 |
| ctrl-dom | @ctrl/dom | stock | forks | 30.37 s | 317 MiB | 2 of 3 |
| ctrl-dom-full | @ctrl/dom | @ctrl/dom | forks | 24.07 s | 313 MiB | 1 of 3 |
| jsdom-fastforks | jsdom | stock | fastforks | 37.11 s | 537 MiB | 0 |
| ctrl-dom-fastforks | @ctrl/dom | stock | fastforks | 16.63 s | 450 MiB | 2 of 3 |
| ctrl-dom-full-fastforks | @ctrl/dom | @ctrl/dom | fastforks | 15.28 s | 469 MiB | 1 of 3 |
| jsdom-vmthreads | jsdom | stock | vmThreads | 25.11 s | 7620 MiB | 0 |
| ctrl-dom-full-vmthreads | @ctrl/dom | @ctrl/dom | vmThreads | 10.53 s | 5498 MiB | 2 of 3 |

Peak RSS is the median across runs. With `vmThreads`, it covers the whole run because Vitest
holds every worker in one process. With `forks` or `fastforks`, it measures the largest single process.
In browser mode, it is the largest Chrome or Node process, and Chrome spreads a run across many.

`pnpm bench` on 2026-12-02. 3 timed runs per mode with a warm module cache.

- Base UI: [mui/base-ui@1fa660f](https://github.com/mui/base-ui/tree/1fa660f54c03fe2e6cbd16e1dcc7946daabc19d4) (2026-12-02)
- vitest 5.1.2, jsdom 27.4.0, @ctrl/dom 0.4.8, vitest-pool-fastforks 0.1.5, React 19.3.1
- Node v26.14.0, Apple M4 Max, 14 cores, 36 GiB, darwin arm64
- `--maxWorkers 13`

See [the full benchmark report](results/bench.md) and [raw measurements](results/bench.json).
<!-- results:end -->

- jsdom on `vmThreads` is the fastest stock Vitest setup here.
- Upgrading jsdom from 27.4.0 to 31.0.1 alone is 1.12× faster, with identical results.
- Real Chrome runs 1,320 more tests than jsdom and still finishes 1.2× faster than jsdom on `forks`.
- The full @ctrl/dom modes run the suite about 2.1–2.4× faster than jsdom on the same pool.
- `vmThreads` isolates files in VM contexts inside reused threads. Errors from Node built-ins
  can fail `instanceof` checks, and module caches grow until Vitest recycles the worker.
- The results span five sittings. Background load slowed the first jsdom and happy-dom runs,
  so those modes were timed again, and Chrome and jsdom 31 were added later.

## Compatibility

`pnpm check` runs each mode once, verifies the DOM and Testing Library in each file, checks worker
reuse, and compares test lists, skips, and outcomes with jsdom. Every Node DOM ran the same tests
as jsdom. Chrome runs 1,703 tests that jsdom skips or doesn't define, mostly menus, popovers,
drawers and selects, and skips 383 that jsdom runs. happy-dom fails 107 tests on every run. It
skips 20 more because Base UI detects it as WebKit. A Popover focus test fails intermittently in
the @ctrl/dom modes and happy-dom, and a ContextMenu test failed once in Chrome under full-suite
load. See [the full check report](results/check.md).

The @ctrl/dom and happy-dom user agents contain `jsdom` so Base UI uses the same headless test
setup and skips layout-dependent tests. fastforks uses `fallback: 'error'` so a missing
requirement fails the run.

## Run it

Requires Node `^26.11.0`, pnpm, Git, [hyperfine](https://github.com/sharkdp/hyperfine) 2
(`brew install hyperfine`) and, for the `chrome` mode, Google Chrome (or leave it out with
`--modes`). `check` reads peak RSS from macOS's `/usr/bin/time -l` and shows "–" elsewhere.
A full `check` takes about 6 minutes and a full `bench` about 20 on an M4 Max.

```sh
pnpm install
pnpm setup-base-ui  # Install the Base UI commit pinned in manifest.json
pnpm check
pnpm bench          # Time each mode with hyperfine
pnpm bench --render # Rebuild the benchmark report, charts, and README table from results/bench.json
```

Both `check` and `bench` accept `--modes jsdom,ctrl-dom-fastforks` to rerun selected modes.
Whole-suite runs merge with saved results from the same setup. Use `--workers 4` to override
the default of one fewer worker than available cores. Bench defaults to `--runs 3` and one
warmup when the module cache is cold. Use `--runs 5 --warmup 2` to override both.

Pass Vitest filters and flags after `--`, as in `pnpm bench -- packages/react/src/menu`.
Filtered runs write to `results/raw/partial/`. For one mode with normal Vitest output, use
`pnpm vitest ctrl-dom-full-fastforks -- packages/react/src/button`.
