export type RunStatus = 'done' | 'failed' | 'running'
export type Severity = 'low' | 'medium' | 'high'
export type FindingStatus = 'posted' | 'already_posted' | 'near_existing' | 'repeated_in_run'

export interface Run {
  id: string
  repo: string
  prNumber: number
  commitSha: string
  model: string
  status: RunStatus
  filesReviewed: number
  findingsFound: number
  findingsPosted: number
  durationMs: number
  error: string | null
  createdAt: string
}

export interface Finding {
  id: string
  file: string
  line: number
  category: string
  severity: Severity
  message: string
  suggestion: string
  status: FindingStatus
}

export interface RunDetail extends Run {
  findings: Finding[]
}

export interface Stats {
  totalRuns: number
  failedRuns: number
  findingsFound: number
  findingsPosted: number
  avgDurationMs: number
}

export interface FindingSummary {
  byCategory: { category: string; count: number }[]
  bySeverity: { severity: Severity; count: number }[]
  byDecision: { status: FindingStatus; count: number }[]
}
