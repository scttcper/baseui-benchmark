// The README uses the same medians as the benchmark report.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { formatSeconds, type Mode, modeLabel, MODES, root } from "./lib.ts";

function label(mode: Mode): string {
  const dom = modeLabel(mode);
  const { pool } = MODES[mode];
  if (pool === "browser mode") return "Vitest + Chrome";
  if (pool === "forks") return mode.startsWith("ctrl-dom") ? dom : `Vitest + ${dom}`;
  return `${dom} + ${pool}`;
}

const THEMES = {
  light: { text: "#1f2328", muted: "#59636e", worst: "#afb8c1", best: "#1a7f37" },
  dark: { text: "#f0f6fc", muted: "#9198a1", worst: "#3d444d", best: "#3fb950" },
} as const;

const FONT = `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif`;

interface Bench {
  setup: string[];
  results: Array<{ name: Mode; summary: { time_wall_clock: { median: number } }; measurements: unknown[] }>;
}

/** `#rrggbb` between `a` (t = 0) and `b` (t = 1). */
function mix(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function renderChart(bench: Bench, theme: keyof typeof THEMES): string {
  const colors = THEMES[theme];
  const rows = bench.results
    .map((r) => ({ mode: r.name, seconds: r.summary.time_wall_clock.median }))
    .sort((a, b) => b.seconds - a.seconds);
  // Speedups are against Base UI's own setup.
  const reference = rows.find((r) => r.mode === "jsdom") ?? rows[0];
  const slowest = rows[0].seconds;

  const width = 760;
  const labelRight = 212;
  const barLeft = 226;
  const barMax = 406;
  const top = 76;
  const rowHeight = 40;
  const barHeight = 26;
  const height = top + rows.length * rowHeight + 34;

  const machine = /Node v[\d.]+, (.+?), \d+ cores/.exec(bench.setup.join("\n"))?.[1];
  const workers = /--maxWorkers (\d+)/.exec(bench.setup.join("\n"))?.[1];
  const runs = bench.results[0].measurements.length;
  const footer = ["Full uses @ctrl/dom’s Testing Library", `median of ${runs} runs`, machine, workers && `${workers} workers`]
    .filter(Boolean)
    .join(" · ");

  const bars = rows.map((row, i) => {
    const y = top + i * rowHeight;
    // The baseline that centers 14px text on the bar (dominant-baseline doesn't reach <tspan>s everywhere).
    const baseline = y + barHeight / 2 + 5;
    const w = Math.max(4, (row.seconds / slowest) * barMax);
    const fill = mix(colors.worst, colors.best, rows.length > 1 ? i / (rows.length - 1) : 1);
    const speedup = reference.seconds / row.seconds;
    const best = i === rows.length - 1;
    const weight = best ? 700 : 400;
    return [
      `<text x="${labelRight}" y="${baseline}" text-anchor="end" font-size="14" font-weight="${weight}" fill="${colors.text}">${label(row.mode)}</text>`,
      `<rect x="${barLeft}" y="${y}" width="${w.toFixed(1)}" height="${barHeight}" rx="4" fill="${fill}"/>`,
      `<text x="${(barLeft + w + 10).toFixed(1)}" y="${baseline}" font-size="14" fill="${colors.text}">` +
        `<tspan font-weight="${best ? 700 : 600}">${formatSeconds(row.seconds)}</tspan>` +
        (row === reference ? "" : `<tspan dx="8" fill="${best ? colors.best : colors.muted}" font-weight="${weight}">${speedup.toFixed(2)}×</tspan>`) +
        `</text>`,
    ].join("\n  ");
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT}" role="img">
  <title>Base UI test suite · ${label(rows.at(-1)!.mode)} finished in ${formatSeconds(rows.at(-1)!.seconds)}</title>
  <text x="${barLeft}" y="30" font-size="18" font-weight="600" fill="${colors.text}">Base UI test suite</text>
  <text x="${barLeft}" y="52" font-size="13" fill="${colors.muted}">Median wall time · speedup vs jsdom on forks</text>
  ${bars.join("\n  ")}
  <text x="${barLeft}" y="${height - 12}" font-size="12" fill="${colors.muted}">${footer}</text>
</svg>
`;
}

/** Writes both themes from results/bench.json. */
export function writeCharts(): void {
  const bench: Bench = JSON.parse(readFileSync(join(root, "results/bench.json"), "utf8"));
  for (const theme of ["light", "dark"] as const)
    writeFileSync(join(root, `results/chart-${theme}.svg`), renderChart(bench, theme));
}

if (import.meta.main) {
  writeCharts();
  console.log("Wrote results/chart-light.svg and results/chart-dark.svg");
}
