import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import alpinejs from "@astrojs/alpinejs";

// https://astro.build/config
export default defineConfig({
  site: "https://status.quack.host",
  // As on quack.host, where the pages are copied from (land.mjs).
  trailingSlash: "always",
  integrations: [alpinejs()],
  vite: {
    plugins: [tailwindcss()],
    server: {
      // Each repository's dev server has its own port (design.md, under
      // Repositories): this one's is 4324, set in package.json. When it is
      // taken, the server stops rather than moving onto another site's.
      strictPort: true,
      // Service Status' figures come from api.quack.host, which answers
      // only to pages on quack.host and status.quack.host. In dev the page
      // asks the dev server, which asks the API: api.quack.host, or a copy
      // of the api repository running on this computer, to try a change to
      // both before either is deployed (STATUS_API=http://localhost:8080).
      proxy: {
        "/api/service-status/": {
          target: process.env.STATUS_API ?? "https://api.quack.host",
          changeOrigin: true,
          rewrite: () => "/service-status",
        },
      },
    },
  },
});
