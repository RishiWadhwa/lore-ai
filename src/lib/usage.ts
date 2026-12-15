import { capFor, usageMessage, type UsageCap } from "../../shared/usage.ts"

const KEY = "loreai.usage"

type Stored = { date: string; times: number[] }

function localDate(now: number) {
  const date = new Date(now)
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

function read(now: number): Stored {
  const date = localDate(now)
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { date, times: [] }
    const parsed = JSON.parse(raw) as Partial<Stored>
    if (parsed.date !== date || !Array.isArray(parsed.times)) return { date, times: [] }
    return { date, times: parsed.times.filter((time) => typeof time === "number") }
  } catch {
    return { date, times: [] }
  }
}

function write(usage: Stored) {
  localStorage.setItem(KEY, JSON.stringify(usage))
}

export function usageCap(now = Date.now()): UsageCap | null {
  return capFor(read(now).times, now)
}

export function recordUsage(now = Date.now()) {
  const usage = read(now)
  usage.times.push(now)
  write(usage)
}

export { usageMessage }
export type { UsageCap }
