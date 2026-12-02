import { build } from "esbuild";
import { mkdir, copyFile } from "node:fs/promises";
await build({
  entryPoints: { app: "src/app.tsx" },
  bundle: true,
  format: "esm",
  outdir: "bundle",
  external: ["/static/*"],
  loader: { ".md": "text" },
  minify: true,
  legalComments: "none",
  define: { "process.env.NODE_ENV": '"production"' },
});
await copyFile(
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  "bundle/pdf.worker.min.mjs",
);
await mkdir("bundle/licenses", { recursive: true });
await Promise.all([
  copyFile(
    "vendor/presentation/anthropic-pptx/LICENSE.txt",
    "bundle/licenses/anthropic-pptx.txt",
  ),
  copyFile("vendor/presentation/marp/LICENSE", "bundle/licenses/marp-core.txt"),
  copyFile(
    "vendor/presentation/ppt-master/LICENSE",
    "bundle/licenses/ppt-master.txt",
  ),
  copyFile(
    "vendor/presentation/README.md",
    "bundle/licenses/presentation-credits.md",
  ),
]);
