import { shownError } from "../../shared/errors.ts"
import { recordUsage, usageCap, usageMessage, type UsageCap } from "./usage.ts"

export class ApiError extends Error {
  detail?: string
  constructor(message: string, detail?: string) {
    super(message)
    this.detail = detail
  }
}

export class LimitError extends ApiError {
  cap: UsageCap
  constructor(cap: UsageCap) {
    super(usageMessage(cap))
    this.cap = cap
  }
}

export async function generate(body: unknown): Promise<Record<string, unknown>> {
  const cap = usageCap()
  if (cap) throw new LimitError(cap)
  recordUsage()
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  const data = (await response.json().catch(() => ({}))) as { error?: string; detail?: string }
  if (!response.ok) throw new ApiError(shownError(data.error))
  return data as Record<string, unknown>
}
