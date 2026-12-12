import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";

export default defineConfig({
  root: __dirname,
  // Read the shared .env at the repo root (one file for pos + seller).
  envDir: resolve(__dirname, "../.."),
  plugins: [react()],
  resolve: {
    alias: {
      "@shopkid/schemas": resolve(__dirname, "../../libs/shared/schemas/src/index.ts"),
      "@shopkid/api": resolve(__dirname, "../../libs/shared/api/src/index.ts"),
      "@shopkid/state": resolve(__dirname, "../../libs/shared/state/src/index.ts"),
    },
  },
  server: {
    port: 4200,
    open: false,
  },
});
