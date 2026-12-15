import { Navigate, Route, Routes } from "react-router-dom"
import { Home } from "./pages/Home.tsx"
import { Onboarding } from "./pages/Onboarding.tsx"
import { Plan, PlanDetail } from "./pages/Plan.tsx"
import { Dashboard } from "./pages/Dashboard.tsx"
import { Compare } from "./pages/Compare.tsx"
import { Chat } from "./pages/Chat.tsx"
import { Privacy } from "./pages/Privacy.tsx"
import { Terms } from "./pages/Terms.tsx"

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/plan" element={<Plan />} />
      <Route path="/plan/:projectId" element={<PlanDetail />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/compare" element={<Compare />} />
      <Route path="/learn/:chatId" element={<Chat />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
