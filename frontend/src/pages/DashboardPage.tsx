import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useResource } from '../api/useResource'
import type { FindingSummary, Run, Stats } from '../api/types'
import { Brand } from '../components/Brand'
import { ArrowUpRight } from '../components/Icons'
import { StateMessage } from '../components/StateMessage'
import { StatusChip } from '../components/StatusChip'

function formatDuration(ms: number) {
  return `${(ms / 1000).toFixed(1)}s`
}

function timeAgo(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

function StatStrip({ resource }: { resource: ReturnType<typeof useResource<Stats>> }) {
  if (resource.status === 'loading') return <StateMessage kind="loading" message="Loading review totals…" />
  if (resource.status === 'error') return <StateMessage kind="error" message={`Review totals unavailable. ${resource.error}`} />
  const stats = resource.data
  const values = [
    ['TOTAL RUNS', stats.totalRuns.toLocaleString()],
    ['FINDINGS POSTED', stats.findingsPosted.toLocaleString()],
    ['AVG. REVIEW TIME', formatDuration(stats.avgDurationMs)],
    ['FAILED RUNS', stats.failedRuns.toLocaleString()],
  ]
  return (
    <dl className="stat-strip">
      {values.map(([label, value], index) => (
        <div className={`stat-item ${index === 3 ? 'stat-failed' : ''}`} key={label}>
          <dt>{label}</dt><dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function RunsTable({ resource }: { resource: ReturnType<typeof useResource<Run[]>> }) {
  if (resource.status === 'loading') return <StateMessage kind="loading" message="Loading recent reviews…" />
  if (resource.status === 'error') return <StateMessage kind="error" message={`Review runs unavailable. ${resource.error}`} />
  if (resource.data.length === 0) return <StateMessage kind="empty" message="No review runs yet. When a pull request is reviewed, it will appear here." />
  return (
    <div className="table-scroll">
      <table className="runs-table">
        <thead><tr>
          <th scope="col">Repository / PR</th><th scope="col">Commit</th><th scope="col">Status</th>
          <th scope="col">Files</th><th scope="col">Found</th><th scope="col">Posted</th><th scope="col">Time</th><th scope="col">When</th>
        </tr></thead>
        <tbody>
          {resource.data.map((run) => (
            <tr key={run.id}>
              <td><Link className="run-link" to={`/dashboard/runs/${run.id}`} aria-label={`${run.repo}, pull request ${run.prNumber}, ${run.status}`}>
                <span>{run.repo.split('/').pop()} <b>#{run.prNumber}</b></span><small>{run.repo.split('/')[0]}</small>
              </Link></td>
              <td><code>{run.commitSha.slice(0, 7)}</code></td>
              <td><StatusChip status={run.status} title={run.status === 'failed' ? run.error?.split(/\r?\n/, 1)[0] : undefined} /></td>
              <td className="numeric">{run.filesReviewed}</td><td className="numeric">{run.findingsFound}</td><td className="numeric">{run.findingsPosted}</td>
              <td className="numeric">{formatDuration(run.durationMs)}</td><td className="time-cell">{timeAgo(run.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const decisionLabels: Record<string, string> = {
  posted: 'Posted',
  already_posted: 'Already posted',
  near_existing: 'Near an existing comment',
  repeated_in_run: 'Repeated in this run',
}

function FindingsPanel({ resource }: { resource: ReturnType<typeof useResource<FindingSummary>> }) {
  if (resource.status === 'loading') return <StateMessage kind="loading" message="Loading finding breakdown…" />
  if (resource.status === 'error') return <StateMessage kind="error" message={`Finding breakdown unavailable. ${resource.error}`} />
  if (resource.data.byCategory.length === 0) return <StateMessage kind="empty" message="No findings to summarize yet." />
  const max = Math.max(...resource.data.byCategory.map((row) => row.count))
  const longestIndex = resource.data.byCategory.findIndex((row) => row.count === max)
  return (
    <div className="findings-panel">
      <div className="category-bars">
        {resource.data.byCategory.map((row, index) => (
          <div className="bar-row" key={row.category}>
            <span className="bar-label">{row.category}</span>
            <span className="bar-track"><span className={`bar-fill ${index === longestIndex ? 'bar-highlight' : ''}`} style={{ width: `${Math.max(4, row.count / max * 100)}%` }} /></span>
            <span className="bar-count">{row.count}</span>
          </div>
        ))}
      </div>
      <div className="decision-summary">
        <h3>What happened to each finding</h3>
        {resource.data.byDecision.map(({ status, count }) => (
          <div className="decision-row" key={status}><span>{decisionLabels[status] ?? status}</span><b>{count}</b></div>
        ))}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const [refreshKey, setRefreshKey] = useState(0)
  const stats = useResource(api.stats, refreshKey)
  const runs = useResource(api.runs, refreshKey)
  const summary = useResource(api.findingsSummary, refreshKey)

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <div className="page-wrap dashboard-header-inner">
          <Brand />
          <Link className="dashboard-home-link" to="/">Back to Pullsight <ArrowUpRight /></Link>
        </div>
      </header>
      <div className="page-wrap dashboard-content">
        <div className="dashboard-title-row">
          <div><p className="eyebrow">PULLSIGHT / ACTIVITY</p><h1>Review activity</h1></div>
          <button className="button button-light refresh-button" onClick={() => setRefreshKey((key) => key + 1)} aria-label="Refresh dashboard data">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M16.4 8A6.5 6.5 0 0 0 5.2 4.7L3.5 6.4M3.5 6.4V2.8M3.5 6.4h3.6M3.6 12a6.5 6.5 0 0 0 11.2 3.3l1.7-1.7m0 0v3.6m0-3.6h-3.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Refresh
          </button>
        </div>
        <section aria-label="Review statistics"><StatStrip resource={stats} /></section>
        <div className="dashboard-grid">
          <section className="runs-section" aria-labelledby="runs-heading">
            <div className="panel-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2 id="runs-heading">Review runs</h2></div><span className="table-caption">MOST RECENT</span></div>
            <RunsTable resource={runs} />
          </section>
          <aside className="findings-section" aria-labelledby="findings-heading">
            <div className="panel-heading"><div><p className="eyebrow">ALL RUNS</p><h2 id="findings-heading">Findings by category</h2></div></div>
            <FindingsPanel resource={summary} />
            <p className="panel-footnote">Bars show findings across recorded review runs.</p>
          </aside>
        </div>
        <footer className="dashboard-footer"><span>Read-only activity view</span><span>Data refreshes when you ask it to.</span></footer>
      </div>
    </main>
  )
}
