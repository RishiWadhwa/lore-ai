export function clampCount(value: number, fallback = 3): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(10, Math.max(1, Math.round(value)))
}

export function parseQuizSpec(text: string): { analogy: number; plain: number } {
  let analogy = 3
  let plain = 3
  const each = text.match(/\b(\d+)\s*(?:q(?:uestions?)?\s*)?each\b/i)
  if (each) {
    const count = clampCount(Number(each[1]))
    analogy = count
    plain = count
  }
  const analogyMatch = text.match(/\b(\d+)\s*(?:analogy|analogous|story)\b/i)
  const plainMatch = text.match(/\b(\d+)\s*(?:plain|plaintext|transfer)\b/i)
  if (analogyMatch) analogy = clampCount(Number(analogyMatch[1]))
  if (plainMatch) plain = clampCount(Number(plainMatch[1]))
  return { analogy, plain }
}

const CLARIFY =
  /^(why|what|wait|huh|how come|i don't|i dont|that doesn't|doesnt|not what i|explain (that|the question|option|number)|which (one|option))/i

export function isClarification(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed.length > 280) return false
  if (/different analogy|another analogy|re-?explain|new (story|analogy|world)|break (it|this) down/i.test(trimmed)) {
    return false
  }
  if (/didn'?t|skipped|missing|where is|what about|you (forgot|left out)/i.test(trimmed)) return false
  return CLARIFY.test(trimmed)
}

export function wantsDifferentAnalogy(text: string): boolean {
  return /different analogy|another analogy|new analogy|different (story|example|world)|switch (the )?(analogy|story|world)|re-?explain/i.test(
    text,
  )
}

export function acronymsIn(text: string): string[] {
  const found = text.match(/\b[A-Z][A-Z0-9]{1,}\b/g) ?? []
  const skip = new Set(["OK", "TV", "ID"])
  return [...new Set(found)].filter((item) => !skip.has(item))
}

export function outlineBullets(outline: string): string[] {
  return outline
    .split("\n")
    .map((line) => line.replace(/^[\s*\-•]+/, "").trim())
    .filter((line) => line.length > 2 && line.length < 160)
}
