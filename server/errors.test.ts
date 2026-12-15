import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { BUSY, LESSON_RETRY, shownError } from "../shared/errors.ts"
import { repairMapping } from "./validate.ts"
import type { Lesson } from "../shared/types.ts"

describe("shown errors", () => {
  it("hides gemini status text and validator notes", () => {
    assert.equal(shownError("Gemini returned 400. Request contains an invalid argument."), BUSY)
    assert.equal(shownError("Gemini returned 503. The model is overloaded."), BUSY)
    assert.equal(shownError('"illusionist" is on both sides. The left side is a thing in the scene.'), BUSY)
    assert.equal(shownError("Set up a profile first."), "Set up a profile first.")
    assert.equal(shownError(LESSON_RETRY), LESSON_RETRY)
  })
})

describe("mapping repair", () => {
  it("replaces a term paired with itself with a phrase from the scene", () => {
    const lesson = {
      scenario:
        "The referee keeps the session fair. The illusionist hides the rough takes. The glue holds the band at one tempo.",
      mapping: [
        { story: "referee", concept: "referee" },
        { story: "illusionist", concept: "illusionist" },
        { story: "glue", concept: "glue" },
      ],
    } as Lesson
    repairMapping(lesson)
    assert.equal(lesson.mapping[0].story, "keeps the session fair")
    assert.equal(lesson.mapping[1].story, "hides the rough takes")
    assert.match(lesson.mapping[2].story, /tempo/)
    for (const row of lesson.mapping) {
      assert.notEqual(row.story.toLowerCase(), row.concept.toLowerCase())
      assert.match(lesson.scenario, new RegExp(row.story, "i"))
    }
  })
})
