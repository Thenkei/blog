import type { HLJSApi, Language } from "highlight.js";

/**
 * Terraform / HCL. Highlight.js ships no grammar for it, and the articles
 * only need the block keywords, attribute names, strings and comments to read
 * as code: this is deliberately not a full implementation of the language.
 */
export default function hcl(hljs: HLJSApi): Language {
  return {
    name: "HCL",
    aliases: ["terraform", "tf"],
    keywords: {
      keyword:
        "resource data variable output locals module provider terraform moved import removed check dynamic for_each count depends_on lifecycle for in if else",
      literal: "true false null",
    },
    contains: [
      hljs.HASH_COMMENT_MODE,
      hljs.C_LINE_COMMENT_MODE,
      hljs.C_BLOCK_COMMENT_MODE,
      {
        className: "string",
        begin: '"',
        end: '"',
        contains: [
          hljs.BACKSLASH_ESCAPE,
          { className: "subst", begin: /\$\{/, end: /\}/ },
        ],
      },
      hljs.C_NUMBER_MODE,
      {
        // `name = value`, but not the `==` of a condition.
        className: "attr",
        begin: /[A-Za-z_][\w-]*(?=\s*=(?!=))/,
        relevance: 0,
      },
    ],
  };
}
