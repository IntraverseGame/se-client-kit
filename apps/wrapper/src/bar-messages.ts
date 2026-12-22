// The texts of the control bar, version 2 (RFC-005, W-48): the stepper, the
// start control and autoplay, the round receipt and its popover, the menu and
// the session summary, and the turbo button. Per language, like messages.ts,
// whose catalogue they join. The chip's words claim only what the shell
// checked (W-59): never "Verified" or "Provably fair".

export type BarMessageKey =
  | "bar.label"
  | "demo.badge"
  | "bet.lower"
  | "bet.raise"
  | "bet.min"
  | "bet.max"
  | "bet.minLabel"
  | "bet.maxLabel"
  | "start.shortcut"
  | "start.pickPrompt"
  | "autoplay.open"
  | "multi.rounds"
  | "multi.balls"
  | "multi.spins"
  | "multi.drops"
  | "multi.cards"
  | "multi.bets"
  | "multi.times"
  | "autoplay.mode"
  | "autoplay.manual"
  | "autoplay.auto"
  | "autoplay.start"
  | "autoplay.heading"
  | "autoplay.count"
  | "autoplay.hint"
  | "autoplay.stop"
  | "autoplay.status"
  | "autoplay.started"
  | "autoplay.stopped"
  | "autoplay.freeBet"
  | "autoplay.lossLabel"
  | "autoplay.winLabel"
  | "autoplay.noLimit"
  | "autoplay.emptyNoLimit"
  | "autoplay.rounds"
  | "autoplay.limitsHint"
  | "autoplay.limitsHintRequired"
  | "autoplay.limitInvalid"
  | "autoplay.limitPrecision"
  | "autoplay.limitWhole"
  | "autoplay.lossRequired"
  | "autoplay.lossBelowBet"
  | "autoplay.stoppedLoss"
  | "autoplay.stoppedWin"
  | "freeBet.label"
  | "freeBet.status"
  | "freeBet.left"
  | "freeBet.choose"
  | "freeBet.on"
  | "freeBet.off"
  | "freeBet.unusable"
  | "menu.open"
  | "menu.session"
  | "menu.time"
  | "menu.minutes"
  | "menu.underMinute"
  | "menu.rounds"
  | "chip.how"
  | "chip.checking"
  | "chip.checked"
  | "chip.notVerified"
  | "chip.openLabel"
  | "receipt.fairness"
  | "receipt.checking"
  | "receipt.checked"
  | "receipt.round"
  | "receipt.openEnded"
  | "pop.how"
  | "pop.howSeeded"
  | "pop.howKey"
  | "pop.checking"
  | "pop.checked"
  | "pop.passed"
  | "pop.pending"
  | "pop.failed"
  | "pop.failedBy"
  | "fail.unknown"
  | "seed.label"
  | "seed.hint"
  | "seed.on"
  | "seed.off"
  | "seed.unsaved"
  | "seed.invalid"
  | "seed.set"
  | "seed.clear"
  | "sound.label"
  | "turbo.label"
  | "turbo.normal"
  | "turbo.fast"
  | "turbo.hint";

export type BarMessages = Readonly<Record<BarMessageKey, string>>;

export const EN_BAR: BarMessages = {
  "bar.label": "Game controls",
  "demo.badge": "Demo Play",
  "bet.lower": "Lower bet",
  "bet.raise": "Raise bet",
  "bet.min": "Min",
  "bet.max": "Max",
  "bet.minLabel": "Min: the lowest bet",
  "bet.maxLabel": "Max: the highest bet you can place",
  "start.shortcut": "Shortcut: Space, while the bar has the focus",
  "start.pickPrompt": "Make your pick",
  "autoplay.open": "Autoplay",
  "multi.rounds": "Rounds",
  "multi.balls": "Balls",
  "multi.spins": "Spins",
  "multi.drops": "Drops",
  "multi.cards": "Cards",
  "multi.bets": "Bets",
  "multi.times": "{n} × {bet}",
  "autoplay.mode": "Bet mode",
  "autoplay.manual": "Manual",
  "autoplay.auto": "Auto",
  "autoplay.start": "Start autoplay",
  "autoplay.heading": "Autoplay",
  "autoplay.count": "rounds",
  "autoplay.hint":
    "Stops on any error, a connection problem, a round that changed, when the balance can't cover the bet, or when you leave this page.",
  "autoplay.stop": "Stop autoplay",
  "autoplay.status": "Autoplay · {n} left",
  "autoplay.started": "Autoplay started",
  "autoplay.stopped": "Autoplay stopped",
  "autoplay.freeBet":
    "Autoplay is paid from the balance, so it is off while a free bet is on.",
  // The run limits (W-61): `{n}` is the decimals of the bet's currency.
  "autoplay.lossLabel": "Stop if down by",
  "autoplay.winLabel": "Stop if up by",
  "autoplay.noLimit": "No limit",
  "autoplay.emptyNoLimit": "Leave it empty for no limit.",
  "autoplay.rounds": "Rounds",
  "autoplay.limitsHint": "The limits count this run's wins less its bets.",
  "autoplay.limitsHintRequired":
    "The limits count this run's wins less its bets. A loss limit is required.",
  "autoplay.limitInvalid": "Enter an amount above zero, such as 10 or 2.50.",
  "autoplay.limitPrecision": "Use at most {n} decimal places.",
  "autoplay.limitWhole": "Enter a whole amount, with no decimal places.",
  "autoplay.lossRequired": "Set a loss limit to start autoplay.",
  "autoplay.lossBelowBet": "The loss limit is below the bet.",
  "autoplay.stoppedLoss": "Autoplay stopped: loss limit reached",
  "autoplay.stoppedWin": "Autoplay stopped: win limit reached",
  "freeBet.label": "Free bet",
  "freeBet.status": "Free bet · {n} left",
  "freeBet.left": "{n} left",
  "freeBet.choose": "Free bet to use",
  "freeBet.on": "Free bet on",
  "freeBet.off": "Free bet off",
  "freeBet.unusable": "This free bet can no longer be used.",
  "menu.open": "Menu",
  "menu.session": "This session",
  "menu.time": "Time",
  "menu.minutes": "{n} min",
  "menu.underMinute": "under 1 min",
  "menu.rounds": "Rounds",
  "chip.how": "How it's checked",
  "chip.checking": "Checking",
  "chip.checked": "Checked before play",
  "chip.notVerified": "Not verified",
  "chip.openLabel": "show what was checked",
  "receipt.fairness": "Fairness",
  "receipt.checking": "Checking…",
  "receipt.checked": "Checked",
  "receipt.round": "round",
  "receipt.openEnded": "show the checks, copy the round ID, or verify",
  "pop.how": "How it's checked",
  "pop.howSeeded":
    "Each round is checked in your browser: the engine commits before your bet, your bet carries your seed's hash, your signed start carries the seed, and the revealed secret must match the commitment.",
  "pop.howKey":
    "Your moves are signed with a key made in this tab. It never leaves it.",
  "pop.checking": "Checking this round",
  "pop.checked": "Checked in your browser before play",
  "pop.passed": "passed",
  "pop.pending": "being checked",
  "pop.failed": "This round failed verification",
  "pop.failedBy": "What refused it",
  "fail.unknown": "A check failed.",
  // The menu's "My seed" (W-83).
  "seed.label": "My seed",
  "seed.hint":
    "Add up to 64 bytes of text. For your next bet only, this browser mixes your text with a random part.",
  "seed.on": "Your text is set for the next bet.",
  "seed.off": "No text set. A random seed will be used.",
  "seed.unsaved": "Changes not saved.",
  "seed.invalid":
    "Enter 1 to 64 bytes of text. Some characters use more than one byte.",
  "seed.set": "Set seed",
  "seed.clear": "Clear seed",
  "sound.label": "Sound",
  // The bar's Turbo switch, for a game that declared `turbo` (RFC-010).
  "turbo.label": "Turbo",
  "turbo.normal": "Normal",
  "turbo.fast": "Turbo",
  "turbo.hint":
    "Asks the game to play its animations faster. Your bets, their checks, and autoplay's pace do not change.",
};

/** A text with its `{n}` replaced by `n`, as text. */
export const withCount = (text: string, n: number): string =>
  text.replace("{n}", String(n));
