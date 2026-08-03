import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    host: "0.0.0.0",
    allowedHosts: ["terminal.local"]
  },
  plugins: [
    {
      name: "copy-classic-browser-scripts",
      closeBundle() {
        const output = resolve("dist");
        mkdirSync(output, { recursive: true });
        copyFileSync(resolve("calculator.js"), resolve(output, "calculator.js"));
        copyFileSync(resolve("app.js"), resolve(output, "app.js"));
      }
    }
  ]
});
