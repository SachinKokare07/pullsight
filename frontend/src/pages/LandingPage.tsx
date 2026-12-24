import { Link } from 'react-router-dom'
import { config } from '../config'
import { evaluation } from '../content/evaluation'
import { Brand } from '../components/Brand'
import { CodeReviewMock } from '../components/CodeReviewMock'
import { ArrowUpRight } from '../components/Icons'
import { LandingHeader } from '../components/LandingHeader'

const steps = [
  ['01', 'GitHub sends the event', 'A pull request webhook starts a review.'],
  ['02', 'The job is queued', 'Work moves through a small, reliable queue.'],
  ['03', 'Files are read and reviewed', 'Changed files are checked for backend risks.'],
  ['04', 'Comments land on exact lines', 'Existing comments are checked before posting.'],
]

const categories = [
  ['n_plus_one', 'Repeated database calls inside a loop.', 'for (const row of rows) await get(row.id)'],
  ['missing_index', 'A frequent lookup has no supporting index.', 'WHERE account_id = ?'],
  ['missing_validation', 'Untrusted input reaches application logic unchecked.', 'const id = Number(req.params.id)'],
  ['missing_error_handling', 'An async operation can fail without a response path.', 'await payment.capture()'],
  ['unsafe_query', 'User data is interpolated into a SQL statement.', "WHERE email = '${email}'"],
  ['hardcoded_secret', 'A credential or private key is in source code.'],
  ['breaking_api_change', 'A change may break an existing API contract.'],
  ['missing_tests', 'Changed behavior has no corresponding test coverage.'],
]

function CategoryTable() {
  return (
    <div className="category-table">
      {categories.map(([name, description, snippet], index) => (
        <article className="category-row" key={name}>
          <span className="category-index">{String(index + 1).padStart(2, '0')}</span>
          <div className="category-copy">
            <h3>{name}</h3>
            <p>{description}</p>
            {snippet && <code>{snippet}</code>}
          </div>
        </article>
      ))}
    </div>
  )
}

export function LandingPage() {
  return (
    <>
      <LandingHeader />
      <main>
        <section className="hero page-wrap">
          <div className="hero-copy">
            <p className="eyebrow"><span /> BACKEND REVIEW, LINE BY LINE</p>
            <h1>Code review that catches backend mistakes <em>before</em> your team has to.</h1>
            <p className="hero-description">Pullsight checks pull requests for the bugs backend teams actually ship, then points to the exact line that needs a second look.</p>
            <div className="hero-actions">
              <a className="button button-dark" href={config.githubUrl} target="_blank" rel="noreferrer">View on GitHub <ArrowUpRight /></a>
              <a className="button button-light" href="#results">See the results</a>
            </div>
            <div className="hero-note"><span className="note-rule" /> Built for the parts of a diff that are easy to miss.</div>
          </div>
          <div className="hero-visual"><CodeReviewMock /></div>
        </section>

        <section className="section-rule" id="how-it-works">
          <div className="page-wrap section-inner">
            <div className="section-heading">
              <p className="eyebrow">01 / THE WORKFLOW</p>
              <h2>Small steps.<br /><em>Useful comments.</em></h2>
            </div>
            <div className="steps-rail">
              {steps.map(([number, title, description]) => (
                <article className="step" key={number}>
                  <span className="step-number">{number}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section-rule" id="what-it-catches">
          <div className="page-wrap section-inner catches-layout">
            <div className="section-heading catches-heading">
              <p className="eyebrow">02 / WHAT IT CATCHES</p>
              <h2>Backend risks,<br />made <em>specific.</em></h2>
              <p className="section-intro">Eight patterns worth catching while the change is still small.</p>
            </div>
            <CategoryTable />
          </div>
        </section>

        <section className="section-rule results-section" id="results">
          <div className="page-wrap section-inner">
            <div className="results-top">
              <div className="section-heading">
                <p className="eyebrow">03 / MEASURED, NOT CLAIMED</p>
                <h2>What it found<br />in <em>evaluation.</em></h2>
              </div>
              <p className="results-intro">A small, repeatable evaluation against planted backend problems. No broad claims—just the counts.</p>
            </div>
            <div className="eval-groups">
              <div className="eval-group">
                <div className="eval-label"><span>TUNING SET</span><span>{evaluation.tuning.files} FILES · {evaluation.tuning.runsPerFile} RUNS EACH</span></div>
                <div className="eval-metrics">
                  <div><strong>{evaluation.tuning.found}<small>/{evaluation.tuning.total}</small></strong><span>problems found</span></div>
                  <div><strong>{evaluation.tuning.falseAlarms}</strong><span>false alarms</span></div>
                </div>
              </div>
              <div className="eval-group">
                <div className="eval-label"><span>HELD-OUT SET</span><span>{evaluation.heldOut.files} FILES · {evaluation.heldOut.runsPerFile} RUNS EACH</span></div>
                <div className="eval-metrics">
                  <div><strong>{evaluation.heldOut.found}<small>/{evaluation.heldOut.total}</small></strong><span>problems found</span></div>
                  <div><strong>{evaluation.heldOut.falseAlarms}</strong><span>false alarms</span></div>
                </div>
              </div>
              <div className="eval-group eval-time">
                <div className="eval-label"><span>REVIEW TIME</span></div>
                <div className="eval-metrics"><div><strong>~{evaluation.averageReviewSecondsPerFile}<small>s</small></strong><span>average per file</span></div></div>
              </div>
            </div>
            <div className="evaluation-note"><span className="note-marker" />{evaluation.note} <a href={config.githubUrl} target="_blank" rel="noreferrer">View evaluation code <ArrowUpRight /></a></div>
          </div>
        </section>

        <section className="built-section">
          <div className="page-wrap built-row">
            <p className="eyebrow">BUILT WITH</p>
            <div className="built-tech" aria-label="Technology stack"><span>Node.js</span><span>TypeScript</span><span>Fastify</span><span>Redis + BullMQ</span><span>PostgreSQL</span><span>Docker</span></div>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="page-wrap footer-row">
          <Brand />
          <span className="footer-note">Backend review that shows its work.</span>
          <div className="footer-links"><a href={config.githubUrl} target="_blank" rel="noreferrer">GitHub <ArrowUpRight /></a><a href={config.email}>Email</a><Link to="/dashboard">Dashboard</Link></div>
          <span className="copyright">© 2026 Pullsight</span>
        </div>
      </footer>
    </>
  )
}
