import * as esbuild from "esbuild"

await esbuild.build({
  entryPoints: ["server/http.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  outfile: "api/generate.mjs",
  legalComments: "none",
  banner: { js: "// Generated from server/http.ts by scripts/bundle-api.mjs." },
})
