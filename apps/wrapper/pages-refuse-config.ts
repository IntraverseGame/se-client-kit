// `refuseOldRuleStarts` in the Pages sites' configuration (W-97): the Wrapper's
// field only, from the optional `PAGES_REFUSE_OLD_RULE_STARTS` (`true`, or
// unset). Only `true` writes `refuseOldRuleStarts: true`; anything else fails
// the job, so a typo never reads as off.

/** The input, by the name of the environment's variable. */
export type RefuseInputs = {
  readonly PAGES_REFUSE_OLD_RULE_STARTS?: string | undefined;
};

/** The input's issues, and the field the Wrapper's document gets, if any. */
export const readRefuse = (
  value: string | undefined,
): {
  readonly issues: string[];
  readonly fields: Readonly<Record<string, unknown>>;
} => ({
  issues:
    value === undefined || value === "" || value === "true"
      ? []
      : ["PAGES_REFUSE_OLD_RULE_STARTS: neither unset nor true"],
  fields: value === "true" ? { refuseOldRuleStarts: true } : {},
});
