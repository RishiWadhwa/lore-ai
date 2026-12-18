// Generated from server/http.ts by scripts/bundle-api.mjs.

// shared/usage.ts
var USAGE_DAY = 20;
var USAGE_MINUTE = 3;
var USAGE_WINDOW_MS = 6e4;
function usageMessage(cap) {
  if (cap === "day") return "You've hit your limit of the day, please come back tomorrow.";
  return "You've hit your limit, try again later.";
}

// shared/errors.ts
var BUSY = "The model is getting too many requests. Try again later.";
var ALL_BUSY = "All models are receiving high loads. Try again later.";
var LESSON_RETRY = "The lesson didn't come together. Try again.";
var PLAN_RETRY = "The plan didn't come together. Try again.";
var REPLY_RETRY = "The reply didn't come through. Try again.";
var ALLOWED = /* @__PURE__ */ new Set([
  "Set up a profile first.",
  "Ask a question first.",
  "Pick at least one world in your profile.",
  "Name the course.",
  "There is no lesson to ask about.",
  "That file is not a Lore AI export.",
  LESSON_RETRY,
  PLAN_RETRY,
  REPLY_RETRY,
  BUSY,
  ALL_BUSY,
  "A lesson is already being written. Wait for it to finish.",
  "Too many lessons in a short time. Wait a minute and try again.",
  usageMessage("day"),
  usageMessage("minute")
]);
function shownError(message) {
  const text = (message ?? "").trim();
  if (ALLOWED.has(text)) return text;
  return BUSY;
}

// shared/fields.ts
var FIELDS = [
  { id: "aerospace", label: "Aerospace engineering", hints: ["aerospace", "aircraft", "airfoil", "aerodynamic", "propulsion", "orbit", "spacecraft", "flight dynamics"] },
  { id: "electrical", label: "Electrical engineering", hints: ["circuit", "voltage", "resistor", "capacitor", "inductor", "op-amp", "op amp", "kirchhoff", "electromagnet", "signal processing", "power electronics"] },
  { id: "computer", label: "Computer engineering", hints: ["embedded", "verilog", "vhdl", "fpga", "microcontroller", "computer architecture", "digital logic", "instruction set"] },
  { id: "mechanical", label: "Mechanical engineering", hints: ["thermodynamic", "fluid mechanic", "statics", "gear", "heat transfer", "stress", "strain", "manufacturing"] },
  { id: "biomedical", label: "Biomedical engineering", hints: ["biomedical", "biomechanic", "medical device", "biomaterial", "physiology"] },
  { id: "chemical", label: "Chemical engineering", hints: ["chemical engineering", "distillation", "reactor", "mass transfer", "stoichiometr", "process control"] },
  { id: "physics", label: "Physics", hints: ["quantum", "relativity", "optics", "wave function", "lagrangian", "particle physics"] },
  { id: "general", label: "General engineering", hints: [] }
];
function fieldLabel(id2) {
  return FIELDS.find((field) => field.id === id2)?.label ?? "General engineering";
}
function matchField(text, rated) {
  const haystack = text.toLowerCase();
  for (const field of FIELDS) {
    if (field.id === "general" || !rated?.[field.id]) continue;
    if (field.hints.some((hint) => haystack.includes(hint))) return field.id;
  }
  return "general";
}
var DEPTH = {
  new: "new to it, so define every term",
  shaky: "has seen it and it has not stuck, so stay concrete",
  solid: "can use it with a reference, so stay precise and do not skip the mechanism"
};
function fieldBrief(rated, text, fallback) {
  const active = matchField(text, rated);
  const line = (id2, level) => `${fieldLabel(id2)}: ${DEPTH[level]}`;
  const lines = FIELDS.filter((field) => field.id !== "general" && rated?.[field.id]).map((field) => line(field.id, rated[field.id]));
  lines.push(line("general", rated?.general ?? fallback));
  return `The question belongs to ${fieldLabel(active)}. Write at that depth. Do not assume the same depth in the other fields.
${lines.join("\n")}`;
}

// shared/worlds.ts
var WORLDS = [
  {
    id: "gaming",
    label: "Gaming",
    hint: "Maps, match flow, team roles",
    tags: ["Call of Duty", "Overwatch", "Valorant", "Minecraft", "Elden Ring", "Rocket League"]
  },
  {
    id: "cooking",
    label: "Cooking",
    hint: "Prep, heat, timing",
    tags: ["Baking", "BBQ and grilling", "Bread", "Knife work", "Coffee brewing", "Meal prep"]
  },
  {
    id: "football",
    label: "Football",
    hint: "Shape, transfers, matchdays",
    tags: ["Premier League", "Transfers", "Tactics", "Matchday"]
  },
  {
    id: "basketball",
    label: "Basketball",
    hint: "Sets, shots, season",
    tags: ["NBA", "Pickup", "Shooting", "Playoffs"]
  },
  {
    id: "music",
    label: "Music",
    hint: "Production, instruments, live sound",
    tags: ["Music production", "DJing", "Guitar", "Drums", "Songwriting", "Live mixing"]
  },
  {
    id: "chess",
    label: "Chess",
    hint: "Openings, endgames, speed",
    tags: ["Openings", "Endgames", "Puzzles", "Blitz"]
  },
  {
    id: "photography",
    label: "Photography",
    hint: "Light, framing, editing",
    tags: ["Natural light", "Framing", "Editing", "Film"]
  },
  {
    id: "anime",
    label: "Anime",
    hint: "Arcs, pacing, studios",
    tags: ["Long arcs", "Seasonals", "Studios", "Films"]
  },
  {
    id: "f1",
    label: "Formula 1",
    hint: "Strategy, pit stops, setup",
    tags: ["Race strategy", "Pit stops", "Car setup", "A season"]
  },
  {
    id: "outdoors",
    label: "Outdoors",
    hint: "Trails, gear, weather",
    tags: ["Day hikes", "Camping", "Trail running", "Weather"]
  }
];
function catalogTags(worldId) {
  return WORLDS.find((world) => world.id === worldId)?.tags ?? [];
}

// shared/sampling.ts
function domainOptions(profile) {
  const options = [];
  for (const world of profile.worlds) {
    if (world.tags.length === 0) {
      options.push({
        key: `${world.id}:*`,
        worldId: world.id,
        world: world.label,
        tag: world.label,
        whole: true,
        pack: world.pack
      });
      continue;
    }
    for (const tag of world.tags) {
      options.push({
        key: `${world.id}:${tag.id}`,
        worldId: world.id,
        world: world.label,
        tag: tag.label,
        whole: false,
        pack: tag.pack
      });
    }
  }
  return options;
}
function sameWorldTagNames(option) {
  return catalogTags(option.worldId).filter((tag) => tag.toLowerCase() !== option.tag.toLowerCase());
}
function otherWorldNames(profile, option) {
  const names = [];
  for (const world of profile.worlds) {
    if (world.id === option.worldId) continue;
    names.push(world.label);
    for (const tag of world.tags) names.push(tag.label);
    names.push(...catalogTags(world.id));
  }
  return [...new Set(names)].filter((name) => name.length > 2);
}

// shared/quiz.ts
function clampCount(value, fallback = 3) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(10, Math.max(1, Math.round(value)));
}
function acronymsIn(text) {
  const found = text.match(/\b[A-Z][A-Z0-9]{1,}\b/g) ?? [];
  const skip = /* @__PURE__ */ new Set(["OK", "TV", "ID"]);
  return [...new Set(found)].filter((item) => !skip.has(item));
}
function outlineBullets(outline) {
  return outline.split("\n").map((line) => line.replace(/^[\s*\-•]+/, "").trim()).filter((line) => line.length > 2 && line.length < 160);
}

// shared/text.ts
function includesPhrase(haystack, phrase) {
  const cleaned = phrase.trim();
  if (cleaned.length < 2) return false;
  const escaped = cleaned.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, "i").test(haystack);
}
var STOP = new Set(
  "which what where when that this with from into your their about have been being just than then them they lesson question answer would could should there their".split(
    " "
  )
);
function contentWords(text) {
  return (text.toLowerCase().match(/[a-z][a-z0-9'+-]{4,}/g) ?? []).filter((word) => !STOP.has(word));
}
function grounded(prompt, corpus) {
  const words2 = contentWords(prompt);
  if (words2.length === 0) return corpus.toLowerCase().includes(prompt.toLowerCase().slice(0, 24));
  const hits = words2.filter((word) => corpus.toLowerCase().includes(word));
  return hits.length >= Math.min(2, words2.length);
}
function id() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// server/validate.ts
var SCENE_STOP = new Set(
  "the a an and or of to in on at for with from by as is are was were be it its this that so while when into over after before then than".split(" ")
);
var COOKING_JARGON = ["bain-marie", "mise en place", "quenelle", "brunoise", "sous-vide", "sous vide"];
var EXAMPLE_LEAKS = ["glory hole", "glassblowing", "glass studio"];
function validateLesson(lesson, checks) {
  const errors = [];
  if (!lesson || typeof lesson !== "object") return ["The lesson came back empty."];
  const corpus = [
    lesson.domain ?? "",
    lesson.scenario ?? "",
    lesson.plain ?? "",
    lesson.limits ?? "",
    ...lesson.runs ?? [],
    ...(lesson.mapping ?? []).flatMap((row) => [row?.story ?? "", row?.concept ?? ""])
  ].join("\n");
  if (!lesson.title || lesson.title.length < 3) errors.push("The lesson needs a title.");
  if (!lesson.scenario || lesson.scenario.length < 120) errors.push("The story is too short to teach the idea.");
  if (!lesson.plain || lesson.plain.length < 80) errors.push("The plain-terms answer is missing. Write one paragraph that names every required concept.");
  if (/^(sure|certainly|great question|absolutely|of course)\b/i.test(lesson.scenario.trim())) {
    errors.push("Start in the scene, with no greeting.");
  }
  if (!lesson.limits || lesson.limits.length < 40) errors.push("Say where the analogy breaks.");
  if (!Array.isArray(lesson.runs) || lesson.runs.length < 3) {
    errors.push("How it runs needs at least three beats, still inside the story.");
  }
  if (!Array.isArray(lesson.mapping) || lesson.mapping.length < 3) {
    errors.push("Map at least three story parts to the real idea.");
  }
  for (const row of lesson.mapping ?? []) {
    const story = row?.story?.trim() ?? "";
    const concept = row?.concept?.trim() ?? "";
    if (!story || !concept) continue;
    if (sameWords(story, concept) || wordsBeyond(story, concept).length === 0) {
      errors.push(`"${concept}" is on both sides. The left side is a thing in the scene. The right side is the engineering term.`);
    } else if (!includesPhrase(lesson.scenario ?? "", story)) {
      errors.push(`"${story}" is not in the scene. The left side has to be something the reader can point at.`);
    }
  }
  for (const beat of lesson.runs ?? []) {
    if (!beat || beat.length < 40) errors.push("A beat is too short to stay inside the story.");
  }
  if (!checks.whole && checks.domainLabel && !includesPhrase(corpus, checks.domainLabel)) {
    errors.push(`Stay inside ${checks.domainLabel}.`);
  }
  if (checks.whole && (!lesson.domain || lesson.domain.length < 3)) {
    errors.push("Name the one subject this lesson uses.");
  }
  for (const name of checks.forbidden) {
    if (name && includesPhrase(corpus, name)) errors.push(`This lesson brought in ${name}. Keep a single world.`);
  }
  if (checks.avoid && includesPhrase(corpus, checks.avoid)) {
    errors.push(`Use a different analogy than ${checks.avoid}.`);
  }
  const hits = checks.atMostOne.filter((name) => includesPhrase(corpus, name));
  if (hits.length > 1) errors.push(`This lesson mixed ${hits[0]} and ${hits[1]}. Pick one.`);
  if (checks.packEntities.length > 0 && !checks.packEntities.some((entity) => includesPhrase(corpus, entity))) {
    errors.push("Use a landmark from the learner's pack.");
  }
  for (const concept of checks.concepts) {
    for (const phrase of conceptPhrases(concept)) {
      if (!mentions(corpus, phrase)) errors.push(`The lesson dropped ${phrase}.`);
    }
  }
  for (const acronym of checks.acronyms) {
    if (!includesPhrase(corpus, acronym)) errors.push(`The lesson never names ${acronym}.`);
  }
  if (checks.cooking) {
    for (const term of COOKING_JARGON) {
      if (includesPhrase(corpus, term)) errors.push(`"${term}" is professional kitchen language. Use a home cook's words.`);
    }
  }
  if (!/glass/i.test(`${checks.domainLabel} ${lesson.domain}`)) {
    for (const leak of EXAMPLE_LEAKS) {
      if (includesPhrase(corpus, leak)) errors.push("The example world leaked into the lesson.");
    }
  }
  errors.push(...checkQuestions("Analogy", lesson.analogyQuestions, checks.analogyCount, corpus));
  errors.push(...checkQuestions("Plain", lesson.plainQuestions, checks.plainCount, corpus));
  return errors;
}
function repairMapping(lesson) {
  if (!lesson?.scenario || !Array.isArray(lesson.mapping)) return;
  const allConceptWords = new Set(lesson.mapping.flatMap((row) => words(row?.concept ?? "")));
  const used = /* @__PURE__ */ new Set();
  for (const row of lesson.mapping) {
    const story = row?.story?.trim() ?? "";
    const concept = row?.concept?.trim() ?? "";
    if (story && concept && mappingSideOk(lesson.scenario, story, concept)) used.add(story.toLowerCase());
  }
  for (const row of lesson.mapping) {
    const story = row?.story?.trim() ?? "";
    const concept = row?.concept?.trim() ?? "";
    if (!story || !concept || mappingSideOk(lesson.scenario, story, concept)) continue;
    const phrase = phraseFor(lesson.scenario, concept, allConceptWords, used);
    if (!phrase) continue;
    row.story = phrase;
    used.add(phrase.toLowerCase());
  }
}
function mappingSideOk(scenario, story, concept) {
  return !sameWords(story, concept) && wordsBeyond(story, concept).length > 0 && includesPhrase(scenario, story);
}
function phraseFor(scenario, concept, allConceptWords, used) {
  const target = new Set(words(concept));
  const sentences = scenario.split(/(?<=[.!?])\s+/);
  const ordered = [...sentences.filter((sentence) => words(sentence).some((word) => target.has(word))), ...sentences];
  for (const sentence of ordered) {
    const tokens = sentence.match(/[A-Za-z0-9][A-Za-z0-9'-]*/g) ?? [];
    let gap = gapAfterConcept(tokens, allConceptWords, target);
    if (gap.length < 2) gap = longestGap(tokens, allConceptWords);
    const phrase = bestWindow(trimGap(gap), scenario, used, concept);
    if (phrase) return phrase;
  }
  return null;
}
function gapAfterConcept(tokens, allConceptWords, target) {
  for (let index = 0; index < tokens.length; index++) {
    if (!tokenIsConcept(tokens[index], target)) continue;
    let cursor = index + 1;
    while (cursor < tokens.length && tokenIsConcept(tokens[cursor], allConceptWords)) cursor++;
    const gap = [];
    while (cursor < tokens.length && !tokenIsConcept(tokens[cursor], allConceptWords)) {
      gap.push(tokens[cursor]);
      cursor++;
    }
    if (gap.length >= 2) return gap;
  }
  return [];
}
function longestGap(tokens, allConceptWords) {
  let best = [];
  let current = [];
  for (const token of tokens) {
    if (tokenIsConcept(token, allConceptWords)) {
      if (current.length > best.length) best = current;
      current = [];
    } else {
      current.push(token);
    }
  }
  return current.length > best.length ? current : best;
}
function trimGap(gap) {
  const copy = [...gap];
  while (copy.length && SCENE_STOP.has(copy[0].toLowerCase())) copy.shift();
  while (copy.length && SCENE_STOP.has(copy[copy.length - 1].toLowerCase())) copy.pop();
  return copy;
}
function bestWindow(gap, scenario, used, concept) {
  const candidates = [];
  const max = Math.min(5, gap.length);
  for (let size = max; size >= 2; size--) {
    for (let index = gap.length - size; index >= 0; index--) {
      const slice = gap.slice(index, index + size);
      const last = slice[slice.length - 1].toLowerCase();
      if (SCENE_STOP.has(last)) continue;
      if (!slice.some((token) => token.length > 3 && !SCENE_STOP.has(token.toLowerCase()))) continue;
      candidates.push(slice.join(" "));
    }
  }
  for (const phrase of candidates) {
    if (used.has(phrase.toLowerCase())) continue;
    if (wordsBeyond(phrase, concept).length === 0) continue;
    if (!includesPhrase(scenario, phrase)) continue;
    return phrase;
  }
  return null;
}
function tokenIsConcept(token, conceptWords) {
  const lower = token.toLowerCase();
  if (conceptWords.has(lower)) return true;
  return lower.split("-").some((part) => part.length > 2 && conceptWords.has(part));
}
function sameWords(a, b) {
  return words(a).join(" ") === words(b).join(" ");
}
function wordsBeyond(story, concept) {
  const conceptWords = new Set(words(concept));
  return words(story).filter((word) => word.length > 2 && !conceptWords.has(word));
}
function words(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
}
function conceptPhrases(concept) {
  const labeled = concept.split(":");
  const body = labeled.length > 1 ? labeled.slice(1).join(":") : concept;
  const phrases = body.split(/[;,]/).flatMap((part) => part.split(/\bvs\.?\b|\bversus\b|\band\b/i)).map((part) => part.trim()).filter((part) => part.length > 2);
  const unique = /* @__PURE__ */ new Map();
  for (const phrase of phrases.length ? phrases : [concept.trim()]) {
    if (phrase.length > 2) unique.set(phrase.toLowerCase(), phrase);
  }
  return [...unique.values()];
}
function mentions(haystack, phrase) {
  const hay = haystack.toLowerCase().replace(/[-/]/g, " ");
  const needle = phrase.toLowerCase().replace(/[-/]/g, " ").replace(/\s+/g, " ").trim();
  return includesPhrase(hay, needle) || includesPhrase(hay, `${needle}s`);
}
function checkQuestions(label, questions, expected, corpus) {
  const errors = [];
  if (!Array.isArray(questions) || questions.length !== expected) {
    errors.push(`${label} checks should be ${expected}.`);
    return errors;
  }
  questions.forEach((question, index) => {
    const where = `${label} check ${index + 1}`;
    if (!question?.prompt || !Array.isArray(question.options) || question.options.length !== 4) {
      errors.push(`${where} needs four options.`);
      return;
    }
    if (new Set(question.options.map((option) => option.trim().toLowerCase())).size !== 4) {
      errors.push(`${where} repeats an option.`);
    }
    if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex > 3) {
      errors.push(`${where} needs one correct option.`);
    }
    if (!question.explanation || question.explanation.length < 8) {
      errors.push(`${where} needs an explanation.`);
    }
    if (!grounded(question.prompt, corpus)) {
      errors.push(`${where} asks about something the lesson never said.`);
    }
  });
  return errors;
}
function validatePlan(plan2, bullets) {
  const errors = [];
  const lessons = (plan2.sections ?? []).flatMap((section) => section.lessons ?? []);
  const minimum = Math.max(4, Math.min(8, bullets.length || 4));
  if (lessons.length < minimum) errors.push("The plan split the course too coarsely.");
  if (lessons.length > 24) errors.push("The plan has too many lessons to finish.");
  const titles = /* @__PURE__ */ new Set();
  for (const lesson of lessons) {
    const title = lesson.title?.trim() ?? "";
    if (title.length < 3) errors.push("Every lesson needs a title.");
    if (titles.has(title.toLowerCase())) errors.push(`"${title}" is listed twice.`);
    titles.add(title.toLowerCase());
    const concepts = lesson.concepts ?? [];
    if (concepts.length < 2) errors.push(`"${title || "A lesson"}" needs more than one concept.`);
  }
  const blob = JSON.stringify(plan2).toLowerCase();
  for (const bullet of bullets) {
    const token = bullet.toLowerCase().split(/\s+/).find((word) => word.length > 4);
    if (token && !blob.includes(token)) errors.push(`The outline item "${bullet}" is missing from the plan.`);
  }
  return errors;
}
function validatePack(entries, cooking) {
  const errors = [];
  if (!entries || entries.length < 4) errors.push("The pack needs at least four landmarks.");
  for (const entry of entries ?? []) {
    if (!entry.entity || entry.entity.length < 2) errors.push("A landmark is missing its name.");
    if (!entry.description || entry.description.length < 8) errors.push("A landmark needs a short description.");
    if (cooking) {
      const blob = `${entry.entity} ${entry.description}`;
      for (const term of COOKING_JARGON) {
        if (includesPhrase(blob, term)) errors.push(`Drop "${term}". It assumes a professional kitchen.`);
      }
    }
  }
  return errors;
}

// server/ip-limit.ts
import { createHash } from "node:crypto";
var DAY_TTL_SECONDS = 24 * 60 * 60;
var SCRIPT = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local day = ARGV[2]
local max_day = tonumber(ARGV[3])
local max_minute = tonumber(ARGV[4])
local window = tonumber(ARGV[5])
local mode = ARGV[6]
local raw = redis.call("GET", key)
local times = {}
if raw then
  local stored_day, rest = string.match(raw, "^(%d%d%d%d%-%d%d%-%d%d)|(.*)$")
  if stored_day == day and rest then
    for piece in string.gmatch(rest, "%d+") do
      times[#times + 1] = tonumber(piece)
    end
  end
end
if mode == "check" then
  if #times >= max_day then
    return "day"
  end
  local recent = 0
  for _, stamp in ipairs(times) do
    if now - stamp < window then
      recent = recent + 1
    end
  end
  if recent >= max_minute then
    return "minute"
  end
  return "ok"
end
times[#times + 1] = now
local parts = { day }
for _, stamp in ipairs(times) do
  parts[#parts + 1] = string.format("%.0f", stamp)
end
redis.call("SET", key, table.concat(parts, "|"), "EX", ${DAY_TTL_SECONDS})
return "ok"
`;
function hashIp(ip, salt) {
  return createHash("sha256").update(salt).update("\0").update(ip).digest("hex");
}
function utcDay(now) {
  return new Date(now).toISOString().slice(0, 10);
}
function clientIp(headers, remote) {
  const read = (name) => {
    if (typeof headers.get === "function") {
      return headers.get(name) ?? "";
    }
    const value = headers[name];
    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
  };
  const first = (value) => value.split(",")[0]?.trim() ?? "";
  return first(read("x-vercel-forwarded-for")) || first(read("x-real-ip")) || first(read("x-forwarded-for")) || remote?.trim() || "local";
}
function configured(env) {
  return Boolean(env.UPSTASH_REDIS_REST_URL?.trim() && env.UPSTASH_REDIS_REST_TOKEN?.trim() && env.IP_HASH_SALT?.trim());
}
async function runLimit(env, mode, now, fetchImpl) {
  if (!configured(env)) {
    if (mode === "check" && (env.VERCEL || env.VERCEL_ENV)) {
      console.error("Request limit storage is not configured");
      return { ok: false, status: 503, error: "The model is getting too many requests. Try again later." };
    }
    return { ok: true };
  }
  const ip = env.CLIENT_IP?.trim() || "local";
  const key = `rl:${hashIp(ip, env.IP_HASH_SALT.trim())}`;
  const url = env.UPSTASH_REDIS_REST_URL.trim().replace(/\/$/, "");
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN.trim()}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify([
        "EVAL",
        SCRIPT,
        1,
        key,
        String(now),
        utcDay(now),
        String(USAGE_DAY),
        String(USAGE_MINUTE),
        String(USAGE_WINDOW_MS),
        mode
      ])
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      console.error("Request limit storage failed");
      return { ok: false, status: 503, error: "The model is getting too many requests. Try again later." };
    }
    if (data.result === "ok") return { ok: true };
    if (data.result === "day" || data.result === "minute") {
      const cap = data.result;
      return { ok: false, status: 429, error: usageMessage(cap) };
    }
    console.error("Request limit storage returned an unknown result");
    return { ok: false, status: 503, error: "The model is getting too many requests. Try again later." };
  } catch {
    console.error("Request limit storage failed");
    return { ok: false, status: 503, error: "The model is getting too many requests. Try again later." };
  }
}
function reserveRequest(env, now = Date.now(), fetchImpl = fetch) {
  return runLimit(env, "check", now, fetchImpl);
}
async function recordSuccess(env, now = Date.now(), fetchImpl = fetch) {
  const decision = await runLimit(env, "commit", now, fetchImpl);
  if (!decision.ok) console.error("Request count was not saved");
}
var COOL_MIN_SECONDS = 60;
var COOL_MAX_SECONDS = 15 * 60;
var coolingUntil = /* @__PURE__ */ new Map();
function cooldownSeconds(retryAfter, detail) {
  const daily = /per day|daily quota|quota exceeded/i.test(detail);
  const header = Number.isFinite(retryAfter) && (retryAfter ?? 0) > 0 ? Math.ceil(retryAfter ?? 0) : 0;
  const seconds = header || (daily ? COOL_MAX_SECONDS : COOL_MIN_SECONDS);
  return Math.min(COOL_MAX_SECONDS, Math.max(COOL_MIN_SECONDS, seconds));
}
function coolKey(model) {
  return `cool:${model}`;
}
async function redisResult(env, command, fetchImpl) {
  if (!configured(env)) return null;
  const url = env.UPSTASH_REDIS_REST_URL.trim().replace(/\/$/, "");
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN.trim()}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(command)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) return null;
  return data.result ?? null;
}
async function modelCoolingDown(env, model, now = Date.now(), fetchImpl = fetch) {
  const until = coolingUntil.get(model) ?? 0;
  if (until > now) return true;
  if (until) coolingUntil.delete(model);
  try {
    const parked = await redisResult(env, ["GET", coolKey(model)], fetchImpl);
    if (parked !== "1") return false;
    coolingUntil.set(model, now + COOL_MIN_SECONDS * 1e3);
    return true;
  } catch {
    return false;
  }
}
async function sidelineModel(env, model, seconds, now = Date.now(), fetchImpl = fetch) {
  const ttl = Math.min(COOL_MAX_SECONDS, Math.max(COOL_MIN_SECONDS, Math.ceil(seconds)));
  coolingUntil.set(model, now + ttl * 1e3);
  try {
    await redisResult(env, ["SET", coolKey(model), "1", "EX", ttl], fetchImpl);
  } catch {
    console.error("Model cooldown was not saved");
  }
}

// server/generate.ts
var HIGH_QUOTA_MODELS = ["gemini-3.5-flash-lite"];
var LOW_QUOTA_MODELS = [
  "gemini-3.6-flash",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3-flash-preview",
  "gemini-2.5-flash-lite"
];
var DEFAULT_MODEL = HIGH_QUOTA_MODELS[0];
function prefer(group, preferred) {
  if (!group.includes(preferred)) return [...group];
  return [preferred, ...group.filter((model) => model !== preferred)];
}
function modelsForRequest(configured2) {
  const preferred = (configured2 || DEFAULT_MODEL).trim();
  return [...prefer(HIGH_QUOTA_MODELS, preferred), ...prefer(LOW_QUOTA_MODELS, preferred)];
}
async function handleGenerate(body, env) {
  const task = isRecord(body) ? String(body.task ?? "") : "";
  try {
    const result = await runTask(task, body, env);
    if (result.status < 400 && !result.body.error && Object.keys(result.body).length > 0) await recordSuccess(env);
    return result;
  } catch (error) {
    const coded = error;
    logInternal(coded.message || "generate failed");
    if (coded.code === "capped") return fail(coded.status ?? 429, coded.message);
    if (coded.code === "rate") return fail(429, ALL_BUSY);
    const status = coded.code === "upstream" ? 502 : 500;
    return fail(status, BUSY);
  }
}
async function runTask(task, body, env) {
  if (task === "teach") return teach(body, env);
  if (task === "plan") return plan(body, env);
  if (task === "pack") return pack(body, env);
  if (task === "reply") return reply(body, env);
  return fail(400, BUSY);
}
async function teach(body, env) {
  const record = asRecord(body);
  const profile = asProfile(record.profile);
  if (!profile) return fail(400, "Set up a profile first.");
  const question = String(record.question ?? "").slice(0, 4e3);
  if (question.trim().length < 3) return fail(400, "Ask a question first.");
  const options = domainOptions(profile);
  const option = options.find((item) => item.key === record.domainKey) ?? options[0];
  if (!option) return fail(400, "Pick at least one world in your profile.");
  const checks = buildChecks(profile, option, record, question);
  const prompt = lessonPrompt(question, option, checks, record);
  const history = asHistory(record.history);
  const limited = await withinLimit(env);
  if (limited) return limited;
  if (env.GEMINI_API_KEY === "mock") {
    return ok({ lesson: mockLesson(checks, question) });
  }
  let note = "";
  let last = "The lesson didn't hold together.";
  for (let attempt = 0; attempt < 3; attempt++) {
    const text = await callGemini(env, {
      system: LESSON_SYSTEM,
      history,
      user: note ? `${prompt}

Fix the previous draft:
${note}` : prompt,
      schema: lessonSchema(),
      temperature: attempt === 0 ? 0.7 : 0.4,
      maxOutputTokens: 8192
    });
    const lesson = readJson(text);
    repairMapping(lesson);
    const errors = validateLesson(lesson, checks);
    if (errors.length === 0) return ok({ lesson });
    last = errors[0];
    note = errors.map((error) => `- ${error}`).join("\n");
    if (errors.some((error) => error.startsWith("The story is too short"))) {
      note += "\n- scenario is two or three sentences of the scene only.";
    }
    if (errors.some((error) => error.startsWith("The plain-terms"))) {
      note += "\n- plain is one paragraph of the engineering answer and names every required concept.";
    }
    if (errors.some((error) => error.includes("both sides") || error.includes("not in the scene"))) {
      note += "\n- mapping.story is a 2 to 6 word phrase copied from the scenario. mapping.concept is the engineering term. They are different words. Add an object to the scenario when a term has none.";
    }
  }
  return fail(422, LESSON_RETRY, `${last}
${note}`);
}
async function plan(body, env) {
  const record = asRecord(body);
  const course = String(record.course ?? "").slice(0, 200).trim();
  const outline = String(record.outline ?? "").slice(0, 12e3);
  if (course.length < 2) return fail(400, "Name the course.");
  const bullets = outlineBullets(outline);
  const prompt = planPrompt(course, outline, fieldBrief(asFields(record.fields), `${course}
${outline}`, "shaky"));
  const limited = await withinLimit(env);
  if (limited) return limited;
  let draft;
  if (env.GEMINI_API_KEY === "mock") {
    draft = mockPlan(course, bullets);
  } else {
    let note = "";
    let last = "The plan left something out.";
    draft = mockPlan(course, bullets);
    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await callGemini(env, {
        system: "You write engineering course outlines as JSON. You do not assign hobbies or analogies.",
        history: [],
        user: note ? `${prompt}

Fix the previous draft:
${note}` : prompt,
        schema: planSchema(),
        temperature: 0.4,
        maxOutputTokens: 4096
      });
      draft = normalizePlan(readJson(text), course);
      const errors2 = validatePlan(draft, bullets);
      if (errors2.length === 0) return ok(draft);
      last = errors2[0];
      note = errors2.map((error) => `- ${error}`).join("\n");
    }
    return fail(422, PLAN_RETRY, `${last}
${note}`);
  }
  const errors = validatePlan(draft, bullets);
  if (errors.length) return fail(422, PLAN_RETRY, errors.join("\n"));
  return ok(draft);
}
async function pack(body, env) {
  const record = asRecord(body);
  const world = String(record.world ?? "").slice(0, 80);
  const tag = String(record.tag ?? world).slice(0, 80);
  const cooking = /cook|bak|grill|bbq|bread|coffee|meal|kitchen/i.test(`${world} ${tag}`);
  const limited = await withinLimit(env);
  if (limited) return limited;
  if (env.GEMINI_API_KEY === "mock") {
    const entries = mockPack(tag);
    return ok({ entries });
  }
  const prompt = `World: ${world}
Tag: ${tag}
Draft 6 landmarks a comfortable hobbyist would actually recognize. Be specific: a map, agent, mode, trail, team, track, home dish, or tool. One short clause each. No professional-only jargon. For cooking, never use bain-marie, mise en place, or quenelle.`;
  let note = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await callGemini(env, {
      system: "You list hobbyist landmarks as JSON.",
      history: [],
      user: note ? `${prompt}

Fix:
${note}` : prompt,
      schema: packSchema(),
      temperature: 0.5,
      maxOutputTokens: 2048
    });
    const parsed = readJson(text);
    const errors = validatePack(parsed.entries, cooking);
    if (errors.length === 0) {
      return ok({
        entries: (parsed.entries ?? []).map((entry) => ({
          id: id(),
          entity: entry.entity.trim(),
          description: entry.description.trim()
        }))
      });
    }
    note = errors.map((error) => `- ${error}`).join("\n");
  }
  return fail(422, LESSON_RETRY, note);
}
async function reply(body, env) {
  const record = asRecord(body);
  const question = String(record.question ?? "").slice(0, 2e3);
  const lesson = record.lesson;
  if (!lesson || question.trim().length < 2) return fail(400, "There is no lesson to ask about.");
  const limited = await withinLimit(env);
  if (limited) return limited;
  if (env.GEMINI_API_KEY === "mock") {
    return ok({ text: `In ${lesson.domain}, that check is about a line already in the scene. The correct option matches the beat, and the others leave the scene.` });
  }
  const text = await callGemini(env, {
    system: "Answer in 2 to 5 sentences. Stay inside the lesson's world. Do not introduce a second hobby, and do not invent a role the lesson never named.",
    history: asHistory(record.history),
    user: `Lesson domain: ${lesson.domain}
Story:
${lesson.scenario.slice(0, 2500)}

Learner: ${question}`,
    schema: {
      type: "OBJECT",
      properties: { text: { type: "STRING" } },
      required: ["text"]
    },
    temperature: 0.4,
    maxOutputTokens: 1024
  });
  const parsed = readJson(text);
  if (!parsed.text || parsed.text.length < 20) return fail(422, REPLY_RETRY, "The reply came back empty.");
  return ok({ text: parsed.text });
}
var LESSON_SYSTEM = `You write one engineering lesson as JSON.
The code, not you, chose the world. Stay inside it.
A comfortable hobbyist is reading. Use the specific names they would, and skip jargon that only a professionally trained person would use.
Teach every item the learner named. Do not replace a list with a general overview.
Analogy checks come as their own array and only ask about nouns the story already used.
Plain checks use the real engineering terms and no story nicknames.`;
function lessonPrompt(question, option, checks, record) {
  const skill = String(record.skill ?? "shaky");
  const style = String(record.style ?? "story");
  const rung = clampCount(Number(record.rung ?? 2), 2);
  const previous = String(record.previousDomain ?? "");
  const pack2 = option.pack.length ? option.pack.map((entry) => `- ${entry.entity}: ${entry.description}`).join("\n") : "No pack yet. Use two or three references a hobbyist fan would recognize, and none a fan would dispute.";
  const lock = option.whole ? `The learner picked the whole world "${option.world}". Choose ONE specific subject a hobbyist would name and put it in domain. Do not mention a second subject.` : `The only world is ${option.tag} (${option.world}). Put "${option.tag}" in domain. Do not mention any other hobby, game, sport, or kitchen.`;
  const namedConcepts = [...new Set(checks.concepts.flatMap((concept) => conceptPhrases(concept)))];
  const concepts = namedConcepts.length ? `Cover every one of these, each by name:
${namedConcepts.map((concept) => `- ${concept}`).join("\n")}` : "";
  const named = checks.acronyms.length ? `These abbreviations appear in the question and must appear verbatim: ${checks.acronyms.join(", ")}.` : "";
  const avoid = previous ? `The previous setting was "${previous}". Use a different setting. Do not reuse that analogy.` : "";
  return [
    lock,
    fieldBrief(asFields(record.fields), question, skill),
    `Skill: ${skillText(skill)}`,
    `Style: ${styleText(style)}`,
    `Rung ${Math.min(4, Math.max(1, rung))}: ${rungText(rung)} Climb to this rung inside the one story. Do not drop a named item to make the rung easier.`,
    `Analogy checks: exactly ${checks.analogyCount}. Plain checks: exactly ${checks.plainCount}.`,
    "scenario is only the scene: two or three sentences. No definitions, no textbook terms piled into one block.",
    "plain is the answer in plain engineering terms: one paragraph that names every required concept. It sits beside the scene, so do not repeat the scene.",
    'runs is how the idea actually happens, told as beats of the same scene. Each beat is at least a full sentence. Bad: "The OS acts as a referee by setting rules." Good, and this example is glassblowing so you must not copy it unless the world is glass: "The glory hole can only hold one gather, so you heat the small cup first and pull it before the vase stiffens."',
    `mapping goes from the scene to the idea. story is a concrete thing the reader can point at in the scene, in the scene's own words. concept is the engineering term that thing stands for. Never put the same word on both sides. Shape, and this example is a hotel so do not copy it unless the world is a hotel: story "the manager's master key", concept "dual-mode operation".`,
    "limits says where the analogy breaks, in one short paragraph.",
    "Every analogy check reuses nouns from the scenario or the beats. Never ask about a role you did not teach.",
    avoid,
    concepts,
    named,
    `Landmarks:
${pack2}`,
    `Question:
${question}`
  ].filter(Boolean).join("\n\n");
}
function skillText(skill) {
  if (skill === "new") return "They are new to this. Define every technical term the first time it appears in the mapping.";
  if (skill === "solid") return "They can use this with a reference. Be precise, and do not skip a named mechanism.";
  return "They have seen it and it has not stuck. Define a term once, then use it.";
}
function styleText(style) {
  if (style === "steps") return "Keep one scene, and make the beats an ordered procedure inside it. Skip nothing.";
  if (style === "compare") return "Inside the same world, place two cases side by side so the difference is the concept. Do not bring in a second hobby.";
  return "Tell one continuous scene from start to finish.";
}
function rungText(rung) {
  if (rung <= 1) return "The simplest picture that is still true.";
  if (rung === 2) return "The standard version and the real constraint.";
  if (rung === 3) return "The case where the simple version fails.";
  return "The fix, and what it costs.";
}
function lessonAcronyms(question, concepts) {
  const lines = question.split("\n").map((line) => line.trim()).filter(Boolean);
  const body = (lines.length > 1 ? lines.slice(1) : lines).join("\n").replace(/[^:\n]{0,80}:/g, " ");
  const fromConcepts = concepts.flatMap((concept) => acronymsIn(conceptPhrases(concept).join(" ")));
  return [.../* @__PURE__ */ new Set([...acronymsIn(body), ...fromConcepts])];
}
function buildChecks(profile, option, record, question) {
  const other = otherWorldNames(profile, option);
  const siblings = option.whole ? [] : sameWorldTagNames(option);
  const forbidden = [.../* @__PURE__ */ new Set([...other, ...siblings])].filter(
    (name) => name.toLowerCase() !== option.tag.toLowerCase() && name.toLowerCase() !== option.world.toLowerCase()
  );
  const previous = String(record.previousDomain ?? "");
  const avoid = previous && previous.toLowerCase() !== option.tag.toLowerCase() ? previous : void 0;
  const concepts = Array.isArray(record.concepts) ? record.concepts.map((item) => String(item)).filter((item) => item.length > 1).slice(0, 8) : [];
  return {
    analogyCount: clampCount(Number(record.analogyCount), 3),
    plainCount: clampCount(Number(record.plainCount), 3),
    domainLabel: option.tag,
    whole: option.whole,
    forbidden,
    atMostOne: option.whole ? sameWorldTagNames({ ...option, tag: "" }) : [],
    packEntities: option.pack.map((entry) => entry.entity),
    concepts,
    acronyms: lessonAcronyms(question, concepts),
    cooking: /cook|bak|grill|bbq|bread|coffee|meal|kitchen/i.test(`${option.world} ${option.tag}`),
    avoid
  };
}
function asFields(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
  return value;
}
function planPrompt(course, outline, depth) {
  return `Course: ${course}

Learner depth by field. Keep the outline at the depth of the field this course belongs to.
${depth}

Student notes:
${outline.trim() || "(none. Use the public syllabus.)"}

Build the outline a strong undergraduate course actually teaches. If you recognize the course and school, use that public syllabus and keep the topics it is known for. Berkeley CS 162, for example, includes processes, interrupts, system calls, concurrency, synchronization, scheduling, address translation, and demand paging. Do not stop at a generic overview when the real course is more specific.
Every bullet in the notes must survive, by name.
Each lesson is one sitting and one mechanism family. Do not merge unrelated topics.
8 to 18 lessons unless the notes are shorter than that.
Each lesson has a title, a one-sentence summary, and 2 to 5 board-level concepts.
Do not assign a hobby, a game, or an analogy.`;
}
function mockLesson(checks, question) {
  const subject = checks.whole ? checks.atMostOne[0] || checks.domainLabel : checks.domainLabel;
  const landmark = checks.packEntities[0] || subject;
  const concepts = checks.concepts.length ? checks.concepts : ["the mechanism"];
  const names = [...checks.acronyms, ...concepts].join(", ");
  const scene = `The scene opens at ${landmark}, and it stays inside ${subject}. Nobody leaves. The mapping names the engineering terms on the board: ${names}. ${question.replace(/[^\w\s?.,'-]/g, " ").slice(0, 180)}`;
  const scenario = `${scene} You can point at each piece without borrowing another hobby, and the same nouns carry the whole explanation from the first beat to the last.`;
  const runs = [0, 1, 2, 3].map(
    (index) => `Inside ${subject} at ${landmark}, beat ${index + 1} shows ${concepts[index % concepts.length]} happening in the scene before anyone steps away.`
  );
  const mapping = [
    { story: landmark, concept: concepts[0] },
    { story: subject, concept: concepts[1] || "the constraint" },
    ...checks.acronyms.map((acronym) => ({ story: `the mark for ${acronym} at ${landmark}`, concept: acronym })),
    ...concepts.slice(0, 4).map((concept) => ({ story: `${concept} as it shows up at ${landmark}`, concept }))
  ].slice(0, 6);
  const ask = (kind, count) => Array.from({ length: count }, (_, index) => ({
    prompt: kind === "Analogy" ? `In the ${subject} scene at ${landmark}, what does beat ${index + 1} show about ${concepts[index % concepts.length]}?` : `In the engineering terms on the mapping, which term matches ${concepts[index % concepts.length]} in the scene?`,
    options: [
      `${concepts[index % concepts.length]} is handled inside ${subject}`,
      `${concepts[index % concepts.length]} is ignored on purpose`,
      `${concepts[index % concepts.length]} belongs to a different machine`,
      `${concepts[index % concepts.length]} cannot be named`
    ],
    correctIndex: 0,
    explanation: `The scene at ${landmark} already shows ${concepts[index % concepts.length]}.`
  }));
  return {
    title: `${subject}: ${concepts[0]}`.slice(0, 80),
    domain: subject,
    scenario,
    plain: `${subject} names ${names} directly. ${concepts[0]} is the part the scene keeps pointing at, and the rest of the terms stay attached to that same place.`,
    mapping,
    runs,
    limits: `The ${subject} scene at ${landmark} stops fitting when the real system can do two of these at once and the story only has one place to stand.`,
    analogyQuestions: ask("Analogy", checks.analogyCount),
    plainQuestions: ask("Plain", checks.plainCount)
  };
}
function mockPlan(course, bullets) {
  const topics = bullets.length >= 4 ? bullets : [...bullets, "The core model", "The main mechanism", "Where the simple version breaks", "What you actually build"].slice(0, 4);
  return normalizePlan(
    {
      title: course,
      course,
      summary: `A first pass at ${course}, split so each lesson can be edited before it is taught.`,
      sections: [
        {
          title: "Lessons",
          lessons: topics.map((topic) => ({
            title: topic,
            summary: `Teach ${topic} as its own sitting, with the specific terms the course uses.`,
            concepts: [topic, "the constraint"]
          }))
        }
      ]
    },
    course
  );
}
function mockPack(tag) {
  return ["the usual spot", "the weeknight version", "the one everyone argues about", "the first one you learned"].map((entity, index) => ({
    id: id(),
    entity: `${tag}: ${entity}`,
    description: index === 0 ? `A landmark a hobbyist fan of ${tag} would recognize.` : `Another everyday reference from ${tag}.`
  }));
}
function normalizePlan(raw, course) {
  const record = isRecord(raw) ? raw : {};
  const sectionsIn = Array.isArray(record.sections) ? record.sections : [];
  const sections = sectionsIn.map((section) => {
    const item = isRecord(section) ? section : {};
    const lessonsIn = Array.isArray(item.lessons) ? item.lessons : [];
    return {
      id: id(),
      title: String(item.title ?? "Lessons"),
      lessons: lessonsIn.map((lesson) => {
        const row = isRecord(lesson) ? lesson : {};
        const concepts = Array.isArray(row.concepts) ? row.concepts.map((concept) => String(concept)).filter(Boolean) : [];
        return {
          id: id(),
          title: String(row.title ?? "Untitled lesson"),
          summary: String(row.summary ?? ""),
          concepts
        };
      })
    };
  });
  return {
    title: String(record.title ?? course),
    course: String(record.course ?? course),
    summary: String(record.summary ?? ""),
    sections
  };
}
function thinkingConfigFor(model) {
  if (model === "gemini-2.5-flash-lite") return { thinkingBudget: 0 };
  if (model.includes("flash-lite") || model === "gemini-3-flash-preview") return { thinkingLevel: "MINIMAL" };
  return { thinkingBudget: 0 };
}
function geminiErrorMessage(status, detail) {
  let message = "";
  try {
    const parsed = JSON.parse(detail);
    message = parsed.error?.message?.replace(/\s+/g, " ").trim() ?? "";
  } catch {
    message = "";
  }
  message = message.replace(/AIza[\w-]{10,}/g, "[key]");
  if (!message) return `Gemini returned ${status}.`;
  return `Gemini returned ${status}. ${message}`.slice(0, 300);
}
function isCapacityFailure(status, detail) {
  if (status === 429 || status === 503) return true;
  return /resource exhausted|rate limit|quota exceeded|too many requests|high demand|overloaded/i.test(detail);
}
function rateError() {
  return Object.assign(new Error("Gemini is rate limiting the free tier. Wait a minute and try again."), { code: "rate" });
}
async function callGemini(env, args) {
  const key = env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("Add GEMINI_API_KEY to .env and restart the dev server.");
  }
  const limited = await reserveRequest(env);
  if (!limited.ok) {
    throw Object.assign(new Error(limited.error), { code: "capped", status: limited.status });
  }
  const models = modelsForRequest(env.GEMINI_MODEL);
  let last = rateError();
  let called = 0;
  for (const model of models) {
    if (await modelCoolingDown(env, model)) {
      logInternal(`${model} is cooling down. Trying the next free model.`);
      continue;
    }
    try {
      called += 1;
      return await callGeminiModel(key, model, args);
    } catch (error) {
      const coded = error;
      if (coded.code !== "rate") throw error;
      last = coded;
      if (coded.sideline) {
        const seconds = cooldownSeconds(coded.retryAfter, coded.detail ?? "");
        await sidelineModel(env, model, seconds);
        logInternal(`${model} returned 429. Leaving it for ${seconds}s and trying the next free model.`);
      } else {
        logInternal(`${model} is rate limited. Trying the next free model.`);
      }
    }
  }
  if (called === 0) logInternal("Every free model is cooling down.");
  throw last;
}
async function callGeminiModel(key, model, args) {
  let sendThinking = true;
  let lastError = "Gemini returned an error.";
  for (let attempt = 0; attempt < 2; attempt++) {
    const generationConfig = {
      temperature: args.temperature,
      maxOutputTokens: args.maxOutputTokens,
      responseMimeType: "application/json",
      responseSchema: args.schema
    };
    if (sendThinking) generationConfig.thinkingConfig = thinkingConfigFor(model);
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: args.system }] },
        contents: toContents(args.history, args.user),
        generationConfig
      }),
      signal: AbortSignal.timeout(55e3)
    });
    if (response.ok) {
      const data = await response.json();
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const text = parts.filter((part) => part.text && !part.thought).map((part) => part.text).join("");
      if (!text) throw new Error("Gemini returned an empty lesson.");
      return text;
    }
    const detail = await response.text();
    if (isCapacityFailure(response.status, detail)) {
      const header = Number(response.headers.get("retry-after"));
      throw Object.assign(rateError(), {
        sideline: response.status === 429,
        retryAfter: Number.isFinite(header) ? header : void 0,
        detail
      });
    }
    lastError = geminiErrorMessage(response.status, detail);
    const genericArgument = /request contains an invalid argument/i.test(detail);
    if (sendThinking && response.status === 400 && (/thinking/i.test(detail) || genericArgument)) {
      sendThinking = false;
      continue;
    }
    throw Object.assign(new Error(lastError), { code: "upstream" });
  }
  throw Object.assign(new Error(lastError), { code: "upstream" });
}
function toContents(history, user) {
  const contents = history.map((turn) => ({
    role: turn.role === "model" ? "model" : "user",
    parts: [{ text: turn.text }]
  }));
  if (contents.length > 0 && contents[contents.length - 1].role === "user") {
    contents[contents.length - 1].parts[0].text += `

${user}`;
    return contents;
  }
  contents.push({ role: "user", parts: [{ text: user }] });
  return contents;
}
function lessonSchema() {
  const question = {
    type: "OBJECT",
    properties: {
      prompt: { type: "STRING" },
      options: { type: "ARRAY", items: { type: "STRING" } },
      correctIndex: { type: "INTEGER" },
      explanation: { type: "STRING" }
    },
    required: ["prompt", "options", "correctIndex", "explanation"]
  };
  return {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" },
      domain: { type: "STRING" },
      scenario: {
        type: "STRING",
        description: "Two or three sentences. The scene only, with no textbook definitions."
      },
      plain: {
        type: "STRING",
        description: "One paragraph. The engineering answer in plain terms, naming every required concept."
      },
      mapping: {
        type: "ARRAY",
        description: "One row per required concept. story is a thing in the scene. concept is the engineering term. Different words.",
        items: {
          type: "OBJECT",
          properties: {
            story: {
              type: "STRING",
              description: "A 2 to 6 word phrase copied from the scenario. A thing or action in the scene. Not the engineering term."
            },
            concept: {
              type: "STRING",
              description: "The engineering term this scene object stands for. Different words from story."
            }
          },
          required: ["story", "concept"]
        }
      },
      runs: { type: "ARRAY", items: { type: "STRING" } },
      limits: { type: "STRING" },
      analogyQuestions: { type: "ARRAY", items: question },
      plainQuestions: { type: "ARRAY", items: question }
    },
    required: ["title", "domain", "scenario", "plain", "mapping", "runs", "limits", "analogyQuestions", "plainQuestions"]
  };
}
function planSchema() {
  return {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" },
      course: { type: "STRING" },
      summary: { type: "STRING" },
      sections: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING" },
            lessons: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  title: { type: "STRING" },
                  summary: { type: "STRING" },
                  concepts: { type: "ARRAY", items: { type: "STRING" } }
                },
                required: ["title", "summary", "concepts"]
              }
            }
          },
          required: ["title", "lessons"]
        }
      }
    },
    required: ["title", "course", "summary", "sections"]
  };
}
function packSchema() {
  return {
    type: "OBJECT",
    properties: {
      entries: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: { entity: { type: "STRING" }, description: { type: "STRING" } },
          required: ["entity", "description"]
        }
      }
    },
    required: ["entries"]
  };
}
function readJson(text) {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  return JSON.parse(trimmed);
}
async function withinLimit(env) {
  const decision = await reserveRequest(env);
  if (decision.ok) return null;
  return fail(decision.status, decision.error);
}
function ok(body) {
  return { status: 200, body };
}
function fail(status, error, internal) {
  if (internal) logInternal(internal);
  return { status, body: { error: shownError(error) } };
}
function logInternal(message) {
  const safe = message.replace(/AIza[\w-]{10,}/g, "[key]").replace(/AQ\.[A-Za-z0-9_-]{8,}/g, "[key]");
  console.error(safe.slice(0, 500));
}
function isRecord(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function asRecord(value) {
  return isRecord(value) ? value : {};
}
function asProfile(value) {
  if (!isRecord(value) || !Array.isArray(value.worlds)) return null;
  return value;
}
function asHistory(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => isRecord(item) && (item.role === "user" || item.role === "model") && typeof item.text === "string").slice(-6).map((item) => ({ role: item.role, text: String(item.text).slice(0, 5e3) }));
}

// server/http.ts
var config = { maxDuration: 60 };
async function POST(request) {
  try {
    const body = await request.json();
    const result = await handleGenerate(body, { ...process.env, CLIENT_IP: clientIp(request.headers) });
    return Response.json(result.body, { status: result.status });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Lesson failed");
    return Response.json({ error: BUSY }, { status: 500 });
  }
}
export {
  POST,
  config
};
