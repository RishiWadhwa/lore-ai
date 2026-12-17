import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { usageMessage } from "../shared/usage.ts"
import { clientIp, hashIp, recordSuccess, reserveRequest } from "./ip-limit.ts"

describe("hashed ip limit", () => {
  it("hashes with the salt and leaves the address out of the key", () => {
    const hash = hashIp("203.0.113.10", "salt-one")
    assert.equal(hash.length, 64)
    assert.equal(hash, hashIp("203.0.113.10", "salt-one"))
    assert.notEqual(hash, hashIp("203.0.113.10", "salt-two"))
    assert.equal(hash.includes("203.0.113.10"), false)
  })

  it("reads the platform address before a caller-supplied one", () => {
    const headers = new Headers({
      "x-forwarded-for": "1.1.1.1",
      "x-vercel-forwarded-for": "203.0.113.10, 10.0.0.1",
    })
    assert.equal(clientIp(headers, "127.0.0.1"), "203.0.113.10")
  })

  it("sends the hash to redis and keeps the raw address out of the command", async () => {
    let body = ""
    const decision = await reserveRequest(
      {
        UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "token",
        IP_HASH_SALT: "salt-one",
        CLIENT_IP: "203.0.113.10",
      },
      1_700_000_000_000,
      (async (_url, init) => {
        body = String(init && "body" in init ? init.body : "")
        return new Response(JSON.stringify({ result: "ok" }))
      }) as typeof fetch,
    )
    assert.equal(decision.ok, true)
    assert.equal(body.includes("203.0.113.10"), false)
    assert.equal(body.includes("token"), false)
    assert.equal(body.includes(hashIp("203.0.113.10", "salt-one")), true)
    assert.equal(body.includes("check"), true)
    assert.equal(body.includes("commit"), false)
    assert.equal(body.includes("8"), true)
    assert.equal(body.includes("3"), true)
  })

  it("writes the count only when recording a success", async () => {
    let body = ""
    await recordSuccess(
      {
        UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "token",
        IP_HASH_SALT: "salt-one",
        CLIENT_IP: "203.0.113.10",
      },
      1_700_000_000_000,
      (async (_url, init) => {
        body = String(init && "body" in init ? init.body : "")
        return new Response(JSON.stringify({ result: "ok" }))
      }) as typeof fetch,
    )
    assert.equal(body.includes("commit"), true)
    assert.equal(body.includes("203.0.113.10"), false)
  })

  it("returns the day sentence when redis says the day cap is hit", async () => {
    const decision = await reserveRequest(
      {
        UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "token",
        IP_HASH_SALT: "salt-one",
        CLIENT_IP: "203.0.113.10",
      },
      1_700_000_000_000,
      (async () => new Response(JSON.stringify({ result: "day" }))) as typeof fetch,
    )
    assert.equal(decision.ok, false)
    if (!decision.ok) {
      assert.equal(decision.status, 429)
      assert.equal(decision.error, usageMessage("day"))
    }
  })

  it("skips redis when the store is not configured outside Vercel", async () => {
    let called = false
    const decision = await reserveRequest({ GEMINI_API_KEY: "test-key" }, Date.now(), (() => {
      called = true
      return Promise.resolve(new Response("{}"))
    }) as typeof fetch)
    assert.equal(decision.ok, true)
    assert.equal(called, false)
  })
})
