# `@intraverse/se-client-wrapper`

The SuperEngine Wrapper: the page that runs a game in the player's browser. It
shows the round, asks the player to choose, and hosts the game in a sandboxed
iframe.

**Status:** pre-release. It is an application, not an npm package; a release
bundle is built from it and served from the SuperEngine origin. The name is the
intended one.

What works today: the Wrapper reads its environment configuration document at
start and refuses to start on an invalid one, and it renders the round from
validated Snapshots: every status, the typed errors, the degraded and
connection-problem states, the round id with its verify link after a round ends,
and polling while a round is prepared or resolved. It opens a session from the
launch code in the URL fragment (removed from the URL before any request),
starts a round, shows it ready only once the shell's checks passed, and offers a
cash-out when the shell does. A round that ended shows its result with the next
bet beside it. A book round shows `idle`, `starting` ("preparing the round"),
and `won` or `lost`, with the payout as served, never computed from the draw,
while the game plays the draw back with no input; when its Snapshot carries the
mode's `rtp`, "Return to player: 96.00%" (for example) shows beside the next
bet. The game iframe is mounted at the game's origin from the session's redeem
answer, and only when the shell accepts that origin. Embedded by an operator
page, it opens a session only when it is embedded directly by a listed operator
origin. Where the browser reports that origin (`location.ancestorOrigins`), it
opens with no message from the operator page; where it does not, it waits for
the page's `se.operator/1` `hello`, and until then it redeems nothing and signs
nothing, and with no `hello` within 10 s it shows that the game cannot start. It
then tells the operator page the least height its content needs (a minimum for
the iframe's box), and offers the operator's lobby and deposit as the player's
own links between rounds, in the bar's menu, and the lobby alone when the
session ended (then in the bar itself) or the round cannot go on (it failed
verification or is out of sync, for example). When a session that was open ends,
the screen also says that a round still in play ends by its rules and its result
reaches the player's balance; it names no round (W-40a); a launch with no code
or a rejected code does not say it.

The control bar includes a menu, balance, bet stepper, status, round receipt,
and start control. A finished round shows the served payout (including zero),
led by "+" above 0, not a profit calculation or a visible win/loss label: green
for a win, yellow for part of the bet returned, red for a loss. Its icon and
accessible outcome complement the colour; reduced motion disables its brief
animation. Without a payout it says “Round over”. Book RTP is a quiet muted
line. The receipt button shows its check state without an id; its accessible
name includes the full id after the round, and the receipt offers it for copying
and verification. On a wide screen the bar floats over the bottom of the stage:
a game that declares the `inset` capability in its `hello` draws its scene under
the bar and is told the band the bar covers (`layout`); any other game keeps its
frame above a neutral band. A game that declares `turbo` gets a Turbo switch in
the bar (a bolt over a track, with the word "Turbo" where the bar has room;
neutral when off, its track and bolt filled when on; kept in memory only, and
never changing a round, a check, or autoplay's pace). A game that declares
`sound` gets a Sound switch in the menu (on at every page load, in memory only),
or the line "Sound is unavailable in this browser" where a press cannot unlock
its audio; when the game reports its audio blocked, the menu asks the player to
tap the game. Autoplay is offered only when the latest Snapshot states a policy
(`context.autoplay`, `se.snapshot/2`; the operator's rule: the counts, the least
interval, and whether a loss limit is required); the environment configuration's
`autoplay` field is deprecated and ignored. The player may set "Stop if down by"
and "Stop if up by" limits on the run's net, the first required where the policy
says so, and "Stop on any win"; for a steps game, which option to take at each
step ("Random" or "Always option n") and when to cash out ("After step k" or
"Never"), which the shell signs from. It stops on those limits, on any error, a
connection problem, a changed round, a step its strategy cannot take, a balance
below the bet, or when the page is hidden, and keeps nothing past the page. The
limits are a control the player's own browser applies; the Play API does not
change and the server does not enforce them. The policy's `requireLossLimit`
makes the Wrapper ask for a limit; it is not a server-side compliance control.
When the player has a usable free-bet grant, a "Free bet" switch sits beside the
bet: on, the bet is the grant's stake (shown as "Free bet · n left"), and a
select appears for two or more grants; autoplay stays paid from the balance, so
the switch turns it off. Every page of the grants is read, up to 1000 grants,
soonest to expire first. The grants are read when the session opens, after each
round, and after a refused free-bet start, never polled. Linking a wallet to the
session is offered only when the environment configuration names a signing page
(`signingPageOrigin`) and the build holds a notice it may offer: the menu's
"Link a wallet" opens a consent dialog that shows the exact text the wallet
signs, then a window on the signing page, where the wallet is reached; the
Wrapper itself holds no wallet code, and nothing about the link is stored.

A game whose session's redeem answer grants it the HUD (`controls`) draws its
own bet controls: while the grant is in effect the bar's controls give way to a
thin band of the Wrapper's own along the bottom of the stage, over the frame's
bottom edge (the game is told its height in `layout`), which holds the menu, a
"Stake" chip with the armed amount (or "Free bet"), a "Balance" chip, the demo
badge, and the receipt. The menu holds the balance, "Cash out" while the round
offers it, "Stop autoplay" during a run, and the free-bet picker with "Place
free bet"; a free-bet round starts only from there. The game asks for a start, a
stake, a cash-out, or a run of autoplay; the shell checks each request and the
player's own press in the frame. A stake above the last one bet opens a "Bet"
confirm with the focus on Cancel, after many starts with no press of the player
on the page the Wrapper asks "Keep playing at …?", a game origin on
`gameSdk.denyOrigins` is never granted, and a request for autoplay opens the
Wrapper's autoplay dialog, prefilled as the game suggested. The statuses in
progress show as a toast unless the game asked to show them itself; a move not
confirmed and a connection problem are always the Wrapper's. The environment
configuration's optional `gameSdk` field sets the game SDK version gate's
policy; a game whose SDK it blocks is covered with "This game needs an update.",
and a round still open can be cashed out from the menu.

An operator page embeds the Wrapper in an `iframe` whose `src` is the launch
URL, with this `allow` list, so a game it frames may play sound, and the Wrapper
can check a player's press (the `payment` permission, which the Wrapper's own
headers keep to its own origin) and share. Each feature names the Wrapper's
origin (`WRAPPER_ORIGIN` below): the origin of the Wrapper page the launch
finally loads, the one the operator checks the Wrapper's messages against; the
launch URL's origin when the launch URL is the Wrapper's own. A bare feature
name allows only the `src`'s origin, and does not survive a redirect to another
one.

```html
<iframe
  allow="autoplay WRAPPER_ORIGIN; payment WRAPPER_ORIGIN; web-share WRAPPER_ORIGIN"
></iframe>
```

## What it guarantees

- The player's action key never leaves the Wrapper's shell
  (`@intraverse/se-client-shell`). The page and the game never receive a secret.
- The game runs in a sandboxed iframe and talks to the Wrapper only through the
  controller protocol `se.controller/1`.
- The page that embeds the Wrapper can only unlock it: by embedding it directly
  from a listed origin that the browser reports, or, where the browser does not
  report it, through the operator protocol `se.operator/1`. It receives
  `welcome` and the least height the Wrapper needs (a minimum for the iframe's
  box), never a secret, an id, or an amount.
- The game shows in one place for the whole session and takes input only in a
  round the shell has checked and found ready; it is never sent a round in play
  before that.
- The Wrapper renders only a Snapshot that has been validated.
- The Wrapper writes nothing to `localStorage`, cookies, or any persistent
  storage unless its specification says so; the key is never persisted.
- Amounts are shown from strings or `bigint`, never `number`.

Rendering only validated Snapshots, showing amounts from `formatted` strings,
keeping the key and the token in the shell, and the game iframe with the
controller protocol all hold today.

## Accessibility

The Wrapper's own interface targets WCAG 2.2 level AA: status changes are
announced politely and errors as alerts, an update never moves focus unless the
player acted, win, loss, and error have text and an icon beside colour, motion
stops when the system asks for reduced motion but for a busy spinner, which
keeps turning so a wait never looks frozen, and the layout reflows at 200 %
zoom.

A round under the player's seed (every game the engine starts under that rule)
offers the optional seed editor in the menu before the bet, with readable help
and validation errors and grouped actions. It shows the round only after the
engine's commitment checks, signs one start, and keeps its evidence in the tab's
`sessionStorage` (the named keys `se.evidence.v1.*` and `se.evidence.index.v1`
only; never the key or the token) so a reload cannot lose a start. A round the
engine could not start, or whose reveal failed its check, shows its own state,
and the verify link carries the evidence in its fragment. A bet the engine
answers under the old rule set is refused.

## Release bundle

The release bundle has no inline script or style. Its page loads its script and
stylesheet with Subresource Integrity and carries a Content Security Policy in a
`<meta>` element. It also carries the verify page under `verify/`, built on its
own and held to the same rules, with its own policy. Beside the pages,
`headers.json` holds the recommended response headers by path: `/*` for the
Wrapper (a strict `Content-Security-Policy`, `Referrer-Policy: no-referrer`,
`X-Content-Type-Options: nosniff`, a `Permissions-Policy`,
`Strict-Transport-Security`, and
`Cross-Origin-Opener-Policy: same-origin-allow-popups`, which keeps the signing
window it opens), `/verify/*` for the verify page (its own policy and
`Cross-Origin-Opener-Policy: same-origin`), and `/signer/*` for the signing page
(no opener policy: the build refuses one there, and any other value on the other
two), with placeholders for the origins each environment configures (a host must
apply only the more specific rule on `/verify/*`; one that merges matching rules
would send both policies); `integrity-manifest.json` holds the SHA-256 of every
other file. The build reads its output back and fails unless it holds only
regular files (no symbolic link), exactly those the manifest lists, each with
its hash, and only the allowed types: scripts and stylesheets a page loads with
their integrity, the two JSON files above, and the two pages, `index.html` and
`verify/index.html`. Any other type, such as another HTML file or an SVG, fails
the build.

## Test data never ships

The test vectors of the kit are not part of the Wrapper bundle or of the verify
page in it. Both builds refuse a bundle in which they could appear, and it also
inspects the final files: a vector's content found in any emitted file, however
it got there (including a file copied verbatim from a `public/` directory),
fails the build. That inspection finds content that is present in one of its
recognisable forms (the file itself, its JSON, escaped or base64 text, also with
the trailing newline trimmed or with CRLF line breaks). It does not find data
transformed so that none of those forms remains (a re-encoded or compressed
copy, a line-wrapped base64, hex, or UTF-16 copy); a re-indented JSON copy is
found only through the minified form, and only when the vector parses as JSON.
Vectors below a small minimum size are outside it.

## For game developers and integrators

A game receives its state from the Wrapper and sends its choices back through
the controller protocol. It shows from the session's start, at `idle` too, and
takes input only while a round is playable, so it must play a reveal with no
input and render every state it is sent. See the Wrapper specification for the
protocol, and its operator guidance for how an operator page embeds the Wrapper:
the Wrapper fills the box it is given, and `resize` is a minimum height. A game
may declare the `inset` capability in its `hello` to draw under the bar; it
falls back to a plain `hello` when an expected `layout` or `settings` is missing
within its own timeout, since a Wrapper that does not know the capability
ignores such a `hello`. A game that declares `reveal` tells the Wrapper when its
reveal of a result is done (`revealed`); until then, or 10 seconds at most, the
control bar holds the result, so the bar does not give the outcome away first,
and it shows no book round's result before the game is sent it.

## More

- [The Wrapper specification](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper.md)
- [The game iframe and the controller boundary](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
- [Operator embedding](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper/operator-embedding.md),
  with the operator guidance
- [The action key and what may be stored](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper/the-action-key-and-what-may-be-stored.md)

Contributing: see
[CONTRIBUTING.md](https://github.com/IntraverseGame/se-client-kit/blob/main/CONTRIBUTING.md).
