import type { Severity } from '../api/types'

export function SeverityChip({ severity }: { severity: Severity }) {
  return (
    <span className={`severity-chip severity-${severity}`}>
      <span aria-hidden="true" />
      {severity}
    </span>
  )
}
