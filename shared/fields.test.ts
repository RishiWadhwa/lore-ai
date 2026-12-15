import assert from "node:assert/strict"
import test from "node:test"
import { fieldBrief, levelFor, matchField } from "./fields.ts"

test("a rated field wins when the question names it", () => {
  const rated = { aerospace: "solid" as const, general: "new" as const }
  assert.equal(matchField("How does an airfoil make lift", rated), "aerospace")
  assert.equal(levelFor("How does an airfoil make lift", rated, "shaky"), "solid")
})

test("an unrated field falls back to general", () => {
  const rated = { general: "shaky" as const }
  assert.equal(matchField("Explain a distillation column", rated), "general")
  assert.equal(levelFor("Explain a distillation column", rated, "new"), "shaky")
})

test("the brief names the field the question belongs to", () => {
  const brief = fieldBrief({ electrical: "new", general: "solid" }, "What does a resistor do in a circuit", "solid")
  assert.match(brief, /Electrical engineering/)
  assert.match(brief, /belongs to Electrical engineering/)
})
