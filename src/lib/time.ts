/**
 * Small time formatting helpers used throughout the UI.
 * Centralized so we don't pull date-fns into client bundles where not needed.
 */

export function relativeTime(ms: number | null | undefined, now = Date.now()): string {
  if (ms == null) return "—";
  const diff = now - ms;
  const abs = Math.abs(diff);
  const future = diff < 0;
  if (abs < 60_000) return future ? "in a moment" : "just now";
  const MIN = 60_000;
  const HR = 60 * MIN;
  const DAY = 24 * HR;
  // [unit size, suffix, use this unit while abs < limit]
  const units: [number, string, number][] = [
    [MIN, "m", HR],
    [HR, "h", DAY],
    [DAY, "d", 7 * DAY],
    [7 * DAY, "w", 30 * DAY],
    [30 * DAY, "mo", 365 * DAY],
    [365 * DAY, "y", Infinity],
  ];
  for (const [size, suffix, limit] of units) {
    if (abs < limit) {
      const v = Math.floor(abs / size);
      return future ? `in ${v}${suffix}` : `${v}${suffix} ago`;
    }
  }
  return "—";
}

export function formatDate(ms: number | null | undefined): string {
  if (ms == null) return "—";
  const d = new Date(ms);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms == null || ms < 0) return "—";
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ${sec % 60}s`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ${min % 60}m`;
  const d = Math.floor(hr / 24);
  return `${d}d ${hr % 24}h`;
}
