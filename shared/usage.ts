// Caps for one network address. The server, the privacy page, and the terms all read these.
export const USAGE_DAY = 20
export const USAGE_MINUTE = 3
export const USAGE_WINDOW_MS = 60_000

export type UsageCap = "day" | "minute"

export function capFor(times: number[], now: number): UsageCap | null {
  if (times.length >= USAGE_DAY) return "day"
  const recent = times.filter((time) => now - time < USAGE_WINDOW_MS).length
  if (recent >= USAGE_MINUTE) return "minute"
  return null
}

export function usageMessage(cap: UsageCap): string {
  if (cap === "day") return "You've hit your limit of the day, please come back tomorrow."
  return "You've hit your limit, try again later."
}
