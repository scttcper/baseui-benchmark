// happy-dom in place of jsdom. Stock Testing Library, Vitest's default `forks` pool.
import { baseUi } from './lib/base-ui.mts';

export default baseUi('happy-dom', {
  test: {
    environment: 'happy-dom',
    environmentOptions: {
      happyDOM: {
        // Base UI's jsdom url (Vitest's happy-dom default is http://localhost:3000).
        url: 'http://localhost',
        // Contains "jsdom", like @ctrl/dom's (lib/ctrl-dom.mts): Base UI skips layout-dependent
        // tests and installs a setTimeout requestAnimationFrame on /jsdom/, so happy-dom runs
        // the same tests and branches jsdom does.
        settings: {
          navigator: { userAgent: `Mozilla/5.0 (${process.platform}) happy-dom (jsdom-compatible headless)` },
        },
      },
    },
  },
});
