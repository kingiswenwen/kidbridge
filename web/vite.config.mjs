import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  build: {
    outDir: "dist/client",
  },
  optimizeDeps: {
    include: ["react", "react-dom/client"],
  },
  server: {
    host: "127.0.0.1",
    proxy: process.env.KB_LOCAL_FIXTURE==='yes'?{
      '/api/storybook/':{target:'http://127.0.0.1:18989'},
      '/storybook-images/':{target:'http://127.0.0.1:18989'},
    }:undefined,
    allowedHosts: ["terminal.local"],
    warmup: {
      clientFiles: ["./src/main.jsx"],
    },
  },
  plugins: [react()],
});
