// `pnpm check` only (BENCH_PROBE=<file>), never in timed runs. Runs before Base UI's own setup in
// every test file. Fails the file if the mode's DOM or Testing Library is not the one it claims,
// and appends one line per file to BENCH_PROBE, so scripts/check.ts can count how many processes
// ran the files (forks: one per file; fastforks: reused; browser mode: browser sessions).

// Vitest puts `test.env` on import.meta.env in Node and in the browser alike.
const mode = import.meta.env.BENCH_MODE as string;
const browser = mode === 'chrome';
const ctrl = mode.startsWith('ctrl-dom');
const full = mode.startsWith('ctrl-dom-full');

if (ctrl) {
  // @ctrl/dom's entry point hands back the running environment's DOM.
  const dom = await import('@ctrl/dom');
  if (!(document instanceof dom.Document) || globalThis.Node !== dom.Node)
    throw new Error(`[probe] ${mode}: the document is not @ctrl/dom's (${navigator.userAgent})`);
  // Base UI's tests render through @mui/internal-test-utils, which re-exports Testing Library's
  // `cleanup` from `@testing-library/react/pure.js`. (`pure`: the main entry points register an
  // afterEach cleanup on import.)
  const renderer = await import('@mui/internal-test-utils/createRenderer');
  const ours = await import('@ctrl/dom/react/pure');
  if ((renderer.cleanup === ours.cleanup) !== full)
    throw new Error(`[probe] ${mode}: @mui/internal-test-utils renders with ${full ? 'stock' : "@ctrl/dom's"} Testing Library`);
} else if (browser) {
  // Real Chrome reports itself as (Headless)Chrome, never jsdom.
  if (!/Chrome\/\d/.test(navigator.userAgent) || /jsdom/.test(navigator.userAgent))
    throw new Error(`[probe] ${mode}: not a real Chrome (${navigator.userAgent})`);
} else if (mode === 'happy-dom') {
  // happy-dom's windows carry its `happyDOM` API.
  if (typeof (window as { happyDOM?: unknown }).happyDOM !== 'object')
    throw new Error(`[probe] ${mode}: the DOM is not happy-dom (${navigator.userAgent})`);
} else if (mode === 'jsdom-latest') {
  // jsdom's default userAgent carries its version: Base UI pins 27.
  const major = Number(/\bjsdom\/(\d+)/.exec(navigator.userAgent)?.[1]);
  if (!(major > 27)) throw new Error(`[probe] ${mode}: not the newer jsdom (${navigator.userAgent})`);
} else if (!/\bjsdom\/\d/.test(navigator.userAgent)) {
  throw new Error(`[probe] ${mode}: the DOM is not jsdom (${navigator.userAgent})`);
}

if (browser) {
  const { commands } = await import('vitest/browser');
  await (commands as unknown as { benchProbe: () => Promise<void> }).benchProbe();
} else {
  const { appendFileSync } = await import('node:fs');
  appendFileSync(import.meta.env.BENCH_PROBE as string, `${JSON.stringify({ pid: process.pid })}\n`);
}
