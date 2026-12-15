import type { Lesson, QuizProgress } from "../../shared/types.ts"
import { Mark } from "./Mark.tsx"

type Props = {
  lesson: Lesson
  quiz: QuizProgress
  onChange?: (quiz: QuizProgress) => void
  onRate?: (clicked: boolean) => void
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

export function LessonView({ lesson, quiz, onChange, onRate }: Props) {
  const paragraphs = storyParagraphs(lesson.scenario)
  const plainText = lesson.plain?.trim() || paragraphs.slice(1).join(" ")
  const story = lesson.plain?.trim() ? paragraphs : paragraphs.slice(0, 1)
  const locked = quiz.submitted || !onChange
  const total = lesson.analogyQuestions.length + lesson.plainQuestions.length
  const answered = [...quiz.analogy, ...quiz.plain].filter((pick) => pick !== null).length
  return (
    <article className="lesson">
      <p className="lesson-domain">
        <Mark size={16} />
        {lesson.domain}
      </p>
      <h2>{lesson.title}</h2>
      <div className="lesson-scene">
        {story.map((paragraph, index) => (
          <p key={index} className={quoted(paragraph) ? "hang" : undefined}>{paragraph}</p>
        ))}
      </div>
      {plainText && (
        <div className="plain-box">
          <p className="lesson-label">The answer, in plain terms</p>
          {storyParagraphs(plainText).map((paragraph, index) => (
            <p key={index} className={quoted(paragraph) ? "hang" : undefined}>{paragraph}</p>
          ))}
        </div>
      )}

      <section className="block">
        <h3>What stands for what</h3>
        <p className="caption">Something in the scene, then the idea it stands for.</p>
        <div className="pairs">
          <div className="pair pair-head">
            <span>In the story</span>
            <span />
            <span>Outside it</span>
          </div>
          {lesson.mapping.map((row, index) => (
            <div className="pair" key={`${row.story}-${index}`}>
              <span>{row.story}</span>
              <span className="arrow" aria-hidden="true">
                →
              </span>
              <span className="pair-term">{row.concept}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="block">
        <h3>How it runs</h3>
        <ol className="runs">
          {lesson.runs.map((beat, index) => {
            const parts = splitBeat(beat)
            return (
              <li key={index}>
                <span className="n" aria-hidden="true">
                  {index + 1}
                </span>
                <span>
                  {parts.scene}
                  {parts.gloss && <span className="gloss">{parts.gloss}</span>}
                </span>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="block">
        <h3>Where the analogy breaks</h3>
        <p className="caption">Every analogy has an edge. Knowing it is the difference between a story and a concept.</p>
        <div className="limit-card">
          <p className="lesson-label">The limit</p>
          <p className={quoted(lesson.limits) ? "hang" : undefined}>{lesson.limits}</p>
        </div>
      </section>

      <section className="block">
        <h3>Check yourself</h3>
        <p className="caption">
          {lesson.analogyQuestions.length} questions inside the story first, then {lesson.plainQuestions.length} in plain terms. The plain-terms ones decide whether the next lesson goes deeper.
        </p>
        <QuestionGroup
          label="In the story"
          questions={lesson.analogyQuestions}
          picks={quiz.analogy}
          submitted={quiz.submitted}
          locked={locked}
          onPick={(index, choice) => onChange?.({ ...quiz, analogy: replace(quiz.analogy, index, choice) })}
        />
        <QuestionGroup
          label="In plain terms"
          questions={lesson.plainQuestions}
          picks={quiz.plain}
          submitted={quiz.submitted}
          locked={locked}
          onPick={(index, choice) => onChange?.({ ...quiz, plain: replace(quiz.plain, index, choice) })}
        />
        {onChange && !quiz.submitted && (
          <div className="check-row">
            <button type="button" className="btn btn-primary" onClick={() => onChange({ ...quiz, submitted: true })}>
              Check answers
            </button>
            <p className="caption">
              {answered} of {total} answered
            </p>
          </div>
        )}
        {quiz.submitted && onRate && !quiz.recorded && (
          <div className="check-row">
            <p className="caption">
              {score(quiz, lesson)} of {total} · Did it click?
            </p>
            <div className="rate">
              <button type="button" className="btn btn-primary" onClick={() => onRate(true)}>
                It clicked
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => onRate(false)}>
                Not yet
              </button>
            </div>
          </div>
        )}
        {quiz.recorded && <p className="caption">Saved to your progress</p>}
      </section>
    </article>
  )
}

function QuestionGroup({
  label,
  questions,
  picks,
  submitted,
  locked,
  onPick,
}: {
  label: string
  questions: Lesson["analogyQuestions"]
  picks: (number | null)[]
  submitted: boolean
  locked: boolean
  onPick: (index: number, choice: number) => void
}) {
  return (
    <div>
      {questions.map((question, index) => {
        const chosen = picks[index]
        const correct = submitted && chosen === question.correctIndex
        return (
          <div className="q" key={`${label}-${index}`}>
            <p className="lesson-label">
              {label} · {index + 1} of {questions.length}
            </p>
            <p className="q-prompt">{question.prompt}</p>
            {question.options.map((option, optionIndex) => {
              const picked = chosen === optionIndex
              const good = submitted && optionIndex === question.correctIndex
              const bad = submitted && picked && optionIndex !== question.correctIndex
              return (
                <button
                  key={optionIndex}
                  type="button"
                  className={`option${good ? " good" : ""}${bad ? " bad" : ""}`}
                  aria-pressed={picked}
                  disabled={locked}
                  onClick={() => onPick(index, optionIndex)}
                >
                  <span className="opt-key">{LETTERS[optionIndex] ?? optionIndex + 1}</span>
                  <span>{option}</span>
                </button>
              )
            })}
            {submitted && (
              <p className="explain">
                <span className={correct ? "good-word" : "bad-word"}>{correct ? "Correct." : "Not quite."}</span> {question.explanation}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}

function quoted(text: string): boolean {
  return /^[“"‘']/.test(text.trim())
}

function storyParagraphs(scenario: string): string[] {
  const chunks = scenario
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean)
  const source = chunks.length ? chunks : [scenario.trim()]
  return source.flatMap((chunk) => (chunk.length > 420 ? packSentences(chunk) : [chunk])).filter(Boolean)
}

function packSentences(text: string): string[] {
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z“"])/).map((sentence) => sentence.trim()).filter(Boolean)
  if (sentences.length <= 2) return [text]
  const paragraphs: string[] = []
  let current: string[] = []
  let length = 0
  for (const sentence of sentences) {
    current.push(sentence)
    length += sentence.length
    if (current.length >= 2 || length > 280) {
      paragraphs.push(current.join(" "))
      current = []
      length = 0
    }
  }
  if (current.length) {
    const tail = current.join(" ")
    if (paragraphs.length && tail.length < 90) paragraphs[paragraphs.length - 1] += ` ${tail}`
    else paragraphs.push(tail)
  }
  return paragraphs
}

function splitBeat(beat: string): { scene: string; gloss: string } {
  const parts = beat.split(/\s+[—–]\s+|\s+--\s+/)
  if (parts.length < 2) return { scene: beat, gloss: "" }
  return { scene: parts[0], gloss: parts.slice(1).join(" ") }
}

function replace(values: (number | null)[], index: number, choice: number) {
  const next = values.slice()
  next[index] = choice
  return next
}

function score(quiz: QuizProgress, lesson: Lesson) {
  const analogy = lesson.analogyQuestions.filter((item, index) => quiz.analogy[index] === item.correctIndex).length
  const plain = lesson.plainQuestions.filter((item, index) => quiz.plain[index] === item.correctIndex).length
  return analogy + plain
}

export function blankQuiz(lesson: Lesson): QuizProgress {
  return {
    analogy: lesson.analogyQuestions.map(() => null),
    plain: lesson.plainQuestions.map(() => null),
    submitted: false,
    clicked: null,
    recorded: false,
  }
}
