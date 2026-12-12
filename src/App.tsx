import { useState } from 'react'
import { SAMPLE_CLIENT_MESSAGE } from './data/sampleData'
import { findExactQuote, runRuleChecks } from './lib/rules'
import type { ReviewItem, ReviewResult, ReviewStatus } from './types'

const GROUP_STYLES: Record<
  ReviewStatus,
  {
    label: string
    badgeClass: string
    cardClass: string
    description: string
    emptyText: string
  }
> = {
  confirmed: {
    label: 'Confirmed',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
    cardClass: 'border-emerald-200 bg-emerald-50/50',
    description: 'Facts backed by an exact quote from the message.',
    emptyText: 'No quote-verified facts confirmed yet.',
  },
  unclear: {
    label: 'Unclear',
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
    cardClass: 'border-amber-200 bg-amber-50/50',
    description: 'Vague words, subjective terms, or unverified points.',
    emptyText: 'No vague words or unclear phrases flagged.',
  },
  missing: {
    label: 'Missing',
    badgeClass: 'bg-rose-100 text-rose-900 border border-rose-300',
    cardClass: 'border-rose-200 bg-rose-50/50',
    description: 'Important project essentials not found in the message.',
    emptyText: 'No missing essentials detected.',
  },
}

function enforceQuoteGuardrail(
  message: string,
  result: ReviewResult,
): ReviewResult {
  const confirmed: ReviewItem[] = []
  const unclear: ReviewItem[] = [...result.unclear]

  for (const item of result.confirmed) {
    const exactQuote = findExactQuote(message, item.quote)
    if (exactQuote) {
      confirmed.push({ ...item, quote: exactQuote })
    } else {
      unclear.push({
        ...item,
        status: 'unclear',
        quote: undefined,
        title: `${item.title} (needs verification)`,
        note: 'Could not verify an exact quote in the message.',
      })
    }
  }

  return {
    ...result,
    confirmed,
    unclear,
  }
}

function ReviewGroup({
  status,
  items,
}: {
  status: ReviewStatus
  items: ReviewItem[]
}) {
  const style = GROUP_STYLES[status]

  return (
    <section aria-labelledby={`heading-${status}`} className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            id={`heading-${status}`}
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badgeClass}`}
          >
            {style.label}
          </span>
          <span className="text-sm font-semibold text-slate-800">
            {items.length} {items.length === 1 ? 'item' : 'items'}
          </span>
        </div>
        <p className="text-xs text-slate-600">{style.description}</p>
      </div>

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
          {style.emptyText}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => (
            <li
              key={item.id}
              className={`rounded-lg border p-3.5 ${style.cardClass}`}
            >
              <h3 className="text-sm font-semibold text-slate-900">
                {item.title}
              </h3>

              {item.quote && (
                <p className="mt-1.5 text-xs text-slate-700">
                  <span className="font-medium text-slate-900">Quote:</span>{' '}
                  <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-slate-900 ring-1 ring-slate-200">
                    &ldquo;{item.quote}&rdquo;
                  </span>
                </p>
              )}

              <p className="mt-1.5 text-sm text-slate-700">{item.note}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function App() {
  const [clientMessage, setClientMessage] = useState('')
  const [results, setResults] = useState<ReviewResult | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  async function analyzeMessage(text: string) {
    const trimmed = text.trim()
    if (!trimmed) return

    setIsLoading(true)
    try {
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      })

      if (!response.ok) {
        let serverError = `Server returned HTTP ${response.status}.`
        try {
          const errBody = (await response.json()) as { error?: string }
          if (errBody.error) serverError = errBody.error
        } catch {
          // Keep default status message
        }
        throw new Error(serverError)
      }

      const data = (await response.json()) as ReviewResult
      setResults(enforceQuoteGuardrail(text, data))
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : 'Could not reach the review API.'
      setResults(
        runRuleChecks(
          text,
          `Gemini failed (${reason}) Showing rule-based results below.`,
        ),
      )
    } finally {
      setIsLoading(false)
    }
  }

  function handleLoadSample() {
    setClientMessage(SAMPLE_CLIENT_MESSAGE)
    void analyzeMessage(SAMPLE_CLIENT_MESSAGE)
  }

  function handleReviewClick() {
    void analyzeMessage(clientMessage)
  }

  function handleClear() {
    setClientMessage('')
    setResults(null)
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              BriefReady
            </h1>
            <p className="text-sm text-slate-600">
              Turn messy client requests into verified facts, vague-word flags,
              and missing details before you quote.
            </p>
          </div>
          <span className="rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            Rules + Gemini Flash
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          {/* Left Pane: Client Request Input */}
          <section
            aria-label="Client Request Input"
            className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                1. Raw Client Request
              </h2>
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={isLoading}
                className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Load sample
              </button>
            </div>

            <label
              htmlFor="client-message"
              className="mt-3 text-sm text-slate-600"
            >
              Paste any client chat message or email below, then click{' '}
              <span className="font-medium text-slate-800">Review request</span>
              .
            </label>

            <textarea
              id="client-message"
              rows={5}
              value={clientMessage}
              onChange={(event) => setClientMessage(event.target.value)}
              placeholder='Example: "Hi! We need a sleek 5-page website for Sunnyvale Dental Studio by next Friday..."'
              className="mt-2 w-full resize-y rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />

            <p
              role="note"
              className="mt-2.5 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900"
            >
              <span aria-hidden="true">!</span>
              <span>Don&apos;t paste confidential details.</span>
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleReviewClick}
                disabled={!clientMessage.trim() || isLoading}
                className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {isLoading ? 'Reviewing...' : 'Review request'}
              </button>

              {(clientMessage || results) && (
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={isLoading}
                  className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:opacity-60"
                >
                  Clear
                </button>
              )}
            </div>
          </section>

          {/* Right Pane: Grouped Review Results */}
          <section
            aria-label="Review Results"
            aria-live="polite"
            className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-900">
                2. Scope Audit Results
              </h2>
              {results && (
                <span className="text-xs font-medium text-slate-600">
                  {results.usedGemini
                    ? 'AI + Rules (quote-verified)'
                    : 'Rule-based results'}
                </span>
              )}
            </div>

            {isLoading && !results ? (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-700">
                Checking vague words, missing essentials, and running Gemini
                extraction...
              </div>
            ) : !results ? (
              <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center">
                <p className="text-sm font-medium text-slate-800">
                  No review shown yet
                </p>
                <p className="mt-1 max-w-sm text-sm text-slate-600">
                  Paste a message and click{' '}
                  <span className="font-semibold text-slate-900">
                    Review request
                  </span>{' '}
                  (or{' '}
                  <span className="font-semibold text-slate-900">
                    Load sample
                  </span>
                  ) to inspect{' '}
                  <span className="font-medium text-emerald-800">
                    Confirmed
                  </span>
                  ,{' '}
                  <span className="font-medium text-amber-800">Unclear</span>,
                  and <span className="font-medium text-rose-800">Missing</span>{' '}
                  items.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-6">
                {results.warning && (
                  <div
                    role="status"
                    className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950"
                  >
                    <span className="font-semibold">Notice:</span>{' '}
                    {results.warning}
                  </div>
                )}

                <ReviewGroup status="confirmed" items={results.confirmed} />
                <ReviewGroup status="unclear" items={results.unclear} />
                <ReviewGroup status="missing" items={results.missing} />
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
