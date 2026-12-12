export type ReviewStatus = 'confirmed' | 'unclear' | 'missing'

export interface ReviewItem {
  id: string
  status: ReviewStatus
  title: string
  quote?: string
  note: string
}

export interface ReviewResult {
  confirmed: ReviewItem[]
  unclear: ReviewItem[]
  missing: ReviewItem[]
  usedGemini: boolean
  warning?: string
}

export interface DraftBrief {
  projectGoal: string
  confirmedScope: string
  budget: string
  timeline: string
  openRisks: string
}

export interface ChecklistItem {
  id: string
  label: string
  checked: boolean
}

export interface ClientQuestion {
  id: string
  text: string
}
