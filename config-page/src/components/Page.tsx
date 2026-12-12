import type { ReactNode } from 'react'

export function Page({ children, bar }: { children: ReactNode; bar?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--column) flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex-1 pb-8">{children}</div>
      {bar}
    </div>
  )
}

export function Row({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-touch items-center justify-between gap-4 px-5 py-3">
      <div className="min-w-0">
        <div className="text-base font-medium leading-snug">{label}</div>
        {hint && <div className="mt-0.5 text-sm text-muted">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

export function Stack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3 px-5 py-4">{children}</div>
}
