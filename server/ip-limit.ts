import { createHash } from "node:crypto"
import { USAGE_DAY, USAGE_MINUTE, USAGE_WINDOW_MS, usageMessage, type UsageCap } from "../shared/usage.ts"

const DAY_TTL_SECONDS = 24 * 60 * 60

const SCRIPT = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local day = ARGV[2]
local max_day = tonumber(ARGV[3])
local max_minute = tonumber(ARGV[4])
local window = tonumber(ARGV[5])
local mode = ARGV[6]
local raw = redis.call("GET", key)
local times = {}
if raw then
  local stored_day, rest = string.match(raw, "^(%d%d%d%d%-%d%d%-%d%d)|(.*)$")
  if stored_day == day and rest then
    for piece in string.gmatch(rest, "%d+") do
      times[#times + 1] = tonumber(piece)
    end
  end
end
if mode == "check" then
  if #times >= max_day then
    return "day"
  end
  local recent = 0
  for _, stamp in ipairs(times) do
    if now - stamp < window then
      recent = recent + 1
    end
  end
  if recent >= max_minute then
    return "minute"
  end
  return "ok"
end
times[#times + 1] = now
local parts = { day }
for _, stamp in ipairs(times) do
  parts[#parts + 1] = string.format("%.0f", stamp)
end
redis.call("SET", key, table.concat(parts, "|"), "EX", ${DAY_TTL_SECONDS})
return "ok"
`

export type LimitEnv = {
  UPSTASH_REDIS_REST_URL?: string
  UPSTASH_REDIS_REST_TOKEN?: string
  IP_HASH_SALT?: string
  CLIENT_IP?: string
  VERCEL?: string
  VERCEL_ENV?: string
  GEMINI_API_KEY?: string
}

export type LimitDecision = { ok: true } | { ok: false; status: number; error: string }

export function hashIp(ip: string, salt: string): string {
  return createHash("sha256").update(salt).update("\0").update(ip).digest("hex")
}

export function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10)
}

export function clientIp(
  headers: { get?(name: string): string | null } | Record<string, string | string[] | undefined>,
  remote?: string | null,
): string {
  const read = (name: string) => {
    if (typeof (headers as { get?: (name: string) => string | null }).get === "function") {
      return (headers as { get: (name: string) => string | null }).get(name) ?? ""
    }
    const value = (headers as Record<string, string | string[] | undefined>)[name]
    return Array.isArray(value) ? (value[0] ?? "") : (value ?? "")
  }
  const first = (value: string) => value.split(",")[0]?.trim() ?? ""
  return first(read("x-vercel-forwarded-for")) || first(read("x-real-ip")) || first(read("x-forwarded-for")) || remote?.trim() || "local"
}

function configured(env: LimitEnv): boolean {
  return Boolean(env.UPSTASH_REDIS_REST_URL?.trim() && env.UPSTASH_REDIS_REST_TOKEN?.trim() && env.IP_HASH_SALT?.trim())
}

async function runLimit(env: LimitEnv, mode: "check" | "commit", now: number, fetchImpl: typeof fetch): Promise<LimitDecision> {
  if (!configured(env)) {
    if (mode === "check" && (env.VERCEL || env.VERCEL_ENV)) {
      console.error("Request limit storage is not configured")
      return { ok: false, status: 503, error: "The model is getting too many requests. Try again later." }
    }
    return { ok: true }
  }
  const ip = env.CLIENT_IP?.trim() || "local"
  const key = `rl:${hashIp(ip, env.IP_HASH_SALT!.trim())}`
  const url = env.UPSTASH_REDIS_REST_URL!.trim().replace(/\/$/, "")
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN!.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        "EVAL",
        SCRIPT,
        1,
        key,
        String(now),
        utcDay(now),
        String(USAGE_DAY),
        String(USAGE_MINUTE),
        String(USAGE_WINDOW_MS),
        mode,
      ]),
    })
    const data = (await response.json().catch(() => ({}))) as { result?: unknown; error?: string }
    if (!response.ok || data.error) {
      console.error("Request limit storage failed")
      return { ok: false, status: 503, error: "The model is getting too many requests. Try again later." }
    }
    if (data.result === "ok") return { ok: true }
    if (data.result === "day" || data.result === "minute") {
      const cap = data.result as UsageCap
      return { ok: false, status: 429, error: usageMessage(cap) }
    }
    console.error("Request limit storage returned an unknown result")
    return { ok: false, status: 503, error: "The model is getting too many requests. Try again later." }
  } catch {
    console.error("Request limit storage failed")
    return { ok: false, status: 503, error: "The model is getting too many requests. Try again later." }
  }
}

export function reserveRequest(env: LimitEnv, now = Date.now(), fetchImpl: typeof fetch = fetch): Promise<LimitDecision> {
  return runLimit(env, "check", now, fetchImpl)
}

export async function recordSuccess(env: LimitEnv, now = Date.now(), fetchImpl: typeof fetch = fetch): Promise<void> {
  const decision = await runLimit(env, "commit", now, fetchImpl)
  if (!decision.ok) console.error("Request count was not saved")
}

const COOL_MIN_SECONDS = 60
const COOL_MAX_SECONDS = 15 * 60
const coolingUntil = new Map<string, number>()

export function clearModelCooldown() {
  coolingUntil.clear()
}

export function cooldownSeconds(retryAfter: number | undefined, detail: string): number {
  const daily = /per day|daily quota|quota exceeded/i.test(detail)
  const header = Number.isFinite(retryAfter) && (retryAfter ?? 0) > 0 ? Math.ceil(retryAfter ?? 0) : 0
  const seconds = header || (daily ? COOL_MAX_SECONDS : COOL_MIN_SECONDS)
  return Math.min(COOL_MAX_SECONDS, Math.max(COOL_MIN_SECONDS, seconds))
}

function coolKey(model: string): string {
  return `cool:${model}`
}

async function redisResult(env: LimitEnv, command: unknown[], fetchImpl: typeof fetch): Promise<unknown> {
  if (!configured(env)) return null
  const url = env.UPSTASH_REDIS_REST_URL!.trim().replace(/\/$/, "")
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN!.trim()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
  })
  const data = (await response.json().catch(() => ({}))) as { result?: unknown; error?: string }
  if (!response.ok || data.error) return null
  return data.result ?? null
}

export async function modelCoolingDown(env: LimitEnv, model: string, now = Date.now(), fetchImpl: typeof fetch = fetch): Promise<boolean> {
  const until = coolingUntil.get(model) ?? 0
  if (until > now) return true
  if (until) coolingUntil.delete(model)
  try {
    const parked = await redisResult(env, ["GET", coolKey(model)], fetchImpl)
    if (parked !== "1") return false
    coolingUntil.set(model, now + COOL_MIN_SECONDS * 1000)
    return true
  } catch {
    return false
  }
}

export async function sidelineModel(env: LimitEnv, model: string, seconds: number, now = Date.now(), fetchImpl: typeof fetch = fetch): Promise<void> {
  const ttl = Math.min(COOL_MAX_SECONDS, Math.max(COOL_MIN_SECONDS, Math.ceil(seconds)))
  coolingUntil.set(model, now + ttl * 1000)
  try {
    await redisResult(env, ["SET", coolKey(model), "1", "EX", ttl], fetchImpl)
  } catch {
    console.error("Model cooldown was not saved")
  }
}
