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
