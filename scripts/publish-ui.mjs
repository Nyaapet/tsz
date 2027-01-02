import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const packagePath = resolve("packages/ui/package.json");
const packageJson = JSON.parse(readFileSync(packagePath, "utf8"));
const originalVersion = packageJson.version;

function parseVersion(value) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(value ?? "");
  return match ? match.slice(1).map(Number) : [0, 0, 0];
}

function compareVersions(left, right) {
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return 0;
}

let publishedVersion;
try {
  publishedVersion = execFileSync(
    "npm",
    [
      "view",
      packageJson.name,
      "version",
      "--registry=https://registry.npmjs.org"
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }
  ).trim();
} catch {
  // 首次发布时包还不存在，使用仓库中的版本作为基线。
}

const nextVersion = publishedVersion
  ? (() => {
      const local = parseVersion(originalVersion);
      const remote = parseVersion(publishedVersion);
      const base = compareVersions(local, remote) >= 0 ? local : remote;
      return `${base[0]}.${base[1]}.${base[2] + 1}`;
    })()
  : originalVersion;
packageJson.version = nextVersion;
writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);

try {
  execFileSync(
    "pnpm",
    [
      "--filter",
      packageJson.name,
      "publish",
      "--no-git-checks",
      "--access",
      "public"
    ],
    { stdio: "inherit" }
  );
} finally {
  packageJson.version = originalVersion;
  writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);
}
