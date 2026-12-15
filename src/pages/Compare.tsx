import { useEffect, useState } from "react"
import { Foot, Gate, TopBar } from "../components/TopBar.tsx"
import { DataNotice } from "../components/DataNotice.tsx"
import { LessonView, blankQuiz } from "../components/LessonView.tsx"
import { ApiError, generate } from "../lib/api.ts"
import { useStore } from "../lib/store.tsx"
import { bestKey, domainOptions } from "../../shared/sampling.ts"
import type { Lesson, Profile, QuizProgress } from "../../shared/types.ts"

const PRESETS: { id: string; label: string; profile: Profile; domainKey: string }[] = [
  {
    id: "cook",
    label: "Home cook",
    domainKey: "cooking:bake",
    profile: {
      skill: "shaky",
      style: "story",
      worlds: [
        {
          id: "cooking",
          label: "Cooking",
          pack: [],
          tags: [{ id: "bake", label: "Baking", pack: [{ id: "pan", entity: "sheet pan", description: "a weeknight tray of vegetables" }] }],
        },
      ],
    },
  },
  {
    id: "football",
    label: "Football fan",
    domainKey: "football:match",
    profile: {
      skill: "shaky",
      style: "compare",
      worlds: [
        {
          id: "football",
          label: "Football",
          pack: [],
          tags: [{ id: "match", label: "Matchday", pack: [{ id: "box", entity: "the back line", description: "the last defenders before goal" }] }],
        },
      ],
    },
  },
  {
    id: "music",
    label: "Music producer",
    domainKey: "music:prod",
    profile: {
      skill: "solid",
      style: "steps",
      worlds: [
        {
          id: "music",
          label: "Music",
          pack: [],
          tags: [{ id: "prod", label: "Music production", pack: [{ id: "loop", entity: "a four-bar loop", description: "the bar you repeat while you build a track" }] }],
        },
      ],
    },
  },
]

export function Compare() {
  const { profile, stats, dataNoticeAcceptedAt } = useStore()
  const [question, setQuestion] = useState("Why does Dijkstra break on negative edge weights?")
  const [presetId, setPresetId] = useState(PRESETS[0].id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [left, setLeft] = useState<Lesson | null>(null)
  const [right, setRight] = useState<Lesson | null>(null)
  const [leftQuiz, setLeftQuiz] = useState<QuizProgress | null>(null)
  const [rightQuiz, setRightQuiz] = useState<QuizProgress | null>(null)
  useEffect(() => {
    document.title = "Compare two profiles · Lore AI"
  }, [])

  async function run() {
    if (!profile || !dataNoticeAcceptedAt) return
    const options = domainOptions(profile)
    if (options.length === 0) return
    const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0]
    const yours = bestKey(options.map((option) => option.key), stats.domains)
    setBusy(true)
    setError("")
    try {
      const [a, b] = await Promise.all([
        generate(body(question, profile, yours)),
        generate(body(question, preset.profile, preset.domainKey)),
      ])
      const lessonA = a.lesson as Lesson
      const lessonB = b.lesson as Lesson
      setLeft(lessonA)
      setRight(lessonB)
      setLeftQuiz(blankQuiz(lessonA))
      setRightQuiz(blankQuiz(lessonB))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "The comparison failed.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <TopBar />
      <main className="page wide">
        <p className="eyebrow">Side by side</p>
        <h1 className="hero" style={{ fontSize: 40, maxWidth: "16ch" }}>Same question, two learners</h1>
        <p className="lede" style={{ fontSize: 16 }}>
          Both get the same question. Only the world, the style, and where the explanation starts are different.
        </p>
        {!profile ? (
          <Gate />
        ) : !dataNoticeAcceptedAt ? (
          <DataNotice />
        ) : (
          <>
            <section className="section">
              <label>
                <span className="lbl">The question</span>
                <textarea className="area" style={{ minHeight: 96 }} value={question} onChange={(event) => setQuestion(event.target.value)} />
              </label>
              <p className="lbl" style={{ marginTop: 16 }}>Second learner</p>
              <div className="presets">
                {PRESETS.map((preset) => (
                  <button key={preset.id} type="button" className="tag" aria-pressed={preset.id === presetId} onClick={() => setPresetId(preset.id)}>
                    {preset.label}
                  </button>
                ))}
              </div>
              {error && <p className="error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
              <div className="actions">
                <button type="button" className="btn btn-primary" disabled={busy || question.trim().length < 3} onClick={() => void run()}>
                  {busy ? "Writing both lessons" : "Generate comparison"}
                </button>
              </div>
              <p className="fine">These checks stay on this page. They are not saved to your progress.</p>
            </section>
            {(left || right) && leftQuiz && rightQuiz && left && right && (
              <div className="compare">
                <section className="column-card">
                  <p className="kicker">You</p>
                  <LessonView lesson={left} quiz={leftQuiz} onChange={setLeftQuiz} />
                </section>
                <section className="column-card">
                  <p className="kicker">{PRESETS.find((item) => item.id === presetId)?.label}</p>
                  <LessonView lesson={right} quiz={rightQuiz} onChange={setRightQuiz} />
                </section>
              </div>
            )}
          </>
        )}
        <Foot />
      </main>
    </>
  )
}

function body(question: string, profile: Profile, domainKey: string) {
  return {
    task: "teach",
    question,
    profile,
    domainKey,
    analogyCount: 2,
    plainCount: 2,
    skill: profile.skill,
    fields: profile.fields ?? { general: profile.skill },
    style: profile.style,
    rung: 2,
    concepts: [],
    history: [],
  }
}
