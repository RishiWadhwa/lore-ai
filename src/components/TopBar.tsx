import { Link, NavLink, useNavigate } from "react-router-dom"
import { MessageSquare, Moon, Sun, User } from "lucide-react"
import { Mark, Wordmark } from "./Mark.tsx"
import { useStore } from "../lib/store.tsx"

export function TopBar() {
  const navigate = useNavigate()
  const { theme, toggleTheme, profile, chats, startBlankChat } = useStore()
  return (
    <header className="topbar">
      <Link to="/" className="brand">
        <Mark size={40} />
        <Wordmark />
      </Link>
      <nav className="nav" aria-label="Main">
        <NavLink to="/" end>
          Learn
        </NavLink>
        <NavLink to="/plan">
          Plan
        </NavLink>
        <NavLink to="/dashboard">
          Progress
        </NavLink>
        <span className="nav-tools">
          {profile && (
            <button
              type="button"
              className="icon-btn"
              aria-label="Open chat"
              onClick={() => {
                const latest = chats.find((chat) => !chat.projectId)
                navigate(`/learn/${latest ? latest.id : startBlankChat()}`)
              }}
            >
              <MessageSquare size={16} strokeWidth={1.5} />
            </button>
          )}
          <NavLink to="/onboarding" className="icon-btn profile-btn" aria-label="Profile">
            <User size={18} strokeWidth={1.5} />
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
    </header>
  )
}

export function Gate() {
  return (
    <section className="gate">
      <h2>Set up your profile first</h2>
      <p>Lessons stay inside worlds you already know. Pick those before you ask.</p>
      <Link className="btn btn-primary" to="/onboarding">
        Set up my profile
      </Link>
    </section>
  )
}

export function Foot() {
  return (
    <footer className="footer">
      <p>Lore AI · engineering explained through what you already know</p>
      <p>Your profile stays in this browser. A lesson fetch is only created after you create a profile.</p>
      <p className="footer-links">
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        <span>© 2026 Rishi Wadhwa</span>
      </p>
    </footer>
  )
}
