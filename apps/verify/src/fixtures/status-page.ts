// The status page's controller on scripted answers and a clock moved by hand.

import { createStatusPage, type StatusState } from "../status-page.ts";
import { CONFIG_URL, configDocument, ORIGIN } from "./page.ts";
import { manualClock, STATUS_URL, statusBody } from "./status.ts";

export type Answer = () => Promise<Response>;

export const json = (body: unknown, status = 200): Answer => {
  return () => Promise.resolve(new Response(JSON.stringify(body), { status }));
};
export const ok = json(statusBody());
export const problem = json(
  { type: "about:blank", title: "Problem", status: 503, code: "UNAVAILABLE" },
  503,
);
export const offline: Answer = () => Promise.reject(new TypeError("offline"));

export const deferred = () => {
  const waiting: ((response: Response) => void)[] = [];
  return {
    answer: (): Promise<Response> =>
      new Promise(resolve => {
        waiting.push(resolve);
      }),
    release: (body: unknown = statusBody()) => {
      waiting.shift()?.(new Response(JSON.stringify(body)));
    },
  };
};

export const setup = (
  options: { readonly config?: Answer; readonly visible?: boolean } = {},
) => {
  const time = manualClock();
  const reads: RequestInit[] = [];
  let answer: Answer = ok;
  let config = options.config ?? json(configDocument());
  let visible = options.visible ?? true;
  const shown: { readonly state: StatusState; readonly focus: boolean }[] = [];
  let age: number | undefined;
  const fetch = (
    input: RequestInfo | URL,
    init: RequestInit = {},
  ): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === CONFIG_URL) return config();
    if (url !== STATUS_URL) throw new Error(`unexpected request: ${url}`);
    reads.push(init);
    return answer();
  };
  const page = createStatusPage(
    {
      fetch,
      clock: time.clock,
      now: time.now,
      origin: ORIGIN,
      configUrl: CONFIG_URL,
      isVisible: () => visible,
    },
    {
      show: (state, focus) => {
        shown.push({ state, focus });
      },
      age: ms => {
        age = ms;
      },
    },
  );
  return {
    page,
    time,
    reads,
    shown,
    age: () => age,
    kind: () => shown.at(-1)?.state.kind,
    answerWith: (next: Answer) => {
      answer = next;
    },
    configWith: (next: Answer) => {
      config = next;
    },
    setVisible: (next: boolean) => {
      visible = next;
      page.visibilityChanged();
    },
    begin: async () => {
      await page.start();
      await time.settle();
    },
  };
};
