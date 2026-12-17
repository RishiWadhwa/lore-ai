import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { USAGE_DAY, USAGE_MINUTE, capFor, usageMessage } from "./usage.ts"

const minute = 60_000

describe("device usage cap", () => {
  it("allows a count under both caps", () => {
    const now = 1_000_000
    assert.equal(capFor([now - 10_000, now - 20_000], now), null)
  })

  it("blocks one more request than the minute cap", () => {
    const now = 1_000_000
    const times = Array.from({ length: USAGE_MINUTE }, (_, index) => now - (index + 1) * 5_000)
    assert.equal(capFor(times, now), "minute")
    assert.equal(capFor(times, now + minute), null)
  })

  it("blocks the day once the daily count is stored, even after the minute passes", () => {
    const now = 10_000_000
    const times = Array.from({ length: USAGE_DAY }, (_, index) => now - minute * (index + 2))
    assert.equal(capFor(times, now), "day")
  })

  it("uses a different sentence for the minute cap", () => {
    assert.match(usageMessage("day"), /come back tomorrow/)
    assert.match(usageMessage("minute"), /try again later/)
    assert.equal(/come back tomorrow/.test(usageMessage("minute")), false)
  })
})
