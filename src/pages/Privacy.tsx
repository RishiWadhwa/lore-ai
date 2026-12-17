import { useEffect } from "react"
import { USAGE_DAY, USAGE_MINUTE, USAGE_WINDOW_MS } from "../../shared/usage.ts"
import { Foot, TopBar } from "../components/TopBar.tsx"

export function Privacy() {
  useEffect(() => {
    document.title = "Privacy · Lore AI"
  }, [])

  return (
    <>
      <TopBar />
      <main className="page legal">
        <p className="eyebrow">Privacy</p>
        <h1>How your data is handled</h1>
        <p>Lore AI is a project by creator: Rishi Wadhwa. There is no account. Your profile and chats stay in this browser. The server keeps a hashed IP address for up to 24 hours, described below.</p>
        <h2>On this device</h2>
        <p>
          Your profile, chats, lesson plans, progress, theme, and the time you agreed are saved in this browser. That storage is localStorage, not a cookie. It stays here until you ask for a lesson or a plan.
        </p>
        <p>
          You can delete chats and plans in the app, export a copy from Progress, or clear this site’s data in the browser. Clearing it removes the copy on this device. It does not delete a request Gemini already received. Gemini removes most requests after 30 days of a request. Your profile can be removed from the profile page, removing it will clear this app's permanent memory of your existence.
        </p>
        <h2>Cookies</h2>
        <p>
          Lore AI does not set cookies. There is no analytics and no advertising. Fonts come from this site. Because there are no cookies, there is no cookie banner. If a cookie is ever needed that the page does not require, you will be asked first.
        </p>
        <h2>When you ask</h2>
        <p>
          Lessons and course plans are written by Google Gemini. The request includes your question or syllabus, the worlds and landmarks in your profile, the engineering fields you rated and your style, and recent messages in that chat. The API key stays on the server. It is not saved in your browser. This is not just a chat/LLM wrapper. Lore AI keeps a profile of the worlds you already know and how solid you are in each field. A lesson is written inside one of those worlds, then checked against what that lesson actually taught. When a check lands, or does not, the app updates which worlds and styles are working and uses that on the next explanation. A course plan keeps the lessons in order. The model writes the words. The app chooses the world, the style, and whether the draft is allowed to reach you.
        </p>
        <p>On the free tier, Google may use prompts to improve its products. Lore AI does not sell this data and does not send it anywhere else.</p>
        <h2>Request limits</h2>
        <p>
          A network address can send {USAGE_DAY} requests a day and {USAGE_MINUTE} requests every {USAGE_WINDOW_MS / 1000} seconds. Lore AI stores a hashed version of your IP address for up to 24 hours to limit requests and prevent abuse. The hash is SHA-256 with a secret salt. The raw IP address is not stored. The record holds only that hash and those request counts. It is cleared every day. It is not used for tracking, analytics, or anything else.
        </p>
        <h2>Asking first</h2>
        <p>Nothing is sent until you agree. You can read this again from the footer. The agreement is saved in this browser with your profile.</p>
        <Foot />
      </main>
    </>
  )
}
