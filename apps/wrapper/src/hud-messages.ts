// The texts of a game granted the HUD (W-104 to W-112, RFC-013): the armed-stake
// chip, the menu's balance and free-bet control, the confirm of a raised stake,
// the autoplay dialog a game's request opens, and the cover of an SDK the
// version gate blocked; and the autoplay strategy of config rounds and "Stop on
// any win" (W-61, RFC-010 D), shared by that dialog and the bar. Per language,
// like messages.ts, whose catalogue they join. An amount beside them is its
// `formatted`, always as text.

export type HudMessageKey =
  | "hud.stake"
  | "hud.freeBetStake"
  | "hud.balance"
  | "hud.placeFreeBet"
  | "hud.confirmHeading"
  | "hud.confirmDetail"
  | "hud.confirm"
  | "hud.cancel"
  | "hud.autoplayIntro"
  | "hud.autoplayStake"
  | "hud.autoplayStart"
  | "autoplay.stopOnWin"
  | "autoplay.eachStep"
  | "autoplay.random"
  | "autoplay.option"
  | "autoplay.cashOut"
  | "autoplay.cashOutAfter"
  | "autoplay.cashOutNever"
  | "state.gameUpdate"
  | "state.gameUpdateDetail"
  | "state.gameUpdateCashOut"
  | "state.gameUpdateOpen"
  | "hud.lastBet"
  | "hud.keepHeading"
  | "hud.keepDetail"
  | "hud.keepStop"
  | "hud.keepGo"
  | "hud.covered";

export const EN_HUD: Readonly<Record<HudMessageKey, string>> = {
  "hud.stake": "Stake",
  "hud.freeBetStake": "Free bet",
  "hud.balance": "Balance",
  "hud.placeFreeBet": "Place free bet",
  "hud.confirmHeading": "Bet",
  "hud.confirmDetail": "This is more than your last bet.",
  "hud.lastBet": "Your last bet:",
  // S3: after many starts with no press of the player on this page.
  "hud.keepHeading": "Keep playing at",
  "hud.keepDetail": "The game has placed bets since your last press here.",
  "hud.keepStop": "Stop",
  "hud.keepGo": "Keep playing",
  // S9: a press refused because the page covers, fades or moves the button.
  "hud.covered":
    "This button is covered by the page. Make sure nothing covers the game, then try again.",
  "hud.confirm": "Confirm",
  "hud.cancel": "Cancel",
  "hud.autoplayIntro": "The game suggests this run. Check it before you start.",
  "hud.autoplayStake": "Bet per round",
  "hud.autoplayStart": "Start autoplay",
  "autoplay.stopOnWin": "Stop on any win",
  "autoplay.eachStep": "Each step",
  "autoplay.random": "Random",
  // `{n}` counts from 1: the option at index n - 1.
  "autoplay.option": "Always option {n}",
  "autoplay.cashOut": "Cash out",
  "autoplay.cashOutAfter": "After step {n}",
  "autoplay.cashOutNever": "Never",
  "state.gameUpdate": "This game needs an update.",
  "state.gameUpdateDetail":
    "Its provider has to update it before it can be played here.",
  "state.gameUpdateCashOut":
    "Your round is still open. Cash out from the menu.",
  "state.gameUpdateOpen":
    "Your round is still open. It ends by its rules, and its result reaches your balance.",
};
