// The design system page: the shared tokens, read from the Wrapper's own
// stylesheet as the browser resolved them (so the page cannot drift from the
// code), and the HUD in every state of dev/scenes.ts, each in a frame of the
// width picked. Local only (dev/vite.config.ts).

import { SCENES } from "./scenes.ts";

const WIDTHS = [1280, 1024, 768, 360] as const;
const HEIGHT = { wide: 560, narrow: 720 } as const;

type Child = Node | string;

const el = (
  tag: string,
  attributes: Readonly<Record<string, string>> = {},
  children: readonly Child[] = [],
): HTMLElement => {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  element.append(...children);
  return element;
};

/** The custom properties of every `:root` rule of the page's stylesheets. */
const rootTokens = (prefix: string): readonly (readonly [string, string])[] => {
  const names = new Set(
    [...document.styleSheets]
      .flatMap(sheet => Array.from(sheet.cssRules))
      .filter(
        (rule): rule is CSSStyleRule =>
          rule instanceof CSSStyleRule && rule.selectorText === ":root",
      )
      .flatMap(rule => Array.from(rule.style))
      .filter(name => name.startsWith(prefix)),
  );
  const resolved = getComputedStyle(document.documentElement);
  return [...names].map(
    name => [name, resolved.getPropertyValue(name).trim()] as const,
  );
};

const section = (
  id: string,
  title: string,
  note: string,
  body: Node,
): HTMLElement =>
  el("section", { id, class: "ds-section", "aria-labelledby": `${id}-title` }, [
    el("h2", { id: `${id}-title` }, [title]),
    el("p", { class: "ds-note" }, [note]),
    body,
  ]);

const specimen = (name: string, value: string, sample: Node): HTMLElement =>
  el("li", { class: "ds-specimen" }, [
    sample,
    el("code", {}, [name]),
    el("span", { class: "ds-value" }, [value]),
  ]);

const colours = (): HTMLElement =>
  el(
    "ul",
    { class: "ds-grid ds-grid--colour" },
    rootTokens("--se-")
      .filter(([, value]) => /^(?:#|rgb)/u.test(value))
      .map(([name, value]) =>
        specimen(
          name,
          value,
          el("span", { class: "ds-swatch", style: `background: var(${name})` }),
        ),
      ),
  );

const typeScale = (): HTMLElement =>
  el(
    "ul",
    { class: "ds-list" },
    rootTokens("--ds-text-").map(([name, value]) =>
      specimen(
        name,
        value,
        el("span", { class: "ds-type", style: `font-size: var(${name})` }, [
          "Place your bet · $25.00",
        ]),
      ),
    ),
  );

const spaces = (): HTMLElement =>
  el(
    "ul",
    { class: "ds-list" },
    rootTokens("--ds-space-").map(([name, value]) =>
      specimen(
        name,
        value,
        el("span", { class: "ds-bar", style: `width: var(${name})` }),
      ),
    ),
  );

const radii = (): HTMLElement =>
  el(
    "ul",
    { class: "ds-grid" },
    [
      ...rootTokens("--ds-radius-"),
      ...rootTokens("--ds-control-"),
      ...rootTokens("--ds-hairline"),
    ].map(([name, value]) =>
      specimen(
        name,
        value,
        el("span", {
          class: "ds-box",
          style: name.startsWith("--ds-radius")
            ? `border-radius: var(${name})`
            : `height: var(${name})`,
        }),
      ),
    ),
  );

/** The value of the radio a group has checked. */
const checked = (group: HTMLElement): string =>
  group.querySelector<HTMLInputElement>("input:checked")?.value ?? "";

const frames = (width: number, controller: string): readonly HTMLElement[] =>
  Object.entries(SCENES).map(([name, scene]) => {
    // The controller the game would name in its `hello` (W-104).
    const src = `./hud.html?state=${encodeURIComponent(name)}${
      controller === "" ? "" : `&controller=${encodeURIComponent(controller)}`
    }`;
    return el("figure", { class: "ds-frame" }, [
      el("figcaption", {}, [
        el("span", {}, [scene.title]),
        el("a", { href: src, target: "_blank", rel: "noopener" }, [
          "open alone ↗",
        ]),
      ]),
      el("iframe", {
        src,
        title: `HUD: ${scene.title}`,
        width: String(width),
        height: String(width < 640 ? HEIGHT.narrow : HEIGHT.wide),
        loading: "lazy",
      }),
    ]);
  });

const hud = (): HTMLElement => {
  const list = el("div", { class: "ds-frames" });
  const picker = el("fieldset", { class: "ds-widths" }, [
    el("legend", {}, ["Frame width"]),
    ...WIDTHS.map((width, index) =>
      el("label", {}, [
        el("input", {
          type: "radio",
          name: "width",
          value: String(width),
          ...(index === 0 ? { checked: "" } : {}),
        }),
        ` ${String(width)} px`,
      ]),
    ),
  ]);
  const controller = el("fieldset", { class: "ds-widths" }, [
    el("legend", {}, ["Controller (variants from 992 px)"]),
    ...[
      { label: "Bar", value: "" },
      { label: "Vertical", value: "vertical" },
      { label: "Split", value: "split" },
    ].map(({ label, value }, index) =>
      el("label", {}, [
        el("input", {
          type: "radio",
          name: "controller",
          value,
          ...(index === 0 ? { checked: "" } : {}),
        }),
        ` ${label}`,
      ]),
    ),
  ]);
  const show = (): void => {
    list.replaceChildren(
      ...frames(Number(checked(picker)), checked(controller)),
    );
  };
  picker.addEventListener("change", show);
  controller.addEventListener("change", show);
  show();
  return el("div", {}, [picker, controller, list]);
};

document
  .querySelector("#gallery")
  ?.append(
    section(
      "colour",
      "Colour",
      "The Wrapper's colour tokens (--se-*). Every hex is a palette colour (tools/design-tokens.test.ts).",
      colours(),
    ),
    section(
      "type",
      "Type",
      "The shared type scale (--ds-text-*), in the shared face (--ds-font).",
      typeScale(),
    ),
    section(
      "space",
      "Space",
      "The shared space scale (--ds-space-*): 2 px steps to 16 px, then 4 px.",
      spaces(),
    ),
    section(
      "radius",
      "Radius and sizes",
      "Radii, control heights, and the hairline (--ds-*).",
      radii(),
    ),
    section(
      "hud",
      "HUD states",
      "The real Wrapper UI in each state, fed the contracts' vectors. Click inside a frame to use it.",
      hud(),
    ),
  );
