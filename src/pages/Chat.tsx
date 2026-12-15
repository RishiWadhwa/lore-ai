import { useEffect, useLayoutEffect, useState } from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { ArrowUp, PanelLeft } from "lucide-react"
import { Mark } from "../components/Mark.tsx"
import { Shell, useOpenSidebar } from "../components/Shell.tsx"
import { DataNotice } from "../components/DataNotice.tsx"
import { LessonView, blankQuiz } from "../components/LessonView.tsx"
import { ApiError, generate, LimitError } from "../lib/api.ts"
import { usageCap, usageMessage } from "../lib/usage.ts"
import { useStore } from "../lib/store.tsx"
import { teachBody } from "../lib/teach.ts"
import { id } from "../../shared/text.ts"
import { clampCount, isClarification } from "../../shared/quiz.ts"
import { domainOptions } from "../../shared/sampling.ts"
import type { Chat as ChatRecord, Lesson, StyleId } from "../../shared/types.ts"

const inflight = new Set<string>()
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

function finish(chatId: string) {
  inflight.delete(chatId)
  notify()
}

export function Chat() {
  const { chatId = "" } = useParams()
  const store = useStore()
  const chat = store.chats.find((item) => item.id === chatId)
  const [draft, setDraft] = useState("")
  const [analogyCount, setAnalogyCount] = useState(3)
  const [plainCount, setPlainCount] = useState(3)
  const [error, setError] = useState("")
  const [, setUsageTick] = useState(0)
  const cap = usageCap()
  const [, setPulse] = useState(0)
  const pending = inflight.has(chatId)
  const [anchorId, setAnchorId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState("")

  useEffect(() => {
    document.title = chat ? `${chat.title} · Lore AI` : "Learn · Lore AI"
  }, [chat?.id, chat?.title])

  useEffect(() => {
    setEditingTitle(false)
  }, [chat?.id])

  useEffect(() => {
    const listener = () => setPulse((value) => value + 1)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])

  useLayoutEffect(() => {
    const latest = [...(chat?.messages ?? [])].reverse().find((message) => message.role === "lesson" || message.role === "reply")
    if (latest) scrollMessageToTop(latest.id)
  }, [chat?.id])

  useLayoutEffect(() => {
    if (!anchorId) return
    scrollMessageToTop(anchorId)
    setAnchorId(null)
  }, [anchorId])

  useEffect(() => {
    if (!cap) return
    const timer = window.setInterval(() => setUsageTick((value) => value + 1), cap === "minute" ? 1000 : 30_000)
    return () => window.clearInterval(timer)
  }, [cap])

  useEffect(() => {
    if (!chat || !store.profile || !store.dataNoticeAcceptedAt || cap) return
    if (chat.messages.length !== 1 || chat.messages[0].role !== "user") return
    if (inflight.has(chat.id)) return
    setAnchorId(chat.messages[0].id)
    void send(chat, chat.messages[0].text)
  }, [chat?.id, store.dataNoticeAcceptedAt, cap])

  if (!store.profile) return <Navigate to="/onboarding" replace />

  async function send(current: ChatRecord, text: string) {
    if (!store.profile || !store.dataNoticeAcceptedAt || inflight.has(current.id) || usageCap()) return
    inflight.add(current.id)
    notify()
    setError("")
    try {
      const prior = [...current.messages].reverse().find((message) => message.role === "lesson")
      if (prior && prior.role === "lesson" && isClarification(text)) {
        const data = await generate({ task: "reply", question: text, lesson: prior.lesson })
        const replyId = id()
        store.appendMessage(current.id, { id: replyId, role: "reply", text: String(data.text ?? ""), createdAt: new Date().toISOString() })
        setAnchorId(replyId)
      } else {
        const payload = teachBody(current, store.profile, store.stats, text, { analogy: analogyCount, plain: plainCount })
        const data = await generate(payload)
        const lesson = data.lesson as Lesson
        const lessonId = id()
        store.appendMessage(current.id, {
          id: lessonId,
          role: "lesson",
          lesson,
          quiz: blankQuiz(lesson),
          createdAt: new Date().toISOString(),
          domainKey: String(payload.domainKey),
          style: payload.style as StyleId,
          rung: Number(payload.rung),
        })
        setAnchorId(lessonId)
      }
    } catch (err) {
      if (!(err instanceof LimitError)) setError(err instanceof ApiError ? err.message : "The lesson failed.")
    } finally {
      finish(current.id)
      setUsageTick((value) => value + 1)
    }
  }

  function submit() {
    if (!chat || pending || cap) return
    const text = draft.trim()
    if (!text) return
    const message = { id: id(), role: "user" as const, text, createdAt: new Date().toISOString() }
    store.appendMessage(chat.id, message)
    setAnchorId(message.id)
    setDraft("")
    void send({ ...chat, messages: [...chat.messages, message] }, text)
  }

  const worlds = domainOptions(store.profile).map((option) => option.tag)

  return (
    <Shell>
        <header className="chat-top">
          <MenuButton />
          <Link to="/" className="brand mobile-only" aria-label="Lore AI home">
            <Mark size={28} />
          </Link>
          {editingTitle && chat ? (
            <input
              className="rename chat-title-input"
              value={titleDraft}
              autoFocus
              aria-label="Chat name"
              onChange={(event) => setTitleDraft(event.target.value)}
              onBlur={(event) => {
                const field = event.target instanceof HTMLInputElement ? event.target : null
                if (!field || field.dataset.cancel === "1") {
                  setEditingTitle(false)
                  return
                }
                store.renameChat(chat.id, field.value)
                setEditingTitle(false)
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  store.renameChat(chat.id, event.currentTarget.value)
                  setEditingTitle(false)
                }
                if (event.key === "Escape") {
                  event.currentTarget.dataset.cancel = "1"
                  setEditingTitle(false)
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="chat-title"
              onClick={() => {
                if (!chat) return
                setTitleDraft(chat.title)
                setEditingTitle(true)
              }}
            >
              {chat?.title ?? "New question"}
            </button>
          )}
        </header>
        <div className="transcript">
          <div className="column">
            {!chat && (
              <div className="empty">
                This chat is gone. <Link to="/">Back home</Link>
              </div>
            )}
            {chat && chat.messages.length === 0 && (
              <div className="ask-empty">
                <Mark size={64} />
                <h2>Ask it here</h2>
                <p className="lede" style={{ fontSize: 16 }}>
                  {`It comes back inside ${worlds.slice(0, 3).join(", ")}${worlds.length > 3 ? ", or another world you picked" : ""}. One world per lesson.`}
                </p>
              </div>
            )}
            {chat?.messages.map((message) => (
              <div id={`m-${message.id}`} key={message.id} style={{ marginTop: 24 }}>
                {message.role === "user" && <div className="bubble">{message.text}</div>}
                {message.role === "reply" && <p style={{ maxWidth: "68ch" }}>{message.text}</p>}
                {message.role === "lesson" && (
                  <LessonView
                    lesson={message.lesson}
                    quiz={message.quiz}
                    onChange={(quiz) => store.setQuiz(chat.id, message.id, quiz)}
                    onRate={(clicked) => store.recordOutcome(chat.id, message.id, clicked)}
                  />
                )}
              </div>
            ))}
            {pending && <p className="status">Writing the lesson</p>}
            {error && (
              <div className="error" role="alert">
                <p>{error}</p>
                <button
                  type="button"
                  className="text-btn error-retry"
                  onClick={() => {
                    if (cap) return
                    const last = [...(chat?.messages ?? [])].reverse().find((message) => message.role === "user")
                    if (chat && last && last.role === "user") void send(chat, last.text)
                  }}
                >
                  Try again
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="composer-wrap">
          {!store.dataNoticeAcceptedAt ? (
            <div className="column">
              <DataNotice />
            </div>
          ) : (
          <form
            className="column"
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
          >
            {cap && <p className="limit-banner" role="status">{usageMessage(cap)}</p>}
            <div className="composer">
              <textarea
                aria-label="Message"
                rows={1}
                placeholder="Ask a question, or ask for another analogy"
                value={draft}
                disabled={!chat || !!cap}
                onChange={(event) => {
                  setDraft(event.target.value)
                  const el = event.target
                  el.style.height = "0px"
                  el.style.height = `${Math.min(el.scrollHeight, 160)}px`
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault()
                    submit()
                  }
                }}
              />
              <div className="composer-bar">
                <div className="counts">
                  <CountField label="Plain" value={plainCount} onChange={setPlainCount} />
                  <CountField label="Analogy" value={analogyCount} onChange={setAnalogyCount} />
                </div>
                <button type="submit" className="send" aria-label="Send" disabled={!chat || pending || !!cap || !draft.trim()}>
                  <ArrowUp size={16} strokeWidth={1.5} />
                </button>
              </div>
            </div>
            <p className="hint">
              <kbd>Enter</kbd> to send. Up to 10 of each.
            </p>
          </form>
          )}
          <p className="copyright">
            <Link to="/privacy">Privacy</Link>
            {" · "}
            <Link to="/terms">Terms</Link>
            {" · © 2026 Rishi Wadhwa"}
          </p>
        </div>
    </Shell>
  )
}

function MenuButton() {
  const openSidebar = useOpenSidebar()
  return (
    <button type="button" className="icon-btn mobile-only" aria-label="Open chats" onClick={openSidebar}>
      <PanelLeft size={16} strokeWidth={1.5} />
    </button>
  )
}

function scrollMessageToTop(messageId: string) {
  const node = document.getElementById(`m-${messageId}`)
  const scroller = node?.closest(".transcript")
  if (!node || !(scroller instanceof HTMLElement)) return
  const top = node.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
  scroller.scrollTo({ top: Math.max(0, top - 12) })
}

function CountField({ label, value, onChange }: { label: string; value: number; onChange: (next: number) => void }) {
  return (
    <label className="count">
      {label}
      <button type="button" aria-label={`Fewer ${label} questions`} disabled={value <= 1} onClick={() => onChange(clampCount(value - 1))}>
        −
      </button>
      <input
        aria-label={`${label} questions`}
        inputMode="numeric"
        value={value}
        onChange={(event) => {
          if (event.target.value.trim() === "") return
          onChange(clampCount(Number(event.target.value)))
        }}
      />
      <button type="button" aria-label={`More ${label} questions`} disabled={value >= 10} onClick={() => onChange(clampCount(value + 1))}>
        +
      </button>
    </label>
  )
}

