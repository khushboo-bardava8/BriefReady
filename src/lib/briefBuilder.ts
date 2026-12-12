import type {
  ChecklistItem,
  ClientQuestion,
  DraftBrief,
  ReviewResult,
} from '../types.js'

function isBudgetItem(title: string): boolean {
  return title.toLowerCase().includes('budget')
}

function isDeadlineItem(title: string): boolean {
  const lower = title.toLowerCase()
  return (
    lower.includes('deadline') ||
    lower.includes('timeline') ||
    lower.includes('launch')
  )
}

export function buildDraftBrief(result: ReviewResult): DraftBrief {
  const scopeItems = result.confirmed.filter((item) => !isBudgetItem(item.title))
  const budgetItem = result.confirmed.find((item) => isBudgetItem(item.title))
  const unclearDeadline = result.unclear.find((item) =>
    isDeadlineItem(item.title),
  )
  const confirmedDeadline = result.confirmed.find((item) =>
    isDeadlineItem(item.title),
  )

  const projectGoal =
    scopeItems.length > 0
      ? scopeItems.map((item) => item.title).join(' · ')
      : 'To be confirmed from client reply'

  const confirmedScope =
    scopeItems.length > 0
      ? scopeItems
          .map((item) =>
            item.quote ? `${item.title} (Quote: "${item.quote}")` : item.title,
          )
          .join('\n')
      : 'To be confirmed — no verified scope deliverables yet.'

  const budget = budgetItem
    ? `${budgetItem.quote ?? budgetItem.title} (confirm currency & cap)`
    : 'To be confirmed'

  const timeline = confirmedDeadline
    ? `${confirmedDeadline.quote ?? confirmedDeadline.title}`
    : unclearDeadline
      ? `To be confirmed (client wrote "${unclearDeadline.quote ?? unclearDeadline.title}")`
      : 'To be confirmed'

  const openGaps = [
    ...result.unclear.map((item) =>
      item.quote ? `Clarify "${item.quote}"` : `Clarify: ${item.title}`,
    ),
    ...result.missing.map((item) =>
      item.title.startsWith('Missing: ')
        ? `Decide ${item.title.replace('Missing: ', '').toLowerCase()}`
        : `Decide: ${item.title}`,
    ),
  ]

  const openRisks =
    openGaps.length > 0 ? openGaps.join(' · ') : 'None flagged.'

  return {
    projectGoal,
    confirmedScope,
    budget,
    timeline,
    openRisks,
  }
}

export function buildChecklist(result: ReviewResult): ChecklistItem[] {
  const items: ChecklistItem[] = []
  const seen = new Set<string>()

  function addItem(id: string, label: string) {
    const key = label.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    items.push({ id, label, checked: false })
  }

  for (const [index, confirmed] of result.confirmed.entries()) {
    if (isBudgetItem(confirmed.title)) {
      addItem(
        `chk-budget-${index}`,
        `Confirm final budget & currency (${confirmed.quote ?? confirmed.title})`,
      )
    } else {
      addItem(`chk-scope-${index}`, `Deliver: ${confirmed.title}`)
    }
  }

  for (const [index, unclear] of result.unclear.entries()) {
    if (isDeadlineItem(unclear.title)) {
      addItem(
        `chk-deadline-${index}`,
        `Lock in exact launch date (currently "${unclear.quote ?? unclear.title}")`,
      )
    } else if (unclear.quote) {
      addItem(
        `chk-unclear-${index}`,
        `Approve concrete details for "${unclear.quote}"`,
      )
    }
  }

  for (const [index, missing] of result.missing.entries()) {
    const cleanTitle = missing.title.replace(/^Missing:\s*/i, '')
    addItem(`chk-missing-${index}`, `Confirm ${cleanTitle.toLowerCase()}`)
  }

  if (items.length === 0) {
    addItem('chk-default', 'Confirm scope, timeline, and budget with client')
  }

  return items
}

export function buildQuestions(result: ReviewResult): ClientQuestion[] {
  const questions: ClientQuestion[] = []
  const seen = new Set<string>()

  function addQuestion(id: string, text: string) {
    const key = text.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    questions.push({ id, text })
  }

  for (const [index, item] of result.unclear.entries()) {
    const quote = item.quote ?? item.title
    const lower = `${item.title} ${quote}`.toLowerCase()

    if (
      lower.includes('deadline') ||
      lower.includes('soon') ||
      lower.includes('asap') ||
      lower.includes('quickly') ||
      lower.includes('week') ||
      lower.includes('month')
    ) {
      addQuestion(
        `q-unclear-${index}`,
        `What exact calendar launch date do you have in mind for "${quote}"?`,
      )
    } else if (
      lower.includes('nice') ||
      lower.includes('attractive') ||
      lower.includes('modern') ||
      lower.includes('simple') ||
      lower.includes('sleek') ||
      lower.includes('good') ||
      lower.includes('design') ||
      lower.includes('visual')
    ) {
      addQuestion(
        `q-unclear-${index}`,
        `Could you share 2–3 example websites you like so we align on what "${quote}" looks like?`,
      )
    } else if (lower.includes('around')) {
      addQuestion(
        `q-unclear-${index}`,
        `Since you wrote "${quote}", is that a firm cap or flexible range, and which currency is it in?`,
      )
    } else {
      addQuestion(
        `q-unclear-${index}`,
        `Could you clarify the specific requirements or user flow meant by "${quote}"?`,
      )
    }
  }

  for (const [index, item] of result.missing.entries()) {
    const lower = item.title.toLowerCase()
    if (lower.includes('budget')) {
      addQuestion(
        `q-missing-${index}`,
        'What is your target budget range and currency for this project?',
      )
    } else if (lower.includes('deadline')) {
      addQuestion(
        `q-missing-${index}`,
        'What target launch date or timeline are you aiming for?',
      )
    } else if (lower.includes('content')) {
      addQuestion(
        `q-missing-${index}`,
        'Will your team provide the page text, product list, and photos, or do you need help creating them?',
      )
    } else if (lower.includes('hosting')) {
      addQuestion(
        `q-missing-${index}`,
        'Do you already have a domain name and hosting/platform account (such as Shopify, Vercel, or WordPress)?',
      )
    } else if (lower.includes('acceptance')) {
      addQuestion(
        `q-missing-${index}`,
        'What key features and checks must pass for you to sign off on the final launch?',
      )
    } else {
      addQuestion(
        `q-missing-${index}`,
        `Could you share details on ${item.title.toLowerCase()}?`,
      )
    }
  }

  return questions
}

export function formatBriefAsText(
  brief: DraftBrief,
  checklist: ChecklistItem[],
  questions: ClientQuestion[],
): string {
  const checklistLines = checklist
    .map((item) => `${item.checked ? '[x]' : '[ ]'} ${item.label}`)
    .join('\n')

  const questionLines = questions
    .filter((q) => q.text.trim())
    .map((q, idx) => `${idx + 1}. ${q.text.trim()}`)
    .join('\n')

  return [
    'DRAFT PROJECT BRIEF',
    '===================',
    `Project Goal: ${brief.projectGoal}`,
    `Budget: ${brief.budget}`,
    `Target Timeline: ${brief.timeline}`,
    '',
    'Confirmed Scope:',
    brief.confirmedScope,
    '',
    `Open Risks / Decisions: ${brief.openRisks}`,
    '',
    'DELIVERABLES CHECKLIST',
    '----------------------',
    checklistLines || '(None)',
    '',
    'QUESTIONS FOR THE CLIENT',
    '------------------------',
    questionLines || '(None)',
  ].join('\n')
}

export function formatBriefAsMarkdown(
  brief: DraftBrief,
  checklist: ChecklistItem[],
  questions: ClientQuestion[],
): string {
  const checklistLines = checklist
    .map((item) => `- [${item.checked ? 'x' : ' '}] ${item.label}`)
    .join('\n')

  const questionLines = questions
    .filter((q) => q.text.trim())
    .map((q, idx) => `${idx + 1}. ${q.text.trim()}`)
    .join('\n')

  return [
    '# Draft Project Brief',
    '',
    `- **Project Goal:** ${brief.projectGoal}`,
    `- **Budget:** ${brief.budget}`,
    `- **Target Timeline:** ${brief.timeline}`,
    '',
    '## Confirmed Scope',
    brief.confirmedScope
      .split('\n')
      .map((line) => `- ${line}`)
      .join('\n'),
    '',
    `**Open Risks / Decisions:** ${brief.openRisks}`,
    '',
    '## Deliverables Checklist',
    checklistLines || '- (None)',
    '',
    '## Questions for the Client',
    questionLines || '1. (None)',
  ].join('\n')
}
