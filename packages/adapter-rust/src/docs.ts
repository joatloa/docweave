/** Finds the address for a link as it is written in a comment. */
type FindLink = (text: string) => string | undefined;

/** Turns a documentation comment into Markdown that reads the same outside rustdoc. */
export function describe(source: string, find: FindLink): string {
  // A code block ends at a fence that is at least as long as its first, or with the text.
  const blocks = [...source.matchAll(/^[ \t]*(`{3,}|~{3,})[^\n]*\n(?:[\s\S]*?^[ \t]*\1[`~]*[ \t]*$|[\s\S]*$(?![\s\S]))/gm)];
  let position = 0;
  const parts = blocks.flatMap(({ 0: block, index }) => {
    const before = source.slice(position, index);
    position = index + block.length;
    return [before, block];
  });
  parts.push(source.slice(position));
  const isFence = (part: string) => /^[ \t]*(```|~~~)/.test(part);
  const addresses = new Map<string, string>();
  for (const part of parts) {
    if (!isFence(part)) for (const [, name = "", target = ""] of part.matchAll(DEFINITION)) addresses.set(name.toLowerCase(), target);
  }
  return parts.map((part) => (isFence(part) ? cleanExample(part) : linkNames(part, find, addresses))).join("").trim();
}

/** `[name]: target` on a line of its own. */
const DEFINITION = /^ {0,3}\[([^\]]+)\]:[ \t]*<?([^\s>]+)>?.*$/gm;

/** Code is Rust unless it says otherwise. Lines that start with "#" only make it compile. */
function cleanExample(block: string): string {
  const [, indent = "", fence = "", info = "", body = ""] = /^([ \t]*)(```+|~~~+)([^\n]*)\n([\s\S]*)$/.exec(block) ?? [];
  const words = info.split(/[\s,]+/).filter(Boolean);
  const isRust = words.every((word) => /^(rust|ignore.*|no_run|should_panic|compile_fail|edition\d+|standalone.*|test_harness|E\d+|custom|\{.*)$/.test(word));
  if (!isRust) return block;
  const lines = body.split("\n").filter((line) => !/^\s*#( |$)/.test(line)).map((line) => line.replace(/^(\s*)##/, "$1#"));
  return `${indent}${fence}rust\n${lines.join("\n")}`;
}

/**
 * Writes links to items as plain Markdown links. In Rust, `[Name]` and
 * `[text][Name]` are links too, and `[text](Name)` can lead to an item.
 */
function linkNames(text: string, find: FindLink, definitions: ReadonlyMap<string, string>): string {
  const resolveLink = (target: string) => find(target) ?? find(target.replace(/^`|`$/g, "")) ?? find(`\`${target}\``);
  const pattern = /(`+)(?:(?!\1)[\s\S])*?\1(?!`)|^ {0,3}\[[^\]]+\]:.*$|(!?)\[((?:`[^`]*`|\\.|[^\]\\`])+)\](?:\(([^()\s]*(?:\([^()]*\))?[^()\s]*)\)|\[([^\]]*)\])?/gm;
  return text.replace(pattern, (whole, ticks, image, label, target, reference) => {
    if (ticks !== undefined || label === undefined || image === "!") return whole;
    if (target !== undefined) {
      const address = resolveLink(target);
      if (address !== undefined) return `[${label}](${address})`;
      // A path in the crate that rustdoc would know, and no web address. It leads nowhere here.
      return /^(https?:|mailto:|#)/.test(target) ? whole : label;
    }
    const name = reference || label;
    const address = resolveLink(name) ?? definitionOf(name);
    return address === undefined ? whole : `[${label}](${address})`;

    function definitionOf(key: string): string | undefined {
      const defined = definitions.get(key.toLowerCase());
      if (defined === undefined) return undefined;
      return resolveLink(defined) ?? (/^(https?:|mailto:|#)/.test(defined) ? defined : undefined);
    }
  });
}
