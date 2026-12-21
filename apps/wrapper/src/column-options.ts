// What the vertical controller adds to the bar's options and state (W-104):
// that the bar stands as the column, and the bar's place until the game's
// `hello`. Kept apart from view-options.ts and wrapper-state.ts, which hold the
// bar's own.

/** The controller variants' additions to the view's options. */
export type ColumnOptions = {
  /** The bar stands as the vertical controller (bar-parts.ts). */
  readonly vertical?: boolean;
};

/** The game's asks of the layout, kept in the Wrapper's state. */
export type GameAsked = {
  /** `inset`: the game draws under the bar (RFC-005, W-38). */
  readonly gameInset?: true;
  /** The bar's place: hidden until the `hello`, or at the side (W-104). */
  readonly controller?: "pending" | "vertical";
};
