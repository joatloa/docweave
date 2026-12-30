import { startClients } from "./clients.js";
import { enableColorScheme } from "./color-scheme.js";
import { enableCopy } from "./copy.js";
import { enableSearch } from "./search.js";
import { varyNotFoundMessage } from "./not-found.js";
import { keepSidebarPosition } from "./sidebar.js";
import { enableTabs } from "./tabs.js";
import { trackHeadings } from "./toc.js";

// The page is already complete. Everything here is an extra on top of it.
const script = document.currentScript as HTMLScriptElement;
/** The site's root address. This script is always at `_docweave/docweave.js` inside it. */
const siteRoot = new URL("../", script.src);

// ----- The page as a whole
if (navigator.platform.startsWith("Mac")) {
  for (const hint of document.querySelectorAll(".dw-search-open kbd")) hint.textContent = "⌘ K";
}
keepSidebarPosition();
enableColorScheme(document.body);

// ----- Parts of it
enableTabs(document.body);
enableCopy(document.body);
enableSearch(document.body, siteRoot);
trackHeadings(document.body);
varyNotFoundMessage(document.body);

// ----- Blocks from plugins
startClients(document.body);
