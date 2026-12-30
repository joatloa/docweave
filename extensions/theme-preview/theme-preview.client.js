/** Adds controls that change the page's theme until it is reloaded. */
export default function start(element) {
  const { style } = document.documentElement;
  const controls = document.createElement("div");
  controls.className = "theme-preview-controls";

  const accent = control("Accent", { type: "color", value: "#5b5bd6" }, (value) => style.setProperty("--dw-color-accent", value));

  const corners = control("Corners", { type: "range", min: 0, max: 16, value: 0 }, (value) => style.setProperty("--dw-size-corners", `${value}px`));

  const reset = document.createElement("button");
  reset.type = "button";
  reset.textContent = "Reset";
  reset.addEventListener("click", () => {
    style.removeProperty("--dw-color-accent");
    style.removeProperty("--dw-size-corners");
    corners.querySelector("input").value = 0;
  });

  controls.append(accent, corners, reset);
  element.querySelector(".theme-preview").append(controls);
}

function control(name, attributes, onInput) {
  const label = document.createElement("label");
  const input = Object.assign(document.createElement("input"), attributes);
  input.addEventListener("input", () => onInput(input.value));
  label.append(name, input);
  return label;
}
