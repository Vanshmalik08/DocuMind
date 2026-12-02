import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// In development the React app runs on :5173 and forwards /api calls to the
// ASP.NET Core API on :5080, so the browser sees a single origin and CORS
// never gets in the way. In production, serve the built files and /api from
// the same host (or set VITE_API_BASE_URL and configure CORS on the API).
const apiTarget = process.env.VITE_DEV_API_TARGET ?? "http://localhost:5080";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: { "/api": { target: apiTarget, changeOrigin: true } },
  },
  preview: {
    port: 4173,
    proxy: { "/api": { target: apiTarget, changeOrigin: true } },
  },
});
