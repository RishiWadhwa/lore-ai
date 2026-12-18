import { fieldBrief } from "../shared/fields.ts"
import { domainOptions, otherWorldNames, sameWorldTagNames } from "../shared/sampling.ts"
import { acronymsIn, clampCount, outlineBullets } from "../shared/quiz.ts"
import { id } from "../shared/text.ts"
import type { FieldId, Lesson, Profile, SkillLevel, StyleId } from "../shared/types.ts"
import { ALL_BUSY, BUSY, LESSON_RETRY, PLAN_RETRY, REPLY_RETRY, shownError } from "../shared/errors.ts"
import { conceptPhrases, repairMapping, validateLesson, validatePack, validatePlan, type LessonChecks } from "./validate.ts"
import { cooldownSeconds, modelCoolingDown, recordSuccess, reserveRequest, sidelineModel, type LimitEnv } from "./ip-limit.ts"

export type Env = LimitEnv & {
  GEMINI_API_KEY?: string
  GEMINI_MODEL?: string
}

export type GenerateResult = {
  status: number
  body: Record<string, unknown>
}

type HistoryTurn = { role: "user" | "model"; text: string }

const HIGH_QUOTA_MODELS = ["gemini-3.5-flash-lite"]
const LOW_QUOTA_MODELS = [
  "gemini-3.6-flash",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3-flash-preview",
  "gemini-2.5-flash-lite",
]
const DEFAULT_MODEL = HIGH_QUOTA_MODELS[0]

function prefer(group: string[], preferred: string): string[] {
  if (!group.includes(preferred)) return [...group]
  return [preferred, ...group.filter((model) => model !== preferred)]
}

export function modelsForRequest(configured: string | undefined): string[] {
  const preferred = (configured || DEFAULT_MODEL).trim()
  return [...prefer(HIGH_QUOTA_MODELS, preferred), ...prefer(LOW_QUOTA_MODELS, preferred)]
}

export async function handleGenerate(body: unknown, env: Env): Promise<GenerateResult> {
  const task = isRecord(body) ? String(body.task ?? "") : ""
  try {
    const result = await runTask(task, body, env)
    if (result.status < 400 && !result.body.error && Object.keys(result.body).length > 0) await recordSuccess(env)
    return result
  } catch (error) {
    const coded = error as Error & { code?: string; status?: number }
    logInternal(coded.message || "generate failed")
    if (coded.code === "capped") return fail(coded.status ?? 429, coded.message)
    if (coded.code === "rate") return fail(429, ALL_BUSY)
    const status = coded.code === "upstream" ? 502 : 500
    return fail(status, BUSY)
  }
}

async function runTask(task: string, body: unknown, env: Env): Promise<GenerateResult> {
  if (task === "teach") return teach(body, env)
  if (task === "plan") return plan(body, env)
  if (task === "pack") return pack(body, env)
  if (task === "reply") return reply(body, env)
  return fail(400, BUSY)
}

async function teach(body: unknown, env: Env): Promise<GenerateResult> {
  const record = asRecord(body)
  const profile = asProfile(record.profile)
  if (!profile) return fail(400, "Set up a profile first.")
  const question = String(record.question ?? "").slice(0, 4000)
  if (question.trim().length < 3) return fail(400, "Ask a question first.")
  const options = domainOptions(profile)
  const option = options.find((item) => item.key === record.domainKey) ?? options[0]
  if (!option) return fail(400, "Pick at least one world in your profile.")

  const checks = buildChecks(profile, option, record, question)
  const prompt = lessonPrompt(question, option, checks, record)
  const history = asHistory(record.history)
  const limited = await withinLimit(env)
  if (limited) return limited

  if (env.GEMINI_API_KEY === "mock") {
    return ok({ lesson: mockLesson(checks, question) })
  }

  let note = ""
  let last = "The lesson didn't hold together."
  for (let attempt = 0; attempt < 3; attempt++) {
    const text = await callGemini(env, {
      system: LESSON_SYSTEM,
      history,
      user: note ? `${prompt}\n\nFix the previous draft:\n${note}` : prompt,
      schema: lessonSchema(),
      temperature: attempt === 0 ? 0.7 : 0.4,
      maxOutputTokens: 8192,
    })
    const lesson = readJson(text) as Lesson
    repairMapping(lesson)
    const errors = validateLesson(lesson, checks)
    if (errors.length === 0) return ok({ lesson })
    last = errors[0]
    note = errors.map((error) => `- ${error}`).join("\n")
    if (errors.some((error) => error.startsWith("The story is too short"))) {
      note += "\n- scenario is two or three sentences of the scene only."
    }
    if (errors.some((error) => error.startsWith("The plain-terms"))) {
      note += "\n- plain is one paragraph of the engineering answer and names every required concept."
    }
    if (errors.some((error) => error.includes("both sides") || error.includes("not in the scene"))) {
      note += "\n- mapping.story is a 2 to 6 word phrase copied from the scenario. mapping.concept is the engineering term. They are different words. Add an object to the scenario when a term has none."
    }
  }
  return fail(422, LESSON_RETRY, `${last}\n${note}`)
}

async function plan(body: unknown, env: Env): Promise<GenerateResult> {
  const record = asRecord(body)
  const course = String(record.course ?? "").slice(0, 200).trim()
  const outline = String(record.outline ?? "").slice(0, 12000)
  if (course.length < 2) return fail(400, "Name the course.")
  const bullets = outlineBullets(outline)
  const prompt = planPrompt(course, outline, fieldBrief(asFields(record.fields), `${course}\n${outline}`, "shaky"))
  const limited = await withinLimit(env)
  if (limited) return limited

  let draft: ReturnType<typeof normalizePlan>
  if (env.GEMINI_API_KEY === "mock") {
    draft = mockPlan(course, bullets)
  } else {
    let note = ""
    let last = "The plan left something out."
    draft = mockPlan(course, bullets)
    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await callGemini(env, {
        system: "You write engineering course outlines as JSON. You do not assign hobbies or analogies.",
        history: [],
        user: note ? `${prompt}\n\nFix the previous draft:\n${note}` : prompt,
        schema: planSchema(),
        temperature: 0.4,
        maxOutputTokens: 4096,
      })
      draft = normalizePlan(readJson(text), course)
      const errors = validatePlan(draft, bullets)
      if (errors.length === 0) return ok(draft)
      last = errors[0]
      note = errors.map((error) => `- ${error}`).join("\n")
    }
    return fail(422, PLAN_RETRY, `${last}\n${note}`)
  }
  const errors = validatePlan(draft, bullets)
  if (errors.length) return fail(422, PLAN_RETRY, errors.join("\n"))
  return ok(draft)
}

async function pack(body: unknown, env: Env): Promise<GenerateResult> {
  const record = asRecord(body)
  const world = String(record.world ?? "").slice(0, 80)
  const tag = String(record.tag ?? world).slice(0, 80)
  const cooking = /cook|bak|grill|bbq|bread|coffee|meal|kitchen/i.test(`${world} ${tag}`)
  const limited = await withinLimit(env)
  if (limited) return limited
  if (env.GEMINI_API_KEY === "mock") {
    const entries = mockPack(tag)
    return ok({ entries })
  }
  const prompt = `World: ${world}\nTag: ${tag}\nDraft 6 landmarks a comfortable hobbyist would actually recognize. Be specific: a map, agent, mode, trail, team, track, home dish, or tool. One short clause each. No professional-only jargon. For cooking, never use bain-marie, mise en place, or quenelle.`
  let note = ""
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await callGemini(env, {
      system: "You list hobbyist landmarks as JSON.",
      history: [],
      user: note ? `${prompt}\n\nFix:\n${note}` : prompt,
      schema: packSchema(),
      temperature: 0.5,
      maxOutputTokens: 2048,
    })
    const parsed = readJson(text) as { entries?: { entity?: string; description?: string }[] }
    const errors = validatePack(parsed.entries, cooking)
    if (errors.length === 0) {
      return ok({
        entries: (parsed.entries ?? []).map((entry) => ({
          id: id(),
          entity: entry.entity!.trim(),
          description: entry.description!.trim(),
        })),
      })
    }
    note = errors.map((error) => `- ${error}`).join("\n")
  }
  return fail(422, LESSON_RETRY, note)
}

async function reply(body: unknown, env: Env): Promise<GenerateResult> {
  const record = asRecord(body)
  const question = String(record.question ?? "").slice(0, 2000)
  const lesson = record.lesson as Lesson | undefined
  if (!lesson || question.trim().length < 2) return fail(400, "There is no lesson to ask about.")
  const limited = await withinLimit(env)
  if (limited) return limited
  if (env.GEMINI_API_KEY === "mock") {
    return ok({ text: `In ${lesson.domain}, that check is about a line already in the scene. The correct option matches the beat, and the others leave the scene.` })
  }
  const text = await callGemini(env, {
    system:
      "Answer in 2 to 5 sentences. Stay inside the lesson's world. Do not introduce a second hobby, and do not invent a role the lesson never named.",
    history: asHistory(record.history),
    user: `Lesson domain: ${lesson.domain}\nStory:\n${lesson.scenario.slice(0, 2500)}\n\nLearner: ${question}`,
    schema: {
      type: "OBJECT",
      properties: { text: { type: "STRING" } },
      required: ["text"],
    },
    temperature: 0.4,
    maxOutputTokens: 1024,
  })
  const parsed = readJson(text) as { text?: string }
  if (!parsed.text || parsed.text.length < 20) return fail(422, REPLY_RETRY, "The reply came back empty.")
  return ok({ text: parsed.text })
}

const LESSON_SYSTEM = `You write one engineering lesson as JSON.
The code, not you, chose the world. Stay inside it.
A comfortable hobbyist is reading. Use the specific names they would, and skip jargon that only a professionally trained person would use.
Teach every item the learner named. Do not replace a list with a general overview.
Analogy checks come as their own array and only ask about nouns the story already used.
Plain checks use the real engineering terms and no story nicknames.`

function lessonPrompt(
  question: string,
  option: { world: string; tag: string; whole: boolean; pack: { entity: string; description: string }[] },
  checks: LessonChecks,
  record: Record<string, unknown>,
): string {
  const skill = String(record.skill ?? "shaky") as SkillLevel
  const style = String(record.style ?? "story") as StyleId
  const rung = clampCount(Number(record.rung ?? 2), 2)
  const previous = String(record.previousDomain ?? "")
  const pack = option.pack.length
    ? option.pack.map((entry) => `- ${entry.entity}: ${entry.description}`).join("\n")
    : "No pack yet. Use two or three references a hobbyist fan would recognize, and none a fan would dispute."
  const lock = option.whole
    ? `The learner picked the whole world "${option.world}". Choose ONE specific subject a hobbyist would name and put it in domain. Do not mention a second subject.`
    : `The only world is ${option.tag} (${option.world}). Put "${option.tag}" in domain. Do not mention any other hobby, game, sport, or kitchen.`
  const namedConcepts = [...new Set(checks.concepts.flatMap((concept) => conceptPhrases(concept)))]
  const concepts = namedConcepts.length ? `Cover every one of these, each by name:\n${namedConcepts.map((concept) => `- ${concept}`).join("\n")}` : ""
  const named = checks.acronyms.length ? `These abbreviations appear in the question and must appear verbatim: ${checks.acronyms.join(", ")}.` : ""
  const avoid = previous
    ? `The previous setting was "${previous}". Use a different setting. Do not reuse that analogy.`
    : ""

  return [
    lock,
    fieldBrief(asFields(record.fields), question, skill),
    `Skill: ${skillText(skill)}`,
    `Style: ${styleText(style)}`,
    `Rung ${Math.min(4, Math.max(1, rung))}: ${rungText(rung)} Climb to this rung inside the one story. Do not drop a named item to make the rung easier.`,
    `Analogy checks: exactly ${checks.analogyCount}. Plain checks: exactly ${checks.plainCount}.`,
    "scenario is only the scene: two or three sentences. No definitions, no textbook terms piled into one block.",
    "plain is the answer in plain engineering terms: one paragraph that names every required concept. It sits beside the scene, so do not repeat the scene.",
    "runs is how the idea actually happens, told as beats of the same scene. Each beat is at least a full sentence. Bad: \"The OS acts as a referee by setting rules.\" Good, and this example is glassblowing so you must not copy it unless the world is glass: \"The glory hole can only hold one gather, so you heat the small cup first and pull it before the vase stiffens.\"",
    "mapping goes from the scene to the idea. story is a concrete thing the reader can point at in the scene, in the scene's own words. concept is the engineering term that thing stands for. Never put the same word on both sides. Shape, and this example is a hotel so do not copy it unless the world is a hotel: story \"the manager's master key\", concept \"dual-mode operation\".",
    "limits says where the analogy breaks, in one short paragraph.",
    "Every analogy check reuses nouns from the scenario or the beats. Never ask about a role you did not teach.",
    avoid,
    concepts,
    named,
    `Landmarks:\n${pack}`,
    `Question:\n${question}`,
  ]
    .filter(Boolean)
    .join("\n\n")
}

function skillText(skill: SkillLevel): string {
  if (skill === "new") return "They are new to this. Define every technical term the first time it appears in the mapping."
  if (skill === "solid") return "They can use this with a reference. Be precise, and do not skip a named mechanism."
  return "They have seen it and it has not stuck. Define a term once, then use it."
}

function styleText(style: StyleId): string {
  if (style === "steps") return "Keep one scene, and make the beats an ordered procedure inside it. Skip nothing."
  if (style === "compare") return "Inside the same world, place two cases side by side so the difference is the concept. Do not bring in a second hobby."
  return "Tell one continuous scene from start to finish."
}

function rungText(rung: number): string {
  if (rung <= 1) return "The simplest picture that is still true."
  if (rung === 2) return "The standard version and the real constraint."
  if (rung === 3) return "The case where the simple version fails."
  return "The fix, and what it costs."
}

function lessonAcronyms(question: string, concepts: string[]): string[] {
  const lines = question.split("\n").map((line) => line.trim()).filter(Boolean)
  const body = (lines.length > 1 ? lines.slice(1) : lines).join("\n").replace(/[^:\n]{0,80}:/g, " ")
  const fromConcepts = concepts.flatMap((concept) => acronymsIn(conceptPhrases(concept).join(" ")))
  return [...new Set([...acronymsIn(body), ...fromConcepts])]
}

function buildChecks(
  profile: Profile,
  option: ReturnType<typeof domainOptions>[number],
  record: Record<string, unknown>,
  question: string,
): LessonChecks {
  const other = otherWorldNames(profile, option)
  const siblings = option.whole ? [] : sameWorldTagNames(option)
  const forbidden = [...new Set([...other, ...siblings])].filter(
    (name) => name.toLowerCase() !== option.tag.toLowerCase() && name.toLowerCase() !== option.world.toLowerCase(),
  )
  const previous = String(record.previousDomain ?? "")
  const avoid = previous && previous.toLowerCase() !== option.tag.toLowerCase() ? previous : undefined
  const concepts = Array.isArray(record.concepts) ? record.concepts.map((item) => String(item)).filter((item) => item.length > 1).slice(0, 8) : []
  return {
    analogyCount: clampCount(Number(record.analogyCount), 3),
    plainCount: clampCount(Number(record.plainCount), 3),
    domainLabel: option.tag,
    whole: option.whole,
    forbidden,
    atMostOne: option.whole ? sameWorldTagNames({ ...option, tag: "" }) : [],
    packEntities: option.pack.map((entry) => entry.entity),
    concepts,
    acronyms: lessonAcronyms(question, concepts),
    cooking: /cook|bak|grill|bbq|bread|coffee|meal|kitchen/i.test(`${option.world} ${option.tag}`),
    avoid,
  }
}

function asFields(value: unknown): Partial<Record<FieldId, SkillLevel>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined
  return value as Partial<Record<FieldId, SkillLevel>>
}

function planPrompt(course: string, outline: string, depth: string): string {
  return `Course: ${course}

Learner depth by field. Keep the outline at the depth of the field this course belongs to.
${depth}

Student notes:
${outline.trim() || "(none. Use the public syllabus.)"}

Build the outline a strong undergraduate course actually teaches. If you recognize the course and school, use that public syllabus and keep the topics it is known for. Berkeley CS 162, for example, includes processes, interrupts, system calls, concurrency, synchronization, scheduling, address translation, and demand paging. Do not stop at a generic overview when the real course is more specific.
Every bullet in the notes must survive, by name.
Each lesson is one sitting and one mechanism family. Do not merge unrelated topics.
8 to 18 lessons unless the notes are shorter than that.
Each lesson has a title, a one-sentence summary, and 2 to 5 board-level concepts.
Do not assign a hobby, a game, or an analogy.`
}

function mockLesson(checks: LessonChecks, question: string): Lesson {
  const subject = checks.whole ? checks.atMostOne[0] || checks.domainLabel : checks.domainLabel
  const landmark = checks.packEntities[0] || subject
  const concepts = checks.concepts.length ? checks.concepts : ["the mechanism"]
  const names = [...checks.acronyms, ...concepts].join(", ")
  const scene = `The scene opens at ${landmark}, and it stays inside ${subject}. Nobody leaves. The mapping names the engineering terms on the board: ${names}. ${question.replace(/[^\w\s?.,'-]/g, " ").slice(0, 180)}`
  const scenario = `${scene} You can point at each piece without borrowing another hobby, and the same nouns carry the whole explanation from the first beat to the last.`
  const runs = [0, 1, 2, 3].map(
    (index) =>
      `Inside ${subject} at ${landmark}, beat ${index + 1} shows ${concepts[index % concepts.length]} happening in the scene before anyone steps away.`,
  )
  const mapping = [
    { story: landmark, concept: concepts[0] },
    { story: subject, concept: concepts[1] || "the constraint" },
    ...checks.acronyms.map((acronym) => ({ story: `the mark for ${acronym} at ${landmark}`, concept: acronym })),
    ...concepts.slice(0, 4).map((concept) => ({ story: `${concept} as it shows up at ${landmark}`, concept })),
  ].slice(0, 6)
  const ask = (kind: string, count: number): Lesson["analogyQuestions"] =>
    Array.from({ length: count }, (_, index) => ({
      prompt:
        kind === "Analogy"
          ? `In the ${subject} scene at ${landmark}, what does beat ${index + 1} show about ${concepts[index % concepts.length]}?`
          : `In the engineering terms on the mapping, which term matches ${concepts[index % concepts.length]} in the scene?`,
      options: [
        `${concepts[index % concepts.length]} is handled inside ${subject}`,
        `${concepts[index % concepts.length]} is ignored on purpose`,
        `${concepts[index % concepts.length]} belongs to a different machine`,
        `${concepts[index % concepts.length]} cannot be named`,
      ],
      correctIndex: 0,
      explanation: `The scene at ${landmark} already shows ${concepts[index % concepts.length]}.`,
    }))
  return {
    title: `${subject}: ${concepts[0]}`.slice(0, 80),
    domain: subject,
    scenario,
    plain: `${subject} names ${names} directly. ${concepts[0]} is the part the scene keeps pointing at, and the rest of the terms stay attached to that same place.`,
    mapping,
    runs,
    limits: `The ${subject} scene at ${landmark} stops fitting when the real system can do two of these at once and the story only has one place to stand.`,
    analogyQuestions: ask("Analogy", checks.analogyCount),
    plainQuestions: ask("Plain", checks.plainCount),
  }
}

function mockPlan(course: string, bullets: string[]) {
  const topics = bullets.length >= 4 ? bullets : [...bullets, "The core model", "The main mechanism", "Where the simple version breaks", "What you actually build"].slice(0, 4)
  return normalizePlan(
    {
      title: course,
      course,
      summary: `A first pass at ${course}, split so each lesson can be edited before it is taught.`,
      sections: [
        {
          title: "Lessons",
          lessons: topics.map((topic) => ({
            title: topic,
            summary: `Teach ${topic} as its own sitting, with the specific terms the course uses.`,
            concepts: [topic, "the constraint"],
          })),
        },
      ],
    },
    course,
  )
}

function mockPack(tag: string) {
  return ["the usual spot", "the weeknight version", "the one everyone argues about", "the first one you learned"].map((entity, index) => ({
    id: id(),
    entity: `${tag}: ${entity}`,
    description: index === 0 ? `A landmark a hobbyist fan of ${tag} would recognize.` : `Another everyday reference from ${tag}.`,
  }))
}

function normalizePlan(raw: unknown, course: string) {
  const record = isRecord(raw) ? raw : {}
  const sectionsIn = Array.isArray(record.sections) ? record.sections : []
  const sections = sectionsIn.map((section) => {
    const item = isRecord(section) ? section : {}
    const lessonsIn = Array.isArray(item.lessons) ? item.lessons : []
    return {
      id: id(),
      title: String(item.title ?? "Lessons"),
      lessons: lessonsIn.map((lesson) => {
        const row = isRecord(lesson) ? lesson : {}
        const concepts = Array.isArray(row.concepts) ? row.concepts.map((concept) => String(concept)).filter(Boolean) : []
        return {
          id: id(),
          title: String(row.title ?? "Untitled lesson"),
          summary: String(row.summary ?? ""),
          concepts,
        }
      }),
    }
  })
  return {
    title: String(record.title ?? course),
    course: String(record.course ?? course),
    summary: String(record.summary ?? ""),
    sections,
  }
}

type GeminiArgs = {
  system: string
  history: HistoryTurn[]
  user: string
  schema: unknown
  temperature: number
  maxOutputTokens: number
}

function thinkingConfigFor(model: string): Record<string, unknown> {
  // gemini-3.5-flash-lite rejects thinkingBudget, including 0, with a generic 400
  // that does not mention the field. thinkingLevel MINIMAL is its no-thinking setting.
  if (model === "gemini-2.5-flash-lite") return { thinkingBudget: 0 }
  if (model.includes("flash-lite") || model === "gemini-3-flash-preview") return { thinkingLevel: "MINIMAL" }
  return { thinkingBudget: 0 }
}

function geminiErrorMessage(status: number, detail: string): string {
  let message = ""
  try {
    const parsed = JSON.parse(detail) as { error?: { message?: string } }
    message = parsed.error?.message?.replace(/\s+/g, " ").trim() ?? ""
  } catch {
    message = ""
  }
  message = message.replace(/AIza[\w-]{10,}/g, "[key]")
  if (!message) return `Gemini returned ${status}.`
  return `Gemini returned ${status}. ${message}`.slice(0, 300)
}

function isCapacityFailure(status: number, detail: string): boolean {
  if (status === 429 || status === 503) return true
  return /resource exhausted|rate limit|quota exceeded|too many requests|high demand|overloaded/i.test(detail)
}

function rateError(): Error & { retryAfter?: number; sideline?: boolean } {
  return Object.assign(new Error("Gemini is rate limiting the free tier. Wait a minute and try again."), { code: "rate" })
}

export async function callGemini(env: Env, args: GeminiArgs): Promise<string> {
  const key = env.GEMINI_API_KEY
  if (!key) {
    throw new Error("Add GEMINI_API_KEY to .env and restart the dev server.")
  }
  const limited = await reserveRequest(env)
  if (!limited.ok) {
    throw Object.assign(new Error(limited.error), { code: "capped", status: limited.status })
  }
  const models = modelsForRequest(env.GEMINI_MODEL)
  let last = rateError()
  let called = 0
  for (const model of models) {
    if (await modelCoolingDown(env, model)) {
      logInternal(`${model} is cooling down. Trying the next free model.`)
      continue
    }
    try {
      called += 1
      return await callGeminiModel(key, model, args)
    } catch (error) {
      const coded = error as Error & { code?: string; retryAfter?: number; sideline?: boolean; detail?: string }
      if (coded.code !== "rate") throw error
      last = coded
      if (coded.sideline) {
        const seconds = cooldownSeconds(coded.retryAfter, coded.detail ?? "")
        await sidelineModel(env, model, seconds)
        logInternal(`${model} returned 429. Leaving it for ${seconds}s and trying the next free model.`)
      } else {
        logInternal(`${model} is rate limited. Trying the next free model.`)
      }
    }
  }
  if (called === 0) logInternal("Every free model is cooling down.")
  throw last
}

async function callGeminiModel(key: string, model: string, args: GeminiArgs): Promise<string> {
  let sendThinking = true
  let lastError = "Gemini returned an error."
  for (let attempt = 0; attempt < 2; attempt++) {
    const generationConfig: Record<string, unknown> = {
      temperature: args.temperature,
      maxOutputTokens: args.maxOutputTokens,
      responseMimeType: "application/json",
      responseSchema: args.schema,
    }
    if (sendThinking) generationConfig.thinkingConfig = thinkingConfigFor(model)
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: args.system }] },
        contents: toContents(args.history, args.user),
        generationConfig,
      }),
      signal: AbortSignal.timeout(55000),
    })
    if (response.ok) {
      const data = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[]
      }
      const parts = data.candidates?.[0]?.content?.parts ?? []
      const text = parts.filter((part) => part.text && !part.thought).map((part) => part.text).join("")
      if (!text) throw new Error("Gemini returned an empty lesson.")
      return text
    }
    const detail = await response.text()
    if (isCapacityFailure(response.status, detail)) {
      const header = Number(response.headers.get("retry-after"))
      throw Object.assign(rateError(), {
        sideline: response.status === 429,
        retryAfter: Number.isFinite(header) ? header : undefined,
        detail,
      })
    }
    lastError = geminiErrorMessage(response.status, detail)
    const genericArgument = /request contains an invalid argument/i.test(detail)
    if (sendThinking && response.status === 400 && (/thinking/i.test(detail) || genericArgument)) {
      sendThinking = false
      continue
    }
    throw Object.assign(new Error(lastError), { code: "upstream" })
  }
  throw Object.assign(new Error(lastError), { code: "upstream" })
}

function toContents(history: HistoryTurn[], user: string) {
  const contents = history.map((turn) => ({
    role: turn.role === "model" ? "model" : "user",
    parts: [{ text: turn.text }],
  }))
  if (contents.length > 0 && contents[contents.length - 1].role === "user") {
    contents[contents.length - 1].parts[0].text += `\n\n${user}`
    return contents
  }
  contents.push({ role: "user", parts: [{ text: user }] })
  return contents
}

function lessonSchema() {
  const question = {
    type: "OBJECT",
    properties: {
      prompt: { type: "STRING" },
      options: { type: "ARRAY", items: { type: "STRING" } },
      correctIndex: { type: "INTEGER" },
      explanation: { type: "STRING" },
    },
    required: ["prompt", "options", "correctIndex", "explanation"],
  }
  return {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" },
      domain: { type: "STRING" },
      scenario: {
        type: "STRING",
        description: "Two or three sentences. The scene only, with no textbook definitions.",
      },
      plain: {
        type: "STRING",
        description: "One paragraph. The engineering answer in plain terms, naming every required concept.",
      },
      mapping: {
        type: "ARRAY",
        description: "One row per required concept. story is a thing in the scene. concept is the engineering term. Different words.",
        items: {
          type: "OBJECT",
          properties: {
            story: {
              type: "STRING",
              description: "A 2 to 6 word phrase copied from the scenario. A thing or action in the scene. Not the engineering term.",
            },
            concept: {
              type: "STRING",
              description: "The engineering term this scene object stands for. Different words from story.",
            },
          },
          required: ["story", "concept"],
        },
      },
      runs: { type: "ARRAY", items: { type: "STRING" } },
      limits: { type: "STRING" },
      analogyQuestions: { type: "ARRAY", items: question },
      plainQuestions: { type: "ARRAY", items: question },
    },
    required: ["title", "domain", "scenario", "plain", "mapping", "runs", "limits", "analogyQuestions", "plainQuestions"],
  }
}

function planSchema() {
  return {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" },
      course: { type: "STRING" },
      summary: { type: "STRING" },
      sections: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING" },
            lessons: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  title: { type: "STRING" },
                  summary: { type: "STRING" },
                  concepts: { type: "ARRAY", items: { type: "STRING" } },
                },
                required: ["title", "summary", "concepts"],
              },
            },
          },
          required: ["title", "lessons"],
        },
      },
    },
    required: ["title", "course", "summary", "sections"],
  }
}

function packSchema() {
  return {
    type: "OBJECT",
    properties: {
      entries: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: { entity: { type: "STRING" }, description: { type: "STRING" } },
          required: ["entity", "description"],
        },
      },
    },
    required: ["entries"],
  }
}

function readJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim()
  return JSON.parse(trimmed)
}

async function withinLimit(env: Env): Promise<GenerateResult | null> {
  const decision = await reserveRequest(env)
  if (decision.ok) return null
  return fail(decision.status, decision.error)
}

function ok(body: Record<string, unknown>): GenerateResult {
  return { status: 200, body }
}

function fail(status: number, error: string, internal?: string): GenerateResult {
  if (internal) logInternal(internal)
  return { status, body: { error: shownError(error) } }
}

function logInternal(message: string) {
  const safe = message.replace(/AIza[\w-]{10,}/g, "[key]").replace(/AQ\.[A-Za-z0-9_-]{8,}/g, "[key]")
  console.error(safe.slice(0, 500))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {}
}

function asProfile(value: unknown): Profile | null {
  if (!isRecord(value) || !Array.isArray(value.worlds)) return null
  return value as unknown as Profile
}

function asHistory(value: unknown): HistoryTurn[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item) => isRecord(item) && (item.role === "user" || item.role === "model") && typeof item.text === "string")
    .slice(-6)
    .map((item) => ({ role: item.role as "user" | "model", text: String(item.text).slice(0, 5000) }))
}
