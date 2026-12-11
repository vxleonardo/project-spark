import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Contract test for the iFood webhook edge function
// (supabase/functions/comandiva-ifood-webhook). The real handler runs under
// Deno with the Supabase client stubbed in-memory: no network, no live
// database, no real secrets. See tools/ifood-webhook-contract/harness.ts.
const here = dirname(fileURLToPath(import.meta.url));
const contractDir = join(here, "ifood-webhook-contract");

const candidates = [
  process.env.DENO_PATH,
  join(homedir(), "workspace", "tools", "deno", "bin", "deno"),
  "deno",
].filter(Boolean);

let deno = null;
for (const candidate of candidates) {
  if (candidate === "deno" || existsSync(candidate)) {
    const probe = spawnSync(candidate, ["--version"], { encoding: "utf8" });
    if (probe.status === 0) {
      deno = candidate;
      break;
    }
  }
}

if (!deno) {
  console.error(
    "Deno binary not found. Install Deno or set DENO_PATH to run the iFood webhook contract test.",
  );
  process.exit(1);
}

const result = spawnSync(
  deno,
  [
    "run",
    "--allow-env",
    `--import-map=${join(contractDir, "import_map.json")}`,
    join(contractDir, "harness.ts"),
  ],
  { stdio: "inherit" },
);

process.exit(result.status ?? 1);
