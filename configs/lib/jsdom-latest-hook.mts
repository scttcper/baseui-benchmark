// Loaded with `--import` into the jsdom-latest mode's workers. Vitest's jsdom environment runs
// `import('jsdom')` from its own install, which is Base UI's pinned jsdom. This sends every `jsdom`
// import to `jsdom-latest` (npm:jsdom at its newest) instead, so the mode runs Vitest's jsdom
// environment unchanged, on the newer jsdom.
import { registerHooks } from 'node:module';

const latest = import.meta.resolve('jsdom-latest');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'jsdom') return { url: latest, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
