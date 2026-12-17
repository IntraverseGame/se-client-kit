import { defineConfig } from "vite";

// A fixed port, so the playground's `?game=` URL stays the same.
export default defineConfig({
  server: { port: 5192, strictPort: true },
  preview: { port: 5192, strictPort: true },
  build: { target: "es2023" },
});
