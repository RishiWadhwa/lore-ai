import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { capFor, usageMessage } from "./usage.ts"

const minute = 60_000

describe("device usage cap", () => {
  it("allows fewer than 3 in a minute and fewer than 8 in a day", () => {
    const now = 1_000_000
    assert.equal(capFor([now - 10_000, now - 20_000], now), null)
  })

  it("blocks the fourth request inside a minute", () => {
    const now = 1_000_000
    const times = [now - 5_000, now - 15_000, now - 40_000]
    assert.equal(capFor(times, now), "minute")
    assert.equal(capFor(times, now + minute), null)
  })

  it("blocks the day once 8 requests are stored, even after the minute passes", () => {
    const now = 10_000_000
    const times = Array.from({ length: 8 }, (_, index) => now - minute * (index + 2))
    assert.equal(capFor(times, now), "day")
  })

  it("uses a different sentence for the minute cap", () => {
    assert.match(usageMessage("day"), /come back tomorrow/)
    assert.match(usageMessage("minute"), /try again later/)
    assert.equal(/come back tomorrow/.test(usageMessage("minute")), false)
  })
})
