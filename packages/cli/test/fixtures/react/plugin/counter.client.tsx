import { hydrateRoot } from "react-dom/client";
import { Counter } from "./counter.js";

export default (element: HTMLElement, options: { start: number }) => {
  hydrateRoot(element, <Counter {...options} />);
};
