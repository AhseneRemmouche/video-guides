// Bundle src/index.ts and its packages into one file, dist/index.mjs, for the nodejs22.x Lambda runtime.
import { build } from "esbuild";

await build({
  entryPoints: ["src/index.ts"],
  bundle: true,                 // copy @aws-sdk/client-sns and its dependencies into the one file
  platform: "node",
  target: "node22",             // the Lambda runtime's Node version
  format: "esm",                // .mjs = an ES module; Lambda loads it with import
  outfile: "dist/index.mjs",    // handler setting in Lambda: index.handler
  minify: true,
  sourcemap: false,
  // Some AWS SDK packages are CommonJS and call require("node:https"). An ES module has no require,
  // so give it one; without this banner the function crashes with "Dynamic require ... is not supported".
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
console.log("built dist/index.mjs");
