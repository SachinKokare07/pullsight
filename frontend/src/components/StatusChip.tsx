import type { FindingStatus, RunStatus } from '../api/types'

const labels: Record<RunStatus | FindingStatus, string> = {
  done: 'Complete',
  failed: 'Failed',
  running: 'Running',
  posted: 'Posted',
  already_posted: 'Already posted',
  near_existing: 'Near existing',
  repeated_in_run: 'Repeated in run',
}

export function StatusChip({ status, title }: { status: RunStatus | FindingStatus; title?: string }) {
  return <span className={`status-chip status-${status}`} title={title}>{labels[status]}</span>
}
