import { useEffect, useState } from 'react'

export type Resource<T> =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'success'; data: T }

export function useResource<T>(loader: () => Promise<T>, refreshKey = 0): Resource<T> {
  const [resource, setResource] = useState<Resource<T>>({ status: 'loading' })

  useEffect(() => {
    let active = true
    setResource({ status: 'loading' })
    loader().then(
      (data) => { if (active) setResource({ status: 'success', data }) },
      (error: unknown) => {
        if (active) setResource({ status: 'error', error: error instanceof Error ? error.message : 'Something went wrong. Please try again.' })
      },
    )
    return () => { active = false }
  }, [loader, refreshKey])

  return resource
}
