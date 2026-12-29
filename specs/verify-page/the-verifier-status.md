# The verifier status page (V-42 to V-45, V-49)

Part of the [Verify page spec](../verify-page.md), section
[Contract](../verify-page.md#contract).

SuperEngine runs a separate process that keeps recomputing settled rounds from
their public data. This page shows what that process last reported, as
SuperEngine's own statement. It recomputes nothing itself, and it says so: the
round page is where a reader checks a round without trusting the report.

## Requirements

- **V-42. The address and the links.** The page is at `<verifyBaseUrl>/status`,
  with no trailing slash. It is the same HTML file, bundle, and policy as the
  round page; the script picks the page from the path before it reads the
  configuration, so the path is V-1's, `/verify/status`. The round page ends
  with a link to it, and it ends with a link to the round page's form,
  `<verifyBaseUrl>/`; both are plain links, built from the configuration's
  `verifyBaseUrl` with any trailing slash dropped, shown once the configuration
  is read (V-3, whose error states apply here too). A document whose
  `verifyBaseUrl` has another path than `/verify` gets no link to the status
  page: the address it would name is not the status page's. Its footer reads
  "This page shows SuperEngine's own report. Your browser recomputed nothing
  here." Above the report the page says who runs the process and what the reader
  trusts: "SuperEngine runs a process that keeps recomputing settled rounds from
  their public data. This page shows that process's latest report: it is
  SuperEngine's own statement, and your browser checked none of it. To check a
  round without trusting SuperEngine, open the round's page."
- **V-43. What an answer says.** The page reads `GET <verifyApiBaseUrl>/status`
  with no credential and the 15 s timeout of V-5. The body is read closed: a
  missing field, a field the contract does not name, a wrong type, or an unknown
  `state` does not validate. Neither does a body that contradicts itself: a
  count above zero in a state other than `mismatch`, `mismatch` with a count of
  zero, more listed rounds than counted, more rounds checked and not checked
  than in scope, `ok` with no completed full check, `ok` more than 15 minutes
  behind the newest rounds, `ok` with rounds checked and no `scopeFrom`,
  `scopeFrom` or `scopeTo` without the other, or a `scopeTo` before `scopeFrom`.
  `incidents` may be absent, though the document requires it: an environment
  that does not serve it yet still has a status worth showing.

  | Answer                                                                        | Verdict (V-28)                                                           |
  | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
  | `ok`                                                                          | info: "The verifier reports no open mismatch", with the zero             |
  | `ok` with no round checked                                                    | info: "No round has been checked yet"; the zero is not shown             |
  | `ok` whose last full check ended more than 48 hours before the reader's clock | info: "The result is out of date", as for `stale`; the zero is not shown |
  | `ok` made (`asOf`) more than 15 minutes before the reader's clock             | info: "The result is out of date", as for `stale`; the zero is not shown |
  | `starting`, `stale`, `degraded`                                               | info: why the result is not complete; the zero is not shown              |
  | `mismatch`                                                                    | bad: "Some public evidence does not recompute", with the count           |
  | an error status, no answer, or a body that does not validate                  | bad: "Status unavailable", with a retry; no number of any answer shown   |

  A zero is presented as a clean result in the first row only. No row takes
  V-28's ok kind, its ✓, or its green: those say what the reader's browser
  recomputed, and this page shows a report
  ([Security](../verify-page.md#security)). The process reports `stale` itself
  once its last full check is 48 hours old, so an `ok` behind an older one is a
  stored answer, and the page does not show it as clean. So is a report more
  than 15 minutes old: a reader whose clock is that much ahead sees a good
  result as out of date, which hides a result and claims none. "Open" is the
  process's word: the answer counts the open mismatches and does not say how one
  is closed, so the page gives the count as the process's own and claims nothing
  about the rounds behind it.

- **V-44. What the page shows.** For a mismatch, the list: each round's id, the
  check's name as given, and when it was first seen. The text says that the
  round's public evidence does not recompute and that the report does not say
  why. It also says that the round's page can come to another result, and why:
  that page runs its own checks in the reader's browser, the process may check
  something it does not, and the report may be out of date. A check's name is
  the process's own, shown as given: the page maps it to none of the round
  page's checks. A round id links to its page only when it is a `RoundId`
  exactly as given (V-4); any other is text. When the count is above the number
  listed, the page says the list is cut and gives both numbers; it claims no
  order of the list. When no round is listed, it shows the count alone, with no
  list and no text about one. It always says that there can be more, since
  `mismatch` hides whether the check is complete. For every valid answer, next
  to the verdict, when the last full check ended, or "none yet": the report's
  own time, apart from the age of the answer (V-45). For every valid answer, the
  coverage: when the process made the report (`asOf`), the scope sentence,
  labeled as the process's own words (the page does not know which kinds of
  round the process covers, and says nothing of its own about them), when the
  first and the newest round in scope opened (the page shows both dates and does
  not judge their age, so a process that finds no new round is seen), the rounds
  in scope, checked, and not checked, and the rounds in neither count when the
  two do not add up to the rounds in scope (the answer does not say that they
  do), the longest time a round has gone unchecked for a reason other than an
  expected wait (the answer's example of an expected wait is a round still in
  play; it gives no limit for `ok`, so the page shows the time in every state
  and judges nothing by it), the last full check and how long it took, when the
  pass over the newest rounds last ended, how far the process is behind the
  newest rounds, and the kernel version. A time is written in English, as the
  page is (V-14), in the reader's time zone. Every text of the answer is a text
  node, escaped for display ([Security](../verify-page.md#security)). A refresh
  that changes one number of the coverage replaces that row alone, so the
  reader's place in the rest stays (V-45).
- **V-45. The refresh.** While the document is visible the page reads again
  about every 30 s, with never more than one request in flight; hidden, it sets
  no timer and sends nothing, and when shown again it reads if a read is due.
  The age of the last answer is always shown and moves every 5 s. It counts from
  the request, not the arrival. The answer is sent `no-cache`; one that a cache
  held all the same is seen by its `asOf` (V-43). An answer already 60 s old
  when it arrives is not shown, and the page reads again. The first failed read
  takes the last answer down; so does an age of 60 s (after the page was hidden
  or the machine slept, or when the wall clock was set back to before the
  request), until a new answer comes. A refresh that says the same announces
  nothing and moves no focus; when a rebuilt part held the focus, the focus
  stays on the same round's link, or goes to the heading. Focus follows the
  reader's own retry as in V-14.
- **V-49. Declared incidents.** The answer may carry `incidents`, the delays in
  writing records that the engine has declared and that have not ended, 50 at
  most and several of one kind allowed: each has a `kind` (`chain` or
  `pipeline`), `declaredAt`, and `endsAt`, and an `endsAt` before its
  `declaredAt` does not validate. The page lists them. They change neither the
  verdict nor a count ([V-48](./the-batched-record.md)).

## Test plan (VT-27, VT-28)

- **Unit and component (VT-27):** the body, every state and every refusal
  (`status-body.test.ts`); the read's outcomes, the polling, visible and hidden,
  overlap, expiry, and the retry, on an injected clock (`status-page.test.ts`);
  each verdict, the list, its links and its cut, hostile text, and the coverage
  (`status-view.test.ts`); the focus over a refresh
  (`status-view-refresh.test.ts`); numbers and durations
  (`status-format.test.ts`); the entry's choice of page, the footer, the links,
  and the read that waits until the page is shown (`start-status-page.test.ts`);
  the 48 hours of V-43 against the age the vendored document allows an `ok`
  (`tools/verify-api-patterns.test.ts`).
- **E2E (VT-28):** `verify-page-status.spec.ts`, under the built `headers.json`
  policy: every state with axe in both color schemes, no horizontal scroll at
  the narrow widths, no policy violation, the links both ways, the refresh, a
  failure that takes the answer down, and the retry's focus. It is part of
  `pnpm check:a11y`.
