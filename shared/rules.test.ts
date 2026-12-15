import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { parseQuizSpec, isClarification, acronymsIn } from "./quiz.ts"
import { pickKey, rewardFor } from "./sampling.ts"
import { includesPhrase } from "./text.ts"

describe("quiz spec", () => {
  it("defaults to 3 and 3", () => {
    assert.deepEqual(parseQuizSpec("How does round robin work?"), { analogy: 3, plain: 3 })
  })

  it("reads explicit counts and clamps to 10", () => {
    assert.deepEqual(parseQuizSpec("explain CFS with 12 analogy and 12 plain"), { analogy: 10, plain: 10 })
    assert.deepEqual(parseQuizSpec("5 each please"), { analogy: 5, plain: 5 })
  })

  it("treats a short why as a clarification", () => {
    assert.equal(isClarification("why is option 2 wrong?"), true)
    assert.equal(isClarification("re-explain with a different analogy"), false)
    assert.equal(isClarification("you skipped demand paging"), false)
  })

  it("pulls acronyms out of a question", () => {
    assert.deepEqual(acronymsIn("compare FCFS, RR, SJF and EDF"), ["FCFS", "RR", "SJF", "EDF"])
  })
})

describe("sampling", () => {
  it("does not pick an excluded domain", () => {
    const stats = {
      a: { success: 5, failure: 1, lessons: 4 },
      b: { success: 1, failure: 1, lessons: 1 },
      c: { success: 1, failure: 1, lessons: 0 },
    }
    for (let i = 0; i < 40; i++) {
      const picked = pickKey(["a", "b", "c"], stats, ["a"])
      assert.notEqual(picked, "a")
    }
  })

  it("weights a correct plain answer more than a correct analogy", () => {
    const plain = rewardFor(0, 3, 3, 3, false)
    const analogy = rewardFor(3, 3, 0, 3, false)
    assert.ok(plain > analogy)
  })
})

describe("phrases", () => {
  it("does not match a word inside a longer word", () => {
    assert.equal(includesPhrase("breadth first", "bread"), false)
    assert.equal(includesPhrase("fresh bread on the counter", "bread"), true)
  })
})
