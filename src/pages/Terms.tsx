import { useEffect } from "react"
import { USAGE_DAY, USAGE_MINUTE, USAGE_WINDOW_MS } from "../../shared/usage.ts"
import { Foot, TopBar } from "../components/TopBar.tsx"

export function Terms() {
  useEffect(() => {
    document.title = "Terms · Lore AI"
  }, [])

  return (
    <>
      <TopBar />
      <main className="page legal">
        <p className="eyebrow">Terms</p>
        <h1>Using Lore AI</h1>
        <p>
          Lore AI explains an engineering idea through a world you pick. The lessons are generated. They can be wrong, thin, or bend a story in a way your course would not. Check them against your syllabus or a textbook before you rely on them.
        </p>
        <p>Don’t paste passwords, keys, or anything you would not want sent to Google. How questions are handled is in the privacy notice.</p>
        <p>
          A network address can send {USAGE_DAY} requests a day and {USAGE_MINUTE} requests every {USAGE_WINDOW_MS / 1000} seconds. Lore AI stores a hashed version of your IP address for up to 24 hours to limit requests and prevent abuse. The hash is SHA-256 with a secret salt. The raw IP address is not stored. The record holds only that hash and those request counts. It is cleared every day. It is not used for tracking, analytics, or anything else.
        </p>
        <p>This is a supplemental tool, offered as it is, with no warranty or guarantee. Rishi Wadhwa is not responsible for grades or decisions that come from a generated lesson.</p>
        <p>© 2026 Rishi Wadhwa. You keep what you write.</p>
        <Foot />
      </main>
    </>
  )
}
