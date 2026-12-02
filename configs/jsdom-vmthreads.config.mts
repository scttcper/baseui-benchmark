// jsdom, stock Testing Library, on Vitest's `vmThreads` pool: stock Vitest's fastest option here.
import { baseUi } from './lib/base-ui.mts';

// Worker threads that stay up for many files, each file in a fresh VM context.
export default baseUi('jsdom-vmthreads', { pool: 'vmThreads' });
