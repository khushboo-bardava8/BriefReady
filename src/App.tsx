import { useRef, useState } from 'react'
import { SAMPLE_CLIENT_MESSAGE } from './data/sampleData'
import {
  buildChecklist,
  buildDraftBrief,
  buildQuestions,
  formatBriefAsMarkdown,
  formatBriefAsText,
} from './lib/briefBuilder'
import { findExactQuote, runRuleChecks } from './lib/rules'
import type {
  ChecklistItem,
  ClientQuestion,
  DraftBrief,
  ReviewItem,
  ReviewResult,
  ReviewStatus,
} from './types'

const MAX_INPUT_LENGTH = 8000

const TRIAGE_CARD_STYLES: Record<
  ReviewStatus,
  {
    label: string
    dotClass: string
    badgeClass: string
    cardClass: string
    itemClass: string
    emptyText: string
  }
> = {
  confirmed: {
    label: 'Confirmed',
    dotClass: 'bg-emerald-600',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
    cardClass: 'border-emerald-200 bg-white',
    itemClass: 'border-emerald-200/80 bg-emerald-50/60',
    emptyText: 'No quote-verified facts confirmed yet.',
  },
  unclear: {
    label: 'Unclear',
    dotClass: 'bg-amber-600',
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
    cardClass: 'border-amber-200 bg-white',
    itemClass: 'border-amber-200/80 bg-amber-50/60',
    emptyText: 'No vague terms or unclear deadlines flagged.',
  },
  missing: {
    label: 'Missing',
    dotClass: 'bg-rose-600',
    badgeClass: 'bg-rose-100 text-rose-900 border border-rose-300',
    cardClass: 'border-rose-200 bg-white',
    itemClass: 'border-rose-200/80 bg-rose-50/60',
    emptyText: 'No missing essentials detected.',
  },
}

function enforceExactQuotes(
  message: string,
  result: ReviewResult,
): ReviewResult {
  // Show an item as Confirmed or Unclear only if its quote exists verbatim in the message
  const confirmed = result.confirmed.reduce<ReviewItem[]>((acc, item) => {
    const exactQuote = findExactQuote(message, item.quote)
    if (exactQuote) {
      acc.push({ ...item, quote: exactQuote })
    }
    return acc
  }, [])

  const unclear = result.unclear.reduce<ReviewItem[]>((acc, item) => {
    const exactQuote = findExactQuote(message, item.quote)
    if (exactQuote) {
      acc.push({ ...item, quote: exactQuote })
    }
    return acc
  }, [])

  return {
    ...result,
    confirmed,
    unclear,
  }
}

async function copyWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to execCommand fallback
    }
  }

  try {
    const helper = document.createElement('textarea')
    helper.value = text
    helper.setAttribute('readonly', '')
    helper.style.position = 'fixed'
    helper.style.left = '-9999px'
    document.body.appendChild(helper)
    helper.select()
    const copied = document.execCommand('copy')
    document.body.removeChild(helper)
    return copied
  } catch {
    return false
  }
}

function TriageCard({
  status,
  items,
}: {
  status: ReviewStatus
  items: ReviewItem[]
}) {
  const style = TRIAGE_CARD_STYLES[status]

  return (
    <section
      aria-labelledby={`triage-${status}`}
      className={`flex flex-col rounded-2xl border p-4 shadow-xs ${style.cardClass}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 rounded-full ${style.dotClass}`}
          />
          <h3
            id={`triage-${status}`}
            className="text-sm font-semibold text-slate-900"
          >
            {style.label}
          </h3>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badgeClass}`}
        >
          {items.length}
        </span>
      </div>

      <div className="mt-3 max-h-72 flex-1 overflow-y-auto pr-1">
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-600">
            {style.emptyText}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {items.map((item) => (
              <li
                key={item.id}
                className={`rounded-xl border p-3 ${style.itemClass}`}
              >
                <p className="text-sm font-semibold text-slate-900">
                  {item.title}
                </p>

                {item.quote && (
                  <p className="mt-1.5 text-xs text-slate-700">
                    <span className="font-medium text-slate-900">Quote:</span>{' '}
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-900 ring-1 ring-slate-200">
                      &ldquo;{item.quote}&rdquo;
                    </span>
                  </p>
                )}

                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                  {item.note}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

export default function App() {
  const [clientMessage, setClientMessage] = useState('')
  const [inputError, setInputError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [results, setResults] = useState<ReviewResult | null>(null)

  const [draftBrief, setDraftBrief] = useState<DraftBrief | null>(null)
  const [checklist, setChecklist] = useState<ChecklistItem[]>([])
  const [questions, setQuestions] = useState<ClientQuestion[]>([])

  const [copiedKind, setCopiedKind] = useState<'text' | 'markdown' | null>(null)
  const [manualCopyText, setManualCopyText] = useState<string | null>(null)

  const resultsRef = useRef<HTMLDivElement | null>(null)

  function applyReviewResult(rawMessage: string, rawResult: ReviewResult) {
    const verified = enforceExactQuotes(rawMessage, rawResult)
    setResults(verified)
    setDraftBrief(buildDraftBrief(verified))
    setChecklist(buildChecklist(verified))
    setQuestions(buildQuestions(verified))
    setManualCopyText(null)
    setCopiedKind(null)

    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  async function handleReviewText(text: string) {
    const trimmed = text.trim()
    if (!trimmed) {
      setInputError('Paste a client message first, or click "Load sample".')
      return
    }

    setInputError(null)
    setIsLoading(true)

    const messageToAnalyze =
      text.length > MAX_INPUT_LENGTH ? text.slice(0, MAX_INPUT_LENGTH) : text
    const wasTruncated = text.length > MAX_INPUT_LENGTH

    try {
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageToAnalyze }),
      })

      if (!response.ok) {
        let serverError = `Server returned HTTP ${response.status}.`
        try {
          const payload = (await response.json()) as { error?: string }
          if (payload.error) serverError = payload.error
        } catch {
          // Keep status message
        }
        throw new Error(serverError)
      }

      const data = (await response.json()) as ReviewResult
      const finalWarning = [
        wasTruncated
          ? `Message exceeded ${MAX_INPUT_LENGTH} characters and was trimmed to the first ${MAX_INPUT_LENGTH} characters.`
          : '',
        data.warning ?? '',
      ]
        .filter(Boolean)
        .join(' ')

      applyReviewResult(messageToAnalyze, {
        ...data,
        ...(finalWarning ? { warning: finalWarning } : {}),
      })
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : 'Unable to reach /api/review.'
      const fallback = runRuleChecks(
        messageToAnalyze,
        `Gemini AI failed (${reason}) Showing rule-based results instead.${wasTruncated ? ` Input trimmed to ${MAX_INPUT_LENGTH} characters.` : ''}`,
      )
      applyReviewResult(messageToAnalyze, fallback)
    } finally {
      setIsLoading(false)
    }
  }

  function handleLoadSample() {
    setClientMessage(SAMPLE_CLIENT_MESSAGE)
    setInputError(null)
    void handleReviewText(SAMPLE_CLIENT_MESSAGE)
  }

  function handleClear() {
    setClientMessage('')
    setInputError(null)
    setResults(null)
    setDraftBrief(null)
    setChecklist([])
    setQuestions([])
    setCopiedKind(null)
    setManualCopyText(null)
  }

  function handleToggleChecklist(id: string) {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item,
      ),
    )
  }

  function handleUpdateChecklistLabel(id: string, label: string) {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, label } : item)),
    )
  }

  function handleAddChecklistItem() {
    setChecklist((prev) => [
      ...prev,
      { id: `chk-custom-${Date.now()}`, label: '', checked: false },
    ])
  }

  function handleUpdateQuestion(id: string, text: string) {
    setQuestions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, text } : item)),
    )
  }

  function handleRemoveQuestion(id: string) {
    setQuestions((prev) => prev.filter((item) => item.id !== id))
  }

  function handleAddQuestion() {
    setQuestions((prev) => [
      ...prev,
      { id: `q-custom-${Date.now()}`, text: '' },
    ])
  }

  async function handleCopy(format: 'text' | 'markdown') {
    if (!draftBrief) return
    const formatted =
      format === 'text'
        ? formatBriefAsText(draftBrief, checklist, questions)
        : formatBriefAsMarkdown(draftBrief, checklist, questions)

    const ok = await copyWithFallback(formatted)
    if (ok) {
      setManualCopyText(null)
      setCopiedKind(format)
      setTimeout(() => {
        setCopiedKind((current) => (current === format ? null : current))
      }, 2500)
    } else {
      setCopiedKind(null)
      setManualCopyText(formatted)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-slate-900">
      <div className="mx-auto max-w-[960px] px-4 pt-4 pb-14 sm:px-6">
        {/* Top rounded gradient bar */}
        <div
          aria-hidden="true"
          className="h-9 w-full rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500 shadow-xs sm:h-11"
        />

        {/* Small workspace label */}
        <div className="mt-4 flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-slate-600 uppercase">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-indigo-600"
          />
          <span>BRIEFREADY · PROJECT BRIEF REVIEW</span>
        </div>

        {/* Hero */}
        <header className="mt-7 grid grid-cols-1 items-start gap-5 md:grid-cols-12">
          <div className="md:col-span-7">
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl sm:leading-[1.12]">
              Turn a vague request into a clear brief
            </h1>
          </div>
          <div className="space-y-2 md:col-span-5">
            <p className="text-sm leading-relaxed text-slate-700">
              Paste an informal client email or chat message. BriefReady separates
              quote-verified facts from vague words and missing decisions before
              you quote.
            </p>
            <p className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-950">
              <span aria-hidden="true">!</span>
              <span>Don&apos;t paste confidential details.</span>
            </p>
          </div>
        </header>

        {/* Card 1: Paste client request */}
        <section
          aria-labelledby="card-input-heading"
          className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white"
              >
                1
              </span>
              <h2
                id="card-input-heading"
                className="text-base font-semibold text-slate-900"
              >
                Paste the client&apos;s request
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={isLoading}
                className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Load sample
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={isLoading || (!clientMessage && !results)}
                className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Clear
              </button>
            </div>
          </div>

          <label htmlFor="client-message" className="sr-only">
            Client message
          </label>
          <textarea
            id="client-message"
            rows={6}
            value={clientMessage}
            onChange={(event) => {
              setClientMessage(event.target.value)
              if (inputError) setInputError(null)
            }}
            placeholder='Example: "Hey, I want an online store for my bakery soon. Should look nice. Budget is around 20k."'
            className="mt-4 w-full resize-y rounded-xl border border-slate-300 bg-[#fafaf9] p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          />

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Tip: Don&apos;t paste confidential details. Works best up to{' '}
              {MAX_INPUT_LENGTH.toLocaleString()} characters.
            </span>
            <span
              className={
                clientMessage.length > MAX_INPUT_LENGTH
                  ? 'font-semibold text-amber-800'
                  : 'text-slate-500'
              }
            >
              {clientMessage.length.toLocaleString()} chars
            </span>
          </div>

          {inputError && (
            <p
              role="alert"
              className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-900"
            >
              {inputError}
            </p>
          )}
        </section>

        {/* Full-width dark Review request button */}
        <div className="mt-3">
          <button
            type="button"
            onClick={() => void handleReviewText(clientMessage)}
            disabled={isLoading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-wait disabled:bg-slate-700"
          >
            {isLoading && (
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
              />
            )}
            <span>{isLoading ? 'Reviewing request...' : 'Review request'}</span>
          </button>
        </div>

        {/* Results Section */}
        <div ref={resultsRef} aria-live="polite" className="mt-8 scroll-mt-6">
          {results && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-950">
                  Audit Results
                </h2>
                <span className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700">
                  {results.usedGemini
                    ? 'Gemini Flash + Rules (Exact-quote verified)'
                    : 'Rule-based Fallback Results'}
                </span>
              </div>

              {results.warning && (
                <div
                  role="status"
                  className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950"
                >
                  <span className="font-semibold">Fallback active:</span>{' '}
                  {results.warning}
                </div>
              )}

              {/* Three triage cards side by side on desktop */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <TriageCard status="confirmed" items={results.confirmed} />
                <TriageCard status="unclear" items={results.unclear} />
                <TriageCard status="missing" items={results.missing} />
              </div>

              {/* Editable Draft Brief */}
              {draftBrief && (
                <section
                  aria-labelledby="draft-brief-heading"
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h2
                        id="draft-brief-heading"
                        className="text-base font-semibold text-slate-900"
                      >
                        Draft brief
                      </h2>
                      <p className="text-xs text-slate-600">
                        Edit any field directly before sharing with your client.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="brief-goal"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Project goal
                      </label>
                      <input
                        id="brief-goal"
                        type="text"
                        value={draftBrief.projectGoal}
                        onChange={(e) =>
                          setDraftBrief({
                            ...draftBrief,
                            projectGoal: e.target.value,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-[#fafaf9] px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="brief-budget"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Budget
                      </label>
                      <input
                        id="brief-budget"
                        type="text"
                        value={draftBrief.budget}
                        onChange={(e) =>
                          setDraftBrief({
                            ...draftBrief,
                            budget: e.target.value,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-[#fafaf9] px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="brief-timeline"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Target timeline
                      </label>
                      <input
                        id="brief-timeline"
                        type="text"
                        value={draftBrief.timeline}
                        onChange={(e) =>
                          setDraftBrief({
                            ...draftBrief,
                            timeline: e.target.value,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-[#fafaf9] px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="brief-scope"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Confirmed scope
                      </label>
                      <textarea
                        id="brief-scope"
                        rows={3}
                        value={draftBrief.confirmedScope}
                        onChange={(e) =>
                          setDraftBrief({
                            ...draftBrief,
                            confirmedScope: e.target.value,
                          })
                        }
                        className="mt-1 w-full resize-y rounded-lg border border-slate-300 bg-[#fafaf9] px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="brief-risks"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Open risks &amp; decisions
                      </label>
                      <textarea
                        id="brief-risks"
                        rows={2}
                        value={draftBrief.openRisks}
                        onChange={(e) =>
                          setDraftBrief({
                            ...draftBrief,
                            openRisks: e.target.value,
                          })
                        }
                        className="mt-1 w-full resize-y rounded-lg border border-slate-300 bg-[#fafaf9] px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </section>
              )}

              {/* Deliverables Checklist & Questions for the client */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Deliverables checklist */}
                <section
                  aria-labelledby="checklist-heading"
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <h2
                      id="checklist-heading"
                      className="text-base font-semibold text-slate-900"
                    >
                      Deliverables checklist
                    </h2>
                    <button
                      type="button"
                      onClick={handleAddChecklistItem}
                      className="cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    >
                      + Add item
                    </button>
                  </div>

                  <ul className="mt-3 space-y-2.5">
                    {checklist.map((item) => (
                      <li key={item.id} className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => handleToggleChecklist(item.id)}
                          aria-label={`Mark "${item.label || 'deliverable'}" completed`}
                          className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-400 accent-slate-900"
                        />
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) =>
                            handleUpdateChecklistLabel(item.id, e.target.value)
                          }
                          placeholder="Deliverable item..."
                          className={`w-full rounded-lg border border-slate-200 bg-[#fafaf9] px-2.5 py-1.5 text-sm focus:border-slate-900 focus:bg-white focus:outline-none ${
                            item.checked
                              ? 'text-slate-500 line-through'
                              : 'text-slate-900'
                          }`}
                        />
                      </li>
                    ))}
                  </ul>
                </section>

                {/* Questions for the client */}
                <section
                  aria-labelledby="questions-heading"
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <h2
                      id="questions-heading"
                      className="text-base font-semibold text-slate-900"
                    >
                      Questions for the client
                    </h2>
                    <button
                      type="button"
                      onClick={handleAddQuestion}
                      className="cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    >
                      + Add question
                    </button>
                  </div>

                  {questions.length === 0 ? (
                    <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-600">
                      No open questions right now. Click &ldquo;+ Add
                      question&rdquo; to write one.
                    </p>
                  ) : (
                    <ol className="mt-3 space-y-2.5">
                      {questions.map((question, index) => (
                        <li
                          key={question.id}
                          className="flex items-start gap-2"
                        >
                          <span className="mt-2 w-5 shrink-0 text-xs font-semibold text-slate-500">
                            {index + 1}.
                          </span>
                          <textarea
                            rows={2}
                            value={question.text}
                            onChange={(e) =>
                              handleUpdateQuestion(question.id, e.target.value)
                            }
                            aria-label={`Client question ${index + 1}`}
                            placeholder="Write a question for the client..."
                            className="w-full resize-y rounded-lg border border-slate-200 bg-[#fafaf9] px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveQuestion(question.id)}
                            aria-label={`Remove question ${index + 1}`}
                            className="mt-1.5 cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </div>

              {/* Copy buttons */}
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <button
                  type="button"
                  onClick={() => void handleCopy('text')}
                  className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2"
                >
                  {copiedKind === 'text' ? 'Copied!' : 'Copy as text'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy('markdown')}
                  className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2"
                >
                  {copiedKind === 'markdown' ? 'Copied!' : 'Copy as Markdown'}
                </button>
                <span className="text-xs text-slate-600">
                  Copies your edited Draft brief, Deliverables checklist, and
                  Client questions.
                </span>
              </div>

              {/* Manual clipboard fallback if browser blocks clipboard API */}
              {manualCopyText && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-amber-950">
                      Clipboard access is blocked by your browser. Copy the text
                      below manually (Ctrl+C / Cmd+C):
                    </p>
                    <button
                      type="button"
                      onClick={() => setManualCopyText(null)}
                      className="cursor-pointer text-xs font-semibold text-amber-900 underline"
                    >
                      Close
                    </button>
                  </div>
                  <textarea
                    readOnly
                    rows={8}
                    value={manualCopyText}
                    onFocus={(e) => e.currentTarget.select()}
                    className="mt-2 w-full rounded-lg border border-amber-300 bg-white p-3 font-mono text-xs text-slate-900"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Value section */}
        <section
          aria-labelledby="why-briefready-heading"
          className="mt-14 border-t border-slate-200 pt-10"
        >
          <h2
            id="why-briefready-heading"
            className="text-2xl font-bold tracking-tight text-slate-950"
          >
            Stop guessing what the client meant.
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-700">
            Clients write &lsquo;make it modern and quick&rsquo;. Builders guess
            the rest. BriefReady shows what the client actually said, what is
            still vague, and what nobody has decided yet. Every confirmed point
            carries an exact quote.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-950">
                Every fact has a quote
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Confirmed points only appear when their exact words exist in the
                client message.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-950">
                Gaps are flagged, not guessed
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Subjective terms, vague deadlines, and missing essentials are
                surfaced for sign-off.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-950">
                Questions ready to send
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Edit your brief, deliverables, and client questions, then copy
                in one click.
              </p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-12 border-t border-slate-200 pt-6 text-center text-xs text-slate-600">
          Built by Khushboo Bardava · Team IQ · CodeEncoders Hackathon 2026,
          Round 2
        </footer>
      </div>
    </div>
  )
}
