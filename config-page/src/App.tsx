import { lazy, Suspense, useEffect, useState } from 'react'
import { SettingsPage } from '@/pages-settings'

// The style sheet is a development aid. Production builds drop it, and so does its ?theme= override.
const Kit = import.meta.env.DEV ? lazy(() => import('@/kit-route')) : null

type Theme = 'light' | 'dark'

const dark = window.matchMedia('(prefers-color-scheme: dark)')

function initialTheme(): Theme {
  const forced = import.meta.env.DEV ? new URLSearchParams(location.search).get('theme') : null
  if (forced === 'light' || forced === 'dark') return forced
  return dark.matches ? 'dark' : 'light'
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(initialTheme)
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    const follow = () => setTheme(dark.matches ? 'dark' : 'light')
    dark.addEventListener('change', follow)
    return () => dark.removeEventListener('change', follow)
  }, [])

  if (Kit && /^#\/?kit/.test(location.hash)) {
    return (
      <Suspense>
        <Kit theme={theme} onTheme={setTheme} />
      </Suspense>
    )
  }
  return <SettingsPage theme={theme} />
}
