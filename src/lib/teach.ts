import type { Chat, Profile, Stats, StyleId } from "../../shared/types.ts"
import { levelFor } from "../../shared/fields.ts"
import { domainOptions, pickKey, startRung } from "../../shared/sampling.ts"
import { parseQuizSpec, wantsDifferentAnalogy } from "../../shared/quiz.ts"
import type { PlanLesson } from "../../shared/types.ts"

export function openingText(lesson: Pick<PlanLesson, "title" | "summary" | "concepts">): string {
  return [
    lesson.title,
    lesson.summary,
    lesson.concepts.length ? `Cover these, and don't skip any: ${lesson.concepts.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n")
}

export function teachBody(
  chat: Chat,
  profile: Profile,
  stats: Stats,
  question: string,
  counts: { analogy: number; plain: number } = parseQuizSpec(question),
) {
  const lessons = chat.messages.filter((message) => message.role === "lesson")
  const last = lessons[lessons.length - 1]
  const different = wantsDifferentAnalogy(question)
  const keys = domainOptions(profile).map((option) => option.key)
  const domainKey = pickKey(keys, stats.domains, different && last ? [last.domainKey] : [])
  let style: StyleId = pickKey(["story", "steps", "compare"], stats.styles) as StyleId
  const level = levelFor(`${question}\n${(chat.concepts ?? []).join(" ")}`, profile.fields, profile.skill)
  let rung = startRung(level)
  if (last?.quiz.submitted) {
    const plainCorrect = last.lesson.plainQuestions.filter((item, index) => last.quiz.plain[index] === item.correctIndex).length
    const passed = plainCorrect === last.lesson.plainQuestions.length
    rung = passed ? Math.min(4, last.rung + 1) : last.rung
    if (!passed || different) style = pickKey(["story", "steps", "compare"], stats.styles, [last.style]) as StyleId
  }
  const history = chat.messages.slice(-6, -1).map((message) => {
    if (message.role === "user") return { role: "user" as const, text: message.text }
    if (message.role === "reply") return { role: "model" as const, text: message.text }
    return {
      role: "model" as const,
      text: `Taught "${message.lesson.title}" through ${message.lesson.domain}. ${message.lesson.scenario.slice(0, 700)}`,
    }
  })
  return {
    task: "teach",
    question,
    profile,
    domainKey,
    analogyCount: counts.analogy,
    plainCount: counts.plain,
    skill: level,
    fields: profile.fields ?? { general: profile.skill },
    style,
    rung,
    concepts: chat.concepts ?? [],
    previousDomain: different && last ? last.lesson.domain : "",
    history,
  }
}
