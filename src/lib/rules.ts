import type { ReviewItem, ReviewResult } from '../types.js'

interface VagueRule {
  key: string
  label: string
  pattern: RegExp
  note: string
}

interface MissingEssentialRule {
  key: string
  title: string
  matchWords: string[]
  note: string
  presentPatterns: RegExp[]
}

// Vague deadlines go into Unclear (not Missing)
const VAGUE_DEADLINE_RULES: VagueRule[] = [
  {
    key: 'deadline-relative',
    label: 'Vague deadline',
    pattern:
      /\b(?:till|until|by)\s+(?:this|next)\s+(?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    note: 'Relative deadline ("till/by next ...") is ambiguous without a calendar date. Confirm the exact launch date.',
  },
  {
    key: 'deadline-period',
    label: 'Vague deadline',
    pattern: /\b(?:this|next)\s+(?:week|month)\b/i,
    note: 'Relative timeframe does not name a specific launch date. Agree on an exact calendar date.',
  },
  {
    key: 'soon',
    label: 'Vague deadline',
    pattern: /\bsoon\b/i,
    note: '"soon" is a vague deadline. Ask the client for an exact target launch date.',
  },
  {
    key: 'asap',
    label: 'Vague deadline',
    pattern: /\basap\b/i,
    note: '"ASAP" means different timelines to different people. Agree on an exact calendar date.',
  },
  {
    key: 'quickly',
    label: 'Vague deadline',
    pattern: /\bquickly\b/i,
    note: '"quickly" does not give a concrete deadline. Ask for the exact target launch date.',
  },
]

const VAGUE_WORD_RULES: VagueRule[] = [
  {
    key: 'attractive',
    label: 'Vague term',
    pattern: /\battractive\b/i,
    note: '"attractive" is subjective visual taste. Ask for 2–3 example websites they like.',
  },
  {
    key: 'nice',
    label: 'Vague term',
    pattern: /\bnice\b/i,
    note: '"nice" is subjective. Ask what layout, style, or reference sites they consider nice.',
  },
  {
    key: 'good',
    label: 'Vague term',
    pattern: /\bgood\b/i,
    note: '"good" is open to interpretation. Clarify the specific quality or design standard expected.',
  },
  {
    key: 'modern',
    label: 'Vague term',
    pattern: /\bmodern\b/i,
    note: '"modern" is subjective. Ask the client for 2–3 reference websites or screenshots.',
  },
  {
    key: 'simple',
    label: 'Vague term',
    pattern: /\bsimple\b/i,
    note: '"simple" can mean fewer pages or minimal features. Confirm what should be included vs. left out.',
  },
  {
    key: 'sleek',
    label: 'Vague term',
    pattern: /\bsleek\b/i,
    note: '"sleek" describes visual style without specs. Ask for brand colors, fonts, or inspiration links.',
  },
  {
    key: 'easily',
    label: 'Vague term',
    pattern: /\beasily\b/i,
    note: '"easily" hides workflow details. Clarify the exact user steps or tool integration expected.',
  },
  {
    key: 'around',
    label: 'Approximate qualifier',
    pattern: /\baround\b/i,
    note: '"around" makes a figure or date approximate. Confirm the exact limit or fixed number.',
  },
]

// Matches single values ("Budget is around 20k") and ranges ("budget is around 15-20K", "15-20K")
const BUDGET_QUOTE_PATTERNS: RegExp[] = [
  /\bbudget(?:\s+is|\s*:|\s+of|\s+around|\s+about)?\s+(?:around\s+|about\s+|approx\.?\s+|roughly\s+|~)?(?:[$€£₹]\s?)?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?(?:\s*(?:-|–|—|to)\s*(?:[$€£₹]\s?)?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?)?(?:\s?(?:usd|eur|gbp|inr|dollars?|rupees?))?/i,
  /(?:[$€£₹]\s?)?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?\s*(?:-|–|—|to)\s*(?:[$€£₹]\s?)?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?(?:\s?(?:usd|eur|gbp|inr|dollars?|rupees?))?/i,
  /(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?|\b\d[\d,]*(?:\.\d+)?\s?[kKmM]?\s?(?:usd|eur|gbp|inr|dollars?|rupees?)\b)/i,
]

const MISSING_ESSENTIAL_RULES: MissingEssentialRule[] = [
  {
    key: 'budget',
    title: 'Budget',
    matchWords: ['budget', 'pricing', 'cost'],
    note: 'No budget range, fixed price, or spending limit is mentioned.',
    presentPatterns: [
      /\bbudget\b/i,
      /\bcost\b/i,
      /\bpric(e|ing)\b/i,
      /\bquote\b/i,
      /\bspend\b/i,
      /\bestimate\b/i,
      /\bfixed[- ]price\b/i,
      /\bhourly\b/i,
      /[$€£₹]\s?\d/,
      /\b\d[\d,]*(?:\.\d+)?\s*(?:-|–|—|to)\s*\d[\d,]*(?:\.\d+)?\s?[kKmM]\b/,
      /\b\d[\d,]*(?:\.\d+)?\s?[kKmM]?\s?(usd|eur|gbp|inr|dollars?|rupees?)\b/i,
    ],
  },
  {
    key: 'deadline',
    title: 'Deadline',
    matchWords: ['deadline', 'timeline', 'launch date'],
    note: 'No target launch date or timeframe (even approximate) is mentioned.',
    presentPatterns: [
      /\bdeadline\b/i,
      /\bdue\b/i,
      /\blaunch date\b/i,
      /\btarget date\b/i,
      /\bsoon\b/i,
      /\basap\b/i,
      /\bquickly\b/i,
      /\b(?:till|until|by)\s+(?:this|next)\s+(?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday|end of)\b/i,
      /\b(?:this|next)\s+(?:week|month)\b/i,
      /\bwithin\s+\d+\s+(day|week|month)s?\b/i,
      /\bin\s+\d+\s+(day|week|month)s?\b/i,
      /\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}\b/i,
      /\b\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?\b/,
    ],
  },
  {
    key: 'content owner',
    title: 'Content owner',
    matchWords: ['content', 'copy', 'photos', 'images', 'text'],
    note: 'Unclear who will write the text copy and provide photos, logos, or product details.',
    presentPatterns: [
      /\bcontent owner\b/i,
      /\bcopywriting\b/i,
      /\bpage copy\b/i,
      /\bwebsite copy\b/i,
      /\b(we|i|client|you)\s+(will|can|'ll)\s+(provide|supply|send|write)\s+(the\s+)?(copy|content|text|photos|images|assets|logo)\b/i,
      /\b(photos|images|pictures|text|content|assets|logo)\s+(ready|provided|included|supplied)\b/i,
    ],
  },
  {
    key: 'hosting',
    title: 'Hosting',
    matchWords: ['hosting', 'domain', 'deployment'],
    note: 'No mention of where the project will be hosted or who owns the domain.',
    presentPatterns: [
      /\bhost(ing|ed)?\b/i,
      /\bdomain\b/i,
      /\bdns\b/i,
      /\bserver\b/i,
      /\bvercel\b/i,
      /\bnetlify\b/i,
      /\baws\b/i,
      /\bcloudflare\b/i,
      /\bshopify\b/i,
      /\bwebflow\b/i,
      /\bwordpress\b/i,
      /\bdeploy(ment|ed)?\b/i,
    ],
  },
  {
    key: 'acceptance criteria',
    title: 'Acceptance criteria',
    matchWords: ['acceptance', 'approval', 'sign-off', 'definition of done'],
    note: 'No definition of done or agreement on how final delivery will be tested and approved.',
    presentPatterns: [
      /\bacceptance criteria\b/i,
      /\bdefinition of done\b/i,
      /\bsign[- ]?off\b/i,
      /\bapprov(e|al)\b/i,
      /\bsuccess criteria\b/i,
      /\bdone when\b/i,
      /\bqa\b/i,
      /\brevision(s)?\b/i,
      /\bhand(off|over)\b/i,
    ],
  },
]

const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'be',
  'to',
  'for',
  'of',
  'and',
  'or',
  'my',
  'our',
  'your',
  'should',
  'look',
  'make',
  'it',
  'in',
  'on',
  'by',
  'till',
])

function significantWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
    (word) => !STOPWORDS.has(word),
  )
}

function quotesCoverSameWords(quoteA?: string, quoteB?: string): boolean {
  if (!quoteA || !quoteB) return false
  const a = quoteA.trim().toLowerCase()
  const b = quoteB.trim().toLowerCase()
  if (a === b || a.includes(b) || b.includes(a)) return true

  const wordsA = significantWords(a)
  const wordsB = significantWords(b)
  if (wordsA.length === 0 || wordsB.length === 0) return false

  const setB = new Set(wordsB)
  const overlap = wordsA.filter((w) => setB.has(w))
  return overlap.length > 0 && overlap.length === Math.min(wordsA.length, wordsB.length)
}

function mergeQuotedItems(items: ReviewItem[]): ReviewItem[] {
  const merged: ReviewItem[] = []

  for (const item of items) {
    const existingIndex = merged.findIndex((existing) =>
      quotesCoverSameWords(existing.quote, item.quote),
    )

    if (existingIndex === -1) {
      merged.push(item)
      continue
    }

    const existing = merged[existingIndex]
    const existingQuote = existing.quote ?? ''
    const incomingQuote = item.quote ?? ''

    // Prefer the fuller rule phrase (e.g. "till next week" over "next week") when one contains the other
    const preferredQuote =
      existing.id.startsWith('rule-vague-deadline') && existingQuote
        ? existingQuote
        : incomingQuote.length > 0 &&
            (existingQuote.length === 0 || incomingQuote.length < existingQuote.length)
          ? incomingQuote
          : existingQuote

    const bothRuleDeadlines =
      existing.id.startsWith('rule-vague-deadline') &&
      item.id.startsWith('rule-vague-deadline')

    const combinedNote =
      bothRuleDeadlines ||
      existing.note.toLowerCase().includes(item.note.toLowerCase())
        ? existing.note
        : item.note.toLowerCase().includes(existing.note.toLowerCase())
          ? item.note
          : `${existing.note} ${item.note}`

    merged[existingIndex] = {
      ...existing,
      quote: preferredQuote,
      note: combinedNote,
    }
  }

  return merged
}

/**
 * Checks whether `quote` appears verbatim inside `message`.
 * Never marks anything as Confirmed or Unclear unless this returns a match.
 */
export function findExactQuote(message: string, quote?: string): string | undefined {
  if (typeof quote !== 'string') return undefined
  const trimmed = quote.trim()
  if (!trimmed) return undefined
  return message.includes(trimmed) ? trimmed : undefined
}

function findBudgetConfirmation(message: string): ReviewItem | undefined {
  for (const pattern of BUDGET_QUOTE_PATTERNS) {
    const match = message.match(pattern)
    const exactQuote = findExactQuote(message, match?.[0])
    if (exactQuote) {
      const isRange = /\d[\d,.kKmM]*\s*(?:-|–|—|to)\s*(?:[$€£₹]\s?)?\d/.test(
        exactQuote,
      )
      return {
        id: 'rule-confirmed-budget',
        status: 'confirmed',
        title: isRange
          ? `Stated budget range: ${exactQuote}`
          : `Stated budget: ${exactQuote}`,
        quote: exactQuote,
        note: isRange
          ? 'Client stated a budget range. Confirm currency and what features fit the low vs. high end.'
          : 'Client stated a budget figure. Confirm exact currency and whether it is a firm cap.',
      }
    }
  }
  return undefined
}

/**
 * Deterministic rule engine:
 * - Confirms stated budget (including ranges like "15-20K") with exact quote
 * - Flags vague deadlines ("till next week", "soon", "ASAP", "quickly") as Unclear, not Missing
 * - Flags vague terms ("attractive", "nice", "good", "modern", "simple", "sleek", "easily", "around")
 * - Merges duplicate flags that cover the same words
 */
export function runRuleChecks(
  message: string,
  warning?: string,
): ReviewResult {
  const confirmed: ReviewItem[] = []
  const unclearRaw: ReviewItem[] = []
  const missing: ReviewItem[] = []

  const budgetItem = findBudgetConfirmation(message)
  if (budgetItem) {
    confirmed.push(budgetItem)
  }

  for (const rule of VAGUE_DEADLINE_RULES) {
    const match = message.match(rule.pattern)
    const exactQuote = findExactQuote(message, match?.[0])
    if (exactQuote) {
      unclearRaw.push({
        id: `rule-vague-${rule.key}`,
        status: 'unclear',
        title: `${rule.label}: "${exactQuote}"`,
        quote: exactQuote,
        note: rule.note,
      })
    }
  }

  for (const rule of VAGUE_WORD_RULES) {
    const match = message.match(rule.pattern)
    const exactQuote = findExactQuote(message, match?.[0])
    if (exactQuote) {
      unclearRaw.push({
        id: `rule-vague-${rule.key}`,
        status: 'unclear',
        title: `${rule.label}: "${exactQuote}"`,
        quote: exactQuote,
        note: rule.note,
      })
    }
  }

  for (const essential of MISSING_ESSENTIAL_RULES) {
    const hasSignal = essential.presentPatterns.some((pattern) =>
      pattern.test(message),
    )
    if (!hasSignal) {
      missing.push({
        id: `rule-missing-${essential.key.replace(/\s+/g, '-')}`,
        status: 'missing',
        title: `Missing: ${essential.title}`,
        note: essential.note,
      })
    }
  }

  return {
    confirmed,
    unclear: mergeQuotedItems(unclearRaw),
    missing,
    usedGemini: false,
    ...(warning ? { warning } : {}),
  }
}

export interface RawGeminiExtraction {
  confirmed?: Array<{ title?: string; quote?: string; note?: string }>
  unclear?: Array<{ title?: string; quote?: string; note?: string }>
  missing?: Array<{ title?: string; note?: string }>
}

/**
 * Verifies every Gemini-extracted Confirmed & Unclear quote against the original message,
 * discards any Confirmed/Unclear item lacking an exact verbatim quote,
 * and merges duplicate flags covering the same words.
 */
export function mergeAndVerifyResults(
  message: string,
  geminiData: RawGeminiExtraction,
): ReviewResult {
  const ruleBase = runRuleChecks(message)
  const confirmedRaw: ReviewItem[] = []
  const unclearRaw: ReviewItem[] = [...ruleBase.unclear]
  const missing: ReviewItem[] = [...ruleBase.missing]

  for (const [index, item] of (geminiData.confirmed ?? []).entries()) {
    const title = item.title?.trim()
    const note = item.note?.trim()
    if (!title || !note) continue

    const exactQuote = findExactQuote(message, item.quote)
    if (exactQuote) {
      confirmedRaw.push({
        id: `ai-confirmed-${index}`,
        status: 'confirmed',
        title,
        quote: exactQuote,
        note,
      })
    }
  }

  for (const ruleConfirmed of ruleBase.confirmed) {
    confirmedRaw.push(ruleConfirmed)
  }

  for (const [index, item] of (geminiData.unclear ?? []).entries()) {
    const title = item.title?.trim()
    const note = item.note?.trim()
    if (!title || !note) continue

    const exactQuote = findExactQuote(message, item.quote)
    // Only show as Unclear if its exact quote exists in the message
    if (!exactQuote) continue

    unclearRaw.push({
      id: `ai-unclear-${index}`,
      status: 'unclear',
      title,
      quote: exactQuote,
      note,
    })
  }

  const knownMissingKeywords = MISSING_ESSENTIAL_RULES.flatMap((rule) =>
    missing.some((m) => m.id === `rule-missing-${rule.key.replace(/\s+/g, '-')}`)
      ? rule.matchWords
      : [],
  )

  for (const [index, item] of (geminiData.missing ?? []).entries()) {
    const title = item.title?.trim()
    const note = item.note?.trim()
    if (!title || !note) continue

    const normalized = title.toLowerCase()
    const overlapsRuleMissing = knownMissingKeywords.some((kw) =>
      normalized.includes(kw),
    )
    const overlapsExisting = missing.some(
      (existing) =>
        existing.title.toLowerCase().includes(normalized) ||
        normalized.includes(existing.title.toLowerCase().replace('missing: ', '')),
    )

    if (overlapsRuleMissing || overlapsExisting) continue

    missing.push({
      id: `ai-missing-${index}`,
      status: 'missing',
      title,
      note,
    })
  }

  return {
    confirmed: mergeQuotedItems(confirmedRaw),
    unclear: mergeQuotedItems(unclearRaw),
    missing,
    usedGemini: true,
  }
}
