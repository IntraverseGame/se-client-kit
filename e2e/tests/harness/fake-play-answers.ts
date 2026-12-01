// How the fake Play API plays a scripted answer into a route: a Snapshot from a
// vector, a problem, the grants, a failed connection, or silence.

import type { Route } from "@playwright/test";

import type { Responder } from "./fake-play-responses.ts";
import {
  type Answer,
  ownProblem,
  type PlayGrant,
  snapshotBody,
} from "./fake-play-wire.ts";
import type { PlaySuccessBody } from "./play-api-document.ts";
import { invalidVector, validVector } from "./vectors.ts";

const never = (): void => {};

/** `onGrants` hears the grants an answer serves (the fake remembers them). */
export const answerPlayer =
  (
    { json, problem }: Responder,
    onGrants: (grants: readonly PlayGrant[]) => void,
  ) =>
  async (route: Route, answer: Answer): Promise<void> => {
    switch (answer.kind) {
      case "grants": {
        onGrants(answer.grants);
        const list: PlaySuccessBody<"listGrants"> = {
          grants: [...answer.grants],
        };
        await json(route, 200, list);
        return;
      }
      case "snapshot":
      case "snapshot-version": {
        await json(route, 200, snapshotBody(answer));
        return;
      }
      case "snapshot-document": {
        await json(route, 200, answer.document);
        return;
      }
      case "problem": {
        await problem(route, validVector(answer.vector, "PlayProblem").input);
        return;
      }
      case "invalid-snapshot": {
        await json(route, 200, invalidVector(answer.vector));
        return;
      }
      case "own-problem": {
        await problem(route, ownProblem(answer.code, answer.status));
        return;
      }
      case "network-failure": {
        await route.abort("internetdisconnected");
        return;
      }
      default: {
        // `hang`: the route is left unanswered.
        await new Promise<never>(never);
      }
    }
  };
