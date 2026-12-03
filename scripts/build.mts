/**
 * The production build (npm run build): the client with Vite, then the server bundle with esbuild, in one child
 * process; this launcher judges the child by what it wrote (worker/lib/build-outcome.ts).
 *
 * Why a launcher: Node 23 and later on Windows can abort a process while it shuts down, after its work is done
 * (nodejs/node#56645; "Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)", exit 3221226505). It hit `vite build`
 * on the nightly rebuild, and with `vite build && esbuild ...` the abort also skipped the server bundle. The child
 * writes dist/build-stamp.json (run id, every output and its size) only after both steps finished; a teardown abort
 * after a complete stamp is a success, anything else a failure. A build error still fails the run.
 *
 *   npx tsx scripts/build.mts            the build (what npm run build runs)
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildOutcome, type BuildStamp } from "../worker/lib/build-outcome";

const root = path.resolve(import.meta.dirname, "..");
const stampFile = path.join(root, "dist", "build-stamp.json");
const OUTPUTS = ["dist/public/index.html", "dist/boot.js"];

async function child(runId: string) {
  const { build: viteBuild } = await import("vite");
  const { build: esbuild } = await import("esbuild");
  await viteBuild({ root, configFile: path.join(root, "vite.config.ts") });
  await esbuild({
    entryPoints: [path.join(root, "api/boot.ts")], platform: "node", bundle: true, format: "esm", outdir: path.join(root, "dist"), logLevel: "info",
    banner: { js: "import { createRequire } from 'module';const require = createRequire(import.meta.url);" },
  });
  const stamp: BuildStamp = { runId, finishedAt: new Date().toISOString(),
    outputs: OUTPUTS.map((output) => ({ path: output, bytes: statSync(path.join(root, output)).size })) };
  writeFileSync(stampFile, JSON.stringify(stamp, null, 1));
}

if (process.argv[2] === "--child") {
  await child(process.argv[3]);
} else {
  const runId = `${Date.now()}-${process.pid}`;
  if (existsSync(stampFile)) rmSync(stampFile);
  const tsx = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
  const done = spawnSync(process.execPath, [tsx, path.join(root, "scripts", "build.mts"), "--child", runId], { cwd: root, stdio: "inherit" });
  const stamp = existsSync(stampFile) ? JSON.parse(readFileSync(stampFile, "utf8")) as BuildStamp : null;
  const outcome = buildOutcome(done.status, runId, stamp, (output) => existsSync(path.join(root, output)) ? statSync(path.join(root, output)).size : null);
  if (!outcome.ok) {
    console.error(`[build] failed: ${outcome.reason}`);
    process.exitCode = 1;
  } else if (outcome.teardownAbort) {
    console.log(`[build] complete; the build process then hit Node's Windows shutdown abort (exit ${done.status}, nodejs/node#56645) after writing every output, which is checked`);
  } else {
    console.log("[build] complete");
  }
}
