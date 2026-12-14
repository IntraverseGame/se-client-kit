// A start's `ROUND_ACTIVE` while the page's own overlapping book rounds take
// every place of the depth (W-100, RFC-011 section E): the alert words it as
// the page's own rounds, not another tab's. The mark is the problem object
// itself, held weakly; nothing is stored.

const marked = new WeakSet<object>();

/** Marks `problem` as caused by the page's own rounds. */
export const markRoundsFull = (problem: object): void => {
  marked.add(problem);
};

/** Whether `problem` is a `ROUND_ACTIVE` the page's own rounds caused. */
export const isRoundsFull = (problem: object): boolean => marked.has(problem);
