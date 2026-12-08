// The in-repo fake Play API of the e2e suite. It is a Playwright route on the
// test's browser context, so no server, port, or socket is involved: a request
// to the Play API base never leaves the browser process.
//
// It answers from the vendored contract only:
// - routes, listed statuses, and request bodies come from the Play API document
//   (play-api-document.ts, held to the generated types);
// - every Snapshot and every scripted problem is a `valid/` vector (vectors.ts)
//   of the definition the answer needs (`snapshot-version` replaces only its
//   `version`, checked against the schema; `snapshot-document` is a Snapshot
//   the harness lays out from vendored vectors, solana-round.ts); a problem
//   keeps its own `status`, which the operation must list;
// - the bodies the fake writes itself (redeem and refresh responses, problems
//   of a missing token or a malformed body, an `own-problem` for a code no
//   vector holds, with a listed status) are typed by the document's types;
// - the one exception is `invalid-snapshot`, an `invalid/` vector served on
//   purpose for W-28's rejected Snapshot.
// - a `computed` answer (fake-play-start.ts) is worked out from the body, then
//   checked as a queued one; a `problem-document` has a listed status.
//
// An answer may check the request it answers (`expect`): the round tests check
// a signed move and cancel byte for byte against the vendored vectors. A body
// it refuses is recorded as unexpected and answered 400.
//
// It holds the session's secrets (the launch code and every play token it
// issues) so the secret scan can look for them; they are deterministic, derived
// from a seed with SHA-256, so a run is reproducible. Nothing here logs.

import type { Route } from "@playwright/test";

import { answerPlayer } from "./fake-play-answers.ts";
import { createFakeGrants } from "./fake-play-grants.ts";
import { createRedeems, responder } from "./fake-play-responses.ts";
import { createServerTime } from "./fake-play-time.ts";
import type {
  FakePlayApi,
  FakePlayApiOptions,
  FakeSecret,
  Served,
} from "./fake-play-types.ts";
import {
  bearerOf,
  checkAnswer,
  decodeBody,
  hex32,
  issueIndex,
  opaque,
  ownProblem,
  playApiPrefix,
  routeOf,
  type Answer,
  type ProblemBody,
} from "./fake-play-wire.ts";
import { REDEEM_GAME } from "./origins.ts";
import {
  isAcceptedBody,
  isListedStatus,
  type PlayOperationId,
  type PlaySuccessBody,
} from "./play-api-document.ts";
import { redactSecrets } from "./secret-needles.ts";

export const createFakePlayApi = (options: FakePlayApiOptions): FakePlayApi => {
  const { playApiBaseUrl, seed, now, secretSources = [] } = options;
  const prefix = playApiPrefix(playApiBaseUrl);
  const launchCode = opaque("lc_", seed, "launch-code");
  const sessionId = `ses_${hex32(seed, "session")}`;
  const issued: string[] = [];
  const valid = new Set<string>();
  const redeems = createRedeems();
  let isCut = false;
  const time = createServerTime(now);
  const served: Served[] = [];
  const unexpected: string[] = [];
  const grants = createFakeGrants();
  const queues = new Map<PlayOperationId, Answer[]>();
  // No script for the grants: the player has none (a demo session's answer).
  const fallbacks = new Map<PlayOperationId, Answer>([
    ["listGrants", { kind: "grants", grants: [] }],
  ]);

  const issueToken = (): string => {
    const token = opaque("pt_", seed, `play-token-${issued.length}`);
    issued.push(token);
    valid.add(token);
    return token;
  };

  const responses = responder(time.now);
  const { json, problem } = responses;

  /**
   * A problem the fake writes itself, only with a status the document lists for
   * the operation; otherwise the call fails the test as an unscripted one.
   */
  const own = async (
    route: Route,
    id: PlayOperationId,
    body: ProblemBody,
    why: string,
  ): Promise<void> => {
    if (isListedStatus(id, body.status)) {
      await problem(route, body);
      return;
    }
    unexpected.push(`${id}: ${why}`);
    await problem(route, ownProblem("INTERNAL", 500));
  };

  const play = answerPlayer(responses, grants.serve);

  const nextAnswer = (id: PlayOperationId): Answer | undefined =>
    queues.get(id)?.shift() ?? fallbacks.get(id);

  /** The answer to play (a computed one worked out), or why it is refused. */
  const resolve = (
    id: PlayOperationId,
    scripted: Answer | undefined,
    body: unknown,
  ): Answer | string | undefined => {
    const refusal = scripted?.expect?.(body);
    if (refusal !== undefined) return refusal;
    if (scripted?.kind !== "computed") return scripted;
    const computed = scripted.answer(body);
    try {
      checkAnswer(id, computed);
    } catch (error) {
      return error instanceof Error ? error.message : "a refused answer";
    }
    return resolve(id, computed, body);
  };

  const redeem = async (route: Route, body: unknown): Promise<void> => {
    const code = (body as { readonly launchCode: unknown }).launchCode;
    if (code !== launchCode || !redeems.take()) {
      await own(
        route,
        "redeemLaunchCode",
        ownProblem("UNAUTHENTICATED", 401),
        "launch code refused",
      );
      return;
    }
    const response: PlaySuccessBody<"redeemLaunchCode"> = {
      sessionId: redeems.session()?.sessionId ?? sessionId,
      playToken: issueToken(),
      tokenExpiresAt: time.tokenExpiresAt(),
      sessionExpiresAt:
        redeems.session()?.sessionExpiresAt ?? time.sessionExpiresAt(),
      ...REDEEM_GAME,
    };
    await json(route, 200, redeems.answer(response));
  };

  const refresh = async (route: Route, presented: string): Promise<void> => {
    // Every token older than the presented one is revoked; it keeps its own.
    for (const token of issued.slice(0, issued.indexOf(presented))) {
      valid.delete(token);
    }
    const response: PlaySuccessBody<"refreshPlayToken"> = {
      playToken: issueToken(),
      tokenExpiresAt: time.tokenExpiresAt(),
    };
    await json(route, 200, response);
  };

  const handle = async (route: Route): Promise<void> => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method().toLowerCase();
    const operationId = url.pathname.startsWith(prefix)
      ? routeOf(url.pathname.slice(prefix.length), method)
      : undefined;
    const authorization =
      (await request.headerValue("authorization")) ?? undefined;
    const token = bearerOf(authorization);
    const body = decodeBody(request.postData());
    served.push({
      operationId,
      method,
      url: `${url.origin}${url.pathname}`,
      query: Object.fromEntries(url.searchParams),
      authorized: token !== undefined && valid.has(token),
      hasAuthorization: authorization !== undefined,
      hasCookie: (await request.headerValue("cookie")) !== null,
      tokenIndex: issueIndex(issued, token),
      body,
    });
    if (isCut) {
      await route.abort("internetdisconnected");
      return;
    }
    if (operationId === undefined) {
      unexpected.push(`${method.toUpperCase()} ${url.pathname}: no such route`);
      await problem(route, ownProblem("NOT_FOUND", 404));
      return;
    }
    // Every operation but the redeem and the sessionless start (`security: []`,
    // the start proves itself) requires the play token.
    if (
      operationId !== "redeemLaunchCode" &&
      operationId !== "submitPlayerStart" &&
      (token === undefined || !valid.has(token))
    ) {
      await own(
        route,
        operationId,
        ownProblem("UNAUTHENTICATED", 401),
        "no valid play token",
      );
      return;
    }
    if (!isAcceptedBody(operationId, body)) {
      await own(
        route,
        operationId,
        ownProblem("INVALID_ARGUMENT", 400),
        "a body the document does not accept, and it lists no 400",
      );
      return;
    }
    // A free-bet start is judged against the grants the fake served (W-74).
    const refused = operationId === "startRound" ? grants.refusal(body) : null;
    if (refused !== null) {
      if (refused.unexpected !== undefined) unexpected.push(refused.unexpected);
      await problem(route, refused.problem);
      return;
    }
    const scripted = nextAnswer(operationId);
    const answer = resolve(operationId, scripted, body);
    if (typeof answer === "string") {
      unexpected.push(`${operationId}: ${answer}`);
      await problem(route, ownProblem("INVALID_ARGUMENT", 400));
      return;
    }
    if (answer !== undefined) {
      await play(route, answer);
      return;
    }
    if (operationId === "redeemLaunchCode") {
      await redeem(route, body);
      return;
    }
    if (operationId === "refreshPlayToken" && token !== undefined) {
      await refresh(route, token);
      return;
    }
    unexpected.push(`${operationId}: no answer scripted`);
    await own(route, operationId, ownProblem("INTERNAL", 500), "no answer");
  };

  const ownSecrets = (): readonly FakeSecret[] => [
    { label: "launch code", value: launchCode },
    ...issued.map((value, index) => ({ label: `play token ${index}`, value })),
  ];
  const redactAll = (entries: readonly string[]): readonly string[] =>
    entries.map(entry => redactSecrets(entry, [ownSecrets, ...secretSources]));

  const queue = (id: PlayOperationId, answers: readonly Answer[]): void => {
    for (const answer of answers) checkAnswer(id, answer);
    queues.set(id, [...(queues.get(id) ?? []), ...answers]);
  };

  return {
    playApiBaseUrl,
    launchCode,
    launchUrl: wrapperUrl => `${wrapperUrl.split("#")[0] ?? ""}#${launchCode}`,
    served,
    answer: (id, ...answers) => {
      queue(id, answers as readonly Answer[]);
    },
    answerEvery: (id, answer) => {
      checkAnswer(id, answer as Answer);
      fallbacks.set(id, answer as Answer);
    },
    staleGrant: grants.makeStale,
    cut: () => {
      isCut = true;
    },
    ...redeems.controls,
    restore: () => {
      isCut = false;
    },
    ...time.controls,
    secrets: ownSecrets,
    unexpected: () => redactAll(unexpected),
    takeUnexpected: () => redactAll(unexpected.splice(0)),
    install: async context => {
      await context.route(`${playApiBaseUrl}/**`, handle);
    },
  };
};
