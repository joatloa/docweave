interface Options {
  title: string;
}

let count = 0;

export default function start(element: HTMLElement, { title }: Options): void {
  const source = element.querySelector<HTMLElement>(".diagram-source");
  const code = source?.querySelector("code")?.textContent;
  if (!source || !code) return;

  const picture = document.createElement("div");
  picture.className = "diagram-picture";
  picture.setAttribute("role", "img");
  picture.setAttribute("aria-label", title);

  async function draw(): Promise<void> {
    // Mermaid is large, so it loads only when a diagram comes near the screen.
    const { default: mermaid } = await import("mermaid");
    mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "base", fontFamily: "inherit", themeVariables: themeVariables() });
    const { svg } = await mermaid.render(`diagram-${++count}`, code!);
    picture.innerHTML = svg;
    // The code stays if drawing fails, because it is replaced only now.
    source!.replaceWith(picture);
  }
  const redraw = () => draw().catch((error: unknown) => console.error(`Couldn't draw "${title}"`, error));

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      void redraw();
      // Mermaid writes colours into the picture, so a new theme needs a new picture.
      new MutationObserver(redraw).observe(document.documentElement, { attributeFilter: ["style"] });
      matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);
    },
    { rootMargin: "300px" },
  );
  observer.observe(element);
}

/** Reads the site's theme through its public properties. */
function themeVariables(): Record<string, string> {
  const probe = document.body.appendChild(document.createElement("span"));
  const color = (name: string) => {
    probe.style.color = `var(--dw-color-${name})`;
    return getComputedStyle(probe).color;
  };
  const variables = {
    background: color("background"),
    primaryColor: color("raised"),
    primaryTextColor: color("text"),
    primaryBorderColor: color("border"),
    lineColor: color("muted"),
    textColor: color("text"),
    edgeLabelBackground: color("background"),
    tertiaryColor: color("surface"),
  };
  probe.remove();
  return variables;
}
