/** A code block. It ends at a fence that is at least as long as the first, or with the text. */
const CODE_BLOCK = /^[ \t]*(`{3,}|~{3,})[^\n]*\n(?:[\s\S]*?^[ \t]*\1[`~]*[ \t]*$|[\s\S]*$(?![\s\S]))/gm;

/** Changes the text of Markdown, and never the code blocks in it. */
function mapText(markdown: string, change: (text: string) => string): string {
  let result = "";
  let position = 0;
  for (const { 0: block, index } of markdown.matchAll(CODE_BLOCK)) {
    result += change(markdown.slice(position, index)) + block;
    position = index + block.length;
  }
  return result + change(markdown.slice(position));
}

/** Lowers headings, so that those in a comment are inside the symbol's own. */
export function lowerHeadings(markdown: string, levels: number): string {
  return mapText(markdown, (text) => {
    return text
      .replace(/^ {0,3}(#{1,6})(?=\s)/gm, (_, marks: string) => "#".repeat(Math.min(marks.length + levels, 6)))
      .replace(/^(?![ \t]*[-*>|#])(\S[^\n]*)\n(=+|-{2,})[ \t]*$/gm, (_, title, line) => `${"#".repeat(Math.min((line[0] === "=" ? 1 : 2) + levels, 6))} ${title}`);
  });
}

/** Changes the target of every link to a symbol. Without a target, only the link's text stays. */
export function mapSymbolLinks(markdown: string, change: (id: string) => string | undefined): string {
  return mapText(markdown, (text) =>
    text.replace(/(`+)[^`][\s\S]*?\1(?!`)(?!\]\(symbol:)|\[((?:`[^`]*`|[^\]`])*)\]\(symbol:([^()\s]+)\)/g, (whole, ticks, label, id) => {
      if (ticks !== undefined) return whole;
      const target = change(decodeURIComponent(id));
      return target === undefined ? label : `[${label}](${target})`;
    }),
  );
}

/** The first paragraph, which says what a symbol is. */
export function summaryOf(markdown: string | undefined): string | undefined {
  const [first] = (markdown ?? "").split(/\n\s*\n/, 1);
  return first === undefined || first === "" || /^\s*([#|>]|```|~~~|[-*+] |\d+\. )/.test(first) ? undefined : first;
}
