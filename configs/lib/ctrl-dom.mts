// @ctrl/dom's Vitest plugin, set up the way its README tells a Base UI user to.

import { ctrlDom } from '@ctrl/dom/vitest';
import type { ModeConfig } from './base-ui.mts';

// Base UI's jsdom options name `url: 'http://localhost'`. Base UI and @mui/internal-test-utils
// branch on `/jsdom/.test(navigator.userAgent)` to skip layout-dependent tests and to install a
// setTimeout-based requestAnimationFrame (test/setupVitest.ts), so a userAgent containing "jsdom"
// makes @ctrl/dom run exactly the tests and branches jsdom runs. `pnpm check` compares the sets.
const options = {
  url: 'http://localhost',
  userAgent: `Mozilla/5.0 (${process.platform}) ctrl-dom (jsdom-compatible headless)`,
};

// Base UI names `environment: 'jsdom'`, which ctrlDom() leaves alone: a user would delete the line,
// which is the same as naming its environment.
const environment = 'ctrl-dom';

/** @ctrl/dom in place of jsdom. Base UI's stock Testing Library packages stay. */
export function ctrlDomOnly(): ModeConfig {
  return {
    plugins: [ctrlDom({ testingLibrary: false, ...options })],
    test: { environment },
  };
}

/**
 * @ctrl/dom with its own Testing Library: the plugin aliases `@testing-library/{react,dom,
 * user-event,jest-dom}` to `@ctrl/dom/*`.
 */
export function ctrlDomFull(): ModeConfig {
  return {
    plugins: [ctrlDom(options)],
    test: {
      environment,
      // @mui/internal-test-utils imports @testing-library/react and user-event itself. Inlined,
      // those imports go through the plugin's aliases; externalized, Node would load the stock
      // packages next to it.
      server: { deps: { inline: [/@mui\/internal-test-utils/] } },
    },
  };
}
