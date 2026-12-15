import { useState } from "react"
import { Link } from "react-router-dom"
import { useStore } from "../lib/store.tsx"

export function DataNotice() {
  const { acceptDataNotice } = useStore()
  const [checked, setChecked] = useState(false)

  return (
    <form
      className="notice"
      onSubmit={(event) => {
        event.preventDefault()
        if (!checked) return
        acceptDataNotice()
      }}
    >
      <h2>Before anything is sent</h2>
      <p>Lore AI does not use cookies. Your profile, chats, and progress stay in this browser.</p>
      <p>
        A lesson or a course plan goes to Google Gemini. That includes your question, the worlds you picked, the engineering fields you rated and your style, and recent messages in that chat. Setting up a profile does not. On the free tier, Google may use those prompts to improve its products.
      </p>
      <label className="check">
        <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
        <span>
          I agree to send those requests, and to the <Link to="/privacy">privacy notice</Link> and <Link to="/terms">terms</Link>.
        </span>
      </label>
      <button type="submit" className="btn btn-primary" disabled={!checked}>
        Continue
      </button>
    </form>
  )
}
