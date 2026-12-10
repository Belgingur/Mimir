// Runs from npm's "prepare" script. Points git at the repo's own hooks
// folder when there is one; a checkout without it (or outside git) skips.
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

if (existsSync(".githooks")) {
  try {
    execFileSync("git", ["config", "core.hooksPath", ".githooks"], { stdio: "ignore" });
  } catch {
    // Not a git checkout (an unpacked archive, say): nothing to set.
  }
}
