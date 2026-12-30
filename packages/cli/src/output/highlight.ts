import { type BundledLanguage, bundledLanguages, createHighlighter } from "shiki/bundle/full";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

const FENCE = /^[ \t]*(?:`{3,}|~{3,})[ \t]*([\w+#.-]+)/gm;

export type Highlight = (code: string, language: string) => string | undefined;

let highlighter: ReturnType<typeof createHighlighter> | undefined;
const cache = new Map<string, string>();

/** Loads the languages used in `sources` and returns a function that colours code. */
export async function createHighlight(sources: Iterable<string>): Promise<Highlight> {
  // ----- Find the languages
  const languages = new Set<string>();
  for (const source of sources) {
    for (const [, name = ""] of source.matchAll(FENCE)) {
      const language = name.toLowerCase();
      if (Object.hasOwn(bundledLanguages, language)) languages.add(language);
    }
  }

  // ----- Load them. `dev` keeps those from earlier builds
  highlighter ??= createHighlighter({
    themes: ["github-light-default", "github-dark-default"],
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
  const { codeToHtml, loadLanguage } = await highlighter;
  await Promise.all([...languages].map((language) => loadLanguage(language as BundledLanguage)));

  // ----- Colour
  return (code, name) => {
    const language = name.toLowerCase();
    if (!languages.has(language)) return undefined;
    const key = `${language}\n${code}`;
    const known = cache.get(key);
    if (known !== undefined) return known;

    const block = codeToHtml(code.replace(/\n$/, ""), {
      lang: language,
      themes: { light: "github-light-default", dark: "github-dark-default" },
      defaultColor: "light-dark()",
    });
    const html = block.slice(block.indexOf("<code>") + "<code>".length, block.lastIndexOf("</code>"));
    cache.set(key, html);
    return html;
  };
}
