import { cp, mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";

const sourceRoot = path.resolve("src");
const outputRoot = path.resolve("dist");

async function copyCss(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const source = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await copyCss(source);
      continue;
    }
    if (!entry.name.endsWith(".css")) continue;
    const relative = path.relative(sourceRoot, source);
    const destination = path.join(outputRoot, relative);
    await mkdir(path.dirname(destination), { recursive: true });
    await cp(source, destination);
  }
}

await stat(sourceRoot);
await copyCss(sourceRoot);
