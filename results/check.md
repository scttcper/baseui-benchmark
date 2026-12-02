# Base UI: does every mode run the same tests?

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
