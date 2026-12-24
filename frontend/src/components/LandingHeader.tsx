import { Link } from 'react-router-dom'
import { config } from '../config'
import { Brand } from './Brand'

export function LandingHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner page-wrap">
        <Brand />
        <nav className="main-nav" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#what-it-catches">What it catches</a>
          <a href="#results">Results</a>
          <a href={config.githubUrl} target="_blank" rel="noreferrer">GitHub</a>
        </nav>
        <Link className="button button-dark header-dashboard" to="/dashboard">Dashboard</Link>
      </div>
    </header>
  )
}
