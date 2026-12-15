import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import type { Chat, ChatMessage, FieldId, Persisted, PlanLesson, Profile, Project, QuizProgress, SkillLevel, ThemeMode } from "../../shared/types.ts"
import { bump, rewardFor, seedStats } from "../../shared/sampling.ts"
import { id } from "../../shared/text.ts"
import { openingText } from "./teach.ts"

const KEY = "loreai.v1"
const CLEARED = "loreai.profile-cleared"

const EMPTY: Persisted = {
  theme: "dark",
  profile: null,
  chats: [],
  projects: [],
  stats: { domains: {}, styles: {} },
  dataNoticeAcceptedAt: null,
}

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<Persisted>
    const wipe = !localStorage.getItem(CLEARED)
    const next: Persisted = {
      theme: parsed.theme === "light" ? "light" : "dark",
      profile: wipe ? null : withFields(parsed.profile ?? null),
      chats: parsed.chats ?? [],
      projects: parsed.projects ?? [],
      stats: wipe ? EMPTY.stats : (parsed.stats ?? EMPTY.stats),
      dataNoticeAcceptedAt: typeof parsed.dataNoticeAcceptedAt === "string" ? parsed.dataNoticeAcceptedAt : null,
    }
    if (wipe) {
      localStorage.setItem(CLEARED, "1")
      persist(next)
    }
    return next
  } catch {
    return EMPTY
  }
}

function withFields(profile: Profile | null): Profile | null {
  if (!profile) return null
  const fields: Partial<Record<FieldId, SkillLevel>> = { ...(profile.fields ?? {}) }
  if (!fields.general) fields.general = profile.skill
  return { ...profile, skill: fields.general ?? profile.skill, fields }
}

function persist(state: Persisted) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* The lesson still lives in memory for this tab. */
  }
}

function titleFrom(text: string): string {
  const line = text.split("\n")[0].trim()
  return line.length > 48 ? `${line.slice(0, 48).trim()}…` : line || "New question"
}

type StoreValue = Persisted & {
  toggleTheme: () => void
  saveProfile: (profile: Profile) => void
  resetProfile: () => void
  startChat: (text: string) => string
  startBlankChat: () => string
  ensureLessonChat: (projectId: string, lessonId: string) => string
  appendMessage: (chatId: string, message: ChatMessage) => void
  setQuiz: (chatId: string, messageId: string, quiz: QuizProgress) => void
  recordOutcome: (chatId: string, messageId: string, clicked: boolean) => void
  renameChat: (chatId: string, title: string) => void
  deleteChat: (chatId: string) => void
  addProject: (project: Project) => void
  updateProject: (projectId: string, recipe: (project: Project) => Project) => void
  renameProject: (projectId: string, title: string) => void
  deleteProject: (projectId: string) => void
  replaceAll: (next: Persisted) => void
  acceptDataNotice: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(load)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    document.documentElement.classList.remove("light", "dark")
    document.documentElement.classList.add(state.theme)
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (icon) icon.href = state.theme === "light" ? "/favicon-light.svg" : "/favicon-dark.svg"
  }, [state.theme])

  function update(recipe: (current: Persisted) => Persisted) {
    setState((current) => {
      const next = recipe(current)
      persist(next)
      return next
    })
  }

  const value: StoreValue = {
    ...state,
    toggleTheme: () => update((current) => ({ ...current, theme: current.theme === "dark" ? "light" : "dark" })),
    saveProfile: (profile) => update((current) => ({ ...current, profile: withFields(profile) ?? profile, stats: seedStats(profile, current.stats) })),
    resetProfile: () => update((current) => ({ ...current, profile: null, stats: { domains: {}, styles: {} } })),
    startChat: (text) => {
      const now = new Date().toISOString()
      const chatId = id()
      const chat: Chat = {
        id: chatId,
        title: titleFrom(text),
        renamed: false,
        createdAt: now,
        updatedAt: now,
        messages: [{ id: id(), role: "user", text, createdAt: now }],
      }
      update((current) => ({ ...current, chats: [chat, ...current.chats] }))
      return chatId
    },
    startBlankChat: () => {
      const now = new Date().toISOString()
      const chatId = id()
      const chat: Chat = {
        id: chatId,
        title: "New question",
        renamed: false,
        createdAt: now,
        updatedAt: now,
        messages: [],
      }
      update((current) => ({ ...current, chats: [chat, ...current.chats] }))
      return chatId
    },
    ensureLessonChat: (projectId, lessonId) => {
      const current = stateRef.current
      const project = current.projects.find((item) => item.id === projectId)
      const lesson = project?.sections.flatMap((section) => section.lessons).find((item) => item.id === lessonId)
      if (!lesson) return ""
      const text = openingText(lesson)
      const existing = lesson.chatId ? current.chats.find((chat) => chat.id === lesson.chatId) : undefined
      if (existing) {
        const taught = existing.messages.some((message) => message.role !== "user")
        if (!taught) {
          update((snapshot) => ({
            ...snapshot,
            chats: snapshot.chats.map((chat) =>
              chat.id === existing.id
                ? {
                    ...chat,
                    concepts: lesson.concepts,
                    title: chat.renamed ? chat.title : lesson.title,
                    messages: chat.messages.map((message, index) =>
                      index === 0 && message.role === "user" ? { ...message, text } : message,
                    ),
                  }
                : chat,
            ),
          }))
        }
        return existing.id
      }
      const now = new Date().toISOString()
      const chatId = id()
      const chat: Chat = {
        id: chatId,
        title: lesson.title,
        renamed: true,
        createdAt: now,
        updatedAt: now,
        projectId,
        lessonId,
        concepts: lesson.concepts,
        messages: [{ id: id(), role: "user", text, createdAt: now }],
      }
      update((snapshot) => ({
        ...snapshot,
        chats: [chat, ...snapshot.chats],
        projects: snapshot.projects.map((item) =>
          item.id === projectId ? mapLesson(item, lessonId, (row) => ({ ...row, chatId })) : item,
        ),
      }))
      return chatId
    },
    appendMessage: (chatId, message) =>
      update((current) => ({
        ...current,
        chats: current.chats.map((chat) => {
          if (chat.id !== chatId) return chat
          const title = !chat.renamed && message.role === "user" && chat.messages.length === 0 ? titleFrom(message.text) : chat.title
          return { ...chat, title, updatedAt: message.createdAt, messages: [...chat.messages, message] }
        }),
      })),
    setQuiz: (chatId, messageId, quiz) =>
      update((current) => ({
        ...current,
        chats: current.chats.map((chat) =>
          chat.id === chatId
            ? {
                ...chat,
                messages: chat.messages.map((message) =>
                  message.id === messageId && message.role === "lesson" ? { ...message, quiz } : message,
                ),
              }
            : chat,
        ),
      })),
    recordOutcome: (chatId, messageId, clicked) =>
      update((current) => {
        const chat = current.chats.find((item) => item.id === chatId)
        const message = chat?.messages.find((item) => item.id === messageId)
        if (!message || message.role !== "lesson" || message.quiz.recorded || !current.profile) return current
        const analogyCorrect = message.lesson.analogyQuestions.filter((item, index) => message.quiz.analogy[index] === item.correctIndex).length
        const plainCorrect = message.lesson.plainQuestions.filter((item, index) => message.quiz.plain[index] === item.correctIndex).length
        const reward = rewardFor(
          analogyCorrect,
          message.lesson.analogyQuestions.length,
          plainCorrect,
          message.lesson.plainQuestions.length,
          clicked,
        )
        const domains = { ...current.stats.domains, [message.domainKey]: bump(current.stats.domains[message.domainKey], reward) }
        const styles = { ...current.stats.styles, [message.style]: bump(current.stats.styles[message.style], reward) }
        return {
          ...current,
          stats: { domains, styles },
          chats: current.chats.map((item) =>
            item.id !== chatId
              ? item
              : {
                  ...item,
                  messages: item.messages.map((entry) =>
                    entry.id === messageId && entry.role === "lesson"
                      ? { ...entry, quiz: { ...entry.quiz, clicked, recorded: true } }
                      : entry,
                  ),
                },
          ),
        }
      }),
    renameChat: (chatId, title) =>
      update((current) => {
        const chat = current.chats.find((item) => item.id === chatId)
        const trimmed = title.trim()
        if (!chat || !trimmed) return current
        return {
          ...current,
          chats: current.chats.map((item) => (item.id === chatId ? { ...item, title: trimmed, renamed: true } : item)),
          projects:
            chat.projectId && chat.lessonId
              ? current.projects.map((project) =>
                  project.id === chat.projectId ? mapLesson(project, chat.lessonId!, (lesson) => ({ ...lesson, title: trimmed })) : project,
                )
              : current.projects,
        }
      }),
    deleteChat: (chatId) =>
      update((current) => {
        const chat = current.chats.find((item) => item.id === chatId)
        return {
          ...current,
          chats: current.chats.filter((item) => item.id !== chatId),
          projects:
            chat?.projectId && chat.lessonId
              ? current.projects.map((project) =>
                  project.id === chat.projectId
                    ? mapLesson(project, chat.lessonId!, (lesson) => ({ ...lesson, chatId: undefined }))
                    : project,
                )
              : current.projects,
        }
      }),
    addProject: (project) => update((current) => ({ ...current, projects: [project, ...current.projects] })),
    updateProject: (projectId, recipe) =>
      update((current) => ({
        ...current,
        projects: current.projects.map((project) => (project.id === projectId ? recipe(project) : project)),
      })),
    renameProject: (projectId, title) =>
      update((current) => ({
        ...current,
        projects: current.projects.map((project) => (project.id === projectId ? { ...project, title: title.trim() || project.title } : project)),
      })),
    deleteProject: (projectId) =>
      update((current) => ({
        ...current,
        projects: current.projects.filter((project) => project.id !== projectId),
        chats: current.chats.filter((chat) => chat.projectId !== projectId),
      })),
    acceptDataNotice: () =>
      update((current) =>
        current.dataNoticeAcceptedAt ? current : { ...current, dataNoticeAcceptedAt: new Date().toISOString() },
      ),
    replaceAll: (next) => {
      const safe: Persisted = {
        theme: next.theme === "light" ? "light" : "dark",
        profile: withFields(next.profile ?? null),
        chats: next.chats ?? [],
        projects: next.projects ?? [],
        stats: next.stats ?? EMPTY.stats,
        dataNoticeAcceptedAt: typeof next.dataNoticeAcceptedAt === "string" ? next.dataNoticeAcceptedAt : null,
      }
      persist(safe)
      setState(safe)
    },
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

function mapLesson(project: Project, lessonId: string, recipe: (lesson: PlanLesson) => PlanLesson): Project {
  return {
    ...project,
    sections: project.sections.map((section) => ({
      ...section,
      lessons: section.lessons.map((lesson) => (lesson.id === lessonId ? recipe(lesson) : lesson)),
    })),
  }
}

export function useStore() {
  const value = useContext(StoreContext)
  if (!value) throw new Error("Store missing")
  return value
}

export function useTheme(): ThemeMode {
  return useStore().theme
}
