import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { ALL_BUSY } from "../shared/errors.ts"
import { clearModelCooldown } from "./ip-limit.ts"
import { callGemini, handleGenerate, modelsForRequest } from "./generate.ts"
import type { Profile } from "../shared/types.ts"

const profile: Profile = {
  skill: "shaky",
  style: "story",
  worlds: [
    {
      id: "gaming",
      label: "Gaming",
      pack: [],
      tags: [
        {
          id: "cod",
          label: "Call of Duty",
          pack: [{ id: "n", entity: "Nuketown", description: "a small three-lane map" }],
        },
      ],
    },
    {
      id: "cooking",
      label: "Cooking",
      pack: [],
      tags: [{ id: "bake", label: "Baking", pack: [{ id: "o", entity: "oven spring", description: "the early rise of a loaf" }] }],
    },
  ],
}

describe("mock teach", () => {
  it("returns a lesson that stays in one world", async () => {
    const result = await handleGenerate(
      {
        task: "teach",
        question: "How do FCFS and RR differ?",
        profile,
        domainKey: "gaming:cod",
        analogyCount: 3,
        plainCount: 3,
        skill: "shaky",
        style: "story",
        rung: 2,
        concepts: ["demand paging"],
      },
      { GEMINI_API_KEY: "mock" },
    )
    assert.equal(result.status, 200)
    const lesson = result.body.lesson as { domain: string; scenario: string; analogyQuestions: unknown[]; plainQuestions: unknown[] }
    assert.match(lesson.scenario, /Call of Duty/)
    assert.match(lesson.scenario, /Nuketown/)
    assert.match(lesson.scenario, /FCFS/)
    assert.doesNotMatch(lesson.scenario, /Baking|oven spring/)
    assert.equal(lesson.analogyQuestions.length, 3)
    assert.equal(lesson.plainQuestions.length, 3)
  })

  it("counts a lesson only after one comes back", async () => {
    const modes: string[] = []
    const original = globalThis.fetch
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = String(init?.body ?? "")
      modes.push(body.includes('"commit"') ? "commit" : "check")
      return new Response(JSON.stringify({ result: "ok" }))
    }) as typeof fetch
    try {
      const result = await handleGenerate(
        {
          task: "teach",
          question: "How do FCFS and RR differ?",
          profile,
          domainKey: "gaming:cod",
          analogyCount: 3,
          plainCount: 3,
          skill: "shaky",
          style: "story",
          rung: 2,
          concepts: ["demand paging"],
        },
        {
          GEMINI_API_KEY: "mock",
          UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
          UPSTASH_REDIS_REST_TOKEN: "token",
          IP_HASH_SALT: "salt",
          CLIENT_IP: "203.0.113.10",
        },
      )
      assert.equal(result.status, 200)
      assert.deepEqual(modes, ["check", "commit"])
    } finally {
      globalThis.fetch = original
    }
  })

  it("does not count a lesson when the model fails", async () => {
    const modes: string[] = []
    const original = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes("upstash.io")) {
        const body = String(init?.body ?? "")
        modes.push(body.includes('"commit"') ? "commit" : "check")
        return new Response(JSON.stringify({ result: "ok" }))
      }
      return new Response(JSON.stringify({ error: { message: "Resource exhausted. Please try again later." } }), { status: 429 })
    }) as typeof fetch
    try {
      const result = await handleGenerate(
        {
          task: "teach",
          question: "How do FCFS and RR differ?",
          profile,
          domainKey: "gaming:cod",
          analogyCount: 3,
          plainCount: 3,
          skill: "shaky",
          style: "story",
          rung: 2,
          concepts: ["demand paging"],
        },
        {
          GEMINI_API_KEY: "test-key",
          GEMINI_MODEL: "gemini-3.5-flash-lite",
          UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
          UPSTASH_REDIS_REST_TOKEN: "token",
          IP_HASH_SALT: "salt",
          CLIENT_IP: "203.0.113.10",
        },
      )
      assert.equal(result.status, 429)
      assert.equal(modes.includes("commit"), false)
    } finally {
      globalThis.fetch = original
    }
  })
})

describe("free model fallback", () => {
  it("tries the 500-a-day models before the 20-a-day models", () => {
    assert.deepEqual(modelsForRequest("gemini-3.5-flash-lite"), [
      "gemini-3.5-flash-lite",
      "gemini-3.6-flash",
      "gemini-4-hydrogen",
      "gemini-3.8-flash",
      "gemini-3-flash-preview",
      "gemini-2.5-flash-lite",
    ])
    assert.deepEqual(modelsForRequest("gemini-3.8-flash"), [
      "gemini-3.5-flash-lite",
      "gemini-3.8-flash",
      "gemini-3.6-flash",
      "gemini-4-hydrogen",
      "gemini-3-flash-preview",
      "gemini-2.5-flash-lite",
    ])
    assert.deepEqual(modelsForRequest("gemini-4-hydrogen"), [
      "gemini-3.5-flash-lite",
      "gemini-4-hydrogen",
      "gemini-3.6-flash",
      "gemini-3.8-flash",
      "gemini-3-flash-preview",
      "gemini-2.5-flash-lite",
    ])
    assert.deepEqual(modelsForRequest("gemini-4-carbon"), [
      "gemini-3.5-flash-lite",
      "gemini-3.6-flash",
      "gemini-4-hydrogen",
      "gemini-3.8-flash",
      "gemini-3-flash-preview",
      "gemini-2.5-flash-lite",
    ])
  })

  it("tries every free model on a rate limit and then stops", async () => {
    clearModelCooldown()
    const calls: string[] = []
    const original = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calls.push(String(input))
      return new Response(JSON.stringify({ error: { message: "Resource exhausted. Please try again later." } }), { status: 429 })
    }) as typeof fetch
    try {
      const result = await handleGenerate(
        {
          task: "teach",
          question: "How do FCFS and RR differ?",
          profile,
          domainKey: "gaming:cod",
          analogyCount: 3,
          plainCount: 3,
          skill: "shaky",
          style: "story",
          rung: 2,
          concepts: ["demand paging"],
        },
        { GEMINI_API_KEY: "test-key", GEMINI_MODEL: "gemini-3.5-flash-lite" },
      )
      assert.equal(result.status, 429)
      assert.equal(result.body.error, ALL_BUSY)
      assert.deepEqual(
        calls.map((url) => url.split("/models/")[1]?.split(":")[0]),
        [
          "gemini-3.5-flash-lite",
          "gemini-3.6-flash",
          "gemini-4-hydrogen",
          "gemini-3.8-flash",
          "gemini-3-flash-preview",
          "gemini-2.5-flash-lite",
        ],
      )
    } finally {
      globalThis.fetch = original
    }
  })

  it("does not call a model when the network is already at its cap", async () => {
    const calls: string[] = []
    const original = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input)
      calls.push(url)
      if (url.includes("upstash.io")) return new Response(JSON.stringify({ result: "day" }))
      return new Response("model should not be called", { status: 500 })
    }) as typeof fetch
    try {
      const result = await handleGenerate(
        {
          task: "teach",
          question: "How do FCFS and RR differ?",
          profile,
          domainKey: "gaming:cod",
          analogyCount: 3,
          plainCount: 3,
          skill: "shaky",
          style: "story",
          rung: 2,
          concepts: ["demand paging"],
        },
        {
          GEMINI_API_KEY: "test-key",
          GEMINI_MODEL: "gemini-3.5-flash-lite",
          UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
          UPSTASH_REDIS_REST_TOKEN: "token",
          IP_HASH_SALT: "salt",
          CLIENT_IP: "203.0.113.10",
        },
      )
      assert.equal(result.status, 429)
      assert.equal(calls.some((url) => url.includes("generativelanguage.googleapis.com")), false)
    } finally {
      globalThis.fetch = original
    }
  })

  it("skips a model that just returned 429", async () => {
    clearModelCooldown()
    const rounds: string[][] = [[]]
    const original = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const model = String(input).split("/models/")[1]?.split(":")[0] ?? ""
      rounds[rounds.length - 1].push(model)
      if (model === "gemini-3.5-flash-lite") {
        return new Response(JSON.stringify({ error: { message: "Resource exhausted" } }), {
          status: 429,
          headers: { "retry-after": "60" },
        })
      }
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "{\"ok\":true}" }] } }] }))
    }) as typeof fetch
    const env = { GEMINI_API_KEY: "test-key", GEMINI_MODEL: "gemini-3.5-flash-lite" }
    const args = { system: "test", history: [], user: "test", schema: { type: "OBJECT" }, temperature: 0, maxOutputTokens: 32 }
    try {
      await callGemini(env, args)
      rounds.push([])
      await callGemini(env, args)
      assert.deepEqual(rounds[0], ["gemini-3.5-flash-lite", "gemini-3.6-flash"])
      assert.equal(rounds[1].includes("gemini-3.5-flash-lite"), false)
      assert.equal(rounds[1][0], "gemini-3.6-flash")
    } finally {
      globalThis.fetch = original
      clearModelCooldown()
    }
  })

  it("keeps a bad key on the first model", async () => {
    const calls: string[] = []
    const original = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calls.push(String(input))
      return new Response(JSON.stringify({ error: { message: "API key not valid. Please pass a valid API key." } }), { status: 400 })
    }) as typeof fetch
    try {
      await callGemini(
        { GEMINI_API_KEY: "test-key", GEMINI_MODEL: "gemini-3.5-flash-lite" },
        { system: "test", history: [], user: "test", schema: { type: "OBJECT" }, temperature: 0, maxOutputTokens: 32 },
      )
      assert.fail("expected the key error to stop")
    } catch (error) {
      const coded = error as Error & { code?: string }
      assert.equal(coded.code, "upstream")
      assert.equal(calls.length, 1)
    } finally {
      globalThis.fetch = original
    }
  })
})
