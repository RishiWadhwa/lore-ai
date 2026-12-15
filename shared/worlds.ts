export type WorldCatalog = {
  id: string
  label: string
  hint: string
  tags: string[]
}

export const WORLDS: WorldCatalog[] = [
  {
    id: "gaming",
    label: "Gaming",
    hint: "Maps, match flow, team roles",
    tags: ["Call of Duty", "Overwatch", "Valorant", "Minecraft", "Elden Ring", "Rocket League"],
  },
  {
    id: "cooking",
    label: "Cooking",
    hint: "Prep, heat, timing",
    tags: ["Baking", "BBQ and grilling", "Bread", "Knife work", "Coffee brewing", "Meal prep"],
  },
  {
    id: "football",
    label: "Football",
    hint: "Shape, transfers, matchdays",
    tags: ["Premier League", "Transfers", "Tactics", "Matchday"],
  },
  {
    id: "basketball",
    label: "Basketball",
    hint: "Sets, shots, season",
    tags: ["NBA", "Pickup", "Shooting", "Playoffs"],
  },
  {
    id: "music",
    label: "Music",
    hint: "Production, instruments, live sound",
    tags: ["Music production", "DJing", "Guitar", "Drums", "Songwriting", "Live mixing"],
  },
  {
    id: "chess",
    label: "Chess",
    hint: "Openings, endgames, speed",
    tags: ["Openings", "Endgames", "Puzzles", "Blitz"],
  },
  {
    id: "photography",
    label: "Photography",
    hint: "Light, framing, editing",
    tags: ["Natural light", "Framing", "Editing", "Film"],
  },
  {
    id: "anime",
    label: "Anime",
    hint: "Arcs, pacing, studios",
    tags: ["Long arcs", "Seasonals", "Studios", "Films"],
  },
  {
    id: "f1",
    label: "Formula 1",
    hint: "Strategy, pit stops, setup",
    tags: ["Race strategy", "Pit stops", "Car setup", "A season"],
  },
  {
    id: "outdoors",
    label: "Outdoors",
    hint: "Trails, gear, weather",
    tags: ["Day hikes", "Camping", "Trail running", "Weather"],
  },
]

export const TRY_QUESTIONS = [
  "Why does a capacitor block DC but pass AC?",
  "How does a PID controller correct an error?",
  "Why does a wing stall at a high angle of attack?",
  "What does a Bode plot actually tell you?",
  "How does a jet engine turn fuel into thrust?",
  "Why is O(n log n) the floor for comparison sorting?",
]

export function catalogTags(worldId: string): string[] {
  return WORLDS.find((world) => world.id === worldId)?.tags ?? []
}
