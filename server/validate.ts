import type { Lesson, QuizQuestion } from "../shared/types.ts"
import { grounded, includesPhrase } from "../shared/text.ts"

const SCENE_STOP = new Set(
  "the a an and or of to in on at for with from by as is are was were be it its this that so while when into over after before then than".split(" "),
)

const COOKING_JARGON = ["bain-marie", "mise en place", "quenelle", "brunoise", "sous-vide", "sous vide"]
const EXAMPLE_LEAKS = ["glory hole", "glassblowing", "glass studio"]

export type LessonChecks = {
  analogyCount: number
  plainCount: number
  domainLabel: string
  whole: boolean
  forbidden: string[]
  atMostOne: string[]
  packEntities: string[]
  concepts: string[]
  acronyms: string[]
  cooking: boolean
  avoid?: string
}

export function validateLesson(lesson: Lesson, checks: LessonChecks): string[] {
  const errors: string[] = []
  if (!lesson || typeof lesson !== "object") return ["The lesson came back empty."]
  const corpus = [
    lesson.domain ?? "",
    lesson.scenario ?? "",
    lesson.plain ?? "",
    lesson.limits ?? "",
    ...(lesson.runs ?? []),
    ...(lesson.mapping ?? []).flatMap((row) => [row?.story ?? "", row?.concept ?? ""]),
  ].join("\n")

  if (!lesson.title || lesson.title.length < 3) errors.push("The lesson needs a title.")
  if (!lesson.scenario || lesson.scenario.length < 120) errors.push("The story is too short to teach the idea.")
  if (!lesson.plain || lesson.plain.length < 80) errors.push("The plain-terms answer is missing. Write one paragraph that names every required concept.")
  if (/^(sure|certainly|great question|absolutely|of course)\b/i.test(lesson.scenario.trim())) {
    errors.push("Start in the scene, with no greeting.")
  }
  if (!lesson.limits || lesson.limits.length < 40) errors.push("Say where the analogy breaks.")
  if (!Array.isArray(lesson.runs) || lesson.runs.length < 3) {
    errors.push("How it runs needs at least three beats, still inside the story.")
  }
  if (!Array.isArray(lesson.mapping) || lesson.mapping.length < 3) {
    errors.push("Map at least three story parts to the real idea.")
  }
  for (const row of lesson.mapping ?? []) {
    const story = row?.story?.trim() ?? ""
    const concept = row?.concept?.trim() ?? ""
    if (!story || !concept) continue
    if (sameWords(story, concept) || wordsBeyond(story, concept).length === 0) {
      errors.push(`"${concept}" is on both sides. The left side is a thing in the scene. The right side is the engineering term.`)
    } else if (!includesPhrase(lesson.scenario ?? "", story)) {
      errors.push(`"${story}" is not in the scene. The left side has to be something the reader can point at.`)
    }
  }
  for (const beat of lesson.runs ?? []) {
    if (!beat || beat.length < 40) errors.push("A beat is too short to stay inside the story.")
  }

  if (!checks.whole && checks.domainLabel && !includesPhrase(corpus, checks.domainLabel)) {
    errors.push(`Stay inside ${checks.domainLabel}.`)
  }
  if (checks.whole && (!lesson.domain || lesson.domain.length < 3)) {
    errors.push("Name the one subject this lesson uses.")
  }
  for (const name of checks.forbidden) {
    if (name && includesPhrase(corpus, name)) errors.push(`This lesson brought in ${name}. Keep a single world.`)
  }
  if (checks.avoid && includesPhrase(corpus, checks.avoid)) {
    errors.push(`Use a different analogy than ${checks.avoid}.`)
  }
  const hits = checks.atMostOne.filter((name) => includesPhrase(corpus, name))
  if (hits.length > 1) errors.push(`This lesson mixed ${hits[0]} and ${hits[1]}. Pick one.`)

  if (checks.packEntities.length > 0 && !checks.packEntities.some((entity) => includesPhrase(corpus, entity))) {
    errors.push("Use a landmark from the learner's pack.")
  }
  for (const concept of checks.concepts) {
    for (const phrase of conceptPhrases(concept)) {
      if (!mentions(corpus, phrase)) errors.push(`The lesson dropped ${phrase}.`)
    }
  }
  for (const acronym of checks.acronyms) {
    if (!includesPhrase(corpus, acronym)) errors.push(`The lesson never names ${acronym}.`)
  }
  if (checks.cooking) {
    for (const term of COOKING_JARGON) {
      if (includesPhrase(corpus, term)) errors.push(`"${term}" is professional kitchen language. Use a home cook's words.`)
    }
  }
  if (!/glass/i.test(`${checks.domainLabel} ${lesson.domain}`)) {
    for (const leak of EXAMPLE_LEAKS) {
      if (includesPhrase(corpus, leak)) errors.push("The example world leaked into the lesson.")
    }
  }

  errors.push(...checkQuestions("Analogy", lesson.analogyQuestions, checks.analogyCount, corpus))
  errors.push(...checkQuestions("Plain", lesson.plainQuestions, checks.plainCount, corpus))
  return errors
}

export function repairMapping(lesson: Lesson): void {
  if (!lesson?.scenario || !Array.isArray(lesson.mapping)) return
  const allConceptWords = new Set(lesson.mapping.flatMap((row) => words(row?.concept ?? "")))
  const used = new Set<string>()
  for (const row of lesson.mapping) {
    const story = row?.story?.trim() ?? ""
    const concept = row?.concept?.trim() ?? ""
    if (story && concept && mappingSideOk(lesson.scenario, story, concept)) used.add(story.toLowerCase())
  }
  for (const row of lesson.mapping) {
    const story = row?.story?.trim() ?? ""
    const concept = row?.concept?.trim() ?? ""
    if (!story || !concept || mappingSideOk(lesson.scenario, story, concept)) continue
    const phrase = phraseFor(lesson.scenario, concept, allConceptWords, used)
    if (!phrase) continue
    row.story = phrase
    used.add(phrase.toLowerCase())
  }
}

function mappingSideOk(scenario: string, story: string, concept: string): boolean {
  return !sameWords(story, concept) && wordsBeyond(story, concept).length > 0 && includesPhrase(scenario, story)
}

function phraseFor(scenario: string, concept: string, allConceptWords: Set<string>, used: Set<string>): string | null {
  const target = new Set(words(concept))
  const sentences = scenario.split(/(?<=[.!?])\s+/)
  const ordered = [...sentences.filter((sentence) => words(sentence).some((word) => target.has(word))), ...sentences]
  for (const sentence of ordered) {
    const tokens = sentence.match(/[A-Za-z0-9][A-Za-z0-9'-]*/g) ?? []
    let gap = gapAfterConcept(tokens, allConceptWords, target)
    if (gap.length < 2) gap = longestGap(tokens, allConceptWords)
    const phrase = bestWindow(trimGap(gap), scenario, used, concept)
    if (phrase) return phrase
  }
  return null
}

function gapAfterConcept(tokens: string[], allConceptWords: Set<string>, target: Set<string>): string[] {
  for (let index = 0; index < tokens.length; index++) {
    if (!tokenIsConcept(tokens[index], target)) continue
    let cursor = index + 1
    while (cursor < tokens.length && tokenIsConcept(tokens[cursor], allConceptWords)) cursor++
    const gap: string[] = []
    while (cursor < tokens.length && !tokenIsConcept(tokens[cursor], allConceptWords)) {
      gap.push(tokens[cursor])
      cursor++
    }
    if (gap.length >= 2) return gap
  }
  return []
}

function longestGap(tokens: string[], allConceptWords: Set<string>): string[] {
  let best: string[] = []
  let current: string[] = []
  for (const token of tokens) {
    if (tokenIsConcept(token, allConceptWords)) {
      if (current.length > best.length) best = current
      current = []
    } else {
      current.push(token)
    }
  }
  return current.length > best.length ? current : best
}

function trimGap(gap: string[]): string[] {
  const copy = [...gap]
  while (copy.length && SCENE_STOP.has(copy[0].toLowerCase())) copy.shift()
  while (copy.length && SCENE_STOP.has(copy[copy.length - 1].toLowerCase())) copy.pop()
  return copy
}

function bestWindow(gap: string[], scenario: string, used: Set<string>, concept: string): string | null {
  const candidates: string[] = []
  const max = Math.min(5, gap.length)
  for (let size = max; size >= 2; size--) {
    for (let index = gap.length - size; index >= 0; index--) {
      const slice = gap.slice(index, index + size)
      const last = slice[slice.length - 1].toLowerCase()
      if (SCENE_STOP.has(last)) continue
      if (!slice.some((token) => token.length > 3 && !SCENE_STOP.has(token.toLowerCase()))) continue
      candidates.push(slice.join(" "))
    }
  }
  for (const phrase of candidates) {
    if (used.has(phrase.toLowerCase())) continue
    if (wordsBeyond(phrase, concept).length === 0) continue
    if (!includesPhrase(scenario, phrase)) continue
    return phrase
  }
  return null
}

function tokenIsConcept(token: string, conceptWords: Set<string>): boolean {
  const lower = token.toLowerCase()
  if (conceptWords.has(lower)) return true
  return lower.split("-").some((part) => part.length > 2 && conceptWords.has(part))
}

function sameWords(a: string, b: string): boolean {
  return words(a).join(" ") === words(b).join(" ")
}

function wordsBeyond(story: string, concept: string): string[] {
  const conceptWords = new Set(words(concept))
  return words(story).filter((word) => word.length > 2 && !conceptWords.has(word))
}

function words(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
}

export function conceptPhrases(concept: string): string[] {
  const labeled = concept.split(":")
  const body = labeled.length > 1 ? labeled.slice(1).join(":") : concept
  const phrases = body
    .split(/[;,]/)
    .flatMap((part) => part.split(/\bvs\.?\b|\bversus\b|\band\b/i))
    .map((part) => part.trim())
    .filter((part) => part.length > 2)
  const unique = new Map<string, string>()
  for (const phrase of phrases.length ? phrases : [concept.trim()]) {
    if (phrase.length > 2) unique.set(phrase.toLowerCase(), phrase)
  }
  return [...unique.values()]
}

function mentions(haystack: string, phrase: string): boolean {
  const hay = haystack.toLowerCase().replace(/[-/]/g, " ")
  const needle = phrase.toLowerCase().replace(/[-/]/g, " ").replace(/\s+/g, " ").trim()
  return includesPhrase(hay, needle) || includesPhrase(hay, `${needle}s`)
}

function checkQuestions(label: string, questions: QuizQuestion[] | undefined, expected: number, corpus: string): string[] {
  const errors: string[] = []
  if (!Array.isArray(questions) || questions.length !== expected) {
    errors.push(`${label} checks should be ${expected}.`)
    return errors
  }
  questions.forEach((question, index) => {
    const where = `${label} check ${index + 1}`
    if (!question?.prompt || !Array.isArray(question.options) || question.options.length !== 4) {
      errors.push(`${where} needs four options.`)
      return
    }
    if (new Set(question.options.map((option) => option.trim().toLowerCase())).size !== 4) {
      errors.push(`${where} repeats an option.`)
    }
    if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex > 3) {
      errors.push(`${where} needs one correct option.`)
    }
    if (!question.explanation || question.explanation.length < 8) {
      errors.push(`${where} needs an explanation.`)
    }
    if (!grounded(question.prompt, corpus)) {
      errors.push(`${where} asks about something the lesson never said.`)
    }
  })
  return errors
}

export function validatePlan(
  plan: { sections?: { title?: string; lessons?: { title?: string; summary?: string; concepts?: string[] }[] }[] },
  bullets: string[],
): string[] {
  const errors: string[] = []
  const lessons = (plan.sections ?? []).flatMap((section) => section.lessons ?? [])
  const minimum = Math.max(4, Math.min(8, bullets.length || 4))
  if (lessons.length < minimum) errors.push("The plan split the course too coarsely.")
  if (lessons.length > 24) errors.push("The plan has too many lessons to finish.")
  const titles = new Set<string>()
  for (const lesson of lessons) {
    const title = lesson.title?.trim() ?? ""
    if (title.length < 3) errors.push("Every lesson needs a title.")
    if (titles.has(title.toLowerCase())) errors.push(`"${title}" is listed twice.`)
    titles.add(title.toLowerCase())
    const concepts = lesson.concepts ?? []
    if (concepts.length < 2) errors.push(`"${title || "A lesson"}" needs more than one concept.`)
  }
  const blob = JSON.stringify(plan).toLowerCase()
  for (const bullet of bullets) {
    const token = bullet.toLowerCase().split(/\s+/).find((word) => word.length > 4)
    if (token && !blob.includes(token)) errors.push(`The outline item "${bullet}" is missing from the plan.`)
  }
  return errors
}

export function validatePack(entries: { entity?: string; description?: string }[] | undefined, cooking: boolean): string[] {
  const errors: string[] = []
  if (!entries || entries.length < 4) errors.push("The pack needs at least four landmarks.")
  for (const entry of entries ?? []) {
    if (!entry.entity || entry.entity.length < 2) errors.push("A landmark is missing its name.")
    if (!entry.description || entry.description.length < 8) errors.push("A landmark needs a short description.")
    if (cooking) {
      const blob = `${entry.entity} ${entry.description}`
      for (const term of COOKING_JARGON) {
        if (includesPhrase(blob, term)) errors.push(`Drop "${term}". It assumes a professional kitchen.`)
      }
    }
  }
  return errors
}
