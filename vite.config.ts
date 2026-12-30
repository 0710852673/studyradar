// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Supabase values are stored on Vercel under server-safe names. Explicitly expose
// only the URL and publishable key to the browser bundle; never expose service-role
// or secret keys through Vite's envPrefix.
const supabaseClientDefines = Object.fromEntries(
  [
    ["import.meta.env.VITE_SUPABASE_URL", process.env.SUPABASE_URL],
    [
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY",
      process.env.SUPABASE_PUBLISHABLE_KEY,
    ],
  ]
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([key, value]) => [key, JSON.stringify(value)]),
);

export default defineConfig({
  vite: {
    define: supabaseClientDefines,
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
