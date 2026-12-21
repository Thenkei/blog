// Points the shared HTML pages and the favicon at one design variant.
//
// index.html and scene-lab.html carry {{ variant.<key> }} placeholders; this
// plugin fills them before Vite reads the page, so the entry script, the font
// preloads and the pre-paint theme colours are the variant's, and Vite then
// processes them like any hand-written tag. A placeholder it does not know
// fails the build rather than reaching a reader.
import fs from "node:fs";
import path from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import { VARIANTS, VARIANT_META_NAME, type VariantDefinition, type VariantId } from "./index.ts";

const PLACEHOLDER = /\{\{\s*variant\.(\w+)\s*\}\}/g;
const FAVICON = "favicon.svg";

function renderPlaceholders(variant: VariantDefinition): Record<string, string> {
  const { themeColors } = variant;
  return {
    id: variant.id,
    metaName: VARIANT_META_NAME,
    lightColor: themeColors.light,
    themeColorsJson: JSON.stringify(themeColors),
    fontPreloads: variant.fontPreloads
      .map((href) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${href}" />`)
      .join("\n    "),
    themeBackgrounds: [
      `html { background: ${themeColors.light}; }`,
      ...Object.entries(themeColors).map(
        ([theme, color]) => `html[data-theme="${theme}"] { background: ${color}; }`,
      ),
    ].join("\n      "),
  };
}

export function fillVariantPlaceholders(html: string, variant: VariantDefinition): string {
  const values = renderPlaceholders(variant);
  return html.replace(PLACEHOLDER, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Unknown HTML placeholder {{ variant.${key} }}`);
    }
    return value;
  });
}

export function variantFaviconPath(root: string, id: VariantId): string {
  return path.join(root, "variants", id, FAVICON);
}

export function blogVariant(id: VariantId): Plugin[] {
  const variant = VARIANTS[id];
  let config: ResolvedConfig | undefined;

  const variantPlugin: Plugin = {
    name: "blog-variant",
    configResolved(resolved) {
      config = resolved;
      if (resolved.command === "build") {
        resolved.logger.info(`Design variant: ${variant.title} (variants/${id})`);
      }
    },
    transformIndexHtml: {
      order: "pre",
      handler: (html) => fillVariantPlaceholders(html, variant),
    },
    // The favicon is drawn per variant, so it cannot live in public/.
    configureServer(server) {
      const url = `${server.config.base}${FAVICON}`;
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] !== url) {
          next();
          return;
        }
        res.setHeader("Content-Type", "image/svg+xml");
        res.end(fs.readFileSync(variantFaviconPath(server.config.root, id)));
      });
    },
    generateBundle() {
      if (!config) {
        throw new Error("blog-variant: generateBundle ran before configResolved");
      }
      this.emitFile({
        type: "asset",
        fileName: FAVICON,
        source: fs.readFileSync(variantFaviconPath(config.root, id)),
      });
    },
  };

  // The icon tag is added after Vite's own HTML pass, which would otherwise
  // add the base path to it a second time in dev.
  const faviconLinkPlugin: Plugin = {
    name: "blog-variant:favicon-link",
    transformIndexHtml: {
      order: "post",
      handler: () => [
        {
          tag: "link",
          attrs: { rel: "icon", type: "image/svg+xml", href: `${config?.base ?? "/"}${FAVICON}` },
          injectTo: "head-prepend",
        },
      ],
    },
  };

  return [variantPlugin, faviconLinkPlugin];
}
