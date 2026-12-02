// @ctrl/dom with its own Testing Library, user-event and jest-dom. Vitest's default `forks` pool.
import { baseUi } from './lib/base-ui.mts';
import { ctrlDomFull } from './lib/ctrl-dom.mts';

export default baseUi('ctrl-dom-full', ctrlDomFull());
