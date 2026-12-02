// @ctrl/dom with its own Testing Library, user-event and jest-dom, on vitest-pool-fastforks.
import { fastForks } from 'vitest-pool-fastforks';
import { baseUi } from './lib/base-ui.mts';
import { ctrlDomFull } from './lib/ctrl-dom.mts';

// fallback: 'error', so a missing requirement fails the run instead of quietly using `forks`.
export default baseUi('ctrl-dom-full-fastforks', { ...ctrlDomFull(), pool: fastForks({ fallback: 'error' }) });
