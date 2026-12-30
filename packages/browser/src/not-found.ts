/** Each has to make sense for any library, and below the heading "This page can't be found". */
const MESSAGES = [
  "It may have moved, or the address has a typing mistake.",
  "We followed the thread, and it ends here.",
  "Somebody dropped a stitch. It might have been us.",
  "This page is well documented. Its location isn't.",
  "It works on our machine.",
  "Not a bug. An undocumented feature.",
  "We looked in every folder. Twice.",
  "Perhaps it was only ever a draft.",
];

/** Shows a different message on every visit to the "not found" page. */
export function varyNotFoundMessage(root: HTMLElement): void {
  const message = root.querySelector("[data-not-found-message]");
  if (message) message.textContent = MESSAGES[Math.floor(Math.random() * MESSAGES.length)]!;
}
