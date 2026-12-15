import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Check, Plus, X } from "lucide-react"
import { DataNotice } from "../components/DataNotice.tsx"
import { Foot, TopBar } from "../components/TopBar.tsx"
import { useStore } from "../lib/store.tsx"
import { WORLDS } from "../../shared/worlds.ts"
import { id } from "../../shared/text.ts"
import { FIELDS } from "../../shared/fields.ts"
import type { FieldId, SelectedWorld, SkillLevel, StyleId } from "../../shared/types.ts"

const SKILLS: { id: SkillLevel; title: string; body: string }[] = [
  { id: "new", title: "New to it", body: "I haven't really used this" },
  { id: "shaky", title: "Shaky", body: "I've seen it, and it hasn't stuck" },
  { id: "solid", title: "Solid", body: "I can use it with a reference" },
]

function knownCount(worlds: SelectedWorld[]) {
  return worlds.reduce((sum, world) => sum + (world.tags.length || 1), 0)
}

const STYLES: { id: StyleId; title: string; body: string }[] = [
  { id: "story", title: "Story", body: "One story I can follow from start to finish" },
  { id: "steps", title: "Step-by-step", body: "Ordered steps with nothing skipped" },
  { id: "compare", title: "Compare and contrast", body: "Two things placed side by side" },
]

export function Onboarding() {
  const navigate = useNavigate()
  const { profile, saveProfile, resetProfile, dataNoticeAcceptedAt, chats, startBlankChat } = useStore()
  const [step, setStep] = useState(1)
  const [worlds, setWorlds] = useState<SelectedWorld[]>(profile?.worlds ?? [])
  const [custom, setCustom] = useState("")
  const [fields, setFields] = useState<Partial<Record<FieldId, SkillLevel>>>(profile?.fields ?? (profile?.skill ? { general: profile.skill } : {}))
  const [style, setStyle] = useState<StyleId | null>(profile?.style ?? null)

  useEffect(() => {
    document.title = "Set up your profile · Lore AI"
  }, [])

  function toggleWorld(worldId: string, label: string) {
    setWorlds((current) => {
      if (current.some((world) => world.id === worldId)) return current.filter((world) => world.id !== worldId)
      return [...current, { id: worldId, label, tags: [], pack: [] }]
    })
  }

  function toggleTag(worldId: string, label: string) {
    setWorlds((current) =>
      current.map((world) => {
        if (world.id !== worldId) return world
        const exists = world.tags.some((tag) => tag.label === label)
        const tags = exists
          ? world.tags.filter((tag) => tag.label !== label)
          : [...world.tags, { id: id(), label, pack: [] }]
        return { ...world, tags }
      }),
    )
  }

  function addCustomTag(worldId: string, label: string) {
    const trimmed = label.trim()
    if (!trimmed) return
    const preset = WORLDS.find((world) => world.id === worldId)?.tags.find((tag) => tag.toLowerCase() === trimmed.toLowerCase())
    const name = preset ?? trimmed
    setWorlds((current) =>
      current.map((world) => {
        if (world.id !== worldId) return world
        if (world.tags.some((tag) => tag.label.toLowerCase() === name.toLowerCase())) return world
        return { ...world, tags: [...world.tags, { id: id(), label: name, pack: [] }] }
      }),
    )
  }

  function clearProfile() {
    resetProfile()
    setWorlds([])
    setFields({})
    setStyle(null)
    setCustom("")
    setStep(1)
  }

  if (!dataNoticeAcceptedAt) {
    return (
      <>
        <TopBar />
        <main className="page">
          <DataNotice />
          <Foot />
        </main>
      </>
    )
  }

  return (
    <>
    <TopBar />
    <main className="page">
      <div className="progress" style={{ marginTop: 28 }}>
        <div className="segments" aria-hidden="true">
          {[1, 2, 3].map((item) => (
            <span key={item} className={item <= step ? "on" : ""} />
          ))}
        </div>
        <span className="step-label">Step {step} of 3</span>
      </div>
      <div className="profile-reset">
        <button type="button" className="text-btn" onClick={clearProfile}>Reset profile</button>
      </div>
      {step === 1 && (
        <>
          <h1 className="hero" style={{ fontSize: 36, maxWidth: "18ch" }}>
            What do you already know well?
          </h1>
          <p className="lede" style={{ fontSize: 16 }}>
            Lessons stay inside these worlds. Pick at least 3 tags. A world with no tags counts as one.
          </p>
          <p className="note">
            Pick things you are actually good at. Enthusiast is enough. The specific stuff you already know is what makes a lesson land.
          </p>
          <div className="world-grid">
            {WORLDS.map((world) => (
              <WorldCard
                key={world.id}
                catalog={world}
                selected={worlds.find((item) => item.id === world.id)}
                onToggle={() => toggleWorld(world.id, world.label)}
                onToggleTag={(label) => toggleTag(world.id, label)}
                onAddTag={(label) => addCustomTag(world.id, label)}
              />
            ))}
          </div>
          <form
            className="add-row"
            onSubmit={(event) => {
              event.preventDefault()
              const label = custom.trim()
              if (!label) return
              setWorlds((current) => [...current, { id: id(), label, tags: [], pack: [] }])
              setCustom("")
            }}
          >
            <input className="field" aria-label="Add another world you know well" placeholder="Something else you know inside out" value={custom} onChange={(event) => setCustom(event.target.value)} />
            <button className="btn btn-secondary" type="submit" disabled={!custom.trim()}>
              Add world
            </button>
          </form>
          <div className="stack">
            {worlds.map((world, index) => (
              <PackCard
                key={world.id}
                index={index + 1}
                world={world}
                onRemove={() => {
                  setWorlds((current) => current.filter((item) => item.id !== world.id))
                }}
                onChange={(next) => setWorlds((current) => current.map((item) => (item.id === world.id ? next : item)))}
                onAddTag={(label) => addCustomTag(world.id, label)}
              />
            ))}
          </div>
          <div className="actions profile-actions">
            <button type="button" className="btn btn-primary" disabled={knownCount(worlds) < 3} onClick={() => setStep(2)}>
              Continue
            </button>
            {knownCount(worlds) < 3 && <span className="meta">{3 - knownCount(worlds)} more to go</span>}
          </div>
        </>
      )}
      {step === 2 && (
        <>
          <h1 className="hero" style={{ fontSize: 36, maxWidth: "16ch" }}>How solid do you feel?</h1>
          <p className="lede" style={{ fontSize: 16 }}>Rate the fields you study. A lesson uses the field the question belongs to. General covers the rest.</p>
          <div className="field-list">
            {FIELDS.filter((field) => field.id !== "general").map((field) => (
              <FieldRate key={field.id} label={field.label} value={fields[field.id]} onPick={(level) => setFields((current) => ({ ...current, [field.id]: level }))} />
            ))}
            <FieldRate label="General engineering" value={fields.general} general onPick={(level) => setFields((current) => ({ ...current, general: level }))} />
          </div>
          <div className="actions profile-actions">
            <button type="button" className="text-btn" onClick={() => setStep(1)}>Back</button>
            <button type="button" className="btn btn-primary" disabled={!fields.general} onClick={() => setStep(3)}>Continue</button>
          </div>
        </>
      )}
      {step === 3 && (
        <>
          <h1 className="hero" style={{ fontSize: 36, maxWidth: "18ch" }}>How do you like it explained?</h1>
          <p className="lede" style={{ fontSize: 16 }}>A starting point. It gets checked against what actually lands.</p>
          <div className="stack">
            {STYLES.map((item) => (
              <button key={item.id} type="button" className="choice" aria-pressed={style === item.id} onClick={() => setStyle(item.id)}>
                <strong>{item.title}</strong>
                <span>{item.body}</span>
              </button>
            ))}
          </div>
          <div className="actions profile-actions">
            <button type="button" className="text-btn" onClick={() => setStep(2)}>Back</button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!style || !fields.general}
              onClick={() => {
                if (!fields.general || !style) return
                saveProfile({ worlds, skill: fields.general, fields, style })
                const latest = chats.find((chat) => !chat.projectId)
                navigate(`/learn/${latest ? latest.id : startBlankChat()}`)
              }}
            >
              Start learning
            </button>
          </div>
        </>
      )}
      <Foot />
    </main>
    </>
  )
}

function FieldRate({
  label,
  value,
  general,
  onPick,
}: {
  label: string
  value?: SkillLevel
  general?: boolean
  onPick: (level: SkillLevel) => void
}) {
  return (
    <div className={general ? "field-rate general" : "field-rate"}>
      <span className="name">{label}</span>
      <div className="field-picks">
        {SKILLS.map((item) => (
          <button key={item.id} type="button" aria-pressed={value === item.id} aria-label={`${label}, ${item.title}`} onClick={() => onPick(item.id)}>
            {item.title}
          </button>
        ))}
      </div>
    </div>
  )
}

function WorldCard({
  catalog,
  selected,
  onToggle,
  onToggleTag,
  onAddTag,
}: {
  catalog: (typeof WORLDS)[number]
  selected?: SelectedWorld
  onToggle: () => void
  onToggleTag: (label: string) => void
  onAddTag: (label: string) => void
}) {
  const [other, setOther] = useState("")
  const extras = selected?.tags.filter((tag) => !catalog.tags.some((preset) => preset.toLowerCase() === tag.label.toLowerCase())) ?? []

  function commit(raw: string) {
    for (const label of raw.split("\n").map((item) => item.trim()).filter(Boolean)) onAddTag(label)
    setOther("")
  }

  return (
    <div className={selected ? "world selected" : "world"}>
      <button type="button" className="world-toggle" aria-pressed={!!selected} onClick={onToggle}>
        <span>
          <strong>{catalog.label}</strong>
          <small>{catalog.hint}</small>
        </span>
        {selected ? <Check size={16} strokeWidth={1.5} /> : <Plus size={16} strokeWidth={1.5} />}
      </button>
      {selected && (
        <div className="tags">
          {catalog.tags.map((tag) => (
            <button key={tag} type="button" className="tag" aria-pressed={selected.tags.some((item) => item.label === tag)} onClick={() => onToggleTag(tag)}>
              {tag}
            </button>
          ))}
          {extras.map((tag) => (
            <button key={tag.id} type="button" className="tag" aria-pressed="true" onClick={() => onToggleTag(tag.label)}>
              {tag.label}
            </button>
          ))}
          <form
            className="tag-other"
            onSubmit={(event) => {
              event.preventDefault()
              commit(other)
            }}
          >
            <input
              className="field"
              aria-label={`Other ${catalog.label} tags`}
              placeholder="Other"
              value={other}
              onChange={(event) => setOther(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                event.preventDefault()
                commit(other)
              }}
            />
            <button className="btn btn-secondary" type="submit" disabled={!other.trim()}>
              Add tag
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

function PackCard({
  index,
  world,
  onRemove,
  onChange,
  onAddTag,
}: {
  index: number
  world: SelectedWorld
  onRemove: () => void
  onChange: (world: SelectedWorld) => void
  onAddTag: (label: string) => void
}) {
  const [tag, setTag] = useState("")
  const [entity, setEntity] = useState("")
  const [description, setDescription] = useState("")
  const packs = world.tags.length ? world.tags.flatMap((item) => item.pack.map((entry) => ({ ...entry, tagId: item.id }))) : world.pack.map((entry) => ({ ...entry, tagId: "" }))
  const focus = world.tags.length === 1 ? world.tags[0].label : world.tags.length === 0 ? "Whole world" : world.tags.map((item) => item.label).join(", ")

  function addLandmark() {
    if (!entity.trim()) return
    const entry = { id: id(), entity: entity.trim(), description: description.trim() || "A landmark you already know." }
    if (world.tags.length === 0) onChange({ ...world, pack: [...world.pack, entry] })
    else onChange({ ...world, tags: world.tags.map((item, itemIndex) => (itemIndex === 0 ? { ...item, pack: [...item.pack, entry] } : item)) })
    setEntity("")
    setDescription("")
  }

  return (
    <section className="pack">
      <div className="pack-head">
        <strong>
          {index} · {world.label}
        </strong>
        <button type="button" className="text-btn" onClick={onRemove}>Remove</button>
      </div>
      <p className="caption">{focus}</p>
      <p className="caption" style={{ marginTop: 12 }}>Only these get used</p>
      {packs.length === 0 ? (
        <p className="fine">No landmarks yet. Add one you can picture, or the analogies stay vague.</p>
      ) : (
        <div className="landmarks">
          {packs.map((entry) => (
            <div className="landmark" key={entry.id}>
              <span>{entry.entity}</span>
              <span className="caption">{entry.description}</span>
              <button
                type="button"
                className="mini"
                aria-label={`Remove ${entry.entity}`}
                onClick={() => {
                  if (!entry.tagId) onChange({ ...world, pack: world.pack.filter((item) => item.id !== entry.id) })
                  else onChange({ ...world, tags: world.tags.map((item) => ({ ...item, pack: item.pack.filter((pack) => pack.id !== entry.id) })) })
                }}
              >
                <X size={14} strokeWidth={1.5} />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="add-row">
        <input className="field" aria-label={`Add a landmark for ${world.label}`} placeholder="Nuketown, a trail, a song" value={entity} onChange={(event) => setEntity(event.target.value)} />
        <input className="field" aria-label="What it is" placeholder="What you picture" value={description} onChange={(event) => setDescription(event.target.value)} />
        <button type="button" className="btn btn-secondary" onClick={addLandmark} disabled={!entity.trim()}>Add</button>
      </div>
      <form
        className="add-row"
        onSubmit={(event) => {
          event.preventDefault()
          onAddTag(tag)
          setTag("")
        }}
      >
        <input className="field" aria-label={`Add something from ${world.label}`} placeholder="Add something from this world" value={tag} onChange={(event) => setTag(event.target.value)} />
        <button className="btn btn-secondary" type="submit" disabled={!tag.trim()}>Add tag</button>
      </form>
    </section>
  )
}
