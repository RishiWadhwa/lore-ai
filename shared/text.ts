export function includesPhrase(haystack: string, phrase: string): boolean {
  const cleaned = phrase.trim()
  if (cleaned.length < 2) return false
  const escaped = cleaned.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, "i").test(haystack)
}

export function lessonCorpus(parts: string[]): string {
  return parts.join("\n")
}

const STOP = new Set(
  "which what where when that this with from into your their about have been being just than then them they lesson question answer would could should there their".split(
    " ",
  ),
)

export function contentWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z0-9'+-]{4,}/g) ?? []).filter((word) => !STOP.has(word))
}

export function grounded(prompt: string, corpus: string): boolean {
  const words = contentWords(prompt)
  if (words.length === 0) return corpus.toLowerCase().includes(prompt.toLowerCase().slice(0, 24))
  const hits = words.filter((word) => corpus.toLowerCase().includes(word))
  return hits.length >= Math.min(2, words.length)
}

export function id(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`
}
