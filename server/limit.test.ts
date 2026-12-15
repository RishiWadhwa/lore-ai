import assert from "node:assert/strict"
import { describe, it, beforeEach } from "node:test"
import { checkRequest, finishRequest, resetLimits, startRequest } from "./limit.ts"

describe("request limit", () => {
  beforeEach(() => resetLimits())

  it("allows a normal lesson and blocks a burst", () => {
    const now = 1_000_000
    assert.equal(checkRequest("1.2.3.4", 100, now), null)
    for (let i = 0; i < 8; i++) startRequest("1.2.3.4", now + i)
    finishRequest("1.2.3.4")
    const blocked = checkRequest("1.2.3.4", 100, now + 9)
    assert.equal(blocked?.status, 429)
    assert.ok((blocked?.retryAfter ?? 0) > 0)
  })

  it("rejects an oversized body before it is a lesson", () => {
    assert.equal(checkRequest("1.2.3.4", 49_000)?.status, 413)
  })

  it("holds a second request from the same address while one is running", () => {
    startRequest("9.9.9.9", 50)
    assert.equal(checkRequest("9.9.9.9", 20, 60)?.status, 429)
    finishRequest("9.9.9.9")
    assert.equal(checkRequest("9.9.9.9", 20, 70), null)
  })
})
