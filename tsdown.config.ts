import { defineConfig } from "tsdown";

export default defineConfig({
  // Keep the published JavaScript suitable for debugging and for use as a
  // language-port reference. The source map embeds the original TypeScript,
  // including its types and module boundaries.
  minify: false,
  sourcemap: true,
  dts: {
    tsgo: true,
  },
});
