# Base UI test benchmarks

How long does Vitest take to run [Base UI](https://github.com/mui/base-ui)’s 365 React test files?
With [@ctrl/dom](https://github.com/scttcper/dom) 0.5.2 on `vmThreads`, the median was **9.99 seconds**.
All three runs passed. On the same pool, jsdom took 24.34 seconds.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="results/chart-dark.svg">
  <img alt="Median wall time across 11 Vitest configurations. The table below lists every result." src="results/chart-light.svg" width="760">
</picture>

## Results

The baseline is Base UI’s jsdom 27.4.0 on Vitest’s default `forks` pool.
**Full** uses @ctrl/dom’s versions of Testing Library, user-event and jest-dom.
Other modes use the upstream packages.

<!-- results:start -->
| DOM | Pool | Wall time | vs jsdom | Peak RSS | Failed runs |
| --- | --- | --: | --: | --: | --: |
| jsdom | forks | 55.40 s | – | 396 MiB | 0/3 |
| Chrome | browser | 52.61 s | 1.05× | 790 MiB | 2/3 |
| jsdom 31 | forks | 50.35 s | 1.10× | 387 MiB | 0/3 |
| happy-dom | forks | 46.64 s | 1.19× | 335 MiB | 3/3 |
| jsdom | fastforks | 33.55 s | 1.65× | 536 MiB | 0/3 |
| jsdom | vmThreads | 24.34 s | 2.28× | 7,547 MiB | 0/3 |
| @ctrl/dom | forks | 23.99 s | 2.31× | 327 MiB | 1/3 |
| @ctrl/dom full | forks | 20.08 s | 2.76× | 311 MiB | 2/3 |
| @ctrl/dom | fastforks | 17.00 s | 3.26× | 467 MiB | 2/3 |
| @ctrl/dom full | fastforks | 14.43 s | 3.84× | 458 MiB | 1/3 |
| @ctrl/dom full | vmThreads | 9.99 s | 5.55× | 5,584 MiB | 0/3 |

Median of 3 warm runs per mode on 2026-12-12, including failed runs. Peak RSS covers the largest process.

[Setup and CPU times](results/bench.md) · [Raw measurements](results/bench.json) · [Compatibility](results/check.md)
<!-- results:end -->

## What changed in @ctrl/dom 0.5.2?

Compared with the [0.4.8 run](https://github.com/scttcper/baseui-benchmark/blob/e01c686/results/bench.md),
median wall time in full mode fell **16.5% on forks**, **5.5% on fastforks** and **5.1% on vmThreads**.
Both runs used the same Base UI commit and 13 workers on an M4 Max. Node changed from
26.14 to 26.15 and timings varied between runs, so the comparison includes those effects.

[Download the comparison chart](results/ctrl-dom-0.5.2.png)

## Compatibility

`pnpm check` runs each [configuration](configs) once and verifies the DOM, Testing Library,
worker reuse and test outcomes. The table above counts failures in the separate timed runs.

- Both jsdom versions passed all 9,929 active tests. Chrome 159 passed 11,249, including
  layout tests skipped by the headless environments.
- Full @ctrl/dom passed all 9,929 tests on fastforks and vmThreads. One Popover focus test
  failed on forks. With stock Testing Library, two Popover tests failed on forks and
  one Popover and one Menu test failed on fastforks.
- happy-dom failed 107 tests and skipped 20 more than jsdom.

## Reproduce the results

Requires Node `^26.11.0`, pnpm, Git and [hyperfine 2](https://github.com/sharkdp/hyperfine).
The browser mode uses the installed Google Chrome through Playwright. On an M4 Max,
allow about 6 minutes for the checks and 20 minutes for timings.

```sh
pnpm install --frozen-lockfile
pnpm setup-base-ui
pnpm check
pnpm bench
```

Run `pnpm bench` even if the compatibility check reports test differences.
Use `pnpm bench --render` to refresh the reports and charts from saved measurements.

- **Select modes** with `pnpm bench --modes jsdom,ctrl-dom-full`. The same flag works
  with `pnpm check`. [All mode names](results/bench.md) match the config filenames.
- **Adjust timing** with `--workers 4 --runs 5 --warmup 2`. Defaults are one fewer worker
  than available cores, three timed runs and one warmup if the module cache is cold.
- **Filter tests** with `pnpm bench -- packages/react/src/menu`. Filtered results stay
  in `results/raw/partial/`. Whole-suite runs merge results from the same setup.
- **Inspect a failure** with `pnpm vitest ctrl-dom-full -- packages/react/src/popover`.
