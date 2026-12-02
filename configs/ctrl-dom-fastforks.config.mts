// @ctrl/dom in place of jsdom, stock Testing Library, on vitest-pool-fastforks.
import { fastForks } from 'vitest-pool-fastforks';
import { baseUi } from './lib/base-ui.mts';
import { ctrlDomOnly } from './lib/ctrl-dom.mts';

// fallback: 'error', so a missing requirement fails the run instead of quietly using `forks`.
export default baseUi('ctrl-dom-fastforks', { ...ctrlDomOnly(), pool: fastForks({ fallback: 'error' }) });
