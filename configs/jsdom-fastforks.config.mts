// jsdom, stock Testing Library, on vitest-pool-fastforks.
import { fastForks } from 'vitest-pool-fastforks';
import { baseUi } from './lib/base-ui.mts';

// fallback: 'error', so a missing requirement fails the run instead of quietly using `forks`.
export default baseUi('jsdom-fastforks', { pool: fastForks({ fallback: 'error' }) });
