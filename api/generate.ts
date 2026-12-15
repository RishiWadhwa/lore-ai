import { BUSY } from "../shared/errors.ts"
import { handleGenerate } from "../server/generate"

export const config = { maxDuration: 60 }

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json()
    const result = await handleGenerate(body, process.env)
    return Response.json(result.body, { status: result.status })
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Lesson failed")
    return Response.json({ error: BUSY }, { status: 500 })
  }
}
