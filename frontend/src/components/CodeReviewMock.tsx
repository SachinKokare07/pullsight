import { ChevronDown } from './Icons'

const codeLines = [
  "app.post('/users', async (req, res) => {",
  '  await db.query(`INSERT INTO users',
  "    (name, email) VALUES ('${req.body.name}',",
  "    '${req.body.email}')`);",
  '})',
]

export function CodeReviewMock() {
  return (
    <div className="review-window" aria-label="Example pull request showing a code review comment">
      <div className="review-toolbar">
        <span className="window-dots" aria-hidden="true"><i /><i /><i /></span>
        <span>pull request <b>#184</b> <span className="toolbar-slash">/</span> users route</span>
        <span className="example-tag">EXAMPLE</span>
        <span className="review-open"><i /> Open</span>
      </div>
      <div className="review-file">
        <ChevronDown />
        <span>src/routes/users.ts</span>
        <span className="file-change">+5</span>
      </div>
      <div className="code-lines" aria-label="Code sample">
        {codeLines.map((line, index) => (
          <div className={`code-line ${index > 0 ? 'code-added' : ''} ${index === 2 ? 'code-flagged' : ''}`} key={line}>
            <span className="line-number">{index + 41}</span>
            <span className="line-plus">{index > 0 ? '+' : ''}</span>
            <code>{line}</code>
          </div>
        ))}
      </div>
      <div className="review-comment">
        <div className="comment-avatar"><span>p</span></div>
        <div className="comment-body">
          <div className="comment-head"><b>pullsight[bot]</b><span>now</span></div>
          <div className="comment-tags"><span className="severity-chip severity-high"><i /> high</span><code>unsafe_query</code></div>
          <p>SQL query built from request data</p>
          <p className="comment-fix"><b>Fix:</b> use parameterized queries</p>
        </div>
        <span className="comment-dots" aria-hidden="true">···</span>
      </div>
    </div>
  )
}
