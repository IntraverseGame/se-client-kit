// `Object.freeze` under a name the minifier can shorten: the HUD's modules
// freeze many small messages, and the Wrapper's output has a size budget.

/** `Object.freeze`. */
export const freeze: typeof Object.freeze = Object.freeze;
