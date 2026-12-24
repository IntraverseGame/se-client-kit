# The single screen

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

Status: **built**
([RFC-004](../../rfcs/archived/RFC-004-single-screen-wrapper.md), archived). The
control bar, version 2 (W-57's bar, W-59 to W-61, and the inset of the game
frame) is [RFC-005](../../rfcs/archived/RFC-005-control-bar-v2.md)'s; RFC-005 is
archived and this file is canonical. The shell's part is W-38's hold applied by
the session ([The hold](./the-game-iframe-and-the-controller-boundary.md)) and
`RoundState.pending` ([below](#a-pick-during-an-error-or-offline)); the
Wrapper's is the stage and the bar (`apps/wrapper/src/render.ts`,
`stage-view.ts`, `bar-view.ts`), what the stage shows and when the frame takes
input (`stage-plan.ts`), the focus rules (`focus-rules.ts`), and the height
(`styles.css`, `height-observer.ts`).

The Wrapper is one screen: the game frame stays in one place at one size for the
whole session, over one control bar that changes in place. The shell keeps every
money control and every signature (W-20 to W-27); the game still sends only
picks (W-38). The shell's checks gate readiness: **a round never reads as ready
before the shell's checks pass** (W-84).

Out of scope: the operator page's own controls (fullscreen, theater mode, a real
or fun toggle, a recent-bets list), which an operator page may build around the
Wrapper's iframe; a player-initiated cancel (`se.controller/1` has no verb for
it, and the shell signs none); a cash-out amount the Wrapper would compute
itself (W-34: the control shows the Snapshot's `cashOutValue`, below); and
lifecycle events to the operator page beyond `roundFailed`.

## The screen

- **W-57.** The Wrapper's page is one screen of two parts, in this order in the
  document and on screen:
  1. **The stage**, on top: the game frame (W-37) and, over it when a state
     calls for one, the Wrapper's **overlay**. The frame is mounted once per
     session, when the session is wired and before any round (`mountGame` in
     `apps/wrapper/src/session-wiring.ts`), and is never removed or resized by a
     status change.
  2. **The control bar**, under the stage, or floating over its bottom on a wide
     screen ([The height](#the-height)), or at the stage's side for a game that
     names the vertical controller ([W-104](#the-vertical-controller)), which
     changes in place. It is hidden until the game's `hello` is answered
     (W-104). The default bar (a game whose `hello` names no controller, and
     every game under 62rem) is a row of **pills** ("The pills", below), each
     control 2.75rem tall (44 CSS pixels at the default text size), in this
     visual and tab order: the **ledger pill** (the **menu**, the **balance**,
     and the **round receipt**, W-59), the **status slot**, the **bet pill**
     (the stepper, W-31), and the **action pill** (the **Turbo button**, only
     for a `turbo` game, and the **start control**). The vertical controller
     keeps the order of its column, top to bottom: the menu, the balance, the
     round receipt, the Manual / Auto switch, the bet, the run's settings, the
     Turbo button, the start control, and the status slot; the split
     controller's bet comes last (W-104); the slots move between these orders as
     the width crosses 62rem, the focus kept on the control that held it
     (`arrangeSlots` in `apps/wrapper/src/bar-slots.ts`). The bar element itself
     takes the focus on a click (`tabindex="-1"`, not a tab stop), and while the
     focus is on the bar itself, never on one of its controls, a field, or the
     game frame, Space presses the start control; never a cash-out. The start
     control names the shortcut in its tooltip and `aria-keyshortcuts`, not in a
     visible hint. Its slots:
     - the **menu**: a button whose popover holds "This session" (the time since
       the session opened, in whole minutes, and the rounds played, kept in
       memory only, never stored, logged, or sent; no amount), then the
       **Sound** switch (`role="switch"`, `aria-checked`), only for a game whose
       accepted `hello` declared `sound` (W-38, ADR-020): the player's choice,
       on at every page load, kept in memory only, shown whatever the page's
       visibility; then the lobby and the deposit, each exactly when W-49f
       offers it, then the wallet delegation's item, "Link a wallet" (or
       "Signing window open", or the line "Wallet linked for this session"),
       exactly when W-64 offers it
       ([The wallet delegation](./the-wallet-delegation.md)), then "My seed",
       the player's typed seed for the next bet
       ([The signed start](./the-signed-start.md), W-83); choosing "Link a
       wallet" closes the menu and opens W-65's consent dialog, a modal dialog,
       unlike the bar's popovers. In the session-ended state (including
       `session-lapsed`, the same cover with W-40a's notice) the lobby is the
       only way out, so there it is a visible control on the stage's cover,
       after its lines, not in the bar and not an item of the menu. Links to the
       game's rules and to responsible gaming are not offered: they need a
       source the Wrapper does not have. The menu shows in every state with a
       session (not while loading, in the configuration-error state, or in a
       browser without Web Locks);
     - the **balance**: the Snapshot's `bet.balance.formatted` under its label,
       shown as W-34 does (the figure, then the currency code), its figure
       1.625rem (`--ds-text-4xl`), the largest figure of the controllers' bars,
       and 1.125rem in the pills ("The pills", below), while the bar shows the
       round; its slot keeps a minimum width, so a longer balance does not move
       the bet;
     - the **bet**: W-31's stepper, beside the next bet, and, beside the
       stepper, W-74's **free-bet switch** while the player has a usable grant.
       While a round is in play (`starting`, `resolving`, and an `active` round
       the shell holds) the stepper stays in its place, **locked** (its steps
       disabled, the field `aria-disabled`), showing the round's stake: the
       Snapshot's own `formatted` of the amount whose value and unit are the
       shell's `RoundState.bet`, never one the Wrapper formatted (W-34), shown
       as W-34 does (the figure, then the currency code; the figure is 1.25rem
       in a stepper field 7rem wide, and 1.125rem in the pills), and "–" when
       none of the Snapshot's amounts is it;
     - the **status slot**: the **status line**: the state's heading (a heading
       element, focusable by script only, `tabindex="-1"`, announced politely)
       with, beside it, the multiplier of an `active` round as its value alone
       ("×1.455"; its "Multiplier" label for assistive technology only) or, in a
       controller the game named, a result's payout as `formatted`, shown as
       W-34 does (the figure, then the currency code; it never truncates): a
       result's amount is 1.25rem in bold; a win's, rising in over 320 ms, is
       1.625rem, as large as the balance's figure there. In the pills a result's
       payout is the ledger pill's **win field** under the balance, not the
       status line's ("The pills", below): it stays there, in memory only, until
       the next result replaces it (a held result, W-101, gives none), and while
       its result shows it is what the result heading's `aria-describedby`
       names. Under 62rem the line is **one row, 2.75rem tall**: the heading,
       wrapping to a second line when long, and its value beside it, which never
       gives way (a slim row, so the bar has one height in every state, and no
       text in the bar is cut short); in a book game whose Snapshot carries
       `config.rtp` the slot is 0.875rem taller, for the round line's small row
       under the status row, in every state of that game (the bar's `data-rtp`,
       kept while no Snapshot shows); a steps game and a book game without an
       RTP keep the 2.75rem slot (the slot grows only in a book game that
       carries an RTP). A result's glyph is centred on its amount's line (flex
       `align-items: center`), not set on a baseline, which the glyph has none
       of. What the heading says more of is the note line's (below). At `idle`
       the heading ("Place your bet") is for assistive technology only, since
       the start control says it, and shows while it holds the focus (in a
       controller the game named; in the default bar's pills the status slot is
       unseen, so neither the idle nor the result heading shows, even while it
       holds the focus). The result heading shows W-31's payout with an outcome
       icon, not a visible verdict (from the one-row result words);
     - the **round receipt** (W-59), in a slot of its own, so it keeps one place
       whatever the status line says: in the pills, under the menu, at the start
       of the second ledger pill; in the vertical controller, right after the
       status slot. The receipt button shows no round id;
     - the **alert line**: the `role="alert"` region for an error that does not
       stop the round, one at a time, the first of: a refused delegated start
       (W-71), a typed error, the generic error, a failed wallet delegation
       attempt (W-69), and a connection problem
       ([The wallet delegation](./the-wallet-delegation.md), W-69), except when
       a cover state owns the region ("One `role="alert"` region at a time",
       below). **The alert sits above the bar:** an error is the one thing the
       player must read, so the alert line is not in the status slot (in the
       default bar's pills, from 62rem, it stands in the bar's empty upper row,
       and its detail folds behind a toggle: "The pills", below). It is the
       first of the **lines above the bar** (the alert line, then the note
       line), the bar's first child, so it comes first in the reading and tab
       order, as it is seen first. The lines are positioned over the stage's
       bottom edge, 0.5rem above the bar, centred, the alert at most 32rem wide
       (and 0.625rem from the bar's sides; under 40rem, where the bar docks
       across the screen, it takes that whole width), 0.5rem apart, so the bar's
       height never changes (`B`, above); beside their boxes a click reaches the
       game. They look the same in every controller ("The pills", below); only
       an opened alert taller than 15rem scrolls inside its box (a tab stop
       while it overflows, `markOverflow`). The status line keeps its slot whole
       while the alert shows The game is not told about the lines: the `inset`
       band (ADR-014) covers the bar alone, and the lines rise over the stage's
       bottom edge, over a game that is live at `active` and `ready` too (W-58;
       keep this placement). This holds because the lines are transient and the
       alert never covers a control the game needs: the alert takes clicks in
       its own box only (beside it, and through the note, a click reaches the
       game), and the apron or the `inset` band keeps the game's controls above
       the bar, so no game control sits under a line, but in the vertical
       controller, whose band is 0: a game there keeps its own controls clear of
       its bottom edge's middle (T-16, e2e: at `active` with an alert shown, no
       control of the reference game meets the alert's or the note's box, and a
       point at each control's centre reaches the game's frame). The default
       bar's pills change only where the lines stand from 62rem (in the bar's
       empty upper row, rising over the stage only when taller) and the alert's
       look (an accordion, "The pills", below). Under 40rem a status pill of the
       pills that stands over the stage's edge (an earlier page's round, a move
       not confirmed) shows only while the game's frame is inert (`idle`, a move
       not confirmed: W-58), so it too covers no control the game can take;
     - the **note line** (a detail the player needs is shown in full, and one
       that repeats the bar is not shown), under the alert line, nearest the
       bar: what the status heading says more of, each line in full: a canceled
       round's "Your bet was returned.", the `expired` line (W-33), a late
       start's refusal and the reload warning (W-86), an earlier page's round
       (W-40a), a move not confirmed (W-16), the waiting detail (below), the
       slow notice (W-35), and the limit that stopped a run of autoplay (W-61).
       Its box has the popover's colours, an even hairline border, a 0.5rem by
       1.25rem padding, and a shadow; it holds no control and takes no click. It
       describes the status heading (`aria-describedby`) and is no live region
       of its own (W-46's announcements are unchanged). Gone, as each repeated
       the bar: "The round is being prepared and checked." (the heading, its
       spinner, and the chip say it), "The result is being settled." (the
       heading reads "Settling the result"), "Make your pick in the game." (the
       pick prompt says it), and "Autoplay · n left" (the autoplay segment shows
       the count and names it);
     - the **round line**, in the status slot under the status line: a book
       round's return to player at `idle`, `won`, and `lost` (W-56), as small,
       quiet secondary text "Return to player: <p>%" in the muted colour (4.5:1
       on the bar), read in order after the status line and not part of it; and,
       in a state on the cover that gives it (out of sync; a move not
       confirmed), the round id with its copy control and the verify link
       (W-39). There the round id is **shown shortened**: "…" and its last eight
       characters (`…7a8b9c0d`; a UUIDv7's first characters are its timestamp,
       the same for rounds close in time); its title, and the text an assistive
       technology reads (visually hidden), are the full id. After a round ends,
       the round id, its copy control, and the verify link are the round
       receipt's (W-59, W-39). The round line never scrolls inside the slot :
       while the slot has room for its words (36rem, enough for a wide system
       face), the return to player sits beside the id and the controls on the
       row under them; in a narrower slot, and under 62rem, where the slot is
       one row tall, at every width, the line is compact. The copy control and
       the download of a kept round's evidence (W-89) show their glyph alone, as
       2rem squares, the verify link reads "Verify" with its glyphs, and a
       return to player beside the controls its short form ("RTP 96.00%"; a book
       game's line with no round keeps its words). The controls come in the
       order they show, the copy control first, then the verify link and the
       download, so the tab order follows the line. Compact, the controls share
       the id's row at every width and a return to player takes the row under
       them, so the line is never three rows where it has room for two; the id's
       label (visually hidden), then the verify link's words, give way as the
       slot narrows; in the narrowest box the verify link is its shield alone
       and the three controls are 1.75rem squares, so they fit beside the id in
       a wide system face, and in the narrowest slot (under 10.5rem) the id
       takes a row of its own over them. Every control keeps its full name and
       the return to player its full words (the shortened words are hidden from
       assistive technology);
     - the **Turbo switch** (RFC-010, W-38), in the start slot **before** the
       start or autoplay control: a native button with `role="switch"` named
       "Turbo" (`turbo.label`) with `aria-checked`, described by `turbo.hint`
       (W-48). It is in the page only while the game's accepted `hello` declared
       the `turbo` capability and no blocking state shows (absent, not hidden),
       and is removed when the game turns incompatible (the bridge sends nothing
       more). In the default bar it is the pills' two-speed switch, and the
       vertical controller's the same (W-104; its look and sizes are in "The
       pills", below): the chosen half is raised and carries the speed's mark,
       so its state does not rest on colour alone, and on is a setting, not a
       proof, so it is never mint. Under forced colours its track is outlined in
       `CanvasText` on `Canvas`, the raised half `Highlight` with its mark in
       `HighlightText`, and the other mark in `CanvasText`, so the chosen speed
       shows by its place and its colour in any palette (T-14b). It never takes
       the start control's paper fill, so it is distinct from Place bet. Off at
       first on every page; each press is sent to the game at once as `settings`
       and kept in memory only, never stored, logged, or sent anywhere else
       (W-11, W-12); the button is updated in place, so the focus stays on it.
       It changes no round, no check, and not autoplay's interval (W-61);
     - the **start control** (RFC-005 section 5): one primary button of one
       width in every state and label (the pills' is 9.5rem, "The pills", below;
       the widths in this paragraph are the controllers' base, 11rem on a wide
       screen), its label centred, no icon at rest, and a spinner at its right
       edge, out of the flow, with `aria-busy`, while the start is in flight or
       a run of autoplay goes (it is then `aria-disabled`, kept in place, not
       removed). The cash-out control and "check again" take its place and
       width. While the player owes the first pick of a steps round (the round
       `active` and ready, held by the shell, no cash-out offered, nothing
       pending, W-24), its place holds the text "↑ Make your pick" in a box of
       the control's size (a hairline border, muted; from 40rem to 62rem on one
       line, without the arrow): not a control, read by assistive technology as
       it is shown (its arrow is decoration), naming no game's own objects (from
       a prompt hidden from assistive technology whose words the status line
       said). While a round is in play with nothing to press, its place holds
       "Place bet", disabled and busy (its spinner), so the slot never empties.
       Its right end is the **autoplay segment** (W-61) when autoplay is
       offered. During a run the segment is as wide as the count left and its
       stop square, three digits too, and takes the room from the start control,
       so the slot keeps its width. A label too long for one line wraps inside
       the control, never leaving its slot; from 40rem to 50rem a busy control's
       end keeps 1.5rem for the spinner, 0.5rem from the end, so the label wraps
       rather than run under it. The segment wears the start control's paper
       fill, set off by a hairline, and shows a loop glyph, not an arrow.

     **One composition in every state** every slot holds its control in its
     place whatever the state, the bet stepper locked and the start control
     disabled and busy while a round is in play, so nothing moves and nothing
     leaves a hole; a locked control is dimmed and shows the round's real
     values, so none reads as usable while it is not. A bound of a control the
     state offers is disabled too: the stepper's minus at the lowest option and
     its plus at the highest it may reach (W-31). A state on the cover has no
     round: the bar drops its balance, its bet, and an empty status slot (and
     their dividers and rows), keeping the menu and what the state offers on one
     row, the lobby's control as wide as its words, on one line. While the page
     loads and in the final states, where no game shows, that is the default bar
     whichever controller the game named (W-104). A cover's heading and lines
     sit on one card centred on the stage (the bar's colour, a hairline border,
     a 0.75rem radius, at most 26rem wide).

     **The look** (RFC-005 section 1): one dark theme (the light theme of
     `prefers-color-scheme` is gone): page `#101318`, bar `#1C2128`, controls
     `#252C35`, text `#F5F7FA`, labels `#98A3B3`; paper `#F5F7FA` for the action
     (the start control and a primary button, with `#101318` text, `#D5DAE1`
     pressed, and `#2F3742` with paper text while busy) and the focus ring; mint
     `#57D9B3` only for a checked proof (the receipt) and a win, never a control
     (spending and proving never share a colour); and `#F0B35B` for a problem;
     no gradient, glow, or neon. The type is a named stack of installed faces,
     no font file: Bahnschrift, then DIN Alternate, then the system UI face,
     with amounts in the same face and tabular figures; the balance at 1.625rem,
     the bet at 1.25rem, the status at 0.9375rem, a result's amount at 1.25rem
     and a win's at 1.625rem, the start control at 1rem, labels at 0.75rem, on
     the shared type scale, in two weights (400 and 700), in sentence case, with
     no letter-spacing. Every font size, space, and radius is a `--ds-*` token
     of the shared scale
     ([the design tokens](../client-kit/the-design-tokens.md)); every size is in
     `rem`. The bar's popovers (the menu, the round receipt, the autoplay
     counts) are not dialogs and trap no focus; Escape closes one and returns
     the focus to its button; a click outside, the page losing the focus, and a
     resize close it; a scroll re-places it beside its button; opening one
     leaves the focus on its button (W-46). A floating bar's surface is
     translucent (`--se-glass`, 0.45 opaque) over a backdrop dimmed to at most
     0.4 of its brightness and blurred by at least 1.25rem (1.5rem); its labels
     take a lighter tone there (`--se-muted-glass`) and its controls are
     translucent. Its text and labels keep 4.5:1 over a dimmed white game and a
     dimmed black one, and the blur is the anti-spoofing bound: a game drawing
     under it cannot make its own text read as the bar's (RFC-005 section 9).
     The default bar's pills hold that bound for each pill only (ADR-024,
     below).

     **The pills** (the shapes and the layout are the three-pill design, the
     colours, the type, and the spacing the kit's tokens). The default bar (the
     bar's `data-pills`) is no surface of its own: its parts stand on separate
     fully rounded pills, 3.5rem tall (`--se-pill-h`), each with a hairline
     border, a hairline highlight at its top, and one soft shadow, and the space
     between them is no hit target (a click there reaches what is under the
     bar). Docked, the bar is the page's colour and each pill the bar's
     (`#1C2128`); floating, each pill is the bar's glass (`--se-glass`, the same
     dimming and blur as above), so its text keeps 4.5:1 over a white game.
     Floating, the space between and around the pills is the game's, neither
     dimmed nor blurred: the anti-spoofing bound holds for each pill, not for
     the bar's band, and a game drawing there can draw what looks like a pill
     ([ADR-024](../../decisions/ADR-024-the-pills-gaps-over-the-game.md)). The
     sizes below replace The look's for the pills. Its parts:
     - the **ledger pills**: two pills of the pill's height, one over the other,
       0.5rem apart and of one width, the space between them no hit target, like
       the rest of the bar: first the menu as a round 2.75rem chip and the
       balance (its label at 0.6875rem over its figure at 1.125rem in bold, the
       currency code after it, right after the menu, so it stands in one place
       in every state); then the round receipt and, at the row's far end, the
       **win field** in the same look ("Win" over the last result's payout as
       `formatted`, shown as W-34 does, its figure in the result's colour: the
       win, the loss, or the lost one; "–" before any result in the session, and
       for a result whose payout is unknown, so the last round's figure never
       reads as this one's). With neither a win field nor a receipt (a state on
       the cover that keeps only the menu) the second pill is not drawn; and a
       menu with no balance and no badge beside it stands alone as its round
       chip, with no pill about it. The menu and the receipt stand at the card's
       start; the receipt's popover, opening above, clears the whole ledger, so
       it never covers the menu over the receipt. The round receipt is the
       pill's inner chip, 2.75rem tall at the menu's inset, so the two start on
       one line, its glyph under the menu's: its check state as its glyph alone,
       in every state, a failure included: a shield before any round, a dashed
       shield while the checks run, a shield with a check in the win colour once
       they pass, and a warning mark in the problem colour after a failed one;
       its words ("Fairness", "Checking…", "Checked", "Not verified") kept for
       assistive technology only, in its name and its popover; then, after a
       hairline, the return to player of a book game that carries `config.rtp`
       ("96.00%", with "RTP" before it from 80rem), drawn by the stylesheet from
       the chip's attributes and said at the end of its name ("RTP 96.00%"), so
       what a player sees can be said (WCAG 2.5.3). The round line's return to
       player stays in the page for assistive technology only, as the receipt
       shows it (W-56);
     - the **status**: no pill in a state the game shows. The result is the
       ledger's win field, and a round in play (its heading, its multiplier) is
       the game's to show. The status slot stays in the page, unseen and out of
       the bar's flow (never a tab stop), so its heading is still announced,
       names the bar's region, and takes the focus by script (W-46). A round
       line the player must read or reach keeps the pill (its content centred,
       one height: 2.75rem under 40rem, the pill's from 40rem): an earlier
       page's round (W-40a), whose copy and verify controls the player must
       reach (the id at the pill's start, the controls, as round 2rem chips,
       together at its end; from 40rem the pill is 23.5rem wide, 26rem with the
       download, 30rem with a heading); a move or cash-out not confirmed (W-16),
       its heading and round id; and a state on the cover that names a round.
       Under 40rem the bar keeps its three rows (the ledger, the bet, the
       action) in every state off the cover, so the docked bar never grows: a
       status pill stands over the bar, under the lines, as the lines do; on the
       cover it keeps a row of its own, between the ledger and the action, while
       the bet pill gives way;
     - the **lines above the bar** as toasts, raised over the pills: the note on
       the popover's solid colour, 2.75rem tall, lower than a pill so it does
       not read as one (as wide as its words, at most 40rem; where they wrap,
       each line fills the box, 0.5rem above and below), the alert with its
       error edge and background, 3.5rem tall while folded, its ends rounded as
       a pill's, at least 20rem wide (the bar's width where narrower), its
       padding 0.625rem with its edge (1.25rem at its start); an accordion: its
       icon and heading one row with its action and a disclosure toggle
       ("Details", `aria-expanded`, a chevron that turns when open) at that
       row's end, folded at first, so the heading alone shows; opened, its
       detail and reference under them across its whole width, not indented.
       Folded, the detail and reference stay in the alert region for assistive
       technology only, so its announcement still reads them in full. Its action
       ("Try again", the deposit) is a ghost: its words bold and underlined, no
       box, a faint fill on hover and focus, its hit area 2.25rem tall. The
       lines are centred on the page at every width. From 62rem they stand in
       the bar's empty upper row, 0.5rem over the pills' bottom row and at least
       15.5rem in from the bar's sides (17.5rem with the play-money badge), so
       they cover no control; near 62rem the widest line may meet the end of a
       ledger that holds a long balance; two lines, or an opened alert, rise
       over the stage's bottom edge, never cut short. They never leave on a
       timer: each stays as long as its state;
     - the **bet pill**: the stepper's minus and plus as round 2.75rem chips
       either side of the stake (its label over the figure at 1.125rem in bold,
       the rail of dots under it: 0.25rem dots, the current one 0.75rem wide in
       the action colour; the field is 7rem wide, and 6.5rem from 50rem to 62rem
       beside Turbo and autoplay, so the row stays inside the bar, T-70), then
       Min and Max (W-31's quick bets) as pills 2.25rem tall with a 2.75rem hit
       area, from 80rem, where the row has room for them;
     - the **action pill**: the Turbo switch as the vertical controller's
       (W-104): the two-speed switch alone, 5.5rem wide and a control's height,
       its marks one chevron for normal and two for fast, each drawn at the
       centre of its half, the chosen half raised as a round chip of a control's
       height, with no bolt, no word, and no track or box of its own (the pill
       is its track); once pressed the chosen half says its speed in words for a
       moment (none under reduced motion); its name stays "Turbo"; the start
       control as a paper pill with a drawn play mark before "Place bet" (never
       on a cash-out or a busy control), of one width in every state (9.5rem,
       `--se-pill-start-w`, from 40rem; the pill's room under 40rem), and, apart
       from it, the autoplay control as a round chip in the control colours
       (W-61), a run's count and stop square in it, ringed in paper while the
       run goes.

     By width (the bar's rows hold one height in every state, W-57): **from
     62rem** the four stand in one row, the ledger at the inline start, the bet
     and action pills at the end, and the status centred in the room between
     them (at most 30rem wide); from 62rem to 80rem the pills stand 0.5rem
     apart, 0.75rem from 80rem. **From 40rem to 62rem** the ledger pill and the
     status share the first row, and the bet pill (at the start) and the action
     pill (at the end) the second. **Under 40rem** each takes a row of the bar's
     width, top to bottom the ledger, the status, the bet, and the action pill,
     nearest the thumb; the receipt under the menu, the stake between its steps,
     and the start control the action pill's room. From 62rem a floating bar's
     height (`--se-bar-h`) is the ledger's two pills, the 0.5rem between them,
     and its 0.375rem padding above and below, 8.25rem, the other pills standing
     on its bottom row. A state on the cover keeps the rows: the bet pill gives
     way, and a pill with nothing in it is not drawn. Hover lightens a chip's
     fill and its edge alike on every control, and a press sinks every control
     as before (W-47).

  **The overlay** is a panel over the stage, at the stage's size, so it spans
  the whole frame, under a floating bar too (RFC-005), for a state in which the
  round cannot be played or the game cannot be shown; its content sits above a
  floating bar. It holds a heading and its detail, and, for an error, the
  `role="alert"` content. It is not a dialog and traps no focus; the bar stays
  operable. Two forms:
  - the **scrim**: translucent, so the game stays visible behind it, while a
    round is being checked;
  - the **cover**: opaque, for a state in which the game's view must not be read
    as the round's, and for the final states.

  Before a session exists (loading, the configuration error, a browser without
  Web Locks) there is no frame, and the stage shows the cover at the same size.

  **Labels** (W-48's language rule applies to each): the start control reads
  "Place bet" at `idle` and "Play again" on a result, with the stepper preset to
  `defaultBet`; "Play" on a result for a game whose bets overlap (W-100), where
  the rounds run side by side and none is played again. The cash-out control
  reads "Cash out" with the Snapshot's `cashOutValue.formatted` beside it, shown
  as W-34 does (the figure, then the currency code), when the Snapshot carries
  one: the server's quote of what cashing out now credits, which `se.snapshot/2`
  serves on an `active` steps round after its first step (a value of 0 is shown
  as served). Without a value the control reads "Cash out" with the Snapshot's
  `currentMultiplier` beside it as a display value (`×1.94`) and no amount: W-34
  forbids computing one from a multiplier, and the Wrapper never checks the
  value against the multiplier ([W-31](./rendering-from-the-snapshot.md) says
  when an `active` round carries none).

  With overlapping book rounds (W-100), the bar's composition is unchanged: the
  start control stays "Place bet" and open while a book round plays, waiting
  only while every place of the depth is taken; the status slot shows the
  released results one after another; and the menu has a "Recent rounds"
  section, an accordion that is closed whenever the menu opens (one row with the
  count), so the list takes none of the menu's room until the player opens it.

### State by state

What the stage and the bar show in each state, which controls are enabled, where
the focus goes, and what is announced. "Inert" is W-58. "Player" means the
change came from the player's own action; "poll" means any read the player did
not ask for (W-35, W-46). "Announced" is the polite live region unless it says
alert. Labels marked **new** are added by this file; the others are the
Wrapper's current labels.

| State                                                                                                           | Stage (frame, overlay)                                                                                                                                                                | Bar                                                                                                                                                                                                                                                                                               | Enabled controls                                                                                      | Focus                                                                                                                 | Announced                                            |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Loading, or framed before `welcome` (W-49c)                                                                     | no frame yet; cover: "Loading the game"                                                                                                                                               | empty                                                                                                                                                                                                                                                                                             | none                                                                                                  | not moved                                                                                                             | the heading                                          |
| Configuration error; the browser has no Web Locks (W-14)                                                        | no frame; cover: the state's heading and detail                                                                                                                                       | empty (W-49f: no link)                                                                                                                                                                                                                                                                            | none                                                                                                  | not moved                                                                                                             | the heading                                          |
| `idle`                                                                                                          | frame shown, inert (view only); the game shows its own idle view                                                                                                                      | status "Place your bet" (for assistive technology only); the balance; the stepper (W-31) and **new** "Place bet"; on a book round the RTP line in the round line (W-56); lobby and deposit (W-49f)                                                                                                | stepper, start, lobby, deposit                                                                        | not moved                                                                                                             | the status line                                      |
| `idle` with a typed error or the generic error (a void, `INSUFFICIENT_FUNDS`, ...)                              | as `idle`                                                                                                                                                                             | as `idle`, and the alert line: for a start refused `SIGNED_START_FAILED` first W-81's refusal line (its code and detail as text), the code's message, the `requestId`, and its control ("Back to start" for the four voided-start codes, "Try again" when retryable, the deposit for funds, W-42) | as `idle`, and the alert's control                                                                    | the alert's heading, after the player's start                                                                         | alert                                                |
| A start or cash-out call in flight                                                                              | unchanged; inert for a cash-out (W-58)                                                                                                                                                | unchanged; the pressed control is busy (`aria-disabled`) until the answer; no lobby or deposit (W-49f)                                                                                                                                                                                            | none                                                                                                  | stays on the pressed control; when the control goes, the status heading (W-46)                                        | nothing new                                          |
| `starting` (config or book)                                                                                     | frame shown, inert; the game shows its own `starting` view                                                                                                                            | status "Preparing the round"                                                                                                                                                                                                                                                                      | none                                                                                                  | not moved                                                                                                             | the status line                                      |
| `active`, verdict not yet `ready` (W-84 checking)                                                               | frame shown, inert, the game held at its last copy (W-38's hold); scrim with "The round is being checked before you play."                                                            | status "Preparing the round"                                                                                                                                                                                                                                                                      | none                                                                                                  | not moved                                                                                                             | the status line                                      |
| `active`, verdict `ready`                                                                                       | frame shown, interactive (the only such row); no overlay                                                                                                                              | status "Your round is in play"; the multiplier; "Cash out" with `cashOutValue.formatted` when the Snapshot carries one, else with the multiplier, when the shell offers it (W-24); no lobby or deposit                                                                                            | game picks; cash-out when offered                                                                     | the iframe element, once, when the round the player started becomes ready (W-46); a pick keeps the focus in the frame | the status line                                      |
| `active`, a round the shell does not hold (a `ROUND_ACTIVE` resume, W-42; a round left open by an earlier page) | frame shown, inert, the game held at its last copy (W-38's hold); cover: **new** "This round can't be played here" and **new** "Nothing is signed for it. It ends by its time limit." | empty; no lobby or deposit (W-49f)                                                                                                                                                                                                                                                                | none                                                                                                  | the cover's heading, after the player's start that led to it; otherwise not moved                                     | the cover's heading                                  |
| `active`, a move or cash-out not confirmed (W-16)                                                               | frame shown, inert; the game waiting                                                                                                                                                  | status "Your move hasn't been confirmed" (or the cash-out's), and the note line "If it never arrives, the round ends by its time limit."; the round id; "Check again"                                                                                                                             | "Check again"                                                                                         | the status heading, after the player's own action only                                                                | the status line                                      |
| `resolving`                                                                                                     | frame shown, inert; the game shows its own `resolving` view                                                                                                                           | status "Settling the result"                                                                                                                                                                                                                                                                      | none                                                                                                  | not moved                                                                                                             | the status line                                      |
| Slow (W-35's "taking longer than expected")                                                                     | unchanged                                                                                                                                                                             | the note line reads "This is taking longer than expected."                                                                                                                                                                                                                                        | unchanged                                                                                             | not moved                                                                                                             | the notice                                           |
| `won`                                                                                                           | frame shown, inert (view only); the game shows the reveal (a book round plays the draw back, W-55)                                                                                    | status: W-31's payout heading with its icon; the balance and receipt; the next bet: the stepper and **new** "Play again"; lobby, deposit                                                                                                                                                          | stepper, "Play again", copy, verify link, lobby, deposit                                              | the status heading, after the player's own action (W-46, and its book exception)                                      | the status line                                      |
| `lost`                                                                                                          | as `won`                                                                                                                                                                              | as `won`, including a zero payout (W-31)                                                                                                                                                                                                                                                          | as `won`                                                                                              | as `won`                                                                                                              | the status line                                      |
| `canceled` (also with `closeReason: "expired"`)                                                                 | as `won`                                                                                                                                                                              | as `won`, "Round canceled", and the note line "Your bet was returned." (and "The time limit ended this round." on `expired`, W-33)                                                                                                                                                                | as `won`                                                                                              | as `won`                                                                                                              | the status line                                      |
| A book round's result whose `playback` copy failed closed (W-38, W-55)                                          | cover: "The game can't show this round."                                                                                                                                              | as `won` or `lost`                                                                                                                                                                                                                                                                                | as `won`                                                                                              | as `won`                                                                                                              | the status line                                      |
| Connection problem (W-43)                                                                                       | as the round's state (at `active` and `ready` the frame stays interactive, W-58)                                                                                                      | as the round's state, and the alert line: "Connection problem", its detail, "Your device is offline." when it is; while a move or cash-out is pending, the note line **new** "Waiting for your move to be confirmed."; no lobby or deposit                                                        | as the round's state; game picks go to the shell's gate ([below](#a-pick-during-an-error-or-offline)) | after a control of the bar: the alert's heading; after a poll or a pick in the frame: not moved (W-46)                | alert (plain text when a cover state owns the alert) |
| A typed error or the generic error during a round                                                               | as the round's state (at `active` and `ready` the frame stays interactive, W-58)                                                                                                      | as the round's state, and the alert line with its control (W-42); while a move or cash-out is pending, the note line "Waiting for your move to be confirmed."                                                                                                                                     | as the round's state, game picks through the shell's gate, and the alert's control                    | after the player's action in the bar: the alert's heading; after a pick in the frame: stays in the frame (W-46)       | alert (plain text when a cover state owns the alert) |
| Round failed verification (W-88)                                                                                | frame hidden; cover: "This round failed verification" and its detail, as the alert                                                                                                    | empty but the lobby (W-49f)                                                                                                                                                                                                                                                                       | lobby                                                                                                 | the cover's heading, after the player's action; the inert-frame rule (W-46)                                           | alert                                                |
| Out of sync (W-19)                                                                                              | frame inert; cover: "This round is out of sync" and its detail, as the alert                                                                                                          | the round id and the verify link; the lobby                                                                                                                                                                                                                                                       | copy, verify link, lobby                                                                              | as above                                                                                                              | alert                                                |
| Snapshot rejected (W-28)                                                                                        | frame inert; cover: "The game state could not be read" and its detail, as the alert                                                                                                   | the lobby (no retry, as today)                                                                                                                                                                                                                                                                    | lobby                                                                                                 | as above                                                                                                              | alert                                                |
| "Game not compatible" (W-38)                                                                                    | frame inert; cover: "This game is not compatible with the player."                                                                                                                    | empty (W-49f: no link); no start control                                                                                                                                                                                                                                                          | none                                                                                                  | not moved (it follows the game's `hello`, not the player)                                                             | alert                                                |
| Session ended (W-7, W-42)                                                                                       | frame hidden; cover: "Your session has ended" and its detail, then the lobby control labelled "Relaunch from the lobby" (W-49f)                                                       | the menu only (the lobby is on the cover)                                                                                                                                                                                                                                                         | the cover's lobby control                                                                             | the cover's heading only when the player's own call ended it (W-46); otherwise not moved                              | alert                                                |
| Open in another tab (W-14)                                                                                      | frame hidden; cover: "This session is open in another tab" and its detail                                                                                                             | the lobby                                                                                                                                                                                                                                                                                         | lobby                                                                                                 | not moved                                                                                                             | alert                                                |
| A changed session (W-53)                                                                                        | frame hidden; cover: "This round failed verification", "The game changed during this session. Reload to continue."                                                                    | the lobby                                                                                                                                                                                                                                                                                         | lobby                                                                                                 | not moved                                                                                                             | alert                                                |

- The bar's furniture is the same in every row with a session: the menu (whose
  lobby and deposit are the table's "lobby, deposit", W-49f) and the fairness
  chip (W-59, by its own table). During a run of autoplay (W-61) the start
  control is busy beside each row's result and the status detail reads "Autoplay
  · n left"; after a run the player's limit stopped, it names that limit until
  the next start.
- "Frame hidden" in the final states keeps the rule that nothing more is shown
  or forwarded to the game (W-53, and the session's end). The stage keeps its
  size, but for a game that names a controller, whose bar gives way (W-104).
- **One `role="alert"` region at a time.** The page keeps one alert region and
  one polite live region (`render.ts`, W-46). Where the table says "as the
  alert", the cover's heading is the alert's heading and the cover owns the
  region: its message, the heading and its lines, never the relaunch control or
  the kept rounds after them on the card (W-89), so the alert holds no control;
  otherwise the bar's alert line owns it. When a state the cover shows as the
  alert and an error that does not stop the round (a typed error, the generic
  error, a connection problem) show together, **the cover owns the
  `role="alert"` region**, as the round-stopping state takes the one alert panel
  (`alertContent` in `state-views.ts` returns the blocking state before a
  problem or a connection problem). The bar's error is then **plain text** in
  the alert line, with no `role` and no live-region announcement: it keeps its
  icon with its text alternative and its visible styling (W-47), and loses only
  the `role` and the announcement; it is visible, never announced twice, and
  never competes with the cover's alert. It takes no focus; under W-46 the focus
  goes to the cover's heading when the player's own action brought the cover
  state, and otherwise stays where it is (on the bar's control the player used,
  such as "Check again"). If the bar's error is still shown when the cover's
  state ends, the alert line takes the region then and its text is announced
  through it.
- W-44's list of distinct states is unchanged: each keeps its own heading and
  text, on the cover or the status line.

### The height

The Wrapper fills its iframe's viewport, and the stage takes the height the bar
leaves. The ratio of the box is the operator page's (16:9 is the common one), so
the stage's ratio follows it.

- The Wrapper's document is exactly the height of its viewport: `html` and
  `body` take `height: 100%`, with no margin; the root element sets
  `scrollbar-gutter: stable`. Every slot of the bar keeps its size whatever it
  holds, so no state makes the bar grow and the stage never moves; the bar's
  height `B` depends only on the width and the player's text size or zoom.
- **The bar by width** (CSS `rem`, so it follows the text size; RFC-005 section
  1). The default bar is the pills of W-57 ("The pills", above), which says
  their rows by width: from 62rem (992 CSS pixels at the default text size, so a
  1024-pixel box gets it too) one row, from 40rem to 62rem two, and under 40rem
  one pill to a row. Every row holds one height in every state, and every slot
  of the bar keeps its size. The vertical controller's bar and the split
  controller's are their own (W-104).
  - the bet pill is 3.5rem tall (`--se-pill-h`), with its stepper's chips
    2.75rem square, so its "Bet" label, its value, and its rail each have room;
    Min and Max (from 80rem) are pills 2.25rem tall with a 2.75rem hit area, in
    the control colours (`--se-control` background, `--se-line` border), the
    hover colour on hover; the other pills of its row are centred beside it. No
    control shrinks below 2.75rem by 2.75rem but the round line's compact
    squares, 2rem, or 1.75rem in the narrowest box (above), and Min and Max's
    visible 2.25rem, which still exceed W-47's 24 CSS pixels.

  In a demo session (W-102) the balance slot also holds the badge "Demo Play",
  shown in every state that has a Snapshot, on the cover too (where the balance
  and the bet give way, the badge stays; under 40rem a cover with no round puts
  it on a row of its own above the menu and the way out, so the bar gains no
  implicit row). It is a pill of text with a border, no control, and no tab
  stop. Beside the balance it adds no height: the bar is the real session's at
  360 CSS pixels and wider (checked in the design scenes at 1280, 1024, 768, and
  360). At 320 it wraps above the balance and the bar is one badge row taller.

- **The bar floats or docks** (RFC-005 section 1: the bar never covers anything
  the game needs to show, and the game extends behind it). From 62rem, and from
  40rem over a game whose `hello` declared `inset` (its two-row bar then floats
  too), the stylesheet lets the bar float: it sits over the bottom of the stage,
  inset by 0.875rem from its sides and bottom, as pills on translucent glass
  with a backdrop blur (solid where the browser has no backdrop filter): each
  pill a surface 0.45 opaque over a backdrop dimmed to at most 0.4 and blurred
  by at least 1.25rem (The look, above), the gaps between the pills the game's,
  undimmed (ADR-024). From 62rem the bar's height `--se-bar-h` is the ledger's
  two pills, the 0.5rem between them, and its 0.375rem padding above and below,
  8.25rem. Then:
  - a game whose accepted `hello` declared the `inset` capability (W-38) gets a
    frame the size of the whole stage, bar included, and draws only scenery
    under the bar: the Wrapper sends it the band the bar covers, `insetBottom`,
    the bar's height and its bottom gap, an integer of CSS pixels rounded up
    (W-38's `layout`);
  - any other game keeps a frame above an **apron**: a band of one neutral dark
    tone, as tall as the bar and its gaps above and below (about 160 CSS pixels
    from 62rem: 8.25rem and 0.875rem twice), which the bar floats on, so it
    covers no part of the frame; its `insetBottom` is 0 and it is sent nothing.

  The bar **docks** under the stage, and the inset is 0, under 40rem, under
  62rem over a game without `inset` (the apron is sized for the one-row bar of
  62rem and up), and whenever floating would leave less than the stage's minimum
  `S` of the game in view, and never less than **200 CSS pixels**
  (`MIN_VISIBLE_GAME`), so a game's interface is never covered. The decision is
  an attribute of the page's main element (`data-bar`, `float` or `dock`;
  `stage-layout.ts`), never a measured value written into a style. The frame
  resizes once after the `hello` (a capable game's frame grows to the whole
  stage; a controller named while the page still loads takes its place with the
  first Snapshot) and at a layout change, never on a status change. A game that
  declared `inset` but draws its interface under the bar is that game's bug,
  which the Wrapper cannot detect.

- **The minimum the Wrapper supports:** 320 CSS pixels wide (the reflow width of
  WCAG 2.2, 1.4.10; narrower is not supported), and `H_min = ceil(B') + S` tall,
  where `S`, the stage's minimum, is 270 CSS pixels, and `B'` is the band the
  bar takes under the game's view: the docked bar's height where the bar may not
  float (above); where it may, the floating bar and its bottom gap over an
  `inset` game, and the bar and both gaps over an apron. So `H_min` depends on
  the game's capability, and the first `resize` may change once after the
  `hello` (W-49d).
- **Below the minimum height** the bar docks, the stage keeps `S`, and the
  Wrapper's own document scrolls vertically inside the iframe. The docked bar is
  sticky at the bottom of the viewport, so the status line and the money
  controls stay in view while the stage scrolls under it; when the bar is taller
  than half the viewport (at a high zoom, for example) it is not sticky, and the
  page scrolls as a whole with nothing hidden (W-47). `scrollbar-gutter: stable`
  keeps the scroll bar from changing the content's width, and so `B`. Nothing
  scrolls horizontally from 320 pixels up.
- **A result on a narrow screen** (from the two-row result). Keep the payout
  heading and receipt button available without clipping, including at 320 CSS
  pixels. A long served amount or a larger text size may scroll as below. The id
  and copy and verify controls remain in the receipt.
- **Overflow stays in the bar.** Text that does not fit its slot (a status
  detail too long, a result that cannot fit) wraps and scrolls within that slot:
  the status slot becomes a scrollable region, reachable by keyboard
  (`tabindex="0"` while it overflows), inside the bar's height; in the default
  bar's pills, where the status slot is unseen, it is never a tab stop ("The
  pills", above). A slot never grows and never spills onto the stage; a floating
  bar overlaps only the inset a game asked for, or the apron. Two exceptions:
  the alert line shows over the stage's bottom edge, above the bar (from 62rem
  in the pills it stands in the bar's empty upper row and rises over the stage
  only when taller), and scrolls inside its own box only past 15rem; and under
  40rem in the pills a status pill that shows (an earlier page's round, a move
  not confirmed) stands over the stage's bottom edge, above the bar, in states
  whose game frame is inert, so it covers no control the game can take (below).
- **Standalone** (not framed, W-49a), the viewport is the browser window and the
  same rules hold.
- **No `vh` for the page's height.** In an iframe, `vh` and `dvh` resolve
  against the iframe's viewport, which the operator page sets, so they cannot
  loop inside the Wrapper; `height: 100%` is used anyway, so the standalone page
  on a phone does not jump with the browser's toolbar. The stage's height comes
  from the layout (a flex or grid column), never from a measured value written
  back into a style.
- **What `resize` reports** is `H_min`, the least height the content needs, not
  the viewport's height or the `<body>`'s box (W-49d;
  [ADR-010](../../decisions/ADR-010-resize-height-is-a-minimum.md)). Reporting
  the box would echo the operator page's own height and could loop with a page
  that sets the iframe's height from it.

## The vertical controller

- **W-104.** **A game may name the controller it is drawn for**, in the optional
  `controller` of its `hello`
  ([W-38](./the-game-iframe-and-the-controller-boundary.md);
  [ADR-022](../../decisions/ADR-022-the-hello-controller-name.md)). The Wrapper
  knows `vertical` (a side column), `vertical-overlay` (that column over a stage
  as wide as the page, for a game that declared `inset`;
  [ADR-025](../../decisions/ADR-025-the-vertical-overlay-controller.md)), and
  `split` (two groups at the bottom). Any other well-formed name, and no name,
  is W-57's bar.
  - **The bar waits for the `hello`.** From the moment the game's frame is
    pointed at the game, the bar is hidden, for every game, until the first
    valid `hello` is answered (accepted, or the game found incompatible), and
    for 5 s at most (`HELLO_WAIT_MS`, `apps/wrapper/src/game-controller.ts`). So
    the bar is drawn once, in its place. It is hidden in its box (`visibility`,
    never `display`): its height, `H_min`, and the stage do not change, and it
    takes no focus. The polite announcements go on, and the lines above the bar
    (the alert line and the note line) still show. Before a frame is mounted
    (loading, the configuration error, no session) nothing is hidden. A `hello`
    after the 5 s is still taken and may then move the shown bar, once. The
    state is one attribute of the page's main element, `data-controller`:
    `pending` while the bar waits, the known name when chosen, otherwise absent
    (`vertical` for `vertical-overlay` too, which adds the attribute
    `data-vertical-overlay` from 62rem); the layout is the stylesheet's.
  - **From 62rem** (992 CSS pixels at the default text size) the page is two
    columns: at the inline start a **card** 21.25rem wide (340 CSS pixels,
    `--se-side-w`), the page's whole height, set 0.75rem in from the page's
    edges, in the bar's colour with a hairline outline and a 2.125rem radius
    (the header's round controls' radius plus their inset, `--se-card-r`); and
    the stage in the rest, at the page's whole height. The card is drawn under
    the bar (the main element's `::before`), so the bar stays as tall as its
    controls. The document's order is unchanged, the stage and then the bar.
  - **The column reads top to bottom**, one control to a row at the column's
    width:
    1. the menu, round, and at the row's end the round receipt, 2.125rem tall;
       under them a rule;
    2. **the Manual / Auto switch**, where autoplay is offered (below);
    3. the bet: its label "Bet" over **one pill** that holds the round steps,
       the amount in bold over the rail's dots (the chosen one a bar), and
       **Max** as the default bar's pills draw it, with no rule before it: a
       pill chip 2.25rem tall in the control colours, a hairline edge, its hit
       area a control's height, hover lightening its fill and its edge. Min is
       not offered here; then the free-bet switch when it is offered;
    4. in Auto, the run's settings (below);
    5. **the Turbo switch**, in a row of its own over the start control: **the
       switch alone, at the column's width**, 2.5rem tall, with no outline, no
       bolt, and no word. It shows two speeds, a mark for normal ("›") and one
       for fast ("»"), the chosen one raised. It is the one switch still
       (`role="switch"`, named "Turbo", `aria-checked`): the track holds the two
       marks and the thumb is the raised half, so the track is never hidden; the
       bar's rule that the bolt is never hidden (W-57) does not hold here.
       **Once pressed, the chosen half says its speed in words** ("Normal",
       "Turbo"; `turbo.normal`, `turbo.fast`) for about a second, in place of
       its mark, then shows the mark again; with reduced motion there is no word
       and no slide: the mark stays and the thumb moves at once. The word is on
       the thumb, inside the track, which is hidden from assistive technology
       (`aria-hidden`), so the switch's name stays "Turbo" and its state says
       the rest;
    6. the start control, the column's one large control, under the Turbo
       switch: a pill, 3rem tall, its label at 0.875rem. The cash-out control,
       "check again", and the pick prompt take its place and size;
    7. the status, directly under the start control: a slot of one height in
       every state (3.5rem; 4.375rem in a book game that carries an RTP, for the
       round line's row). What the status would only repeat is not shown: at
       `idle` the heading ("Place your bet") is for assistive technology only,
       as in the bar, so the slot is blank until a round says something; the
       status is centred under the start control, and a result shows its amount,
       with its sign and its colour, without the win or loss mark of its heading
       (both marks keep their place elsewhere, W-47); and a book game's return
       to player is shown in the receipt's chip, beside its label ("Fairness |
       96.00%", `ChipPlan.rtp`), its words kept in the round line for assistive
       technology only;
    8. at the column's foot, over a rule, **the balance**, with the play-money
       badge (W-102) at the row's far end. It is fixed to the foot of the
       viewport, on the bar's colour, and the bar keeps its room under the
       controls (`--se-foot`), so nothing is under it at the least height; below
       that height the controls scroll under it.

    The controls take these measures: a padding of 1rem and rows 1rem apart; the
    menu and the receipt 2.125rem tall; the mode switch 2.75rem with options of
    2.125rem; the bet's pill 3.125rem with round steps and Max a 2.25rem pill
    chip; the counts of rounds 2.125rem in their pill; the Turbo switch 2.5rem;
    the start control 3rem; the receipt and the labels at 0.6875rem, Max and the
    mode's options at 0.75rem, the counts at 0.8125rem, the start control's
    label at 0.875rem, the bet and the balance at 1rem. The menu, the mode's
    options, the steps, Max, and the Turbo switch each take a press over 2.75rem
    of height through a box of their own, as the receipt's chip does (W-47); the
    counts of rounds are 2.125rem, above W-47's 24 CSS pixels. Their outline is
    a step lighter than the bar's hairline (`--se-rail-past`) and the words of
    the menu, the receipt, and the mode's options are in the text colour, not
    the label's, so they stand out from the column's ground; the bet's label
    stays in the label's colour.

    The start slot's parts (the Turbo switch, the start control), and the slots
    of the mode switch and of the run's settings, are rows of the column
    themselves (`display: contents`). The tab order is the document's, and the
    document follows the column, top to bottom (WCAG 2.4.3, 1.3.2): the menu,
    the receipt, the Manual / Auto switch, the bet (with the counts of rounds),
    the run's settings in Auto, the Turbo switch, the start control, then the
    status line (which takes a place in the order only while its text overflows)
    and the balance, which holds no control. The switch and the settings have
    slots of their own (`se-mode-slot`, `se-settings-slot`), present in the bar
    only in this controller; `arrangeSlots` places them and keeps the focus as
    the slots move.

  - **The number of rounds** (`multi-bet.ts`;
    [ADR-023](../../decisions/ADR-023-the-hello-multi-bet.md)). A game whose
    `hello` offers `multiBet` and declares `overlap` gets, under the bet, a row
    of its counts: the Wrapper's own word for the game's unit ("Balls") as the
    label, beside it the count and the bet as W-34 shows it ("5 × 1.00 EUR"),
    and one pill of the counts, a group named by the label, the chosen one
    pressed (`aria-pressed`).
    - Only the counts the session's depth holds are offered (W-100: of 1, 2, 5,
      10 at a depth of 8: 1, 2, 5), and one round always is; with fewer than two
      counts, no row. The places free disable no count: rounds in flight give
      them back.
    - **One press of the start control starts the chosen count of rounds of the
      chosen bet**, each its own start by W-100's rules, 80 ms apart
      (`START_THROTTLE_MS`). Above 1, the start control names what the press
      stakes in all after its label ("Place bet 50.00 EUR" for five of 10.00
      EUR). **The starts still to come are dropped, never sent**, as soon as the
      page shows trouble (a blocking state, a refusal, a request with no
      response, or offline: `troubleOf`) or a typed error that was not showing
      at the press, a run of autoplay goes, or the app is disposed
      (`app-extras.ts`, `press`). The starts leave 80 ms apart and do not wait
      for one another's answer, so this stops what has not left yet: a quick no
      stops the rest, a slow one may find them gone. A second press while the
      first press's starts are still to come drops those starts, and the shell
      refuses any start with no place (`places()`, W-100). **While trouble
      shows, a press starts one round**: no count above 1 is offered or named
      until it clears.
    - **The total** is the bet's `value` times the count, as `bigint` base
      units, written as the bet's own figure writes its digits (its group mark,
      its point, and as many fraction digits as it shows: "5,000.00",
      "5.000,00") and its currency code (W-34); the digits cut are zero for any
      bet the figure shows exactly, so nothing is rounded. The reading of the
      figure is the one that writes the bet's own `value` back as that figure,
      so "1,000 ETH" is read as one ETH or a thousand by its value. A figure
      that is not plain grouped digits (an exponent, say), or that no reading
      agrees with (a figure the server rounded), shows no total, only the label.
      A count the balance does not cover is disabled, by a `bigint` comparison
      in base units of the same unit. **The chosen count stays chosen**: it is
      never cut to a lower one. While the balance does not cover it (the bet was
      raised) or the places the overlap view leaves free do not hold it (rounds
      are in flight), the start control is disabled; it is enabled again once
      they do, or once the player picks a count that fits.
    - **A press's result is its rounds' together.** The starts of one press of
      several rounds carry one label (the shell's `start` `batch`, given back as
      `RoundState.batch`), and each of their released results shows what the
      press's rounds shown so far paid in all, its own included
      (`press-total.ts`): the payouts' `value`s summed as `bigint` base units,
      written in a reading of their figures that writes each of them back
      exactly, and worded (heading, icon, colour) against the sum of those
      rounds' stakes by W-31's rule: "+2.44 EUR", "Part of your bet returned",
      after three balls of 1.00 EUR that paid 0.50, 0.00, and 1.94. Each result
      keeps its own round id and verify link. The press's results do not wait
      1.5 s each: the newest released shows at once (W-100). Once the press's
      results have shown, the latest press keeps its total: while no released
      result shows, the bar shows any round of that press (a later read of its
      last round, say) with the press's total, never that round's own payout,
      until a result of another press, or of no press, is released. A canceled
      round returns its stake and adds neither payout nor stake. Once a round of
      the press ends with a payout the page does not know (none shown, or ended
      at its receipt), the press's sum is not known: that round and every later
      one of the press show their own. A sum no reading writes exactly shows the
      round's own payout, as does a round of no such press.
    - The chosen count is kept in memory for the page only.
    - The row is not shown while the free-bet switch is on (a free bet starts
      one round, W-74), and gives way in Auto (a run plays one round at a time):
      there the start control names no count, and a press begins the run. It is
      in the vertical controller only.
  - **The Manual / Auto switch** is the vertical controller's way to autoplay
    (W-61), in place of the bar's autoplay segment and its popover
    (`auto-mode.ts`). It shows only where autoplay is offered (a book game whose
    latest Snapshot states the policy), as a group named "Bet mode" of two
    buttons, "Manual" and "Auto", the chosen one pressed (`aria-pressed`) and
    raised.
    - **Manual**: the start control places one bet, as in the bar.
    - **Auto**: the run's settings show in the column, the same as the bar's
      popover holds: the limit fields "Stop if down by" and "Stop if up by" with
      their hint and their note, the "Rounds" group of the policy's counts, and
      the stop note. One count is chosen (pressed; the policy's first at first);
      choosing a count begins nothing. The start control reads "Start autoplay"
      and begins a run of the chosen count with the chosen bet and the limits,
      by W-61's rules; a limit that does not read is flagged, takes the focus,
      and nothing is sent.
    - The mode and the chosen count are kept in memory with the limit fields'
      text, for the session only, never stored, logged, or sent.
    - **While a run goes** the switch is locked on Auto, the settings give way,
      and the start control reads and is busy as in the bar, with the run's stop
      (the count left and the stop square) at its end. While a round is in play
      the switch keeps its row, locked. While the free-bet switch is on, Auto is
      `aria-disabled` and says why (W-74).
    - Auto makes the column taller by the settings (about 16rem), so the least
      height changes when the player chooses it.

    "One composition in every state" (W-57) holds within a mode: the bar is one
    height for a game in every state with a round (about 450 CSS pixels at the
    default text size with the Turbo switch, about 516 in a book game with the
    mode switch). While the page loads and in the final states no game shows, so
    the bar is the default one (W-57) and no card is drawn. Any other state on
    the cover keeps the column, with the menu and what the state offers, so the
    game's frame keeps its size.

  - **The bar is as tall as its controls and the foot's room**, at the head of
    the column; **the lines** (the alert line and the note line) are the default
    bar's toasts ("The pills", above), centred at the bottom of the page beside
    the column, 0.75rem from its edge, so they never cover the column's
    controls. Where the iframe's bottom is out of the operator's window they
    stand at the bottom of the part the player sees, and follow it as the player
    scrolls (`hidden-below.ts`, an intersection observer over strips of the
    viewport), so an alert is in view and taking the focus scrolls nothing. They
    stand over the frame's bottom edge, or there over the game above it, and the
    game is not told: they take clicks in the alert's box only, and an alert is
    folded at first.
  - **A popover opens where it has more room**: above its button, as under the
    game, or under it when there is more room under it (`popover.ts`), as for
    the menu at the column's head; its height is then the room under the button.
    This holds for every popover of the bar, in either layout.
  - **`vertical` never floats.** Its frame is the whole stage beside the column;
    the `layout` message has `insetBottom: 0` and `data-bar` is `dock`.
  - **`vertical-overlay`** (ADR-025) keeps the column's controls, the number of
    rounds among them, and everything this section says of them, but not the two
    columns: from 62rem the stage, and the frame of the game that declared
    `inset`, are the page's whole width, with no card, while the column floats.
    From 68rem, at an aspect ratio of 4:3 or wider, the column floats on the
    floating bar's glass at the stage's left, centred vertically, set in by the
    bar's gap (`data-bar` is `float`), when the column and both its gaps fit the
    page's height (`layoutOf`'s `overlay`). Otherwise it is `vertical`'s column,
    beside the stage (`data-bar` is `dock`); the column's height is the same in
    both, so the choice does not flip at its threshold. Floating, the balance
    stands at the column's foot, inside the column. The column covers no
    full-width band at the frame's bottom, so the `layout` message has
    `insetBottom: 0`, floating or beside, and no lateral inset is sent: the game
    keeps its interactive content clear of the left column, the column's width
    and gap, centred vertically over its tallest state and its gaps. A game that
    names `vertical-overlay` without declaring `inset` gets `vertical`.
  - **The height** the operator page is told is the taller of the bar and the
    stage's minimum, `H_min = max(ceil(B), S)`, since the bar takes no height
    from the stage here (W-49d; `layoutOf`'s `beside`, from the stylesheet's
    `--se-beside`). Below it the document scrolls as a whole; the bar is not
    sticky. `H_min` is the same under `vertical-overlay`, floating or beside.
  - **Under 62rem the name changes nothing**: the stage would be left too narrow
    beside the column, so the bar is W-57's, whole, docked or floating by its
    own rules. The column's own controls (the Manual / Auto switch, the run's
    settings, the number of rounds) are not in the page there: the bar keeps its
    autoplay segment, and a press starts one round. The view follows the width
    (`matchMedia("(width >= 62rem)")`, `render.ts`) and builds the controls
    again when it crosses.
  - **What it changes beside the layout** is what this section names, and
    nothing else: the Manual / Auto switch in place of the autoplay segment, the
    number of rounds, Max without Min, the Turbo switch's look, the return to
    player in the receipt's chip, the status under the start control, its result
    without the win or loss mark, and no note while the game reveals a result
    (W-101). No round rule, check, signature, announcement, or message to the
    game differs, and under 62rem nothing does.

  - **Split controller (`split`).** From 62rem, place the menu, balance, receipt
    and current round status or result in a compact ledger at inline start. At
    inline end, show the primary action as a disc: a see-through face in one
    fine ring. The start shows a spin mark alone, two arrows round a circle; its
    label ("Place bet", "Play") stays its accessible name, hidden to the eye.
    Several rounds in one press are the vertical controller's alone (ADR-023),
    so the disc never shows a count or a total. The ring is paper while the disc
    can be pressed and grey while it cannot, the mark faded with it; while a
    start is in flight the mark turns in the spinner's place, and keeps turning
    under reduced motion, as the spinner does (W-47). Cash out and the pick
    prompt take the same disc and keep their text, with no spin mark. Turbo and
    Autoplay stand in one stack beside it when offered. Turbo sits higher and
    farther out; Autoplay sits lower and closer; when only one of them is
    offered it takes the lower place, beside the bet, so no empty row stands
    between. The bet stepper sits below. Turbo, Autoplay, and the stepper's plus
    and minus have matching circular chips inside their pills. Turbo's chip
    holds the vertical controller's speed mark, one chevron at the normal speed
    and two at the fast one, filled while it is on; its name stays "Turbo". The
    outlines stay visible when a step is disabled. A book round's start reads
    **Play**; other actions keep their labels. The receipt uses its existing
    glyph and full accessible name. The stepper omits the Min and Max shortcuts;
    Home and End still select its bounds. It shows no payline count or retained
    last-win value: none is supplied by the controller protocol or the Snapshot.
    Its sound control is the menu's Sound switch (W-57), for a game that
    declared `sound`, not a control of the bar. No game rule, policy, check, or
    signature changes.
  - **The lines** (the alert, then the note) stand at the split bar's bottom,
    between the ledger and the disc, not over the stage's middle: centred on the
    page from 80rem, in the empty column under it, where the page's centre has
    no room; a taller alert rises from there, never cut short. While the game
    reveals a result (W-101) the ledger's status already reads "Revealing"
    beside the turning disc, so no note repeats it ("The game is showing the
    result." is not shown there); any other detail (the slow notice, a run's
    limit) still shows.
  - The two groups use the kit's tokens. Where the bar floats over the game
    (RFC-005 section 9), the ledger is the floating bar's glass, dimmed and
    blurred the same way, so its muted labels and a win's mint keep 4.5:1 over a
    white game. The disc, the pills, and the stepper are a thinner glass
    (`--se-split-glass`, the backdrop at 0.58 of its brightness): the game shows
    through more, and every label on them is paper, none muted, which keeps
    4.5:1 over a white game; there the blur alone is the anti-spoofing bound
    (W-47's exception). Without `backdrop-filter` both are solid. Docked, all
    are solid. Beside the lines' boxes the gap takes no pointer input; the
    normal bar docking, floating, and bottom-inset rules reserve the full height
    of the split controller. Under 62rem the default bar returns.

## When the frame takes input

- **W-58.** The Wrapper sets the `inert` attribute on the game's iframe element
  in every state but one: the round is `active`, the shell holds it and its
  verdict is `ready` (W-84), and none of these holds:
  - a blocking state of the UI (`WrapperState.blocking`): `loading`,
    `configuration-error`, `session-ended`, `session-lapsed` (the same cover
    with W-40a's notice), `other-tab`, `unsupported-browser`,
    `verification-failed`, `out-of-sync`, `snapshot-rejected`, or
    `session-changed`;
  - the round's verdict `failed` (W-88);
  - the round out of sync (W-19);
  - a move or cash-out not confirmed (`RoundState.unconfirmed`, W-16);
  - a cash-out call in flight;
  - "game not compatible" (W-38).

  These do **not** make the frame inert: a connection problem (W-43), a typed
  error, the generic error, the slow notice (W-35), a move in flight (the bridge
  answers a second pick `busy` and the game shows its own wait), and
  `RoundState.pending`. So the frame is inert at `idle`, while preparing and
  checking, while `resolving`, on every result, in a round the shell does not
  hold, and in every blocked state.

  `inert` takes the frame out of the tab order and the accessibility tree and
  blocks the player's input to it; the browser applies it to the frame's
  document (`e2e/tests/t14a-inert-frame.spec.ts` checks a click and the Tab key
  in each browser project). It does not stop the game: its scripts, timers,
  animation, audio, `postMessage`, and rendering run, and the bridge keeps
  sending it Snapshots (subject to W-38's hold). The scrim is drawn over the
  inert frame while the round is checked, and the cover in the states the table
  names.

  **The rule for games.** A game MUST play its reveal and a book round's
  playback to the end with no player input, and MUST NOT need input outside an
  `active` round. A book round takes no input but the Wrapper's start (W-50),
  and a steps round's reveal is drawn from the copy's `selectedIndex` and
  `losingIndex`, so the protocol needs none. What a game's own controls cannot
  offer while inert (its own sound button, settings, a paytable or help panel, a
  skip or replay control, a "click to continue", scrolling) is not available
  outside a playable round, and a screen reader does not read the game's content
  there; the bar carries the state and the result as text (W-31, W-39). Sound
  stays controllable in every state through the menu's Sound switch (W-57), for
  a game that declared `sound` (W-38, ADR-020).

  W-58 is defense in depth. The trust measure is W-38's hold: the untrusted game
  is never sent an `active` Snapshot that has no `ready` verdict. Neither
  replaces the shell's own gate: the pick use case still re-checks W-84 and W-23
  (W-38).

### A pick during an error or offline

At `active` with the verdict `ready`, the frame stays interactive while a typed
error, the generic error, or a connection problem shows, so the player can pick
then. The shell's gate decides every pick (`gate` in
`packages/shell/src/round-actions.ts`; W-15 to W-19, W-23, W-38):

| Case                                                                                                                                                                                          | What the shell does with the pick                                                                                                                                                                                                                                                                        | What the game is told                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| A move or cash-out is signed and not seen applied (pending): its send was lost (offline), or answered a 500 `INTERNAL` or a 503 marked `retryable: false`, or the transport is still retrying | refuses it and signs nothing (W-15: one action per sequence); the pending action is resent at most once, with the same bytes and key, only after a read shows it not applied (W-16, W-43); a resend lost too gives the unconfirmed state, which makes the frame inert                                    | `reject: busy`                                                 |
| The last move or cash-out was refused by a 400 `INVALID_ARGUMENT` (a 409 `STALE_ACTION` is the out-of-sync state)                                                                             | refuses it: signing is held until a read shows the shell's own action applied, otherwise the round is out of sync (W-19)                                                                                                                                                                                 | `reject: not_active`                                           |
| A pick for a row the shell already signed                                                                                                                                                     | refuses it (W-15)                                                                                                                                                                                                                                                                                        | `reject: not_legal`                                            |
| Nothing pending: the error came from something else (a read, a refused "check again"), or the browser is offline with nothing pending                                                         | signs the move, records it, then sends it (W-16). Online, the answer is the round's next Snapshot, shown as the player's action; a newer accepted Snapshot clears the typed error, the generic error, and the connection problem. Offline, the send is lost and the move is pending, as in the first row | nothing on acceptance (W-38); the next Snapshot shows the move |

A pick made during an error or offline is either refused with a reason the game
shows, or signed once and confirmed only by a Snapshot. The Wrapper never
reports success for an action whose outcome it has not read (W-43), and no
second action is signed at the sequence.

**The bar MUST NOT let a pick read as taken before a Snapshot shows it.**

- When a connection problem, a typed error, or the generic error is shown while
  a move or cash-out is pending, the note line reads **new** "Waiting for your
  move to be confirmed." (or "Waiting for your cash-out to be confirmed."),
  under the alert line, until a Snapshot shows the action applied, the alert
  clears, or the unconfirmed state replaces it. With no error shown it never
  appears, so normal play, where a move is pending only between its send and its
  answer, never flashes it. The status heading stays "Your round is in play",
  and the multiplier stays that of the last Snapshot.
- The cash-out control is not offered while an action is pending or a call is in
  flight (W-24, `cashOutOffered`).
- **`RoundState.pending`** (`move` or `cash-out`) is the flag the session gives
  the UI for this, beside `unconfirmed`. It is derived and read only: the round
  signer's pending move or cash-out (`RoundSigner.pending()`) while the signer's
  phase (`phase()`) is `open` or `adopted`, and absent otherwise. So it is set
  from the signature (recorded before its send, W-16) until a Snapshot shows the
  action applied, and it is absent once a final answer has held signing (a 400
  or a 409 puts the signer in `stale`, W-19, where the action stays pending
  inside the signer until a read shows it applied, `adopted`, or not, out of
  sync), once the round is out of sync, failed, or over, and once the session
  has ended. It carries no signature, key, or bytes (W-41). `unconfirmed` is set
  only once the action's one W-16 resend was lost too; `pending` stays set
  beside it, since the phase is still `open` or `adopted`, and the unconfirmed
  view (W-16) replaces the waiting detail.
- Focus: a pick that the shell refuses does not move focus (the game shows the
  reject); a pick's error keeps the focus in the frame (W-46).

## The round receipt

- **W-59.** In a slot of its own right after the status slot (in the default
  bar's pills, under the menu, at the start of the second ledger pill, W-57),
  one **round receipt** shows what the shell has checked for the round the bar
  shows, in plain words, and opens a popover that lists it (RFC-005 section 3).
  - **Its visible label** is short, beside an icon, and keeps a chevron (▾)
    outside the compact split controller (W-104): "Fairness" (a shield) before
    any round; "Checking…" while the round's checks run (W-84 to W-87);
    "Checked" (a shield with a check) once the round's seed checks have all
    passed, the reveal included; "Not verified" (a warning icon) after a failed
    check. The ended button does not display any part of the id (from the
    shortened round id); a failure stays visible. In the default bar's pills the
    words show in no state, its mark alone, a failure's warning mark in the
    problem colour, and "Checking…" a dashed shield (W-57, "The pills"). After a
    book round's early unlock (W-86) the label stays "Checking…" until the read
    lands and the checks run, and stays so if it never does.
  - **Its accessible name** says it in full with the words of the table below
    and the popover's heading, led by the visible label when those words do not
    already start with it (WCAG 2.5.3: the name holds what a player sees). After
    the round ends the name includes the full id and the actions to show the
    checks, copy the round ID or verify. Before a round it may read “Fairness.
    How it's checked: show what was checked”.
  - **Its popover** (in the top layer, so the status slot cannot clip it and the
    game cannot cover it) holds the content of the table below, and, once the
    round has ended, the full round id (monospace, selectable), then the
    **Verify this round** link (W-39: a new browsing context,
    `rel="noopener noreferrer"`, the verify URL), its main action, a paper
    button (its arrow in the button's own ink), first, and the **Copy round ID**
    control, quiet, after it. A popover takes at most the height above its
    button, less 1rem, and the receipt's foot (the round id and its actions)
    stays in view at its bottom edge while the checks scroll, so the verify link
    is never cut. It is not a dialog and traps no focus; Escape closes it and
    returns the focus to the chip; a click outside it, the page losing the focus
    (a click in the game's frame never reaches the page), and a resize close it;
    a scroll re-places it beside its chip (bringing its link into view scrolls,
    and must not close it).
  - **W-40 holds for the receipt**: the ended round's receipt stays until the
    round the player started from it shows; another round's Snapshot before that
    does not replace it. It reads the shell's verdicts only and claims nothing
    the shell did not check: never "Verified" or "Provably fair". It keys on the
    round's kind (the session's presentation, W-53), not on the verdict alone: a
    book round's verdict is `ready` too and never reads as a config round's.

  | Round, state                                                                                    | Chip                  | Popover                                                                                                                                                                                                                                                                                                                                                                                                                                       |
  | ----------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | no round yet (`idle`), a round the shell does not hold                                          | "How it's checked"    | that each round is checked in the browser (the engine commits before the bet, the player's seed is in the start that was signed, and the revealed secret must match the commitment), and that the moves are signed with a key made in this tab, which never leaves it                                                                                                                                                                         |
  | a round in play, or an ended round whose reveal is not yet checked                              | "Checking"            | the checks of W-84 to W-87, each "passed" or "being checked": the engine's commitment is signed by the pinned signer and matches the bet, the player's seed is in the start that was signed, the engine's receipt is signed and names that start, the revealed secret matches the commitment, and the round seed and its hash match after the reveal; and the player's seed, both parts (W-83). The shell's verdict has no progress per check |
  | a round whose seed checks have all passed (`seeded.revealChecked`) and whose verdict is `ready` | "Checked before play" | the same list, each "passed"                                                                                                                                                                                                                                                                                                                                                                                                                  |
  | any round whose verdict is `failed`: a commitment, receipt, reveal, or agreement check (W-88)   | "Not verified"        | "This round failed verification", and what refused it: a player label (W-48) for the shell's `RoundState.seededFailure` (the check and its reason); the cover and status of the failed-verification state stay as they are                                                                                                                                                                                                                    |
  - **A failure wins and stays.** A round whose verdict failed reads "Not
    verified" from then on: after it ends too, and on the `idle` read that
    follows. "Checked before play" on an ended round needs its seed checks all
    passed (`revealChecked`) and its last verdict to be `ready`. The Wrapper
    keeps the round's last verdict with the ended round (`EndedRound.verdict`)
    for this.
  - **The round id, its copy control, and the verify link** show in the popover
    only once the round has ended (W-39); during a round the popover lists the
    checks only. The popover's content is built while it is open only.

  - The receipt is a button with a 44 px hit area and the accessible name above;
    its popover is not a dialog (W-57). The chip's text change is not announced
    (the status line already is, W-46). Its colour never carries its meaning
    alone (W-47): its words do.
  - There is no chip while loading, in a final state, or before a Snapshot.

## The state edge

- **W-101. The result held while the game reveals it** (W-38's `reveal`
  capability; rounds in flight together and the optional `roundId`, ADR-019).
  While the shell's reveal hold names the round whose result the bar shows
  (`won`, `lost`, or `canceled`: the session's latest, or an overlapping round's
  released result, W-100), and no blocking state shows, the bar holds that
  result: the status line reads "Revealing" (`status.revealing`) with the
  progress icon, and the note line "The game is showing the result."
  (`detail.revealing`; not in the vertical or the split controller, whose status
  already reads "Revealing" with the progress icon, W-104), or the detail that
  replaces a state's own (W-61's "Autoplay · n left"); there is no result amount
  and no payout; the next bet keeps its place (the stepper and "Play again", or
  the start control with its autoplay segment), busy as while a call is in
  flight, so the bar's layout does not change (RFC-005), and during a run of
  autoplay its stop segment still stops the run (W-61); for a game that declared
  `overlap` the next bet stays open, as it is while a round plays (W-100); the
  balance keeps the figure it showed before that result, since the new balance
  would tell the outcome, and beats as while the round played (W-34), never the
  word "Updating…" in its place; with no figure before it, a dash. The round
  receipt (W-59) stays. Several rounds may be held at once, each until its own
  release or its own 10 s deadline (W-38); a result of a round that is not held,
  a round that is not over, and a blocking state are shown as without the hold.
  When the hold of the shown result's round ends (the game's `revealed` naming
  it or naming no round, its deadline, another round for a game without
  `overlap`, the bridge's close, or an incompatible game, after which a result
  from a start's answer shows again, W-86; W-38), the bar shows the result as
  W-31 gives it. The frame is inert at a result anyway (W-58). Focus (W-46): a
  change the player's own action caused (their start's result, the answer to
  their pick, or the book round's result W-46 treats as theirs) moves no focus
  while the result is held, and moves it to the result's status heading when the
  hold ends; a change of the hold itself is otherwise a poll. The polite live
  region announces "Revealing", then the result's heading. For a game that
  declared `reveal`, a book round's result from its start's answer is not shown
  (W-86): the bar shows the round as the Snapshot does until the read that the
  game is sent lands, and that result is then held. The hold is the shell's, in
  memory only; the Wrapper only shows it.

## Autoplay

- **W-61.** Autoplay of book rounds (RFC-005 section 6, RFC-010).
  - **Which rounds.** Book rounds only (W-50, W-51): an autoplay round is W-22's
    start with a fresh `idempotencyKey`, the same bet, the signer lock (W-14),
    and W-22's single resend, unchanged, and nothing more. It is never offered
    for a config round. Autoplay always starts rounds paid from the balance (the
    run's start is `start(bet)`, never with a `grantId`); a free bet is a single
    start, and while W-74's free-bet switch is on the autoplay segment is off.
  - **The policy comes from the Snapshot.** Autoplay's rule (`counts`,
    `minIntervalMs`, `requireLossLimit`) is read only from the latest validated
    Snapshot's `context.autoplay` (`se.snapshot/2`; the backend's operator
    autoplay policy, ADR-072, referenced by name only). The shell's
    `autoplayPolicyOf(snapshot?)` answers a frozen policy only for a `/2`
    Snapshot of book rounds (`playback`) that states the field with strictly
    ascending counts; anything else (no Snapshot, another schema, no field,
    counts not ascending) means autoplay is off, so there is no segment (fail
    closed). The Wrapper reads the same function for the segment, the counts,
    the interval, and whether the popover requires a loss limit. The policy is
    read again from every Snapshot, so one that removes or changes it takes
    effect at once. The environment configuration's `autoplay` field is
    deprecated and ignored: the Wrapper and the verify page still validate it in
    its released shape (`{ counts, minIntervalMs }`, anything else is
    `invalid-autoplay`; [Configuration](../wrapper.md#configuration)), and never
    keep it. `minIntervalMs` has no floor above 0: the policy decides.
  - **Run limits.** Beginning a run, the player may set "Stop if down by" (a
    loss limit) and "Stop if up by" (a win limit on the run's net profit, not
    one round's payout). Both are optional, unless the policy's
    `requireLossLimit` is `true`: then no run begins without a loss limit (the
    shell refuses it, `policy`, and nothing is sent). Each is a decimal in
    display units of the bet's currency, turned into base units with the
    Snapshot `Amount`'s `decimals`; more fractional digits than the currency has
    are refused (never rounded), and so are zero, a sign, and anything that is
    not a plain decimal (`autoplay-limits.ts`). The shell keeps the run's net
    and stops on them (`loss-limit`, `win-limit`; never an overshoot of the loss
    limit), and refuses a loss limit below the bet. The limits and their text
    live in memory for the session; nothing is stored or logged. The limits are
    a control the player's own browser applies; the Play API does not change and
    the server does not enforce them. The policy's `requireLossLimit` makes the
    Wrapper and the shell ask for a limit; it is not a server-side compliance
    control.
  - **The run lives in the shell** (`PlaySession.autoplay`), so no money logic
    sits outside it: the Wrapper begins it with a count from the policy's
    `counts`, the chosen bet, and the policy's `minIntervalMs`, shows its state
    (`onAutoplay`), and reports the stops only the page sees (the player's stop,
    the page hidden). The shell refuses to begin, sending nothing, when the
    session's rounds are not book rounds, a round is open, a run goes, the count
    or the interval is out of range, the latest Snapshot's policy does not allow
    the run (`policy`: none, a count it does not offer, an interval shorter than
    its own, or a required loss limit missing), or the latest Snapshot does not
    offer or cover the bet. While a run goes the session refuses the player's
    own start (`busy`).
  - **The run.** The bet is fixed for the run (the stepper is disabled); each
    start copies its `AmountRequest` from the latest Snapshot's own `Amount` of
    that option (W-22, W-31). The run waits on the round its start's own answer
    names, never on a read that lands while the start is in flight (the previous
    round's result, say), and arms one timer per result: the next start is sent
    only after that round's result (`won` or `lost`) was read and
    `minIntervalMs` passed on the session's clock, and then, for a game that
    declared `reveal`, only once the game's reveal of that round's result ended
    (its `revealed`, or its 10 s deadline; W-38, W-101), waiting for that reveal
    to begin when the read that sends the game the result lands after the
    interval (a book round's result from its start's answer, W-86; at most the
    deadline from the wait). A stop while it waits on the reveal sends nothing
    when the reveal ends. A start whose use case failed with no answer stops the
    run and is shown as the generic error (the shell's `refused` with
    `use-case-failed`). The run credits a round's result to its net at most once
    per start, and checks the limits at once after crediting it, not at the next
    timer.
  - **It stops**, before the next start, on any of: the player's stop (the round
    in flight finishes); the count reached; the balance below the bet (a
    `bigint` comparison, W-34); the policy no longer allowing the run (`policy`:
    a later Snapshot removed it, no longer offers the run's count, asks a longer
    interval, or requires a loss limit the run lacks; the round in flight
    finishes, and restoring the policy resumes nothing; it is the latest
    accepted Snapshot's policy, so an earlier round's read that lands after a
    newer Snapshot, W-86, decides nothing); the bet no longer offered by the
    latest Snapshot (not one of its `suggestedBets` or `defaultBet`, or outside
    `minBet` and `maxBet`); any typed or generic error (W-42), a void or a
    refusal of a start included; a connection problem (W-43); a Snapshot
    rejected (W-28); a round that ends other than `won` or `lost`, or goes back
    to `idle`; a changed round (W-52), its own stop rule, usually seen on the
    `won` or `lost` read itself; "game not compatible" (W-38); a `playback` copy
    that fails closed (W-55), since the player could no longer see the rounds
    being played; a changed session (W-53); the session's end or a token that
    cannot be refreshed (W-7); the signer lock lost (W-14); the page hidden (a
    run never continues unattended); the player's loss limit (the next start
    could take the net loss past it) or win limit (the net profit reached it).
    After a result from the start's answer (W-86) the next start goes after the
    interval without the Snapshot read: the answer's payout counts for the run's
    net (one in another currency stops the run, `error`; it is unsigned and
    counted once, so if the Snapshot later contradicts it, W-87's agreement
    check fails the round and stops the run, but the limits may already have
    been judged on it), and its balance check (`covers`) reads the
    `rounds:start` Snapshot's balance, which the backend does not promise is net
    of the stake (the backend refuses a start the balance cannot pay, a stop
    rule above); the run sees the shell's own read as it sees the session's
    reads, so a round voided to `idle` during it stops the run (`round-ended`),
    and a result that comes after a late commitment arms the next start at once.
  - **On screen.** The segment at the start control's right end opens a popover
    : the title "Autoplay" at heading size; the two limit fields side by side,
    each a native text field at the control height with its label above ("Stop
    if down by", "Stop if up by"), `inputmode="decimal"`, the bet's currency as
    a muted suffix inside it (left out when no bet is chosen) that also
    describes the field, the placeholder "No limit" on an optional field with a
    visually hidden description saying the same ("Leave it empty for no limit.";
    a placeholder is no description), and a description by one muted hint ("The
    limits count this run's wins less its bets."; where the policy requires a
    loss limit, "The limits count this run's wins less its bets. A loss limit is
    required." instead, `aria-required` on the field, and no placeholder on it);
    then a group labelled "Rounds" with the policy's counts in one row of equal
    columns (wrapping only when more counts are listed than fit); then the stop
    note, muted, under a hairline; 16 px between the groups, 8 px within, and
    the popover fits a 360 px screen. A count begins the run. A field that
    cannot be read, a missing required loss limit, or the shell's refusal of a
    loss limit below the bet keeps the popover open, marks the field
    `aria-invalid`, moves the focus to it, and says why in a status note ("Stop
    if down by: …"); the texts are W-48's. During a run the segment shows the
    count left and a stop square, and stops the run, named "Stop autoplay,
    Autoplay · n left"; the start control is busy, and no note repeats the
    count. After a run the player's limit stopped, the note line reads "Autoplay
    stopped: loss limit reached" (or "win limit") until the next start. The
    start and the stop of a run are announced politely, the stop with the limit
    that stopped it, and a single round of it is not (W-46). The run's answers
    move no focus: the session marks each as the run's (`onChange`'s source
    `autoplay`), also the one that stops the run, so W-55's focus exception
    after a book result and W-46's player rules do not fire on them.
  - **Operator links.** The whole run counts as a call in flight for W-49f: no
    lobby and no deposit until it stops.
  - **The round receipt.** Under autoplay the player's start of the run is the
    act for every round of it, so each round's receipt (its id, copy control,
    and link) replaces the last one's without a new act (W-40).
  - **Nothing is stored.** The run, its count, its net, and the limits live in
    memory and are gone on reload; a reload never resumes a run. Nothing is
    logged or sent but the starts.

  With overlapping book rounds (W-100), a run begins only with no round in
  flight, and stays serial.

## Free bets

- **W-74.** The free-bet picker: the Wrapper reads the player's usable free-bet
  grants and offers them in the bar, and a round started with one is a free bet
  whose result W-31 words from its credit.
  - **The read** (`PlaySession.grants()`,
    [The `shell` package](../client-kit/the-shell-package.md)). The shell reads
    `GET /play/v1/grants` (`listGrants`) a page at a time and validates each
    page strictly (the list is advice, not a reservation, and a grant used
    meanwhile by another tab fails the start, below). It asks for `pageSize`
    100, the document's maximum, and after a page that carries a `nextPageToken`
    asks for the next with that token as `pageToken`, until a page carries none.
    The token is the document's opaque value: the shell never reads, builds, or
    logs it, and the request layer URL-encodes it. The read is bounded: at most
    10 pages, so at most 1000 grants; a 10th page that still has a
    `nextPageToken` ends the read, and the shell offers the grants it has, the
    soonest to expire, with no notice. A page whose `nextPageToken` repeats the
    token just sent, or that adds no grant not already read, is a loop, not a
    page, and ends the read the same way. The page count is the read's only
    bound: there is no overall deadline, and the transport may repeat each page
    as it does any idempotent read. The picker can hold up to 1000 options, in
    the server's soonest-expiring order, not capped or relabelled further; that
    is a known limit, and no test measures its render time. A page is validated
    as follows: the document's `GrantList` and `PlayGrant` fields, exactly (a
    missing, extra, or ill-typed field, a `grantId` that is not a lowercase
    UUIDv7, a `stake.value` that is not base units, a `usesRemaining` or
    `usesTotal` below 1, or an `expiresAt` that is not an RFC 3339 time with a
    zone, refuses the whole answer). The answer is the pages' grants in the
    order read (the server's: soonest `expiresAt` first, then by `grantId`; a
    grant whose id was already read is kept once, at its first place, since the
    document promises no repeat only for a grant that does not change
    meanwhile), each with its `grantId`, its `stake` as `value`, `decimals`,
    `unit`, and `formatted` (the display-only `normalized` is dropped: money is
    a string, never a number, W-34), `usesRemaining`, `usesTotal`, and
    `expiresAt`. A read whose first page fails (no response, a typed error, an
    answer that is not valid, a session that ended or changed) answers no
    grants: nothing is thrown, shown, or logged beyond the shell's redacting
    logger, and balance-paid play is unaffected. A failure of a later page while
    the session stands (no response, a typed error, an answer that is not valid)
    ends the read and answers the pages already read; a session that ends during
    the read answers no grants, whichever page it was on. A failed later page
    never discards the pages read and never breaks the screen: the grants listed
    are usable ones, and the start is the authority; the next read (below)
    begins again from the first page. A demo session has none (the server's
    answer is empty).
  - **When.** Once when the session is wired, once after each round ends (its
    own end ended it; a round the page saw open), and once after a free-bet
    start was refused (below). Never polled and never on a timer: a grant that
    expires or is used meanwhile is found by the start's refusal.
  - **The control.** The **free-bet switch** is in the bet slot, beside the
    stepper, and only while the latest read holds at least one grant, at the
    next bet only (W-31); with no grant, or after a failed read, nothing shows
    and nothing moves. It is one control of the bar's height and 44 CSS pixels
    (W-57): a switch (`role="switch"`, `aria-checked`) labelled "Free bet" and,
    while on, "Free bet · n left" with `n` the chosen grant's `usesRemaining`.
    It is off at first and after a page load; it is disabled while a start is in
    flight or a run of autoplay goes, as the stepper is. **On**, the bet is
    fixed to the chosen grant's stake: the stepper gives way to the stake's
    `formatted`, shown as W-34 does (the figure, then the currency code), under
    the "Bet" label (the stepper's options are the balance's, W-31), the start
    control starts the round with `start(stake, grantId)` (the stake is copied
    from the grant's own `value`, `unit`, and `decimals`, W-22, never typed or
    computed), and no balance check applies to it. **Choosing a grant**: with
    two or more usable grants the first listed is chosen, and a small select
    (labelled "Free bet to use"; each option its stake's `formatted` and "n
    left") follows the switch; with one there is no select. A chosen grant stays
    chosen across a read that still lists it, and so does the switch: after a
    round the grant is still listed (it has uses left), the switch is still on,
    and the next "Place bet" is again a free bet with no fresh choice; the
    player turns it off to pay from the balance. When the chosen grant is gone
    the first listed is chosen and the switch goes off (when none is left the
    control goes).
  - **Autoplay stays balance-paid** (W-61). Turning the switch on turns the
    autoplay segment off: it stays in its place, so the start control keeps its
    width, but it is `aria-disabled` and opens nothing, and it keeps its place
    in the tab order with its reason as its description, "Autoplay is paid from
    the balance, so it is off while a free bet is on." (a visually hidden text,
    read with the control), so a keyboard or screen-reader player learns why;
    the run is never offered a grant.
  - **A refused free-bet start.** A free-bet start answered
    `FAILED_PRECONDITION` (the grant cannot be used: another tab used it, it
    expired, or it ran out; or the game cannot be played free) shows, in the
    alert line as a typed error does (W-41, W-42), "This free bet can no longer
    be used." in place of the generic line, keeps the request id, and is not
    repeated; the grants are read again (the read above) and the switch goes off
    if the grant is gone. Any other answer is W-42's.
  - **Accessibility** (W-45 to W-48). The switch and the select are native
    controls reached in the bar's visual order (the stepper, then the switch,
    then the select), operable by keyboard, with a visible focus ring and an
    accessible name; the switch's state is announced as a switch's is, and
    turning it on or off is announced politely, "Free bet on" and "Free bet off"
    (W-46); the focus stays on the control the player used when the bar updates.
  - **Nothing is stored.** The grants and the switch live in memory only and are
    gone on reload. A `grantId` is not a secret, but it is never logged, never
    put in a URL, and never kept past the page.

## The focus

W-46 states the focus rules for the single screen (the inert-frame rule, a
pick's error staying in the frame, the removed-control rule, the focus into the
game when the round the player started becomes ready, and the tab order). They
are in [Accessibility](../wrapper.md#accessibility).

## Tests

Rows T-25 to T-28 and, for RFC-005's bar, T-29 to T-35, and, for the free-bet
picker (W-74), T-53 to T-55 of the [test plan](../wrapper.md#test-plan), the
menu item and the dialog of T-46 and T-50, and the single-screen parts of T-6,
T-9a, T-10 to T-12, T-14, T-14a, T-15, T-16, T-18, T-23, and T-24. The tests
that assert the frame are `e2e/tests/game-mount.spec.ts`,
`e2e/tests/focus-from-frame.spec.ts`, `apps/wrapper/src/book-round.test.ts`, and
the visibility checks of the round specs; the readiness signal of
`e2e/tests/harness/round-play.ts` and
`e2e/tests/preview-support/preview-rounds.ts` is the frame without `inert` and
the status "Your round is in play".
