import { Link } from 'react-router-dom'

export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link className="brand" to={to} aria-label="Pullsight home">
      <img className="brand-mark" src="/logo.png" alt="" />
      <span>Pullsight</span>
    </Link>
  )
}
