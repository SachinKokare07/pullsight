export function StateMessage({ kind, message, onRetry }: { kind: 'loading' | 'error' | 'empty'; message: string; onRetry?: () => void }) {
  return (
    <div className={`state-message state-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <p>{message}</p>
      {kind === 'error' && onRetry && <button className="text-button" onClick={onRetry}>Try again</button>}
    </div>
  )
}
