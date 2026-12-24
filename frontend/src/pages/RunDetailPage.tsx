import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useResource } from '../api/useResource'
import type { RunDetail } from '../api/types'
import { Brand } from '../components/Brand'
import { ArrowLeft, ArrowUpRight } from '../components/Icons'
import { SeverityChip } from '../components/SeverityChip'
import { StateMessage } from '../components/StateMessage'
import { StatusChip } from '../components/StatusChip'

function formatDuration(ms: number) {
  return `${(ms / 1000).toFixed(1)}s`
}

function FindingsList({ run }: { run: RunDetail }) {
  if (run.status === 'failed') {
    return <StateMessage kind="empty" message={run.error ? `This run failed before it could review files: ${run.error}` : 'This run failed before it could review files.'} />
  }
  if (run.findings.length === 0) return <StateMessage kind="empty" message="No findings were reported in this run." />
  return (
    <div className="detail-findings">
      {run.findings.map((finding) => (
        <article className="finding-item" key={finding.id}>
          <div className="finding-file"><code>{finding.file}:{finding.line}</code><span className="finding-category">{finding.category}</span></div>
          <div className="finding-content">
            <div className="finding-head"><SeverityChip severity={finding.severity} /><StatusChip status={finding.status} /></div>
            <h3>{finding.message}</h3>
            <p>{finding.suggestion}</p>
          </div>
        </article>
      ))}
    </div>
  )
}

export function RunDetailPage() {
  const { id = '' } = useParams()
  const [refreshKey, setRefreshKey] = useState(0)
  const loadRun = useCallback(() => api.run(id), [id])
  const resource = useResource(loadRun, refreshKey)

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <div className="page-wrap dashboard-header-inner"><Brand /><Link className="dashboard-home-link" to="/dashboard">Review activity <ArrowUpRight /></Link></div>
      </header>
      <div className="page-wrap detail-page">
        <Link className="back-link" to="/dashboard"><ArrowLeft /> All review runs</Link>
        {resource.status === 'loading' && <StateMessage kind="loading" message="Loading this review run…" />}
        {resource.status === 'error' && <StateMessage kind="error" message={`This review run is unavailable. ${resource.error}`} onRetry={() => setRefreshKey((key) => key + 1)} />}
        {resource.status === 'success' && (
          <>
            <div className="detail-title">
              <div><p className="eyebrow">REVIEW RUN / {resource.data.id}</p><h1>{resource.data.repo} <span>#{resource.data.prNumber}</span></h1></div>
              <StatusChip status={resource.data.status} />
            </div>
            <section className="run-summary" aria-label="Run summary">
              <div><span>Commit</span><code>{resource.data.commitSha}</code></div>
              <div><span>Files reviewed</span><b>{resource.data.filesReviewed}</b></div>
              <div><span>Findings found</span><b>{resource.data.findingsFound}</b></div>
              <div><span>Comments posted</span><b>{resource.data.findingsPosted}</b></div>
              <div><span>Duration</span><b>{formatDuration(resource.data.durationMs)}</b></div>
            </section>
            {resource.data.error && <p className="run-error" role="alert">{resource.data.error}</p>}
            <section className="detail-findings-section" aria-labelledby="detail-findings-title">
              <div className="panel-heading"><div><p className="eyebrow">LINE-LEVEL REVIEW</p><h2 id="detail-findings-title">Findings</h2></div><span className="table-caption">{resource.data.findings.length} TOTAL</span></div>
              <FindingsList run={resource.data} />
            </section>
          </>
        )}
      </div>
    </main>
  )
}
