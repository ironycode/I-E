import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { extname, join } from "node:path";

function filesUnder(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

const scripts = ["js", "scripts", "tests"]
  .flatMap(filesUnder)
  .filter(path => extname(path) === ".js");

for (const path of scripts) {
  const result = spawnSync(process.execPath, ["--check", path], { stdio: "inherit" });
  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

for (const path of ["config.json", "package.json"]) {
  JSON.parse(readFileSync(path, "utf8"));
}

console.log(`${scripts.length} scripts JavaScript et 2 fichiers JSON validés.`);
