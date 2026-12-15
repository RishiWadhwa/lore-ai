import { createContext, useContext, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react"
import { Link, NavLink, useNavigate, useParams } from "react-router-dom"
import { Moon, Pencil, Plus, Sun, Trash2, User } from "lucide-react"
import { Mark, Wordmark } from "./Mark.tsx"
import { useStore } from "../lib/store.tsx"

const SIDEBAR_KEY = "loreai.sidebar"
const MIN_SIDEBAR = 220
const MAX_SIDEBAR = 480

const OpenSidebar = createContext<() => void>(() => {})

export function useOpenSidebar() {
  return useContext(OpenSidebar)
}

function clampWidth(value: number) {
  return Math.min(MAX_SIDEBAR, Math.max(MIN_SIDEBAR, Math.round(value)))
}

export function Shell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [width, setWidth] = useState(() => {
    const saved = Number(localStorage.getItem(SIDEBAR_KEY))
    return clampWidth(Number.isFinite(saved) && saved > 0 ? saved : 260)
  })
  const widthRef = useRef(width)
  widthRef.current = width

  function persist(next: number) {
    const clamped = clampWidth(next)
    widthRef.current = clamped
    setWidth(clamped)
    localStorage.setItem(SIDEBAR_KEY, String(clamped))
    return clamped
  }

  function startResize(event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault()
    const startX = event.clientX
    const start = widthRef.current
    document.body.classList.add("resizing")
    function move(next: PointerEvent) {
      const value = clampWidth(start + next.clientX - startX)
      widthRef.current = value
      setWidth(value)
    }
    function stop(next: PointerEvent) {
      document.body.classList.remove("resizing")
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", stop)
      persist(start + next.clientX - startX)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", stop)
  }

  return (
    <OpenSidebar.Provider value={() => setOpen(true)}>
      <div className="shell" style={{ ["--sidebar" as string]: `${width}px` }}>
        {open && <button type="button" className="backdrop" aria-label="Close chats" onClick={() => setOpen(false)} />}
        <Sidebar open={open} onNavigate={() => setOpen(false)} />
        <button
          type="button"
          className="side-resize"
          aria-label="Resize sidebar"
          aria-orientation="vertical"
          aria-valuemin={MIN_SIDEBAR}
          aria-valuemax={MAX_SIDEBAR}
          aria-valuenow={width}
          onPointerDown={startResize}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") persist(widthRef.current - 16)
            if (event.key === "ArrowRight") persist(widthRef.current + 16)
          }}
        />
        <div className="chat-main">{children}</div>
      </div>
    </OpenSidebar.Provider>
  )
}

function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const navigate = useNavigate()
  const { chatId = "", projectId = "" } = useParams()
  const { chats, projects, theme, toggleTheme, startBlankChat, ensureLessonChat, renameChat, renameProject, deleteChat, deleteProject } = useStore()
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState("")
  const questions = chats.filter((chat) => !chat.projectId)

  function commitRename(value = renameValue) {
    if (!renaming) return
    const project = projects.find((item) => item.id === renaming)
    if (project) renameProject(renaming, value)
    else renameChat(renaming, value)
    setRenaming(null)
  }

  return (
    <aside className={open ? "sidebar open" : "sidebar"}>
      <Link to="/" className="brand" onClick={onNavigate}>
        <Mark size={40} />
        <Wordmark />
      </Link>
      <button
        type="button"
        className="btn btn-secondary"
        style={{ marginTop: 16, width: "100%" }}
        onClick={() => {
          onNavigate()
          navigate(`/learn/${startBlankChat()}`)
        }}
      >
        <Plus size={16} strokeWidth={1.5} /> New question
      </button>
      <Link to="/plan" className="btn btn-secondary" style={{ marginTop: 8, width: "100%" }} onClick={onNavigate}>
        New lesson plan
      </Link>
      <div className="side-scroll">
        <p className="side-label">Questions</p>
        {questions.length === 0 && <p className="caption" style={{ padding: "0 8px" }}>Nothing yet</p>}
        {questions.map((chat) => (
          <SideRow
            key={chat.id}
            label={chat.title}
            active={chat.id === chatId}
            renaming={renaming === chat.id}
            renameValue={renameValue}
            onRenameValue={setRenameValue}
            onCommit={commitRename}
            onCancel={() => setRenaming(null)}
            onOpen={() => {
              onNavigate()
              navigate(`/learn/${chat.id}`)
            }}
            onStartRename={() => {
              setRenaming(chat.id)
              setRenameValue(chat.title)
            }}
            onDelete={() => {
              if (chat.id === chatId) {
                const nextChat = questions.find((item) => item.id !== chat.id)
                if (nextChat) navigate(`/learn/${nextChat.id}`, { replace: true })
                else if (projects[0]) navigate(`/plan/${projects[0].id}`, { replace: true })
                else navigate(`/learn/${startBlankChat()}`, { replace: true })
              }
              deleteChat(chat.id)
            }}
          />
        ))}
        <p className="side-label">Plans</p>
        {projects.length === 0 && <p className="caption" style={{ padding: "0 8px" }}>A syllabus becomes a plan</p>}
        {projects.map((project) => {
          const lessons = project.sections.flatMap((section) => section.lessons)
          return (
            <div key={project.id}>
              <div className="side-item">
                {renaming === project.id ? (
                  <input
                    className="rename"
                    value={renameValue}
                    autoFocus
                    aria-label="Rename plan"
                    onChange={(event) => setRenameValue(event.target.value)}
                    onBlur={(event) => {
                      const field = event.target instanceof HTMLInputElement ? event.target : null
                      if (!field || field.dataset.cancel === "1") {
                        setRenaming(null)
                        return
                      }
                      commitRename(field.value)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") commitRename(event.currentTarget.value)
                      if (event.key === "Escape") {
                        event.currentTarget.dataset.cancel = "1"
                        setRenaming(null)
                      }
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className={project.id === projectId ? "side-row active" : "side-row"}
                    onClick={() => {
                      onNavigate()
                      navigate(`/plan/${project.id}`)
                    }}
                  >
                    <span>{project.title}</span>
                  </button>
                )}
                <span className="side-actions">
                  <button type="button" className="mini" aria-label={`Rename ${project.title}`} onClick={() => { setRenaming(project.id); setRenameValue(project.title) }}>
                    <Pencil size={14} strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    className="mini"
                    aria-label={`Delete ${project.title}`}
                    onClick={() => {
                      const viewing = project.id === projectId || lessons.some((lesson) => lesson.chatId === chatId)
                      deleteProject(project.id)
                      if (viewing) navigate("/")
                    }}
                  >
                    <Trash2 size={14} strokeWidth={1.5} />
                  </button>
                </span>
              </div>
              {lessons.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  className={lesson.chatId === chatId ? "side-sub active" : "side-sub"}
                  onClick={() => {
                    const next = ensureLessonChat(project.id, lesson.id)
                    onNavigate()
                    if (next) navigate(`/learn/${next}`)
                  }}
                >
                  <span>{lesson.title}</span>
                </button>
              ))}
            </div>
          )
        })}
      </div>
      <nav className="side-links" aria-label="Sections">
        <Link to="/" onClick={onNavigate}>Learn</Link>
        <Link to="/plan" onClick={onNavigate}>Plan</Link>
        <Link to="/dashboard" onClick={onNavigate}>Progress</Link>
        <span className="side-tools">
          <NavLink to="/onboarding" className="icon-btn" aria-label="Profile" onClick={onNavigate}>
            <User size={16} strokeWidth={1.5} />
          </NavLink>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          >
            {theme === "dark" ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
          </button>
        </span>
      </nav>
    </aside>
  )
}

function SideRow({
  label,
  active,
  renaming,
  renameValue,
  onRenameValue,
  onCommit,
  onCancel,
  onOpen,
  onStartRename,
  onDelete,
}: {
  label: string
  active: boolean
  renaming: boolean
  renameValue: string
  onRenameValue: (value: string) => void
  onCommit: (value: string) => void
  onCancel: () => void
  onOpen: () => void
  onStartRename: () => void
  onDelete: () => void
}) {
  return (
    <div className="side-item">
      {renaming ? (
        <input
          className="rename"
          value={renameValue}
          autoFocus
          aria-label="Rename chat"
          onChange={(event) => onRenameValue(event.target.value)}
          onBlur={(event) => {
            const field = event.target instanceof HTMLInputElement ? event.target : null
            if (!field || field.dataset.cancel === "1") {
              onCancel()
              return
            }
            onCommit(field.value)
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") onCommit(event.currentTarget.value)
            if (event.key === "Escape") {
              event.currentTarget.dataset.cancel = "1"
              onCancel()
            }
          }}
        />
      ) : (
        <button type="button" className={active ? "side-row active" : "side-row"} onClick={onOpen}>
          <span>{label}</span>
        </button>
      )}
      <span className="side-actions">
        <button type="button" className="mini" aria-label={`Rename ${label}`} onClick={onStartRename}>
          <Pencil size={14} strokeWidth={1.5} />
        </button>
        <button type="button" className="mini" aria-label={`Delete ${label}`} onClick={onDelete}>
          <Trash2 size={14} strokeWidth={1.5} />
        </button>
      </span>
    </div>
  )
}
