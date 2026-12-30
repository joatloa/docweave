import { createElement, useState } from "react";

export function Counter({ start }) {
  const [count, setCount] = useState(start);
  return createElement("button", { type: "button", onClick: () => setCount(count + 1) }, "Count: ", count);
}
