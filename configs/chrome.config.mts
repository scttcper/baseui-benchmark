// Real Chrome through Vitest's browser mode: Base UI's own `test:chromium` setup (Playwright,
// headless, UTC), pointed at the installed Google Chrome instead of Playwright's bundled Chromium.
// Stock Testing Library. Base UI's jsdom-only skips don't apply, so its layout tests run here.
import { playwright } from '@vitest/browser-playwright';
import { baseUi } from './lib/base-ui.mts';

export default baseUi('chrome', {
  browser: {
    enabled: true,
    provider: playwright({
      launchOptions: { channel: 'chrome' },
      contextOptions: { timezoneId: 'UTC' },
    }),
    headless: true,
    screenshotFailures: false,
    instances: [{ browser: 'chromium' }],
  },
});
