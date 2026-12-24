import type { Finding, FindingStatus, FindingSummary, Run, RunDetail, Stats } from './types'

const now = Date.now()
const minutesAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString()

const runRows: Run[] = [
  { id: 'run-1042', repo: 'SachinKokare07/pullsight-test-api', prNumber: 84, commitSha: '7c9a1f2', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 6, findingsFound: 4, findingsPosted: 3, durationMs: 4800, error: null, createdAt: minutesAgo(12) },
  { id: 'run-1041', repo: 'SachinKokare07/pullsight-test-api', prNumber: 83, commitSha: '21bd4c8', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 4, findingsFound: 2, findingsPosted: 2, durationMs: 3900, error: null, createdAt: minutesAgo(47) },
  { id: 'run-1040', repo: 'SachinKokare07/pullsight-test-api', prNumber: 82, commitSha: 'c0e813a', model: 'gemini-2.5-flash', status: 'failed', filesReviewed: 0, findingsFound: 0, findingsPosted: 0, durationMs: 6100, error: 'Gemini API error 503: model overloaded', createdAt: minutesAgo(126) },
  { id: 'run-1039', repo: 'SachinKokare07/pullsight-test-api', prNumber: 81, commitSha: 'b091e77', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 8, findingsFound: 5, findingsPosted: 4, durationMs: 8200, error: null, createdAt: minutesAgo(260) },
  { id: 'run-1038', repo: 'SachinKokare07/pullsight-test-api', prNumber: 80, commitSha: '045fa62', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 3, findingsFound: 1, findingsPosted: 1, durationMs: 3400, error: null, createdAt: minutesAgo(420) },
  { id: 'run-1037', repo: 'SachinKokare07/pullsight-test-api', prNumber: 79, commitSha: 'd42ae16', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 5, findingsFound: 3, findingsPosted: 2, durationMs: 5700, error: null, createdAt: minutesAgo(670) },
  { id: 'run-1036', repo: 'SachinKokare07/pullsight-test-api', prNumber: 78, commitSha: 'aa08f91', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 7, findingsFound: 4, findingsPosted: 3, durationMs: 7600, error: null, createdAt: minutesAgo(980) },
  { id: 'run-1035', repo: 'SachinKokare07/pullsight-test-api', prNumber: 77, commitSha: '8f332bd', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 2, findingsFound: 1, findingsPosted: 1, durationMs: 3100, error: null, createdAt: minutesAgo(1310) },
  { id: 'run-1034', repo: 'SachinKokare07/pullsight-test-api', prNumber: 76, commitSha: '6ef1c4d', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 9, findingsFound: 6, findingsPosted: 5, durationMs: 10400, error: null, createdAt: minutesAgo(1640) },
  { id: 'run-1033', repo: 'SachinKokare07/pullsight-test-api', prNumber: 75, commitSha: 'f902c11', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 4, findingsFound: 2, findingsPosted: 2, durationMs: 4400, error: null, createdAt: minutesAgo(1990) },
  { id: 'run-1032', repo: 'SachinKokare07/pullsight-test-api', prNumber: 74, commitSha: '350be76', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 6, findingsFound: 3, findingsPosted: 2, durationMs: 6900, error: null, createdAt: minutesAgo(2400) },
  { id: 'run-1031', repo: 'SachinKokare07/pullsight-test-api', prNumber: 73, commitSha: '0d64cba', model: 'gemini-2.5-flash', status: 'done', filesReviewed: 3, findingsFound: 2, findingsPosted: 2, durationMs: 5200, error: null, createdAt: minutesAgo(2880) },
]

const findings: Finding[] = [
  { id: 'f-1', file: 'src/routes/users.ts', line: 42, category: 'unsafe_query', severity: 'high', message: 'SQL query built from request data', suggestion: 'Use parameterized queries for the user-provided values.', status: 'posted' },
  { id: 'f-2', file: 'src/routes/orders.ts', line: 78, category: 'n_plus_one', severity: 'medium', message: 'A database query runs once for every order.', suggestion: 'Load related records in one query before mapping the response.', status: 'posted' },
  { id: 'f-3', file: 'src/services/account.ts', line: 19, category: 'missing_validation', severity: 'medium', message: 'Request email is used before its format is checked.', suggestion: 'Validate the email at the request boundary and reject invalid input.', status: 'near_existing' },
  { id: 'f-4', file: 'src/config/database.ts', line: 8, category: 'hardcoded_secret', severity: 'high', message: 'A credential is committed in source code.', suggestion: 'Read the credential from a managed environment variable.', status: 'posted' },
  { id: 'f-5', file: 'src/db/search.ts', line: 31, category: 'missing_index', severity: 'low', message: 'This frequent lookup filters on an unindexed field.', suggestion: 'Add an index for the account_id lookup after checking query frequency.', status: 'already_posted' },
  { id: 'f-6', file: 'src/routes/checkout.ts', line: 54, category: 'missing_error_handling', severity: 'medium', message: 'A rejected payment call has no local error response.', suggestion: 'Handle payment failures and return an appropriate error response.', status: 'posted' },
  { id: 'f-7', file: 'src/routes/profile.ts', line: 27, category: 'breaking_api_change', severity: 'medium', message: 'The response renames a field used by existing clients.', suggestion: 'Preserve the old field or introduce the change through a versioned API.', status: 'near_existing' },
  { id: 'f-8', file: 'src/services/tokens.test.ts', line: 1, category: 'missing_tests', severity: 'low', message: 'The token expiry behavior changed without a matching test.', suggestion: 'Add a test for tokens at and beyond the expiry boundary.', status: 'posted' },
]

const nonPostedStatuses: FindingStatus[] = ['already_posted', 'already_posted', 'near_existing', 'near_existing', 'near_existing', 'repeated_in_run']
let decisionIndex = 0
const detailRows: RunDetail[] = runRows.map((run, index) => ({
  ...run,
  findings: Array.from({ length: run.findingsFound }, (_, findingIndex) => {
    const finding = findings[(index + findingIndex) % findings.length]
    const status = findingIndex < run.findingsPosted ? 'posted' : nonPostedStatuses[decisionIndex++]
    return { ...finding, id: `${run.id}-${findingIndex + 1}`, status: status ?? 'posted' }
  }),
}))

export const mockStats: Stats = { totalRuns: 12, failedRuns: 1, findingsFound: 33, findingsPosted: 27, avgDurationMs: 5800 }
export const mockRuns = runRows
export const mockSummary: FindingSummary = {
  byCategory: [
    { category: 'unsafe_query', count: 8 },
    { category: 'n_plus_one', count: 6 },
    { category: 'missing_validation', count: 5 },
    { category: 'missing_error_handling', count: 4 },
    { category: 'hardcoded_secret', count: 3 },
    { category: 'missing_index', count: 3 },
    { category: 'breaking_api_change', count: 2 },
    { category: 'missing_tests', count: 2 },
  ],
  bySeverity: [{ severity: 'high', count: 11 }, { severity: 'medium', count: 16 }, { severity: 'low', count: 6 }],
  byDecision: [
    { status: 'posted', count: 27 },
    { status: 'already_posted', count: 2 },
    { status: 'near_existing', count: 3 },
    { status: 'repeated_in_run', count: 1 },
  ],
}

export function getMockRun(id: string): RunDetail | undefined {
  return detailRows.find((run) => run.id === id)
}
