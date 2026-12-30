import { useEffect, useState } from 'react'

export function usePersistentState<T>(
  key: string,
  initialValue: T | (() => T),
  normalize?: (value: unknown) => T,
) {
  const [value, setValue] = useState<T>(() => {
    const fallback = () => typeof initialValue === 'function' ? (initialValue as () => T)() : initialValue
    try {
      const stored = window.localStorage.getItem(key)
      if (!stored) return fallback()
      const parsed = JSON.parse(stored) as unknown
      return normalize ? normalize(parsed) : parsed as T
    } catch {
      return fallback()
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // The app remains usable when browser storage is unavailable.
    }
  }, [key, value])

  return [value, setValue] as const
}
