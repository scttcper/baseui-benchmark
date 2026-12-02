# Base UI test suite: wall time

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
