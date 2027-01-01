import { type BlockDefinition, defineBlock, html } from "@docweave/plugin";
import { uiIcon } from "../drawing/icons.js";

/** A line of a terminal: something typed, or something that was printed. */
interface Line {
  text: string;
  isCommand: boolean;
}

/** Commands and what they print. Only the commands are copied. */
export const terminalBlock: BlockDefinition = defineBlock({
  name: "terminal",
  children: ["markdown"],
  options: { title: { kind: "text" } },
  text: ({ title }) => title,
  render({ options: { title = "Terminal" }, childBlocks }) {
    const lines = readLines(childBlocks.map(({ options }) => String(options.text)).join("\n"));
    const commands = lines.filter(({ isCommand }) => isCommand).map(({ text }) => text);

    const icons = [uiIcon("copy"), uiIcon("check")];
    const copy =
      commands.length > 0 &&
      html`<button type="button" class="dw-copy" data-copy="text" data-text="${commands.join("\n")}" aria-label="Copy commands">${icons}</button>`;
    const content = lines.map(({ text, isCommand }) => (isCommand ? html`<span class="dw-command">${text}</span>\n` : html`${text}\n`));
    return html`<figure class="dw-code dw-terminal"><figcaption>${title}</figcaption>${copy}<pre tabindex="0"><code>${content}</code></pre></figure>`;
  },
});

/** A command starts with "$ ", and goes on after a "\" at the end of a line. Code fences around it are optional. */
function readLines(source: string): Line[] {
  const text = source.replace(/^[ \t]*(```|~~~)[^\n]*\n?/gm, "").replace(/^\n+|\s+$/g, "");
  const depth = /^[ \t]*/.exec(text)![0];
  let continues = false;
  return text.split("\n").map((raw) => {
    const line = raw.startsWith(depth) ? raw.slice(depth.length) : raw;
    const isCommand = continues || line.startsWith("$ ");
    continues = isCommand && line.endsWith("\\");
    return { text: isCommand ? line.replace(/^\$ /, "") : line, isCommand };
  });
}
