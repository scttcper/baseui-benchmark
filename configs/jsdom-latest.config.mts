// The newest jsdom in place of Base UI's pinned one, with everything else as in `jsdom`: Vitest's
// own jsdom environment, stock Testing Library, the `forks` pool. lib/jsdom-latest-hook.mts swaps
// the version underneath.
import { fileURLToPath } from 'node:url';
import { baseUi } from './lib/base-ui.mts';

export default baseUi('jsdom-latest', {
  test: { execArgv: ['--import', fileURLToPath(new URL('./lib/jsdom-latest-hook.mts', import.meta.url))] },
});
