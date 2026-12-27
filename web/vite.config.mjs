import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  build: {
    outDir: "dist/client",
    // Let the browser fetch the small first-paint illustrations alongside
    // the runtime. Reuse this file when only the application changes.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/src/inline-art/")) return "first-art";
        },
      },
    },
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
  plugins: [
    react(),
    {
      name: "paint-kidbridge-shell-first",
      apply: "build",
      transformIndexHtml: {
        order: "post",
        handler(html) {
          // Start CSS discovery in the head, but let the inline shell above
          // the stylesheet paint while the browser downloads the app.
          const sheets = [];
          const page = html.replace(/<link rel="stylesheet"[^>]*>/g, (tag) => {
            sheets.push(tag);
            return tag.replace('rel="stylesheet"', 'rel="preload" as="style"');
          });
          return page.replace("</body>", () => sheets.join("\n") + "</body>");
        },
      },
    },
  ],
});
