# Base UI test suite: wall time

`pnpm bench`, 2026-12-02: 3 timed runs of `vitest run` per mode, each from a warm module cache, over 5 `pnpm bench` runs (bench.json has when each mode was timed).

- Base UI: [mui/base-ui@1fa660f](https://github.com/mui/base-ui/tree/1fa660f54c03fe2e6cbd16e1dcc7946daabc19d4) (2026-12-02), the `@base-ui/react` project
- vitest 5.1.2, jsdom 27.4.0, @ctrl/dom 0.4.8, vitest-pool-fastforks 0.1.5, React 19.3.1
- Node v26.14.0, Apple M4 Max, 14 cores, 36 GiB, darwin arm64
- `--maxWorkers 13`

| mode | DOM | Testing Library | pool | wall time (median) | mean ± σ | vs jsdom | CPU time | peak RSS | failed runs |
| --- | --- | --- | --- | --: | --: | --: | --: | --: | --: |
| jsdom | jsdom | stock | forks | 50.74 s | 50.66 s ± 721 ms | – | 566.40 s | 376 MiB | 0 |
| jsdom-latest | jsdom 31 | stock | forks | 45.24 s | 45.31 s ± 374 ms | **1.12× faster** | 487.33 s | 464 MiB | 0 |
| happy-dom | happy-dom | stock | forks | 36.48 s | 37.03 s ± 1.08 s | **1.39× faster** | 354.40 s | 333 MiB | 3 of 3 |
| chrome | Chrome | stock | browser mode | 42.37 s | 42.53 s ± 843 ms | **1.20× faster** | 205.17 s | 794 MiB | 2 of 3 |
| ctrl-dom | @ctrl/dom | stock | forks | 30.37 s | 30.44 s ± 1.47 s | **1.67× faster** | 331.87 s | 317 MiB | 2 of 3 |
| ctrl-dom-full | @ctrl/dom | @ctrl/dom | forks | 24.07 s | 24.00 s ± 1.19 s | **2.11× faster** | 262.52 s | 313 MiB | 1 of 3 |
| jsdom-fastforks | jsdom | stock | fastforks | 37.11 s | 37.65 s ± 953 ms | **1.37× faster** | 424.30 s | 537 MiB | 0 |
| ctrl-dom-fastforks | @ctrl/dom | stock | fastforks | 16.63 s | 17.68 s ± 1.88 s | **3.05× faster** | 202.46 s | 450 MiB | 2 of 3 |
| ctrl-dom-full-fastforks | @ctrl/dom | @ctrl/dom | fastforks | 15.28 s | 15.23 s ± 88 ms | **3.32× faster** | 186.65 s | 469 MiB | 1 of 3 |
| jsdom-vmthreads | jsdom | stock | vmThreads | 25.11 s | 24.97 s ± 330 ms | **2.02× faster** | 290.33 s | 7620 MiB | 0 |
| ctrl-dom-full-vmthreads | @ctrl/dom | @ctrl/dom | vmThreads | 10.53 s | 10.56 s ± 190 ms | **4.82× faster** | 127.63 s | 5498 MiB | 2 of 3 |

**CPU time**: Vitest's and all its workers', the total work. **peak RSS**: the largest single process (with
`vmThreads`, Vitest's own, which holds every worker thread; in browser mode, one Chrome or Node process
of the many the run uses). Both medians.
