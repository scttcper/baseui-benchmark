// @ctrl/dom in place of jsdom. Stock Testing Library, Vitest's default `forks` pool.
import { baseUi } from './lib/base-ui.mts';
import { ctrlDomOnly } from './lib/ctrl-dom.mts';

export default baseUi('ctrl-dom', ctrlDomOnly());
