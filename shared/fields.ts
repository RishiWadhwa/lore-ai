import type { FieldId, SkillLevel } from "./types.ts"

export const FIELDS: { id: FieldId; label: string; hints: string[] }[] = [
  { id: "aerospace", label: "Aerospace engineering", hints: ["aerospace", "aircraft", "airfoil", "aerodynamic", "propulsion", "orbit", "spacecraft", "flight dynamics"] },
  { id: "electrical", label: "Electrical engineering", hints: ["circuit", "voltage", "resistor", "capacitor", "inductor", "op-amp", "op amp", "kirchhoff", "electromagnet", "signal processing", "power electronics"] },
  { id: "computer", label: "Computer engineering", hints: ["embedded", "verilog", "vhdl", "fpga", "microcontroller", "computer architecture", "digital logic", "instruction set"] },
  { id: "mechanical", label: "Mechanical engineering", hints: ["thermodynamic", "fluid mechanic", "statics", "gear", "heat transfer", "stress", "strain", "manufacturing"] },
  { id: "biomedical", label: "Biomedical engineering", hints: ["biomedical", "biomechanic", "medical device", "biomaterial", "physiology"] },
  { id: "chemical", label: "Chemical engineering", hints: ["chemical engineering", "distillation", "reactor", "mass transfer", "stoichiometr", "process control"] },
  { id: "physics", label: "Physics", hints: ["quantum", "relativity", "optics", "wave function", "lagrangian", "particle physics"] },
  { id: "general", label: "General engineering", hints: [] },
]

export function fieldLabel(id: FieldId): string {
  return FIELDS.find((field) => field.id === id)?.label ?? "General engineering"
}

export function matchField(text: string, rated: Partial<Record<FieldId, SkillLevel>> | undefined): FieldId {
  const haystack = text.toLowerCase()
  for (const field of FIELDS) {
    if (field.id === "general" || !rated?.[field.id]) continue
    if (field.hints.some((hint) => haystack.includes(hint))) return field.id
  }
  return "general"
}

export function levelFor(text: string, rated: Partial<Record<FieldId, SkillLevel>> | undefined, fallback: SkillLevel): SkillLevel {
  const field = matchField(text, rated)
  return rated?.[field] ?? rated?.general ?? fallback
}

const DEPTH: Record<SkillLevel, string> = {
  new: "new to it, so define every term",
  shaky: "has seen it and it has not stuck, so stay concrete",
  solid: "can use it with a reference, so stay precise and do not skip the mechanism",
}

export function fieldBrief(rated: Partial<Record<FieldId, SkillLevel>> | undefined, text: string, fallback: SkillLevel): string {
  const active = matchField(text, rated)
  const line = (id: FieldId, level: SkillLevel) => `${fieldLabel(id)}: ${DEPTH[level]}`
  const lines = FIELDS.filter((field) => field.id !== "general" && rated?.[field.id]).map((field) => line(field.id, rated![field.id]!))
  lines.push(line("general", rated?.general ?? fallback))
  return `The question belongs to ${fieldLabel(active)}. Write at that depth. Do not assume the same depth in the other fields.\n${lines.join("\n")}`
}
