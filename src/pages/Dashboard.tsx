import { useEffect, useRef, useState } from "react"
import { Foot, Gate, TopBar } from "../components/TopBar.tsx"
import { learnedRows } from "./Home.tsx"
import { useStore } from "../lib/store.tsx"
import { confidence } from "../../shared/sampling.ts"
import type { Persisted } from "../../shared/types.ts"

export function Dashboard() {
  const store = useStore()
  const rows = learnedRows(store.stats, store.profile)
  const file = useRef<HTMLInputElement>(null)
  const [confirm, setConfirm] = useState<Persisted | null>(null)
  const [message, setMessage] = useState("")
  useEffect(() => {
    document.title = "What works for you · Lore AI"
  }, [])
  const best = rows[0]?.key

  return (
    <>
      <TopBar />
      <main className="page">
        <p className="eyebrow">From your lessons</p>
        <h1 className="hero" style={{ fontSize: 40, maxWidth: "14ch" }}>What works for you</h1>
        {!store.profile ? (
          <>
            <p className="lede" style={{ fontSize: 16 }}>Set up a profile and finish a lesson. This page is built from those checks.</p>
            <div className="empty">
              <strong>Nothing stored yet</strong>
              <p>Your profile lives in this browser. There is nothing here until you create one.</p>
            </div>
            <div style={{ marginTop: 16 }}>
              <Gate />
            </div>
          </>
        ) : rows.length === 0 ? (
          <p className="lede" style={{ fontSize: 16 }}>Finish one lesson. Then this shows which worlds and styles are holding up, and how many lessons that rests on.</p>
        ) : (
          <>
            <p className="lede" style={{ fontSize: 16 }}>Read from this browser. Under three lessons, this is an early guess, not a proof.</p>
            <div className="bars">
              {rows.map((row) => {
                const mean = row.success / (row.success + row.failure)
                return (
                  <div key={row.key}>
                    <div className="bar-label">
                      <span>{row.label}</span>
                      <span className="meta">
                        {row.lessons} {row.lessons === 1 ? "lesson" : "lessons"} · {confidence(row.lessons)}
                      </span>
                    </div>
                    <div className="track" aria-hidden="true">
                      <span className={row.key === best ? "lead" : ""} style={{ width: `${Math.round(mean * 100)}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
        <div className="actions">
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              const blob = new Blob([JSON.stringify({ theme: store.theme, profile: store.profile, chats: store.chats, projects: store.projects, stats: store.stats }, null, 2)], { type: "application/json" })
              const url = URL.createObjectURL(blob)
              const link = document.createElement("a")
              link.href = url
              link.download = "loreai.json"
              link.click()
              URL.revokeObjectURL(url)
            }}
          >
            Export
          </button>
          <button type="button" className="text-btn" onClick={() => file.current?.click()}>
            Import
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json"
            hidden
            onChange={async (event) => {
              const picked = event.target.files?.[0]
              event.target.value = ""
              if (!picked) return
              try {
                const parsed = JSON.parse(await picked.text()) as Persisted
                setConfirm(parsed)
                setMessage("")
              } catch {
                setMessage("That file is not a Lore AI export.")
              }
            }}
          />
        </div>
        {confirm && (
          <div className="actions">
            <span>Replace what's in this browser?</span>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                store.replaceAll(confirm)
                setConfirm(null)
              }}
            >
              Replace
            </button>
            <button type="button" className="text-btn" onClick={() => setConfirm(null)}>
              Cancel
            </button>
          </div>
        )}
        {message && <p className="error" role="alert">{message}</p>}
        <Foot />
      </main>
    </>
  )
}
