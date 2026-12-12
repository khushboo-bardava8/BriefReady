import type { ReviewItem, ReviewResult } from '../types'

interface VagueWordRule {
  word: string
  pattern: RegExp
  note: string
}

interface MissingEssentialRule {
  key: string
  title: string
  note: string
  presentPatterns: RegExp[]
}

const VAGUE_WORD_RULES: VagueWordRule[] = [
  {
    word: 'modern',
    pattern: /\bmodern\b/i,
    note: '"modern" is subjective. Ask the client for 2–3 example websites or screenshots they like.',
  },
  {
    word: 'simple',
    pattern: /\bsimple\b/i,
    note: '"simple" can mean fewer pages or minimal features. Confirm exactly what should be included vs. left out.',
  },
  {
    word: 'sleek',
    pattern: /\bsleek\b/i,
    note: '"sleek" describes visual taste without concrete specs. Ask for brand colors, fonts, or reference sites.',
  },
  {
    word: 'nice',
    pattern: /\bnice\b/i,
    note: '"nice" is subjective. Ask what look, layout, or reference sites they consider nice.',
  },
  {
    word: 'good',
    pattern: /\bgood\b/i,
    note: '"good" is open to interpretation. Clarify the specific quality or design standard expected.',
  },
  {
    word: 'quickly',
    pattern: /\bquickly\b/i,
    note: '"quickly" does not give a real deadline. Ask for the exact target launch date.',
  },
  {
    word: 'soon',
    pattern: /\bsoon\b/i,
    note: '"soon" is a vague timeframe. Ask for an exact target launch date.',
  },
  {
    word: 'ASAP',
    pattern: /\basap\b/i,
    note: '"ASAP" means different timelines to different people. Agree on an exact calendar date.',
  },
  {
    word: 'easily',
    pattern: /\beasily\b/i,
    note: '"easily" hides workflow details. Clarify the exact user steps or tool integration expected.',
  },
  {
    word: 'around',
    pattern: /\baround\b/i,
    note: '"around" makes a number or date approximate. Confirm the exact limit or fixed figure.',
  },
]

const BUDGET_QUOTE_PATTERNS: RegExp[] = [
  /\bbudget(?:\s+is|\s*:|\s+of|\s+around|\s+about)?\s+(?:around\s+|about\s+|approx\.?\s+|roughly\s+|~)?(?:[$€£₹]\s?)?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?(?:\s?(?:usd|eur|gbp|inr|dollars?|rupees?))?/i,
  /(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?|\b\d[\d,]*(?:\.\d+)?\s?[kKmM]?\s?(?:usd|eur|gbp|inr|dollars?|rupees?)\b)/i,
]

const MISSING_ESSENTIAL_RULES: MissingEssentialRule[] = [
  {
    key: 'budget',
    title: 'Budget',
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
      /\b\d[\d,]*(?:\.\d+)?\s?[kKmM]?\s?(usd|eur|gbp|inr|dollars?|rupees?)\b/i,
    ],
  },
  {
    key: 'deadline',
    title: 'Deadline',
    note: 'No concrete target date or week/month timeframe is given.',
    presentPatterns: [
      /\bdeadline\b/i,
      /\bdue\b/i,
      /\blaunch date\b/i,
      /\btarget date\b/i,
      /\bby\s+(this|next)?\s*(monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month|end of)\b/i,
      /\bwithin\s+\d+\s+(day|week|month)s?\b/i,
      /\bin\s+\d+\s+(day|week|month)s?\b/i,
      /\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}\b/i,
      /\b\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?\b/,
    ],
  },
  {
    key: 'content owner',
    title: 'Content owner',
    note: 'Unclear who will write the text copy and provide photos, logos, or videos.',
    presentPatterns: [
      /\bcontent owner\b/i,
      /\bcopywriting\b/i,
      /\bpage copy\b/i,
      /\bwebsite copy\b/i,
      /\b(we|client|you)\s+(will|can|'ll)\s+(provide|supply|send|write)\s+(the\s+)?(copy|content|text|photos|images|assets|logo)\b/i,
      /\b(photos|images|pictures|text|content|assets|logo)\s+(ready|provided|included|supplied)\b/i,
    ],
  },
  {
    key: 'hosting',
    title: 'Hosting',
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

/**
 * Checks whether `quote` appears verbatim inside `message`.
 * Never marks anything as Confirmed unless this returns true.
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
      return {
        id: 'rule-confirmed-budget',
        status: 'confirmed',
        title: `Stated budget: ${exactQuote}`,
        quote: exactQuote,
        note: 'Client stated a budget figure in the message (confirm exact currency and upper limit if approximate).',
      }
    }
  }
  return undefined
}

/**
 * Deterministic rule engine: confirms stated budget with an exact quote,
 * flags vague words as Unclear, and checks for missing essentials.
 */
export function runRuleChecks(
  message: string,
  warning?: string,
): ReviewResult {
  const confirmed: ReviewItem[] = []
  const unclear: ReviewItem[] = []
  const missing: ReviewItem[] = []

  const budgetItem = findBudgetConfirmation(message)
  if (budgetItem) {
    confirmed.push(budgetItem)
  }

  for (const rule of VAGUE_WORD_RULES) {
    const match = message.match(rule.pattern)
    if (match?.[0]) {
      unclear.push({
        id: `rule-vague-${rule.word.toLowerCase()}`,
        status: 'unclear',
        title: `Vague word: "${match[0]}"`,
        quote: match[0],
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
    unclear,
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
 * Verifies every Gemini-extracted quote against the original message and
 * merges AI findings with deterministic rule checks.
 */
export function mergeAndVerifyResults(
  message: string,
  geminiData: RawGeminiExtraction,
): ReviewResult {
  const ruleBase = runRuleChecks(message)
  const confirmed: ReviewItem[] = []
  const unclear: ReviewItem[] = [...ruleBase.unclear]
  const missing: ReviewItem[] = [...ruleBase.missing]

  const seenRuleQuotes = new Set(
    ruleBase.unclear.map((item) => item.quote?.toLowerCase()).filter(Boolean),
  )

  for (const [index, item] of (geminiData.confirmed ?? []).entries()) {
    const title = item.title?.trim()
    const note = item.note?.trim()
    if (!title || !note) continue

    const exactQuote = findExactQuote(message, item.quote)
    if (exactQuote) {
      confirmed.push({
        id: `ai-confirmed-${index}`,
        status: 'confirmed',
        title,
        quote: exactQuote,
        note,
      })
    } else {
      // Anti-hallucination guardrail: downgrade any Confirmed item lacking an exact quote
      unclear.push({
        id: `ai-downgraded-${index}`,
        status: 'unclear',
        title: `${title} (needs verification)`,
        note: 'AI suggested this, but no exact quote was found in the message. Confirm directly with the client.',
      })
    }
  }

  // Keep rule-confirmed budget if Gemini did not already confirm a budget quote
  for (const ruleConfirmed of ruleBase.confirmed) {
    const alreadyHasBudget = confirmed.some(
      (item) =>
        item.title.toLowerCase().includes('budget') ||
        (item.quote && ruleConfirmed.quote && item.quote.toLowerCase().includes(ruleConfirmed.quote.toLowerCase())),
    )
    if (!alreadyHasBudget) {
      confirmed.push(ruleConfirmed)
    }
  }

  for (const [index, item] of (geminiData.unclear ?? []).entries()) {
    const title = item.title?.trim()
    const note = item.note?.trim()
    if (!title || !note) continue

    const exactQuote = findExactQuote(message, item.quote)
    if (exactQuote && seenRuleQuotes.has(exactQuote.toLowerCase())) {
      continue
    }

    unclear.push({
      id: `ai-unclear-${index}`,
      status: 'unclear',
      title,
      ...(exactQuote ? { quote: exactQuote } : {}),
      note,
    })
  }

  const seenMissingLower = new Set(
    missing.map((item) => item.title.toLowerCase()),
  )

  for (const [index, item] of (geminiData.missing ?? []).entries()) {
    const title = item.title?.trim()
    const note = item.note?.trim()
    if (!title || !note) continue

    const normalized = title.toLowerCase()
    const alreadyCovered = Array.from(seenMissingLower).some(
      (existing) =>
        existing.includes(normalized) || normalized.includes(existing.replace('missing: ', '')),
    )
    if (alreadyCovered) continue

    seenMissingLower.add(normalized)
    missing.push({
      id: `ai-missing-${index}`,
      status: 'missing',
      title,
      note,
    })
  }

  return {
    confirmed,
    unclear,
    missing,
    usedGemini: true,
  }
}
