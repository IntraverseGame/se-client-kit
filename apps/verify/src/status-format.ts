// Numbers, times, and durations of the verifier status page (V-44).

const UNITS = [
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
  ["second", 1],
] as const;

export const formatCount = (count: number): string =>
  count.toLocaleString("en");

export const formatTime = (date: Date): string =>
  date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "long" });

/** At most two units, so a wait of 90 minutes never reads as one hour. */
export const formatDuration = (seconds: number): string => {
  const parts: string[] = [];
  let rest = Math.floor(seconds);
  for (const [unit, size] of UNITS) {
    const amount = Math.floor(rest / size);
    rest %= size;
    if (amount > 0) {
      parts.push(
        amount.toLocaleString("en", {
          style: "unit",
          unit,
          unitDisplay: "long",
        }),
      );
    }
  }
  return parts.slice(0, 2).join(" ") || "0 seconds";
};
