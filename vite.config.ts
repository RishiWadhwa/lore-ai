import { defineConfig, loadEnv, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import type { IncomingMessage, ServerResponse } from "node:http"
import { BUSY } from "./shared/errors"
import { handleGenerate, type Env } from "./server/generate"
import { clientIp } from "./server/ip-limit"

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
  })
}

function apiPlugin(env: Env): Plugin {
  const handler = async (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== "POST") {
      res.statusCode = 405
      res.setHeader("Content-Type", "application/json")
      res.end(JSON.stringify({ error: "POST only" }))
      return
    }
    try {
      const raw = await readBody(req)
      const result = await handleGenerate(raw ? JSON.parse(raw) : {}, {
        ...env,
        CLIENT_IP: clientIp(req.headers, req.socket.remoteAddress),
      })
      res.statusCode = result.status
      res.setHeader("Content-Type", "application/json")
      res.end(JSON.stringify(result.body))
    } catch (error) {
      console.error(error instanceof Error ? error.message : "Lesson failed")
      res.statusCode = 500
      res.setHeader("Content-Type", "application/json")
      res.end(JSON.stringify({ error: BUSY }))
    }
  }
  return {
    name: "lore-api",
    configureServer(server) {
      server.middlewares.use("/api/generate", handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api/generate", handler)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "")
  return {
    plugins: [react(), apiPlugin(env)],
    server: { port: 5173 },
  }
})
