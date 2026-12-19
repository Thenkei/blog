import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import mdx from "@mdx-js/rollup";
import remarkFrontmatter from "remark-frontmatter";
import remarkMdxFrontmatter from "remark-mdx-frontmatter";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import { VitePWA } from "vite-plugin-pwa";

const postModulePattern = /\/content\/posts\/([^/]+)\/(en|fr)\.mdx$/;
const postAssetPath = "src/assets/images/posts/";
// Rendered films and their posters: fetched on demand, never precached, and kept out of
// `assets/posts/` because its CacheFirst route does not answer a video's range requests.
const postVideoPath = "src/assets/videos/posts/";
// Bespoke article scenes are per-post chunks: runtime-cached with the posts, never precached.
const bespokeScenePattern = /\/motion\/bespoke\/scenes\/[^/]+\.tsx$/;

export default defineConfig({
  base: "/blog/",
  plugins: [
    mdx({
      providerImportSource: "@mdx-js/react",
      remarkPlugins: [
        remarkFrontmatter,
        [remarkMdxFrontmatter, { name: "meta" }],
        remarkGfm,
      ],
      rehypePlugins: [rehypeSlug],
    }),
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "robots.txt", "sitemap.xml", "rss.xml", "rss.fr.xml"],
      manifest: {
        name: "Morgan's Blog",
        short_name: "Blog",
        // The dark theme's --bg-color, as in index.html: an installed app opens
        // on this colour before any page has set its own theme-color.
        theme_color: "#0b1221",
        background_color: "#0b1221",
        // PNGs from scripts/generate-app-icons.mjs. Android installs need a
        // 192 and a 512 px PNG; the maskable one survives a circular crop.
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "icons/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
          { src: "favicon.svg", sizes: "any", type: "image/svg+xml" },
        ],
      },
      workbox: {
        // woff2: the self-hosted fonts, so an offline visit keeps its typography.
        globPatterns: ["**/*.{js,css,html,svg,avif,webp,jpg,json,woff2}"],
        globIgnores: ["assets/posts/**", "assets/videos/**","assets/FigureMotionPlayer-*.js", "assets/BespokePlayer-*.js"],
        runtimeCaching: [
          {
            urlPattern: /\/blog\/assets\/posts\/.*$/,
            handler: "CacheFirst",
            options: {
              cacheName: "post-content",
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        chunkFileNames(chunk) {
          const containsPostModule = chunk.moduleIds.some((id) =>
            postModulePattern.test(id) || bespokeScenePattern.test(id),
          );

          return containsPostModule
            ? "assets/posts/[name]-[hash].js"
            : "assets/[name]-[hash].js";
        },
        assetFileNames(asset) {
          if (asset.originalFileNames.some((fileName) => fileName.includes(postAssetPath))) {
            return "assets/posts/[name]-[hash][extname]";
          }

          if (asset.originalFileNames.some((fileName) => fileName.includes(postVideoPath))) {
            return "assets/videos/[name]-[hash][extname]";
          }

          return "assets/[name]-[hash][extname]";
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    // Agent worktrees are full checkouts inside the repo: without this their
    // tests run too, against a second copy of React.
    exclude: [...configDefaults.exclude, ".claude/**"],
    testTimeout: 15000,
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
    },
  },
});
