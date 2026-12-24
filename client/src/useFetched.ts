import { useEffect, useState } from 'react'

/* Data of an api request. Null while it's loading, or if it failed */
export function useFetched<T>(url: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<'failed' | 'notFound' | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError(null)
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 404) return setError('notFound')
        if (!response.ok) throw new Error(`Status ${response.status}`)
        setData((await response.json()) as T)
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        console.error(error)
        setError('failed')
      })
    return () => controller.abort()
  }, [url])

  return { data, error }
}
