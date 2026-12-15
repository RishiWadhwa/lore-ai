export type SkillLevel = "new" | "shaky" | "solid"
export type FieldId = "aerospace" | "electrical" | "computer" | "mechanical" | "biomedical" | "chemical" | "physics" | "general"
export type StyleId = "story" | "steps" | "compare"
export type ThemeMode = "light" | "dark"

export type PackEntry = {
  id: string
  entity: string
  description: string
}

export type SelectedTag = {
  id: string
  label: string
  pack: PackEntry[]
}

export type SelectedWorld = {
  id: string
  label: string
  tags: SelectedTag[]
  pack: PackEntry[]
}

export type Profile = {
  worlds: SelectedWorld[]
  skill: SkillLevel
  fields?: Partial<Record<FieldId, SkillLevel>>
  style: StyleId
}

export type Stat = {
  success: number
  failure: number
  lessons: number
}

export type Stats = {
  domains: Record<string, Stat>
  styles: Record<string, Stat>
}

export type QuizQuestion = {
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
}

export type Lesson = {
  title: string
  domain: string
  scenario: string
  plain?: string
  mapping: { story: string; concept: string }[]
  runs: string[]
  limits: string
  analogyQuestions: QuizQuestion[]
  plainQuestions: QuizQuestion[]
}

export type QuizProgress = {
  analogy: (number | null)[]
  plain: (number | null)[]
  submitted: boolean
  clicked: boolean | null
  recorded: boolean
}

export type UserMessage = {
  id: string
  role: "user"
  text: string
  createdAt: string
}

export type LessonMessage = {
  id: string
  role: "lesson"
  lesson: Lesson
  quiz: QuizProgress
  createdAt: string
  domainKey: string
  style: StyleId
  rung: number
}

export type ReplyMessage = {
  id: string
  role: "reply"
  text: string
  createdAt: string
}

export type ChatMessage = UserMessage | LessonMessage | ReplyMessage

export type Chat = {
  id: string
  title: string
  renamed: boolean
  createdAt: string
  updatedAt: string
  messages: ChatMessage[]
  projectId?: string
  lessonId?: string
  concepts?: string[]
}

export type PlanLesson = {
  id: string
  title: string
  summary: string
  concepts: string[]
  chatId?: string
}

export type PlanSection = {
  id: string
  title: string
  lessons: PlanLesson[]
}

export type Project = {
  id: string
  title: string
  course: string
  summary: string
  createdAt: string
  sections: PlanSection[]
}

export type DomainOption = {
  key: string
  worldId: string
  world: string
  tag: string
  whole: boolean
  pack: PackEntry[]
}

export type Persisted = {
  theme: ThemeMode
  profile: Profile | null
  chats: Chat[]
  projects: Project[]
  stats: Stats
  dataNoticeAcceptedAt: string | null
}
