const WINDOW_MS = 60_000
const MAX_HITS = 8
const MAX_BODY = 48_000

const hits = new Map<string, number[]>()
const busy = new Set<string>()

export type Block = { status: number; error: string; retryAfter?: number }

export function clientKey(header: string | null | undefined, remote?: string | null): string {
  const fromHeader = header?.split(",")[0]?.trim()
  return (fromHeader || remote || "local").slice(0, 80)
}

export function checkRequest(ip: string, length: number, now = Date.now()): Block | null {
  if (length > MAX_BODY) return { status: 413, error: "That request is too large." }
  if (busy.has(ip)) {
    return { status: 429, error: "A lesson is already being written. Wait for it to finish.", retryAfter: 15 }
  }
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < WINDOW_MS)
  if (recent.length >= MAX_HITS) {
    const retryAfter = Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000))
    hits.set(ip, recent)
    return { status: 429, error: "Too many lessons in a short time. Wait a minute and try again.", retryAfter }
  }
  if (hits.size > 2000) hits.clear()
  return null
}

export function startRequest(ip: string, now = Date.now()) {
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  busy.add(ip)
}

export function finishRequest(ip: string) {
  busy.delete(ip)
}

export function resetLimits() {
  hits.clear()
  busy.clear()
}

export { MAX_BODY }
