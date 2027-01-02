// Fails when node_modules doesn't match bun.lock for a direct dependency, so
// lint, format and typecheck never run a stale tool: an older Biome, say,
// reformats files that the pinned one has already formatted. Fix with
// `bun install`.
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const lock = readFileSync("bun.lock", "utf8");
const direct = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });

const stale: string[] = [];
for (const name of direct) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const locked = lock.match(
    new RegExp(`^\\s*"${escaped}": \\["${escaped}@([^"]+)"`, "m"),
  )?.[1];
  if (!locked) continue;
  let installed: string | undefined;
  try {
    installed = JSON.parse(
      readFileSync(`node_modules/${name}/package.json`, "utf8"),
    ).version;
  } catch {
    installed = undefined;
  }
  if (installed !== locked)
    stale.push(
      `  ${name}: installed ${installed ?? "none"}, bun.lock ${locked}`,
    );
}

if (stale.length) {
  console.error(
    `node_modules doesn't match bun.lock; run \`bun install\`:\n${stale.join("\n")}`,
  );
  process.exit(1);
}
