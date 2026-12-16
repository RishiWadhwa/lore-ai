import { usageMessage } from "./usage.ts"

export const BUSY = "The model is getting too many requests. Try again later."
export const ALL_BUSY = "All models are receiving high loads. Try again later."
export const LESSON_RETRY = "The lesson didn't come together. Try again."
export const PLAN_RETRY = "The plan didn't come together. Try again."
export const REPLY_RETRY = "The reply didn't come through. Try again."

const ALLOWED = new Set([
  "Set up a profile first.",
  "Ask a question first.",
  "Pick at least one world in your profile.",
  "Name the course.",
  "There is no lesson to ask about.",
  "That file is not a Lore AI export.",
  LESSON_RETRY,
  PLAN_RETRY,
  REPLY_RETRY,
  BUSY,
  ALL_BUSY,
  "A lesson is already being written. Wait for it to finish.",
  "Too many lessons in a short time. Wait a minute and try again.",
  usageMessage("day"),
  usageMessage("minute"),
])

export function shownError(message: string | undefined): string {
  const text = (message ?? "").trim()
  if (ALLOWED.has(text)) return text
  return BUSY
}
