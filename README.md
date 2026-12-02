# baseui-benchmark

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="results/chart-dark.svg">
  <img alt="Bar chart of Base UI's test suite wall time, slowest to fastest: Vitest with jsdom on its default forks pool at the top, @ctrl/dom with its Testing Library on Vitest's vmThreads pool at the bottom. The Results table has the numbers." src="results/chart-light.svg" width="760">
</picture>

Times [Base UI](https://github.com/mui/base-ui)'s own `@base-ui/react` Vitest suite (365 test files,
11,630 tests, unmodified) with each DOM and Vitest pool combination below.

| mode | DOM | Testing Library | pool |
| --- | --- | --- | --- |
| `jsdom` | jsdom (Base UI's own setup) | stock | `forks` (Vitest's default) |
| `happy-dom` | [happy-dom](https://github.com/capricorn86/happy-dom) | stock | `forks` |
| `ctrl-dom` | [@ctrl/dom](https://github.com/scttcper/dom) | stock | `forks` |
| `ctrl-dom-full` | @ctrl/dom | @ctrl/dom's (`@testing-library/{react,dom,user-event,jest-dom}` aliased to it) | `forks` |
| `jsdom-fastforks` | jsdom | stock | [vitest-pool-fastforks](https://github.com/magurotuna/vitest-pool-fastforks) |
| `ctrl-dom-fastforks` | @ctrl/dom | stock | vitest-pool-fastforks |
| `ctrl-dom-full-fastforks` | @ctrl/dom | @ctrl/dom's | vitest-pool-fastforks |
| `jsdom-vmthreads` | jsdom | stock | [`vmThreads`](https://vitest.dev/config/pool) (built into Vitest) |
| `ctrl-dom-full-vmthreads` | @ctrl/dom | @ctrl/dom's | `vmThreads` |

## Results

<!-- results:start -->
`pnpm bench`, 2026-12-02: 3 timed runs of `vitest run` per mode, each from a warm module cache, over 3 `pnpm bench` runs (bench.json has when each mode was timed).

- Base UI: [mui/base-ui@1fa660f](https://github.com/mui/base-ui/tree/1fa660f54c03fe2e6cbd16e1dcc7946daabc19d4) (2026-12-02), the `@base-ui/react` project
- vitest 5.1.2, jsdom 27.4.0, @ctrl/dom 0.4.8, vitest-pool-fastforks 0.1.5, React 19.3.1
- Node v26.14.0, Apple M4 Max, 14 cores, 36 GiB, darwin arm64
- `--maxWorkers 13`

| mode | DOM | Testing Library | pool | wall time (median) | mean ± σ | vs jsdom | CPU time | peak RSS | failed runs |
| --- | --- | --- | --- | --: | --: | --: | --: | --: | --: |
| jsdom | jsdom | stock | forks | 50.74 s | 50.66 s ± 721 ms | – | 566.40 s | 376 MiB | 0 |
| happy-dom | happy-dom | stock | forks | 36.48 s | 37.03 s ± 1.08 s | **1.39× faster** | 354.40 s | 333 MiB | 3 of 3 |
| ctrl-dom | @ctrl/dom | stock | forks | 30.37 s | 30.44 s ± 1.47 s | **1.67× faster** | 331.87 s | 317 MiB | 2 of 3 |
| ctrl-dom-full | @ctrl/dom | @ctrl/dom | forks | 24.07 s | 24.00 s ± 1.19 s | **2.11× faster** | 262.52 s | 313 MiB | 1 of 3 |
| jsdom-fastforks | jsdom | stock | fastforks | 37.11 s | 37.65 s ± 953 ms | **1.37× faster** | 424.30 s | 537 MiB | 0 |
| ctrl-dom-fastforks | @ctrl/dom | stock | fastforks | 16.63 s | 17.68 s ± 1.88 s | **3.05× faster** | 202.46 s | 450 MiB | 2 of 3 |
| ctrl-dom-full-fastforks | @ctrl/dom | @ctrl/dom | fastforks | 15.28 s | 15.23 s ± 88 ms | **3.32× faster** | 186.65 s | 469 MiB | 1 of 3 |
| jsdom-vmthreads | jsdom | stock | vmThreads | 25.11 s | 24.97 s ± 330 ms | **2.02× faster** | 290.33 s | 7620 MiB | 0 |
| ctrl-dom-full-vmthreads | @ctrl/dom | @ctrl/dom | vmThreads | 10.53 s | 10.56 s ± 190 ms | **4.82× faster** | 127.63 s | 5498 MiB | 2 of 3 |

**CPU time**: Vitest's and all its workers', the total work. **peak RSS**: the largest single process (with
`vmThreads`, Vitest's own, which holds every worker thread). Both medians.

[results/bench.md](results/bench.md) has this table, [results/bench.json](results/bench.json) every measurement and when each mode was timed.
<!-- results:end -->

From the 2026-12-02 runs:

- **Stock Vitest's best is `vmThreads`.** jsdom on Vitest's own `vmThreads` pool takes 25.1 s:
  2.02× faster than Base UI's default `forks`, faster than fastforks (37.1 s), and level with
  @ctrl/dom on `forks` (24.1 s).
- **@ctrl/dom's gain holds on every pool.** With its Testing Library it is 2.11× faster than jsdom
  on `forks`, 2.43× on fastforks and 2.38× on `vmThreads`, where it is the fastest mode at 10.5 s.
- **`vmThreads` pays in memory and isolation.** Vitest's one process peaks at 7.4 GiB on jsdom
  and 5.4 GiB on @ctrl/dom, where no `forks` process passes 376 MiB (13 run at a time). See
  [Caveats](#caveats) for the isolation.
- **fastforks raises per-process memory.** Its 13 processes live for the whole run, so the
  largest grows (jsdom 376 → 537 MiB, @ctrl/dom full 313 → 469 MiB).
- **CPU time falls further than wall time**: 566 s on jsdom, 290 s on jsdom-vmthreads, 128 s on
  ctrl-dom-full-vmthreads.
- **happy-dom's 1.39× comes with 107 failing tests** and 20 extra skips ([happy-dom](#happy-dom)).
  The other failed runs are flaky tests ([Flaky tests](#flaky-tests)). Every failed run finished
  the suite, so its time counts.
- **Timed in three sittings.** Background load slowed jsdom and happy-dom in the first full run
  (57.2 s and 40.8 s), so they were timed again on a quiet machine. So were three modes that ran
  over 5% above earlier references; those came back within 4% of their first times.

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
| jsdom | jsdom | stock | forks | 365 | 9,929 | 0 | 1,701 | 365 | 50.37 s | 356 MiB |
| happy-dom | happy-dom | stock | forks | 365 | 9,802 | 107 | 1,721 | 365 | 36.40 s | 348 MiB |
| ctrl-dom | @ctrl/dom | stock | forks | 365 | 9,928 | 1 | 1,701 | 365 | 27.74 s | 318 MiB |
| ctrl-dom-full | @ctrl/dom | @ctrl/dom | forks | 365 | 9,927 | 2 | 1,701 | 365 | 20.24 s | 315 MiB |
| jsdom-fastforks | jsdom | stock | fastforks | 365 | 9,929 | 0 | 1,701 | 13 | 31.24 s | 551 MiB |
| ctrl-dom-fastforks | @ctrl/dom | stock | fastforks | 365 | 9,929 | 0 | 1,701 | 13 | 15.65 s | 471 MiB |
| ctrl-dom-full-fastforks | @ctrl/dom | @ctrl/dom | fastforks | 365 | 9,928 | 1 | 1,701 | 13 | 14.68 s | 457 MiB |
| jsdom-vmthreads | jsdom | stock | vmThreads | 365 | 9,929 | 0 | 1,701 | 1 | 24.15 s | 7781 MiB |
| ctrl-dom-full-vmthreads | @ctrl/dom | @ctrl/dom | vmThreads | 365 | 9,928 | 1 | 1,701 | 1 | 12.55 s | 6279 MiB |

**processes**: the distinct worker pids the probe saw. `forks` starts one process per test file;
fastforks reuses a few; `vmThreads` runs every file on worker threads inside Vitest's own process.

**peak RSS**: the largest single process (macOS `/usr/bin/time -l`). With `vmThreads` that process
holds all the workers, so it is the whole run's memory, not one worker's.

### Differences

- **ctrl-dom**: fails (passes on jsdom): packages/react/src/popover/root/PopoverRoot.test.tsx › &lt;Popover.Root /&gt; when using detached triggers focus management with focusable elements between the trigger and the popup closes and moves focus before the trigger when tabbing backward from the focused trigger — AssertionError: expected element to have focus
- **ctrl-dom-full**: fails (passes on jsdom): packages/react/src/popover/root/PopoverRoot.test.tsx › &lt;Popover.Root /&gt; when using contained triggers focus management with focusable elements between the trigger and the popup closes and moves focus before the trigger when tabbing backward from the focused trigger — AssertionError: expected element to have focus
- **ctrl-dom-full**: fails (passes on jsdom): packages/react/src/popover/root/PopoverRoot.test.tsx › &lt;Popover.Root /&gt; when using detached triggers focus management with focusable elements between the trigger and the popup closes and moves focus before the trigger when tabbing backward from the focused trigger — AssertionError: expected element to have focus
- **ctrl-dom-full-fastforks**: fails (passes on jsdom): packages/react/src/popover/root/PopoverRoot.test.tsx › &lt;Popover.Root /&gt; when using detached triggers focus management with focusable elements between the trigger and the popup closes and moves focus before the trigger when tabbing backward from the focused trigger — AssertionError: expected element to have focus
- **ctrl-dom-full-vmthreads**: fails (passes on jsdom): packages/react/src/popover/root/PopoverRoot.test.tsx › &lt;Popover.Root /&gt; when using detached triggers focus management with focusable elements between the trigger and the popup closes and moves focus before the trigger when tabbing backward from the focused trigger — AssertionError: expected element to have focus

<details>
<summary><b>happy-dom</b>: 107 failing tests, 1 other difference</summary>

- fails (passes on jsdom): packages/react/src/checkbox-group/CheckboxGroup.test.tsx › &lt;CheckboxGroup /&gt; Form values omits selected checkboxes associated with another form — AssertionError: expected { fruits: [ 'apple', 'banana' ] } to deeply equal { fruits: [ 'apple' ] }
- fails (passes on jsdom): packages/react/src/checkbox-group/CheckboxGroup.test.tsx › &lt;CheckboxGroup /&gt; Form values omits checkboxes disabled by a fieldset — AssertionError: expected [ 'apple', 'banana' ] to deeply equal [ 'apple' ]
- fails (passes on jsdom): packages/react/src/autocomplete/root/AutocompleteRoot.test.tsx › &lt;Autocomplete.Root /&gt; prop: onItemHighlighted passes native mouse and pointer events for pointer highlights — AssertionError: expected last "vi.fn()" call to have been called with [ 'apple', ObjectContaining{…} ]
- fails (passes on jsdom): packages/react/src/autocomplete/root/AutocompleteRoot.test.tsx › &lt;Autocomplete.Root /&gt; prop: autoHighlight keeps the latest pointer highlight on outside blur when behavior is "always" — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/autocomplete/root/AutocompleteRoot.test.tsx › &lt;Autocomplete.Root /&gt; prop: keepHighlight clears the highlight when the pointer leaves the list without keepHighlight — Error: expect(element).not.toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/autocomplete/root/AutocompleteRoot.test.tsx › &lt;Autocomplete.Root /&gt; prop: mode mode="both": a completion queued after a pointer highlight does not replace an external controlled update — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/avatar/image/AvatarImage.test.tsx › &lt;Avatar.Image /&gt; prop: keepMounted derives the status from the rendered element load event — AssertionError: expected [ 'error', 'loaded' ] to deeply equal [ 'loading', 'loaded' ]
- fails (passes on jsdom): packages/react/src/avatar/image/AvatarImage.test.tsx › &lt;Avatar.Image /&gt; prop: keepMounted keeps the image mounted when it fails to load — AssertionError: expected [ 'error' ] to deeply equal [ 'loading', 'error' ]
- fails (passes on jsdom): packages/react/src/avatar/image/AvatarImage.test.tsx › &lt;Avatar.Image /&gt; prop: keepMounted lets a user handler prevent the status update — Error: expect(element).toHaveAttribute("data-loading") // element.hasAttribute("data-loading")
- fails (passes on jsdom): packages/react/src/avatar/image/AvatarImage.test.tsx › &lt;Avatar.Image /&gt; prop: keepMounted resets the status when a rendered image changes source — AssertionError: expected "vi.fn()" to be called with arguments: [ 'loading' ]
- fails (passes on jsdom): packages/react/src/avatar/image/AvatarImage.test.tsx › &lt;Avatar.Image /&gt; prop: keepMounted resets the status when the src prop changes — AssertionError: expected "vi.fn()" to be called with arguments: [ 'loading' ]
- fails (passes on jsdom): packages/react/src/avatar/image/AvatarImage.test.tsx › &lt;Avatar.Image /&gt; prop: keepMounted marks the not-loaded states with data attributes — Error: expect(element).toHaveAttribute("data-loading") // element.hasAttribute("data-loading")
- fails (passes on jsdom): packages/react/src/checkbox/root/CheckboxRoot.test.tsx › &lt;Checkbox.Root /&gt; should change state when clicking the checkbox if it has a wrapping label — Error: expect(element).toHaveAttribute("aria-checked", "true") // element.getAttribute("aria-checked") === "true"
- fails (passes on jsdom): packages/react/src/combobox/chip-remove/ComboboxChipRemove.test.tsx › &lt;Combobox.ChipRemove /&gt; interaction behavior removes a filtered-out chip without clearing the visible highlight — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/combobox/item/ComboboxItem.test.tsx › &lt;Combobox.Item /&gt; prop: index updates the highlight on hover in a non-virtualized list — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; Popup list conformance pointer highlights and focuses the hovered item — AssertionError: expected -1 to be 2 // Object.is equality
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; Popup list conformance pointer clears the highlight when the pointer leaves the list without leaving focus on an item — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; Popup list conformance pointer continues keyboard navigation from the hovered item — AssertionError: expected -1 to be 4 // Object.is equality
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; Popup list conformance pointer activates the hovered item with Enter — Error: expect(element).toHaveAttribute("aria-activedescendant", "base-ui-_r_4b_-6") // element.getAttribute("aria-activedescendant") === "base-ui-_r_4b_-6"
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; Popup list conformance pointer lets the pointer take the highlight back after keyboard navigation — AssertionError: expected 3 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; Popup list conformance pointer keeps the highlight when a touch scroll starts on the highlighted item — AssertionError: expected -1 to be 2 // Object.is equality
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; Popup list conformance pointer keeps the highlight when the pointer moves straight onto content inside another item — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; Popup list conformance pointer clears the highlight when the pointer leaves an item to outside the document — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; Popup list conformance pointer does not activate a disabled item — TestingLibraryElementError: Unable to find an accessible element with the role "option" and name "Item 1"
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; Popup list conformance dismissal closes on an outside press without committing — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; selection behavior multiple keeps the toggled item highlighted when deselecting a selected item — Error: expect(element).not.toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: multiple keeps the active item when the post-selection input clear is canceled — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: multiple keeps the filter text when a drag-select release commits the selection — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: autoHighlight asynchronous items keeps a hovered item highlighted when individually rendered items arrive — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: autoHighlight keeps the active item highlighted after clearing the last selected value — Error: expect(element).toHaveAttribute("aria-activedescendant", "base-ui-_r_1cm_-2") // element.getAttribute("aria-activedescendant") === "base-ui-_r_1cm_-2"
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: autoHighlight does not shift highlight to the previous selected item on Enter deselect — Error: expect(element).toHaveAttribute("aria-activedescendant", "base-ui-_r_1cs_-1") // element.getAttribute("aria-activedescendant") === "base-ui-_r_1cs_-1"
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: autoHighlight continues ArrowDown navigation from the Enter-selected item (multiple mode) — Error: expect(element).toHaveAttribute("aria-activedescendant", "base-ui-_r_1d1_-1") // element.getAttribute("aria-activedescendant") === "base-ui-_r_1d1_-1"
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: onItemHighlighted passes native mouse and pointer events for pointer highlights — AssertionError: expected last "vi.fn()" call to have been called with [ 'b', Anything ]
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: onItemHighlighted reports a pointer highlight after keyboard navigation — AssertionError: expected last "vi.fn()" call to have been called with [ 'banana', Anything ]
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: isItemEqualToValue does not call comparator with undefined when items load asynchronously after opening — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: isItemEqualToValue keeps showing items after selecting in controlled input-inside-popup async load flow — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/combobox/root/ComboboxRoot.test.tsx › &lt;Combobox.Root /&gt; prop: highlightItemOnHover highlights an item on mouse move by default — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/combobox/trigger/ComboboxTrigger.test.tsx › &lt;Combobox.Trigger /&gt; drag selection commits selection when the input is outside the popup — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/combobox/trigger/ComboboxTrigger.test.tsx › &lt;Combobox.Trigger /&gt; drag selection commits selection when the input is inside the popup and the pointer is released over an item — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; starts touch swipes from interactive elements — Error: expect(element).toHaveAttribute("data-swiping", "") // element.getAttribute("data-swiping") === ""
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; uses shadow-root hit testing for touch swipe targets — Error: expect(element).toHaveAttribute("data-swiping", "") // element.getAttribute("data-swiping") === ""
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; clears the backdrop data-swiping attribute when the drawer unmounts mid-swipe — Error: expect(element).toHaveAttribute("data-swiping", "") // element.getAttribute("data-swiping") === ""
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; uses the event target for non-keyboard touch scroll arbitration — Error: expect(element).toHaveAttribute("data-swiping", "") // element.getAttribute("data-swiping") === ""
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; dismisses with a touch swipe down that starts on an SVG inside a top-edge scroll container — Error: expect(element).toHaveAttribute("data-swiping", "") // element.getAttribute("data-swiping") === ""
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; data-base-ui-swipe-ignore axis values still swipes down drawers from elements with the cross-axis value "x" — AssertionError: expected [ true, true, true ] to deeply equal [ true, false, false ]
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; data-base-ui-swipe-ignore axis values still swipes right drawers from elements with the cross-axis value "y" — AssertionError: expected [ true, true, true ] to deeply equal [ true, false, false ]
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; still allows touch swipes from elements with legacy data-swipe-ignore — Error: expect(element).toHaveAttribute("data-swiping", "") // element.getAttribute("data-swiping") === ""
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; does not jump when touch starts outside the popup and then enters it — Error: expect(element).toHaveAttribute("data-swiping", "") // element.getAttribute("data-swiping") === ""
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; dismisses when touch starts outside the popup, then continues swiping down inside it — AssertionError: expected "vi.fn()" to be called with arguments: [ false, ObjectContaining{…} ]
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; does not mark nested drawers as swiping until movement passes the threshold — Error: expect(element).toHaveAttribute("data-nested-drawer-swiping", "") // element.getAttribute("data-nested-drawer-swiping") === ""
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; clears nested swiping when a nested drawer swipe is reversed before release — Error: expect(element).toHaveAttribute("data-nested-drawer-swiping", "") // element.getAttribute("data-nested-drawer-swiping") === ""
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; prevents touchmove at scroll top when swiping down on scrollable content — AssertionError: expected true to be false // Object.is equality
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; prevents touchmove at scroll bottom when swiping up on scrollable content — AssertionError: expected false to be true // Object.is equality
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; prevents touchmove when a scrollable ancestor wraps the popup at the top — AssertionError: expected false to be true // Object.is equality
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; prevents touchmove when there is no scroll container — AssertionError: expected false to be true // Object.is equality
- fails (passes on jsdom): packages/react/src/drawer/viewport/DrawerViewport.test.tsx › &lt;Drawer.Viewport /&gt; falls back to the viewport when a touch event has no element target — Error: expect(element).toHaveAttribute("data-swiping", "") // element.getAttribute("data-swiping") === ""
- fails (passes on jsdom): packages/react/src/menu/filter-root/MenuFilterRoot.test.tsx › &lt;Menu.FilterProvider&gt;&lt;Menu.Root/&gt;&lt;/Menu.FilterProvider&gt; filterable popup conformance names the input "search" and leaves it out of a surrounding form — AssertionError: expected &lt;form&gt;&lt;span …(5)&gt;&lt;/span&gt;
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; Popup list conformance pointer highlights and focuses the hovered item — AssertionError: expected -1 to be 2 // Object.is equality
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; Popup list conformance pointer clears the highlight when the pointer leaves the list without leaving focus on an item — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; Popup list conformance pointer continues keyboard navigation from the hovered item — AssertionError: expected -1 to be 4 // Object.is equality
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; Popup list conformance pointer activates the hovered item with Enter — AssertionError: expected element to have focus
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; Popup list conformance pointer lets the pointer take the highlight back after keyboard navigation — AssertionError: expected 3 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; Popup list conformance pointer keeps the highlight when a touch scroll starts on the highlighted item — AssertionError: expected -1 to be 2 // Object.is equality
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; Popup list conformance pointer keeps the highlight when the pointer moves straight onto content inside another item — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; Popup list conformance pointer clears the highlight when the pointer leaves an item to outside the document — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; Popup list conformance dismissal closes on an outside press without committing — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; prop: highlightItemOnHover highlights an item on mouse move by default — AssertionError: expected element to have focus
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; prop: onItemHighlighted passes native mouse and pointer events for pointer highlights — AssertionError: expected last "vi.fn()" call to have been called with [ …(2) ]
- fails (passes on jsdom): packages/react/src/menu/root/MenuRoot.test.tsx › &lt;Menu.Root /&gt; prop: onItemHighlighted reporting after the callback or the list changes reports clearing a highlight made before onItemHighlighted was added — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/navigation-menu/root/NavigationMenuRoot.test.tsx › &lt;NavigationMenu.Root /&gt; interactions blocks pointer events on the list while traversing from a top-level trigger to the popup — AssertionError: expected '' to be 'none' // Object.is equality
- fails (passes on jsdom): packages/react/src/navigation-menu/root/NavigationMenuRoot.test.tsx › &lt;NavigationMenu.Root /&gt; interactions reapplies top-level safePolygon pointer events after returning from the popup and switching triggers — AssertionError: expected '' to be 'none' // Object.is equality
- fails (passes on jsdom): packages/react/src/navigation-menu/root/NavigationMenuRoot.test.tsx › &lt;NavigationMenu.Root /&gt; interactions keeps top-level safePolygon pointer events active when switching directly to a different trigger — AssertionError: expected '' to be 'none' // Object.is equality
- fails (passes on jsdom): packages/react/src/number-field/root/NumberFieldRoot.test.tsx › &lt;NumberField /&gt; prop: allowWheelScrub does not scrub on wheel while pinch-zooming (ctrlKey) — AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times
- fails (passes on jsdom): packages/react/src/number-field/root/NumberFieldRoot.test.tsx › &lt;NumberField /&gt; prop: allowWheelScrub uses largeStep when shift is held and the browser swaps the wheel axis — AssertionError: expected true to be false // Object.is equality
- fails (passes on jsdom): packages/react/src/number-field/root/NumberFieldRoot.test.tsx › &lt;NumberField /&gt; prop: allowWheelScrub uses largeStep when shift is held during wheel — AssertionError: expected 1 to be 10 // Object.is equality
- fails (passes on jsdom): packages/react/src/number-field/root/NumberFieldRoot.test.tsx › &lt;NumberField /&gt; Form updates both input form owners when `form` changes or is removed — AssertionError: expected &lt;form data-testid="parent-form"&gt;…(2)&lt;/form&gt; to be &lt;form id="first-form" …(1)&gt;&lt;/form&gt; // Object.is equality
- fails (passes on jsdom): packages/react/src/otp-field/root/OTPFieldRoot.test.tsx › &lt;OTPField.Root /&gt; Field validates the latest value only after focus leaves the OTP field in onBlur mode — AssertionError: expected "vi.fn()" to be called 1 times, but got 0 times
- fails (passes on jsdom): packages/react/src/otp-field/root/OTPFieldRoot.test.tsx › &lt;OTPField.Root /&gt; Form prop: form does not submit an ancestor form when the explicit form id is not a form — AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times
- fails (passes on jsdom): packages/react/src/password-field/root/PasswordFieldRoot.test.tsx › &lt;PasswordField.Root /&gt; form integration restores the visibility when an onReset handler cancels it, which only affects the native reset — Error: expect(element).toHaveValue(hunter2)
- fails (passes on jsdom): packages/react/src/scroll-area/scrollbar/ScrollAreaScrollbar.test.tsx › &lt;ScrollArea.Scrollbar /&gt; data-hovering attribute adds [data-hovering] when the synthetic pointer target differs from the native path — Error: expect(element).toHaveAttribute("data-hovering", "") // element.getAttribute("data-hovering") === ""
- fails (passes on jsdom): packages/react/src/scroll-area/scrollbar/ScrollAreaScrollbar.test.tsx › &lt;ScrollArea.Scrollbar /&gt; wheel does not intercept browser zoom gestures — AssertionError: expected false to be true // Object.is equality
- fails (passes on jsdom): packages/react/src/select/filter-root/SelectFilterRoot.test.tsx › &lt;Select.FilterProvider&gt;&lt;Select.Root/&gt;&lt;/Select.FilterProvider&gt; filterable popup conformance names the input "search" and leaves it out of a surrounding form — AssertionError: expected &lt;form&gt;&lt;div …(2)&gt;&lt;/div&gt;
- fails (passes on jsdom): packages/react/src/select/filter-root/SelectFilterRoot.test.tsx › &lt;Select.FilterProvider&gt;&lt;Select.Root/&gt;&lt;/Select.FilterProvider&gt; filterable popup conformance keeps the automatic highlight when typing moves it out from under the pointer — Error: expect(element).toHaveAttribute("aria-activedescendant", "base-ui-_r_3o_") // element.getAttribute("aria-activedescendant") === "base-ui-_r_3o_"
- fails (passes on jsdom): packages/react/src/select/filter-root/SelectFilterRoot.test.tsx › &lt;Select.FilterProvider&gt;&lt;Select.Root/&gt;&lt;/Select.FilterProvider&gt; prop: autoHighlight reports the highlighted value and index with the reason for each change — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/select/item/SelectItem.test.tsx › &lt;Select.Item /&gt; should highlight a hovered item and commit it with a mouse click — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; conformance Popup list conformance pointer highlights and focuses the hovered item — AssertionError: expected -1 to be 2 // Object.is equality
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; conformance Popup list conformance pointer clears the highlight when the pointer leaves the list without leaving focus on an item — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; conformance Popup list conformance pointer continues keyboard navigation from the hovered item — AssertionError: expected -1 to be 4 // Object.is equality
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; conformance Popup list conformance pointer activates the hovered item with Enter — AssertionError: expected element to have focus
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; conformance Popup list conformance pointer lets the pointer take the highlight back after keyboard navigation — AssertionError: expected 3 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; conformance Popup list conformance pointer keeps the highlight when a touch scroll starts on the highlighted item — AssertionError: expected -1 to be 2 // Object.is equality
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; conformance Popup list conformance pointer keeps the highlight when the pointer moves straight onto content inside another item — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; conformance Popup list conformance pointer clears the highlight when the pointer leaves an item to outside the document — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; conformance Popup list conformance dismissal closes on an outside press without committing — AssertionError: expected -1 to be 1 // Object.is equality
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; prop: onItemHighlighted reports the highlighted value and index with the reason for each change — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/select/root/SelectRoot.test.tsx › &lt;Select.Root /&gt; prop: highlightItemOnHover highlights an item on mouse move by default — Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted")
- fails (passes on jsdom): packages/react/src/toast/viewport/ToastViewport.test.tsx › &lt;Toast.Viewport /&gt; rebinds owner-document listeners once across empty store cycles — Error: Expected iframe window and document.
- fails (passes on jsdom): packages/react/src/tabs/list/TabsList.test.tsx › &lt;Tabs.List /&gt; roving focus after tab removal moves the tab stop off a hidden successor when the highlighted tab is removed — AssertionError: expected [ -1, +0, -1 ] to deeply equal [ +0, -1, -1 ]
- fails (passes on jsdom): packages/react/src/tooltip/root/TooltipRoot.test.tsx › nested tooltips falls back to the event target when the composed path is empty — AssertionError: expected &lt;div data-open …(7)&gt;&lt;/div&gt; to be null // Object.is equality
- fails (passes on jsdom): packages/react/src/internals/composite/root/CompositeRoot.test.tsx › Composite list keeps native input behavior when the native target differs from the synthetic target — AssertionError: expected 2 to be +0 // Object.is equality
- fails (passes on jsdom): packages/react/src/utils/popups/focus/FloatingFocusManager.test.tsx › FloatingFocusManager JSDOM-only coverage iframe focus navigation tabs from the popover to the next element in the iframe — TestingLibraryElementError: Unable to find an accessible element with the role "button" and name "Open"
- fails (passes on jsdom): packages/react/src/utils/popups/focus/FloatingFocusManager.test.tsx › FloatingFocusManager JSDOM-only coverage iframe focus navigation shift+tab from the popover to the previous element in the iframe — TestingLibraryElementError: Unable to find an accessible element with the role "button" and name "Open"
- fails (passes on jsdom): packages/react/src/utils/popups/focus/markOthers.test.ts › hides aria-live="off" regions regardless of case — Error: expect(element).toHaveAttribute("aria-hidden", "true") // element.getAttribute("aria-hidden") === "true"
- fails (passes on jsdom): packages/react/src/utils/popups/focus/tabbable.test.ts › keeps the summary tabbable but excludes closed details content — AssertionError: expected [] to include &lt;summary&gt;&lt;/summary&gt;
- fails (passes on jsdom): packages/react/src/utils/popups/focus/tabbable.test.ts › keeps only the first summary tabbable and includes details without a summary — AssertionError: expected [ &lt;button&gt;&lt;/button&gt;, …(1) ] to deeply equal [ &lt;summary&gt;&lt;/summary&gt;, …(3) ]
- fails (passes on jsdom): packages/react/src/utils/popups/focus/tabbable.test.ts › treats slotted elements inside inert shadow content as untabbable — AssertionError: expected [ &lt;button&gt;&lt;/button&gt; ] to not include &lt;button&gt;&lt;/button&gt;
- fails (passes on jsdom): packages/react/src/utils/popups/interactions/useDismiss.test.tsx › useDismiss default options does not dismiss with escape key if IME is active — AssertionError: expected "vi.fn()" to be called 1 times, but got 0 times
- 20 tests are skipped in only one of jsdom and happy-dom, e.g. packages/react/src/number-field/scrub-area-cursor/NumberFieldScrubAreaCursor.test.tsx › &lt;NumberField.ScrubAreaCursor /&gt; Base UI component API prop forwarding forwards custom props to the default element

</details>
<!-- check:end -->

### happy-dom

happy-dom isn't a drop-in for this suite. It fails 107 tests that pass on jsdom, on every run:
mostly item highlighting in Combobox, Select, Menu and Autocomplete (`data-highlighted` never
set), Drawer swipe gestures (`data-swiping`) and Avatar image loading. It also skips 20 tests
jsdom runs: Base UI detects WebKit with `CSS.supports('-webkit-backdrop-filter:none')`, happy-dom
answers `true`, and the NumberField scrub area and Slider tests skip as they do on Safari. Its
time is for the suite it could run, failures included.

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
@ctrl/dom benchmark runs show as failed. happy-dom's runs all show as failed for the reasons
[above](#happy-dom).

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
pnpm bench --modes jsdom,ctrl-dom-fastforks   # time only these; merged into results/ with the rest
pnpm bench --runs 5 --warmup 2                # default: 3 runs; 1 warmup unless the cache is warm
pnpm bench --workers 4                        # Vitest --maxWorkers (default: cores - 1, Vitest's own default)
pnpm bench -- packages/react/src/menu         # Vitest file filters and flags after --
```

Whole-suite results build up one mode at a time: `check` and `bench` with `--modes` rerun only
those modes and compare them with every other mode's saved result (results from a different
setup, like another Base UI commit or worker count, are dropped). The README and chart update once
every mode has a result. Runs with Vitest filters write to `results/raw/partial/` and leave the
whole-suite results alone.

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
  UI's `pnpm-workspace.yaml` sets `minimumReleaseAge` to 3 days. **happy-dom** has no peers, so
  `checkout/node_modules/happy-dom` links straight to this repository's install, dependencies and
  all, for Vitest's built-in happy-dom environment to import.
- **Every run uses Base UI's `test:jsdom` environment**: `VITEST_ENV=jsdom TZ=UTC`, and `CI` unset
  (it would turn on upstream's `retry: 1`).
- **Warm module cache.** Each mode has its own Vitest module cache
  (`checkout/node_modules/.vitest-bench-cache/<mode>`), so the timed runs measure a repeat
  `vitest run`, not the first transform of Base UI's sources. Any whole-suite `check` or `bench`
  run fills it and marks it warm for the current configs, Vitest and Base UI commit. Vitest's
  cache key ignores the setup file and env the check adds. `bench` gives a mode one warmup run
  only when its cache isn't marked warm.
- **`pnpm check`** runs [`configs/lib/probe.ts`](configs/lib/probe.ts) first in every test file.
  It fails the file if the DOM isn't the mode's, or if `@mui/internal-test-utils` renders with the
  wrong Testing Library. It also records each worker's pid, so the report shows fastforks reusing
  processes. The probe is never part of timed runs. The report also lists every test whose result
  differs from `jsdom`'s.

## Caveats

- **The @ctrl/dom and happy-dom userAgents contain "jsdom".** Base UI and
  `@mui/internal-test-utils` skip layout-dependent tests and install a `setTimeout`
  requestAnimationFrame when `/jsdom/.test(navigator.userAgent)`. With those userAgents, every mode
  runs the same tests and branches; `pnpm check` confirms the sets match.
- **@ctrl/dom's warm workers only apply to `forks`.** `ctrlDom()` forks the next workers ahead of
  time on cores Vitest leaves idle, so ctrl-dom on `forks` is faster with `--workers` well below
  the core count. Under fastforks the plugin leaves the pool alone. With the default
  `--workers` (cores − 1) there are few idle cores, so this matters little.
- **fastforks is set to `fallback: 'error'`**, so a missing requirement fails the run rather than
  quietly measuring `forks`.
- **`vmThreads` trades isolation for speed.** `forks` gives each test file a new process and
  fastforks a new Node environment in a reused process. `vmThreads` gives each file a new `vm`
  context inside long-lived worker threads, all in Vitest's own process. Vitest's docs list the
  costs: Node's built-in modules live in a different realm than the test, so `instanceof` checks
  across that line (`err instanceof Error` on an `fs` error) can fail, and module caches grow
  until `vmMemoryLimit` recycles a worker. Base UI's suite passes on it unchanged, but Base UI
  doesn't use it, and not every suite will.
- **hyperfine runs each mode's runs back to back**, not interleaved, and `--modes` re-times can
  put modes from different sittings in one table. Close other heavy work while benchmarking;
  results/bench.json records when each mode was timed.
