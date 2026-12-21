// Builds every design variant, so a change that breaks one fails `npm run
// check` now instead of the deploy of the week that variant goes live. The
// output goes to .variant-builds/ and is thrown away: the deploy ships what
// `npm run build` puts in dist/.
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { VARIANT_IDS } from "../variants/index.ts";

const OUT_ROOT = ".variant-builds";
const failed = [];

for (const id of VARIANT_IDS) {
  console.log(`\n▸ Building the ${id} variant`);
  const result = spawnSync("npx", ["vite", "build", "--logLevel", "warn", "--outDir", `${OUT_ROOT}/${id}`, "--emptyOutDir"], {
    stdio: "inherit",
    env: { ...process.env, BLOG_VARIANT: id },
  });
  if (result.status !== 0) {
    failed.push(id);
  }
}

rmSync(OUT_ROOT, { recursive: true, force: true });

if (failed.length > 0) {
  console.error(`\nThese variants do not build: ${failed.join(", ")}`);
  process.exit(1);
}
console.log(`\nAll ${VARIANT_IDS.length} variants build.`);
