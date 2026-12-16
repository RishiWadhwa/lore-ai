import { BUSY } from "../shared/errors.ts"
import { handleGenerate } from "./generate.ts"
import { clientIp } from "./ip-limit.ts"

export const config = { maxDuration: 60 }

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json()
    const result = await handleGenerate(body, { ...process.env, CLIENT_IP: clientIp(request.headers) })
    return Response.json(result.body, { status: result.status })
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Lesson failed")
    return Response.json({ error: BUSY }, { status: 500 })
  }
}
