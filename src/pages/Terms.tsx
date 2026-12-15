import { useEffect } from "react"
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
        <p>This is a student project, offered as it is, with no warranty. Rishi Wadhwa is not responsible for grades or decisions that come from a generated lesson.</p>
        <p>© 2026 Rishi Wadhwa. You keep what you write.</p>
        <Foot />
      </main>
    </>
  )
}
