// Base UI's own `@base-ui/react` Vitest project, unmodified, with a mode's DOM and pool on top.
//
// scripts/lib.ts copies configs/ into the Base UI checkout as `checkout/.bench/`, so every import
// here (vitest, @ctrl/dom, vitest-pool-fastforks, Base UI's configs) resolves inside the checkout.

import { fileURLToPath } from 'node:url';
import { mergeConfig, type TestProjectInlineConfiguration, type ViteUserConfig } from 'vitest/config';
import upstreamRoot from '../../vitest.config.mts';
import upstreamProject from '../../packages/react/vitest.config.mts';

const checkout = fileURLToPath(new URL('../../', import.meta.url));

type ProjectTest = NonNullable<TestProjectInlineConfiguration['test']>;

export interface ModeConfig {
  /** Plugins added to Base UI's: `ctrlDom()` in the @ctrl/dom modes. */
  plugins?: ViteUserConfig['plugins'];
  /** Test options merged into Base UI's. */
  test?: ProjectTest;
  /** The project's pool. Unset: Vitest's default, `forks`. */
  pool?: ProjectTest['pool'];
}

/** The root config for `mode`: Base UI's root config with only `@base-ui/react` as its project. */
export function baseUi(mode: string, { plugins = [], test = {}, pool }: ModeConfig = {}): ViteUserConfig {
  const project = mergeConfig(upstreamProject, {
    root: `${checkout}packages/react`,
    plugins,
    test: { name: '@base-ui/react', ...test },
  }) as TestProjectInlineConfiguration & { test: ProjectTest };

  // Set after the merge: mergeConfig would copy the pool's object into a new one.
  if (pool) project.test.pool = pool;

  // `pnpm check` only (scripts/check.ts), never in timed runs: lib/probe.ts runs first in every
  // test file and fails it if the DOM or Testing Library is not the mode's.
  if (process.env.BENCH_PROBE) {
    project.test.setupFiles = [
      `${checkout}.bench/lib/probe.ts`,
      ...[project.test.setupFiles ?? []].flat(),
    ];
    project.test.env = { ...project.test.env, BENCH_MODE: mode, BENCH_PROBE: process.env.BENCH_PROBE };
  }

  return {
    ...upstreamRoot,
    root: checkout,
    test: { ...upstreamRoot.test, projects: [project] },
  };
}
