import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { PanelLeft, Trash2, X } from "lucide-react"
import { Foot, Gate, TopBar } from "../components/TopBar.tsx"
import { Shell, useOpenSidebar } from "../components/Shell.tsx"
import { DataNotice } from "../components/DataNotice.tsx"
import { ApiError, generate } from "../lib/api.ts"
import { useStore } from "../lib/store.tsx"
import { id } from "../../shared/text.ts"
import type { PlanSection, Project } from "../../shared/types.ts"

const OUTLINE = `cs162 from berk:
* fundamentals of OS
* process, interrupts, sys calls
* fork, i/o
* device drivers, sockets, ipc, concurrency
* synchronization
* mutex, locks, semaphores
* monitors, readers/writers
* scheduling
* memory (addr translation, virtualization, demand paging)`

export function Plan() {
  const { profile, projects, dataNoticeAcceptedAt, deleteProject } = useStore()
  const [course, setCourse] = useState("")
  const [outline, setOutline] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const { addProject } = useStore()
  useEffect(() => {
    document.title = "Lesson plans · Lore AI"
  }, [])

  async function build() {
    if (!profile || !dataNoticeAcceptedAt || course.trim().length < 2) return
    setBusy(true)
    setError("")
    try {
      const data = await generate({ task: "plan", course: course.trim(), outline, fields: profile.fields ?? { general: profile.skill } })
      const project: Project = {
        id: id(),
        title: String(data.title ?? course),
        course: String(data.course ?? course),
        summary: String(data.summary ?? ""),
        createdAt: new Date().toISOString(),
        sections: (data.sections as PlanSection[]) ?? [],
      }
      addProject(project)
      navigate(`/plan/${project.id}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "The plan failed.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <TopBar />
      <main className="page">
        <p className="eyebrow">Plan</p>
        <h1 className="hero" style={{ fontSize: 40, maxWidth: "16ch" }}>A whole course, one lesson at a time</h1>
        <p className="lede" style={{ fontSize: 16 }}>
          Name a course or paste the syllabus. You get a list of lessons you can edit before any of them are taught. Each lesson stays in one world.
        </p>
        {!profile ? (
          <Gate />
        ) : !dataNoticeAcceptedAt ? (
          <DataNotice />
        ) : (
          <section className="section">
            <h2>Break a course into lessons</h2>
            <div className="stack">
              <label>
                <span className="lbl">Course</span>
                <input className="field" value={course} placeholder="CS162, UC Berkeley" onChange={(event) => setCourse(event.target.value)} />
              </label>
              <label>
                <span className="lbl">Outline or syllabus</span>
                <textarea className="area" value={outline} placeholder={OUTLINE} onChange={(event) => setOutline(event.target.value)} />
              </label>
            </div>
            <p className="fine">A real course follows that syllabus. Add a bullet when a topic has to stay, by name.</p>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="actions">
              <button type="button" className="btn btn-primary" disabled={busy || course.trim().length < 2} onClick={() => void build()}>
                {busy ? "Building the plan" : "Build the plan"}
              </button>
            </div>
          </section>
        )}
        {projects.length > 0 && (
          <section className="section">
            <h2>Your plans</h2>
            <div className="list">
              {projects.map((project) => (
                <div className="list-row" key={project.id}>
                  <Link to={`/plan/${project.id}`}>
                    <span className="row-title">{project.title}</span>
                    <span className="meta">{project.sections.reduce((sum, section) => sum + section.lessons.length, 0)} lessons</span>
                  </Link>
                  <button type="button" className="mini" aria-label={`Delete ${project.title}`} onClick={() => deleteProject(project.id)}>
                    <Trash2 size={14} strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
        <Foot />
      </main>
    </>
  )
}

export function PlanDetail() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const { projects, updateProject, renameProject, deleteProject, ensureLessonChat } = useStore()
  const project = projects.find((item) => item.id === projectId)
  useEffect(() => {
    document.title = project ? `${project.title} · Lore AI` : "Lesson plan · Lore AI"
  }, [project])
  if (!project) {
    return (
      <Shell>
        <header className="chat-top wide">
          <PlanMenu />
        </header>
        <div className="transcript">
          <div className="column plan-column">
            <h1>This plan is gone</h1>
            <Link to="/plan">Back to plans</Link>
          </div>
        </div>
      </Shell>
    )
  }
  const lessons = project.sections.flatMap((section) => section.lessons)
  const started = lessons.filter((lesson) => lesson.chatId).length
  let number = 0

  return (
    <Shell>
      <header className="chat-top wide">
        <PlanMenu />
        <input className="quiet-input chat-title" aria-label="Plan title" value={project.title} onChange={(event) => renameProject(project.id, event.target.value)} />
        <button
          type="button"
          className="text-btn danger"
          onClick={() => {
            deleteProject(project.id)
            navigate("/")
          }}
        >
          Delete plan
        </button>
      </header>
      <div className="transcript">
      <div className="column plan-column">
        <p className="eyebrow">{lessons.length} lessons · {started} opened</p>
        <p className="lede" style={{ fontSize: 16 }}>{project.summary}</p>
        <p className="fine">Each lesson opens as its own chat under this plan. Edit a row before you open it. Each one picks its own world.</p>
        {project.sections.map((section) => (
          <section key={section.id} className="plan-section">
            <input
              className="quiet-input"
              aria-label="Section title"
              value={section.title}
              onChange={(event) =>
                updateProject(project.id, (current) => ({
                  ...current,
                  sections: current.sections.map((item) => (item.id === section.id ? { ...item, title: event.target.value } : item)),
                }))
              }
            />
            {section.lessons.map((lesson) => {
              number += 1
              const index = number
              return (
                <article key={lesson.id} className="plan-row">
                  <span className="num">{index}</span>
                  <div>
                    <input
                      className="quiet-input"
                      aria-label="Lesson title"
                      value={lesson.title}
                      onChange={(event) => patchLesson(updateProject, project.id, lesson.id, { title: event.target.value })}
                    />
                    <textarea
                      className="quiet-area"
                      aria-label="Lesson summary"
                      value={lesson.summary}
                      onChange={(event) => patchLesson(updateProject, project.id, lesson.id, { summary: event.target.value })}
                    />
                    <div className="concept-row">
                      {lesson.concepts.map((concept) => (
                        <span className="concept" key={concept}>
                          {concept}
                          <button type="button" aria-label={`Remove ${concept}`} onClick={() => patchLesson(updateProject, project.id, lesson.id, { concepts: lesson.concepts.filter((item) => item !== concept) })}>
                            <X size={12} strokeWidth={1.5} />
                          </button>
                        </span>
                      ))}
                      <ConceptAdd
                        onAdd={(concept) => {
                          if (!lesson.concepts.includes(concept)) patchLesson(updateProject, project.id, lesson.id, { concepts: [...lesson.concepts, concept] })
                        }}
                      />
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        const chatId = ensureLessonChat(project.id, lesson.id)
                        if (chatId) navigate(`/learn/${chatId}`)
                      }}
                    >
                      Open lesson
                    </button>
                    <button
                      type="button"
                      className="text-btn danger"
                      onClick={() =>
                        updateProject(project.id, (current) => ({
                          ...current,
                          sections: current.sections.map((item) =>
                            item.id === section.id ? { ...item, lessons: item.lessons.filter((row) => row.id !== lesson.id) } : item,
                          ),
                        }))
                      }
                    >
                      Delete
                    </button>
                  </div>
                </article>
              )
            })}
            <button
              type="button"
              className="text-btn"
              style={{ marginTop: 8 }}
              onClick={() =>
                updateProject(project.id, (current) => ({
                  ...current,
                  sections: current.sections.map((item) =>
                    item.id === section.id
                      ? { ...item, lessons: [...item.lessons, { id: id(), title: "New lesson", summary: "What this sitting should teach.", concepts: ["topic", "the constraint"] }] }
                      : item,
                  ),
                }))
              }
            >
              Add a lesson
            </button>
          </section>
        ))}
        <Foot />
      </div>
      </div>
    </Shell>
  )
}

function PlanMenu() {
  const openSidebar = useOpenSidebar()
  return (
    <button type="button" className="icon-btn mobile-only" aria-label="Open chats" onClick={openSidebar}>
      <PanelLeft size={16} strokeWidth={1.5} />
    </button>
  )
}

function ConceptAdd({ onAdd }: { onAdd: (concept: string) => void }) {
  const [value, setValue] = useState("")
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        const concept = value.trim()
        if (!concept) return
        onAdd(concept)
        setValue("")
      }}
    >
      <input className="field" aria-label="Add a concept" placeholder="Add a concept" value={value} onChange={(event) => setValue(event.target.value)} />
    </form>
  )
}

function patchLesson(
  updateProject: (id: string, recipe: (project: Project) => Project) => void,
  projectId: string,
  lessonId: string,
  patch: Partial<{ title: string; summary: string; concepts: string[] }>,
) {
  updateProject(projectId, (project) => ({
    ...project,
    sections: project.sections.map((section) => ({
      ...section,
      lessons: section.lessons.map((lesson) => (lesson.id === lessonId ? { ...lesson, ...patch } : lesson)),
    })),
  }))
}
