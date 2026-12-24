import { getMockRun, mockRuns, mockStats, mockSummary } from './mock'
import type { FindingSummary, Run, RunDetail, Stats } from './types'

const useMock = import.meta.env.VITE_USE_MOCK === 'true'

async function request<T>(path: string): Promise<T> {
  if (useMock) {
    await new Promise((resolve) => window.setTimeout(resolve, 180))
    if (path === '/api/stats') return mockStats as T
    if (path === '/api/runs?limit=20') return mockRuns as T
    if (path === '/api/findings/summary') return mockSummary as T
    const runMatch = path.match(/^\/api\/runs\/([^/]+)$/)
    if (runMatch) {
      const run = getMockRun(decodeURIComponent(runMatch[1]))
      if (run) return run as T
      throw new Error('That review run could not be found.')
    }
    throw new Error(`No mock response is configured for ${path}.`)
  }

  const response = await fetch(path)
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}). Please try again.`)
  }
  return response.json() as Promise<T>
}

export const api = {
  stats: () => request<Stats>('/api/stats'),
  runs: () => request<Run[]>('/api/runs?limit=20'),
  run: (id: string) => request<RunDetail>(`/api/runs/${encodeURIComponent(id)}`),
  findingsSummary: () => request<FindingSummary>('/api/findings/summary'),
}
