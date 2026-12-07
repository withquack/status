import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import alpinejs from "@astrojs/alpinejs";

// https://astro.build/config
export default defineConfig({
  site: "https://status.quack.host",
  // As on quack.host, where the components are copied from (land.mjs).
  trailingSlash: "always",
  integrations: [alpinejs()],
  vite: {
    plugins: [tailwindcss()],
    server: {
      // Each repository's dev server has its own port (design.md, under
      // Repositories): this one's is 4324, set in package.json. When it is
      // taken, the server stops rather than moving onto another site's.
      strictPort: true,
      // Service Status' figures come from the function in functions/,
      // which Astro does not run. In dev the page asks the dev server,
      // which asks status.quack.host, or `npm run function` on this
      // computer, to try a change to the function or the tally before
      // either is deployed (STATUS_API=http://localhost:8788).
      proxy: {
        "/api/service-status/": {
          target: process.env.STATUS_API ?? "https://status.quack.host",
          changeOrigin: true,
          rewrite: () => "/api/service-status",
        },
      },
    },
  },
});
