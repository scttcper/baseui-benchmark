// pnpm setup-base-ui: clone Base UI at manifest.json's commit into checkout/, install its own frozen
// dependencies with its own pnpm, then add @ctrl/dom and vitest-pool-fastforks to it.
//
// The two packages are installed in this repository (package.json) and copied into the checkout's
// node_modules, their peers (React, Vitest) linked to the checkout's own copies, so there is one
// React and one Vitest. `pnpm add` inside the checkout would refuse them: Base UI's
// pnpm-workspace.yaml has `minimumReleaseAge: 4320`, and both packages are days old.

import { execFileSync, spawnSync } from "node:child_process";
import {
  constants,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { checkout, manifest, root } from "./lib.ts";

/** Copied in, their peers (React, Vitest) linked to the checkout's own copies. */
const GRAFTED = ["@ctrl/dom", "vitest-pool-fastforks"];
/**
 * Linked to this repository's install as they are: no peers, so the dependencies pnpm installed
 * next to them here are the right ones. Vitest's happy-dom environment imports `happy-dom` itself;
 * `jsdom-latest` (npm:jsdom at its newest) is what the jsdom-latest mode's workers get for `jsdom`.
 */
const LINKED = ["happy-dom", "jsdom-latest"];

function run(cmd: string, args: string[], cwd: string): void {
  console.log(`$ ${cmd} ${args.join(" ")}`);
  const result = spawnSync(cmd, args, { cwd, stdio: "inherit" });
  if (result.status !== 0) throw new Error(`${cmd} exited ${result.status ?? result.signal}`);
}

const git = (...args: string[]): string =>
  execFileSync("git", args, { cwd: checkout, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

// 1. Clone at the pinned commit.
if (!existsSync(join(checkout, ".git"))) {
  mkdirSync(checkout, { recursive: true });
  run("git", ["init", "--quiet"], checkout);
  run("git", ["remote", "add", "origin", manifest.repository], checkout);
}
let head: string | null = null;
try {
  head = git("rev-parse", "HEAD");
} catch {
  // A fresh clone has no commit yet.
}
if (head !== manifest.commit) {
  if (git("status", "--porcelain", "--untracked-files=no") !== "")
    throw new Error("checkout/ has local changes to Base UI's files. Discard them or delete checkout/.");
  run("git", ["fetch", "--depth", "1", "origin", manifest.commit], checkout);
  run("git", ["checkout", "--quiet", "--detach", "FETCH_HEAD"], checkout);
}
console.log(`Base UI at ${git("log", "-1", "--format=%h %cs %s")}`);

// 2. Base UI's own dependencies: its frozen lockfile, with the exact pnpm it pins (its
// pnpm-workspace.yaml sets engineStrict), only what @base-ui/react's tests need, no lifecycle scripts.
const upstream = JSON.parse(readFileSync(join(checkout, "package.json"), "utf8"));
run(
  "npx",
  [
    "--yes",
    upstream.packageManager,
    "install",
    "--frozen-lockfile",
    "--ignore-scripts",
    "--filter",
    "@base-ui/react...",
    "--filter",
    "@base-ui/utils...",
    "--filter",
    "@base-ui/monorepo",
    "--filter",
    "@base-ui/monorepo-tests",
  ],
  checkout,
);

// 3. Copy @ctrl/dom and vitest-pool-fastforks in.
//
//   checkout/node_modules/.bench-deps/node_modules/<name>   a copy of this repo's install
//   checkout/node_modules/.bench-deps/node_modules/<peer>   symlink to the checkout's own copy
//   checkout/node_modules/<name> -> .bench-deps/node_modules/<name>
//
// Node and Vite resolve the symlink to the copy's real path, and its imports then find the sibling
// links: the checkout's React and Vitest, never this repository's.
if (!existsSync(join(root, "node_modules/@ctrl/dom")))
  throw new Error("This repository's dependencies are missing. Run `pnpm install` first.");

const store = join(checkout, "node_modules/.bench-deps/node_modules");
rmSync(dirname(store), { recursive: true, force: true });

/** Where Node would find `name` from `from`, inside the checkout only, symlinks resolved. */
function findInCheckout(name: string, from: string): string | null {
  for (const dir of createRequire(join(from, "noop.js")).resolve.paths(name) ?? []) {
    if (!dir.startsWith(checkout)) continue;
    const pkg = join(dir, name, "package.json");
    if (existsSync(pkg)) return realpathSync(dirname(pkg));
  }
  return null;
}

const linked = new Map<string, string>();
for (const name of GRAFTED) {
  const source = realpathSync(join(root, "node_modules", name));
  const copy = join(store, name);
  mkdirSync(dirname(copy), { recursive: true });
  // Copy-on-write where the filesystem supports it (APFS).
  cpSync(source, copy, { recursive: true, mode: constants.COPYFILE_FICLONE });

  const pkg = JSON.parse(readFileSync(join(copy, "package.json"), "utf8"));
  const optional = new Set(
    Object.entries<{ optional?: boolean }>(pkg.peerDependenciesMeta ?? {})
      .filter(([, meta]) => meta.optional)
      .map(([dep]) => dep),
  );
  // @ctrl/dom bundles its dependencies; only its peers are imported. Types are for editors.
  for (const peer of Object.keys(pkg.peerDependencies ?? {})) {
    if (peer.startsWith("@types/") || linked.has(peer) || GRAFTED.includes(peer)) continue;
    // @base-ui/react first: in a workspace, the root may not have its own React.
    const target = findInCheckout(peer, join(checkout, "packages/react")) ?? findInCheckout(peer, checkout);
    if (target === null) {
      if (!optional.has(peer) || ["react", "react-dom", "vitest"].includes(peer))
        throw new Error(`${name}: its peer ${peer} is not installed in checkout/`);
      continue;
    }
    mkdirSync(dirname(join(store, peer)), { recursive: true });
    symlinkSync(target, join(store, peer), "dir");
    linked.set(peer, target);
  }

  const link = join(checkout, "node_modules", name);
  mkdirSync(dirname(link), { recursive: true });
  rmSync(link, { recursive: true, force: true });
  symlinkSync(relative(dirname(link), copy), link, "dir");
}

for (const name of LINKED) {
  const link = join(checkout, "node_modules", name);
  rmSync(link, { recursive: true, force: true });
  symlinkSync(realpathSync(join(root, "node_modules", name)), link, "dir");
}

const version = (dir: string): string => JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).version;
console.log("\nAdded to checkout/node_modules:");
for (const name of GRAFTED) console.log(`  ${name}@${version(join(store, name))}`);
for (const [peer, target] of linked) console.log(`    ${peer}@${version(target)} -> ${relative(root, target)}`);
for (const name of LINKED) console.log(`  ${name}@${version(join(checkout, "node_modules", name))} -> this repo's install`);
console.log("\nNext: pnpm check (does every mode pass?), then pnpm bench.");
