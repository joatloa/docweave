import { defineBlock, definePlugin, raw } from "docweave/plugin";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { Counter } from "./counter.js";

const counter = defineBlock({
  name: "counter",
  options: { start: { kind: "number", required: true } },
  render: ({ options }) => raw(renderToString(createElement(Counter, options))),
  client: new URL("./counter.client.tsx", import.meta.url),
});

export default definePlugin({ name: "react-counter", api: 1, setup: () => ({ blocks: [counter] }) });
