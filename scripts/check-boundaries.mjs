import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const violations = [];

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return sourceFiles(path);
      if (entry.isFile() && /\.(ts|tsx|mjs)$/.test(entry.name)) return [path];
      return [];
    }),
  );
  return nested.flat();
}

const boundaries = [
  {
    directory: "apps/web/src",
    forbidden: /(?:from\s*["'][^"']*apps\/api|import\s*["'][^"']*apps\/api)/,
  },
  {
    directory: "apps/api/src",
    forbidden: /(?:from\s*["'][^"']*apps\/web|import\s*["'][^"']*apps\/web)/,
  },
  {
    directory: "packages/contracts/src",
    forbidden: /(?:from\s*["'][^"']*apps\/|import\s*["'][^"']*apps\/)/,
  },
];

for (const boundary of boundaries) {
  for (const file of await sourceFiles(resolve(root, boundary.directory))) {
    const source = await readFile(file, "utf8");
    if (boundary.forbidden.test(source)) violations.push(relative(root, file));
  }
}

if (violations.length) {
  process.stderr.write(
    `Dependências cruzam fronteiras de pacote:\n${violations.map((path) => `- ${path}`).join("\n")}\n`,
  );
  process.exitCode = 1;
} else {
  process.stdout.write("Fronteiras entre web, API e contratos compartilhados respeitadas.\n");
}
