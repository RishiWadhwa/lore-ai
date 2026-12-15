import { useEffect } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Trash2 } from "lucide-react"
import { Mark } from "../components/Mark.tsx"
import { Foot, Gate, TopBar } from "../components/TopBar.tsx"
import { useStore } from "../lib/store.tsx"
import { TRY_QUESTIONS } from "../../shared/worlds.ts"
import { confidence, domainOptions } from "../../shared/sampling.ts"

export function Home() {
  const navigate = useNavigate()
  const { profile, chats, projects, stats, startChat, startBlankChat, deleteProject } = useStore()
  useEffect(() => {
    document.title = "Lore AI · any engineering question, explained through what you love"
  }, [])

  function ask(question: string) {
    if (!profile) {
      navigate("/onboarding")
      return
    }
    navigate(`/learn/${startChat(question)}`)
  }

  const questions = chats.filter((chat) => !chat.projectId)
  const learned = learnedRows(stats, profile)

  function openChat() {
    const latest = questions[0]
    if (latest) {
      navigate(`/learn/${latest.id}`)
      return
    }
    navigate(`/learn/${startBlankChat()}`)
  }

  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <TopBar />
      <main id="content" className="page">
        <div className="hero-lockup">
          <div>
            <p className="eyebrow">For the course you're in</p>
            <h1 className="hero">Ask anything. Get it back in a world you already know</h1>
          </div>
          <Mark size={168} />
        </div>
        <p className="lede">
          A circuit, a control loop, a wing, an algorithm, a term you keep hearing. Lore AI answers it as a short lesson inside your own world, then checks whether it actually landed.
        </p>
        {profile ? (
          <>
            <p className="world-line">Your worlds are {domainOptions(profile).map((option) => option.tag).join(", ")}.</p>
            <div className="actions">
              <button type="button" className="btn btn-primary btn-tall" onClick={openChat}>
                Open chat
              </button>
              <Link className="btn btn-secondary btn-tall" to="/plan">
                New lesson plan
              </Link>
            </div>
          </>
        ) : (
          <Gate />
        )}
        <p className="fine">
          {profile ? (
            <Link to="/onboarding">Edit your profile</Link>
          ) : (
            <>
              You can <Link to="/onboarding">edit your profile</Link> any time. No account; everything stays in this browser.
            </>
          )}
        </p>
        <section className="section">
          <h2>Try one</h2>
          <div className="chips">
            {TRY_QUESTIONS.map((question) => (
              <button key={question} type="button" className="chip" onClick={() => ask(question)}>
                {question}
              </button>
            ))}
          </div>
        </section>
        <section className="section">
          <h2>Your questions</h2>
          {questions.length === 0 ? (
            <div className="empty">Nothing asked yet</div>
          ) : (
            <div className="list">
              {questions.map((chat) => (
                <Link key={chat.id} to={`/learn/${chat.id}`}>
                  <span className="row-title">{chat.title}</span>
                  <span className="meta">{chat.messages.length} messages</span>
                </Link>
              ))}
            </div>
          )}
        </section>
        {projects.length > 0 && (
          <section className="section">
            <h2>Lesson plans</h2>
            <div className="list">
              {projects.map((project) => (
                <div className="list-row" key={project.id}>
                  <Link to={`/plan/${project.id}`}>
                    <span className="row-title">{project.title}</span>
                    <span className="meta">{countLessons(project.sections)} lessons</span>
                  </Link>
                  <button type="button" className="mini" aria-label={`Delete ${project.title}`} onClick={() => deleteProject(project.id)}>
                    <Trash2 size={14} strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
        <section className="section">
          <h2>What works for you</h2>
          <p className="sub">From your check answers and whether it clicked. Not from what you said you liked.</p>
          {learned.length === 0 ? (
            <div className="empty">This fills in after your first lesson</div>
          ) : (
            <div className="list">
              {learned.slice(0, 3).map((row) => (
                <div className="row" key={row.key}>
                  <span className="row-title">{row.label}</span>
                  <span className="meta">
                    {row.lessons} {row.lessons === 1 ? "lesson" : "lessons"} · {confidence(row.lessons)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
        <Foot />
      </main>
    </>
  )
}

function countLessons(sections: { lessons: unknown[] }[]) {
  return sections.reduce((sum, section) => sum + section.lessons.length, 0)
}

export function learnedRows(
  stats: { domains: Record<string, { lessons: number; success: number; failure: number }>; styles: Record<string, { lessons: number; success: number; failure: number }> },
  profile: { worlds: { id: string; label: string; tags: { id: string; label: string }[] }[] } | null,
) {
  const labels = new Map<string, string>()
  for (const world of profile?.worlds ?? []) {
    labels.set(`${world.id}:*`, world.label)
    for (const tag of world.tags) labels.set(`${world.id}:${tag.id}`, tag.label)
  }
  const styleNames: Record<string, string> = { story: "Story", steps: "Step-by-step", compare: "Compare and contrast" }
  const rows = [
    ...Object.entries(stats.domains).map(([key, stat]) => ({ key, label: labels.get(key) ?? key, ...stat })),
    ...Object.entries(stats.styles).map(([key, stat]) => ({ key, label: styleNames[key] ?? key, ...stat })),
  ]
  return rows.filter((row) => row.lessons > 0).sort((a, b) => b.lessons - a.lessons || b.success - a.success)
}
