# Base UI test suite: wall time

`pnpm bench`, 2026-12-12: 3 timed runs of `vitest run` per mode, each from a warm module cache.

- Base UI: [mui/base-ui@1fa660f](https://github.com/mui/base-ui/tree/1fa660f54c03fe2e6cbd16e1dcc7946daabc19d4) (2026-12-02), the `@base-ui/react` project
- vitest 5.1.2, jsdom 27.4.0, @ctrl/dom 0.5.2, vitest-pool-fastforks 0.1.5, React 19.3.1
- Node v26.15.0, Apple M4 Max, 14 cores, 36 GiB, darwin arm64
- `--maxWorkers 13`

| mode | DOM | Testing Library | pool | wall time (median) | mean ± σ | vs jsdom | CPU time | peak RSS | failed runs |
| --- | --- | --- | --- | --: | --: | --: | --: | --: | --: |
| jsdom | jsdom | stock | forks | 55.40 s | 61.42 s ± 11.22 s | – | 589.39 s | 396 MiB | 0 |
| jsdom-latest | jsdom 31 | stock | forks | 50.35 s | 57.63 s ± 13.05 s | **1.10× faster** | 515.00 s | 387 MiB | 0 |
| happy-dom | happy-dom | stock | forks | 46.64 s | 48.05 s ± 8.75 s | **1.19× faster** | 390.76 s | 335 MiB | 3 of 3 |
| chrome | Chrome | stock | browser mode | 52.61 s | 63.81 s ± 23.35 s | **1.05× faster** | 211.41 s | 790 MiB | 2 of 3 |
| ctrl-dom | @ctrl/dom | stock | forks | 23.99 s | 23.76 s ± 480 ms | **2.31× faster** | 273.24 s | 327 MiB | 1 of 3 |
| ctrl-dom-full | @ctrl/dom | @ctrl/dom | forks | 20.08 s | 22.73 s ± 5.90 s | **2.76× faster** | 223.56 s | 311 MiB | 2 of 3 |
| jsdom-fastforks | jsdom | stock | fastforks | 33.55 s | 33.20 s ± 745 ms | **1.65× faster** | 373.99 s | 536 MiB | 0 |
| ctrl-dom-fastforks | @ctrl/dom | stock | fastforks | 17.00 s | 17.00 s ± 320 ms | **3.26× faster** | 190.23 s | 467 MiB | 2 of 3 |
| ctrl-dom-full-fastforks | @ctrl/dom | @ctrl/dom | fastforks | 14.43 s | 14.20 s ± 678 ms | **3.84× faster** | 162.34 s | 458 MiB | 1 of 3 |
| jsdom-vmthreads | jsdom | stock | vmThreads | 24.34 s | 25.04 s ± 1.45 s | **2.28× faster** | 275.98 s | 7,547 MiB | 0 |
| ctrl-dom-full-vmthreads | @ctrl/dom | @ctrl/dom | vmThreads | 9.99 s | 9.82 s ± 325 ms | **5.55× faster** | 118.90 s | 5,584 MiB | 0 |

CPU time adds up work across Vitest and its workers. Peak RSS measures the largest process.
That includes all worker threads on vmThreads, but only one process for Chrome or forks.
Both columns show medians. Timings include runs that exited with test failures.
