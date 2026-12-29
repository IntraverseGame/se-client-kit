// The one link between the round page and the status page (V-42): a plain link
// in its own line, after the page's root.

import { elementBuilder } from "./dom.ts";

export const appendPageLink = (
  host: Element,
  text: string,
  href: string,
): void => {
  const el = elementBuilder(host.ownerDocument);
  host.after(el("p", { class: "vp-page-link" }, [el("a", { href }, [text])]));
};
