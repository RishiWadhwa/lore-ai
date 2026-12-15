import type { DomainOption, Profile, Stat, Stats } from "./types.ts"
import { catalogTags } from "./worlds.ts"

export function domainOptions(profile: Profile): DomainOption[] {
  const options: DomainOption[] = []
  for (const world of profile.worlds) {
    if (world.tags.length === 0) {
      options.push({
        key: `${world.id}:*`,
        worldId: world.id,
        world: world.label,
        tag: world.label,
        whole: true,
        pack: world.pack,
      })
      continue
    }
    for (const tag of world.tags) {
      options.push({
        key: `${world.id}:${tag.id}`,
        worldId: world.id,
        world: world.label,
        tag: tag.label,
        whole: false,
        pack: tag.pack,
      })
    }
  }
  return options
}

export function seedStats(profile: Profile, prev: Stats): Stats {
  const domains = { ...prev.domains }
  const options = domainOptions(profile)
  options.forEach((option, index) => {
    if (!domains[option.key]) {
      domains[option.key] = {
        success: Math.max(1, options.length - index),
        failure: 1,
        lessons: 0,
      }
    }
  })
  const styles = { ...prev.styles }
  const order: Profile["style"][] = ["story", "steps", "compare"]
  for (const style of order) {
    if (!styles[style]) {
      styles[style] = { success: style === profile.style ? 3 : 1, failure: 1, lessons: 0 }
    }
  }
  return { domains, styles }
}

export function sampleBeta(alpha: number, beta: number): number {
  const x = sampleGamma(Math.max(alpha, 0.05))
  const y = sampleGamma(Math.max(beta, 0.05))
  return x / (x + y)
}

function sampleGamma(shape: number): number {
  if (shape < 1) {
    return sampleGamma(shape + 1) * Math.random() ** (1 / shape)
  }
  const d = shape - 1 / 3
  const c = 1 / Math.sqrt(9 * d)
  for (;;) {
    let x = 0
    let v = 0
    do {
      x = randNormal()
      v = 1 + c * x
    } while (v <= 0)
    v = v * v * v
    const u = Math.random()
    if (u < 1 - 0.0331 * x * x * x * x) return d * v
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v
  }
}

function randNormal(): number {
  const u = Math.random() || 1e-12
  const v = Math.random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

export function pickKey(
  keys: string[],
  stats: Record<string, Stat>,
  exclude: string[] = [],
  explore = true,
): string {
  const pool = keys.filter((key) => !exclude.includes(key))
  const usable = pool.length > 0 ? pool : keys
  const untried = usable.filter((key) => (stats[key]?.lessons ?? 0) === 0)
  if (explore && untried.length > 0 && Math.random() < 0.15) {
    return untried[Math.floor(Math.random() * untried.length)]
  }
  let bestKey = usable[0]
  let best = -1
  for (const key of usable) {
    const stat = stats[key] ?? { success: 1, failure: 1, lessons: 0 }
    const draw = sampleBeta(stat.success, stat.failure)
    if (draw > best) {
      best = draw
      bestKey = key
    }
  }
  return bestKey
}

export function bestKey(keys: string[], stats: Record<string, Stat>): string {
  let bestKey = keys[0]
  let best = -1
  for (const key of keys) {
    const stat = stats[key] ?? { success: 1, failure: 1, lessons: 0 }
    const mean = stat.success / (stat.success + stat.failure)
    if (mean > best) {
      best = mean
      bestKey = key
    }
  }
  return bestKey
}

export function sameWorldTagNames(option: DomainOption): string[] {
  return catalogTags(option.worldId).filter((tag) => tag.toLowerCase() !== option.tag.toLowerCase())
}

export function otherWorldNames(profile: Profile, option: DomainOption): string[] {
  const names: string[] = []
  for (const world of profile.worlds) {
    if (world.id === option.worldId) continue
    names.push(world.label)
    for (const tag of world.tags) names.push(tag.label)
    names.push(...catalogTags(world.id))
  }
  return [...new Set(names)].filter((name) => name.length > 2)
}

export function bump(stat: Stat | undefined, reward: number): Stat {
  const current = stat ?? { success: 1, failure: 1, lessons: 0 }
  return {
    success: current.success + reward,
    failure: current.failure + (1 - reward),
    lessons: current.lessons + 1,
  }
}

export function rewardFor(analogyCorrect: number, analogyTotal: number, plainCorrect: number, plainTotal: number, clicked: boolean): number {
  const analogy = analogyTotal === 0 ? 0 : analogyCorrect / analogyTotal
  const plain = plainTotal === 0 ? 0 : plainCorrect / plainTotal
  return 0.2 * analogy + 0.5 * plain + 0.3 * (clicked ? 1 : 0)
}

export function startRung(skill: Profile["skill"]): number {
  if (skill === "new") return 1
  return 2
}

export function confidence(lessons: number): "early guess" | "holding up" {
  return lessons < 3 ? "early guess" : "holding up"
}
