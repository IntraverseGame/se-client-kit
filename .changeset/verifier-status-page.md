---
"@intraverse/se-client-wrapper": minor
---

The verify page gains a verifier status page at `/verify/status`: what a process that SuperEngine runs, and that keeps recomputing settled rounds from public data, last reported, read from `GET /verify/v1/status` about every 30 seconds while the page is visible. It is SuperEngine's own report, shown as information and never with the round page's green "matches" look: to check a round without trusting it, open the round's page. A zero is a clean result only while that process reports `ok`; an error or an unreadable answer is "Status unavailable". The two pages link to each other. A host that rewrites `/verify/rounds/*` to `/verify/index.html` must rewrite `/verify/status` the same way, before this version is deployed: every round page links to it. Until the API serves the route, the page says "Status unavailable".
