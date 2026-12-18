import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const cwd = fileURLToPath(new URL("../cad/", import.meta.url));
const stamp = join(cwd, "node_modules/.moldai-lock");
const hash = createHash("sha256")
  .update(readFileSync(join(cwd, "package-lock.json")))
  .digest("hex");
function npm(...args) {
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd,
    stdio: "inherit",
  });
}
if (!existsSync(stamp) || readFileSync(stamp, "utf8") !== hash) {
  npm("ci", "--no-audit", "--no-fund");
  writeFileSync(stamp, hash);
}
npm("run", "build");
