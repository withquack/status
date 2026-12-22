import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import alpinejs from "@astrojs/alpinejs";

// A page holds still while it loads (design.md, under Behavior). The three weights of Plex are preloaded (layout.astro),
// and one that is late for the first frame all the same, on a slow connection's first visit, waits for the next page:
// @fontsource's own rules would swap it in, and every line would end somewhere else.
const fontsHoldStill = {
  name: "fonts-hold-still",
  enforce: "pre",
  transform: (code, id) =>
    /@fontsource\/ibm-plex-sans\/\d+\.css/.test(id) ? code.replaceAll("font-display: swap", "font-display: optional") : null,
};

// https://astro.build/config
export default defineConfig({
  site: "https://status.quack.host",
  // As on quack.host, where the components are copied from (land.mjs).
  trailingSlash: "always",
  integrations: [alpinejs()],
  vite: {
    plugins: [tailwindcss(), fontsHoldStill],
    build: {
      // Tailwind's own list, but for Safari, which it takes from 16.4: an iPad on iPadOS 15 skips a rule for a screen's width as
      // newer ones are written, so it got a phone's page, stretched.
      cssTarget: ["chrome111", "firefox128", "safari15.4", "ios15.4"],
    },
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
