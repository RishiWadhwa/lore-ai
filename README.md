# Lore AI

Lore AI explains an engineering question through a world you already know, checks whether the idea landed, and remembers which worlds and styles actually worked.

The profile, chats, lesson plans, and progress stay in this browser. There is no account and no cookies. Gemini writes the lesson, and the app asks before the first request is sent. The app chooses the world, grades the checks, and updates the profile.

## Run it

```bash
npm install
cp .env.example .env
```

Put a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) in `.env`:

```
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

`gemini-3.5-flash-lite` is the default. It allows 500 requests a day. On a rate limit the server then tries the 20-a-day models in this order: `gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3-flash-preview`, `gemini-2.5-flash-lite`. A model that returns 429 is left alone for at least a minute. A network that is already at its own cap is not sent to any of them.

```bash
npm run dev
```

Open http://localhost:5173. Set up a profile before asking anything. Learn opens a chat. Plan turns a syllabus into lessons you can edit, then each lesson opens as its own chat under that plan.

`GEMINI_API_KEY=mock` returns a local lesson so the interface can be clicked through without a key. It is not a real explanation.

## What the code decides

- Thompson sampling picks the world and the style. About 15% of lessons try a world you have not used yet.
- A lesson stays in one world. A follow-up that asks for a different analogy is locked out of the previous one.
- Plain checks count for half the update, analogy checks for 0.2, and “it clicked” for 0.3. Under three lessons, progress says “early guess”.
- Every model response is checked before it is shown: one world, landmarks from your pack, every named topic, analogy questions only about lines the lesson taught. One retry, then an error you can send again.
- Default checks are 3 analogy, then 3 plain. Say “5 analogy, 5 plain” in the message. The cap is 10 each.

## Deploy

`vercel.json` serves the app. The build bundles `server/http.ts` into `api/generate.mjs`, which is the function Vercel runs. Set `GEMINI_API_KEY` in the host’s environment, not in the repo. Lesson calls can take half a minute. A hobby timeout shorter than that will cut them off, so the local dev server is the reliable demo.

## Disclosure

The product calls the Gemini API after you agree. A request includes your question, worlds, skill, style, and recent messages in that chat. On the free tier, Google may use prompts to improve its products. An AI assistant helped write this codebase. The model is not fine-tuned. Progress is a count of what worked for you, stored on your device. Privacy and terms are linked in the footer.
