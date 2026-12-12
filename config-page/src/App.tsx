import { lazy, Suspense, useEffect, useState } from 'react'
import { SettingsPage } from '@/pages-settings'
import { launch, returned } from '@/lib/boot'

// The style sheet is a development aid. Production builds drop it.
const Kit = import.meta.env.DEV ? lazy(() => import('@/kit-route')) : null

type Theme = 'light' | 'dark'

export default function App() {
  const [theme, setTheme] = useState<Theme>(() =>
    new URLSearchParams(location.search).get('theme') === 'light' ? 'light' : 'dark',
  )
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  if (Kit && /^#\/?kit/.test(location.hash)) {
    return (
      <Suspense>
        <Kit theme={theme} onTheme={setTheme} />
      </Suspense>
    )
  }
  return <SettingsPage initial={returned.draft ?? launch.settings} />
}
