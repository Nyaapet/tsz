import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("dist");

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const current = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await filesIn(current)));
    else if (entry.name.endsWith(".js")) files.push(current);
  }
  return files;
}

function resolveRelative(from, specifier) {
  const absolute = path.resolve(path.dirname(from), specifier);
  const file = absolute + ".js";
  const index = path.join(absolute, "index.js");
  const resolved = existsSync(file) ? file : existsSync(index) ? index : null;
  if (!resolved) return specifier;
  const relative = path
    .relative(path.dirname(from), resolved)
    .replaceAll(path.sep, "/");
  return relative.startsWith(".") ? relative : `./${relative}`;
}

for (const file of await filesIn(root)) {
  const source = await readFile(file, "utf8");
  const output = source.replace(
    /(from\s+|import\(\s*|export\s+from\s+)(["'])(\.\.?\/[^"']+)\2/g,
    (full, prefix, quote, specifier) => {
      if (path.extname(specifier)) return full;
      return `${prefix}${quote}${resolveRelative(file, specifier)}${quote}`;
    }
  );
  if (output !== source) await writeFile(file, output);
}
