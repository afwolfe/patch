import { useState } from 'react'
import { LogIn, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardLabel } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Page, Row, Stack } from '@/components/Page'
import { signInConfigured, useAuth, type Auth } from '@/hooks-auth'
import { launch } from '@/lib/boot'
import { closeUrl } from '@/lib/handoff'
import { APP, type Settings } from '@/lib/settings'

function minutes(s: number) {
  const m = Math.max(1, Math.round(s / 60))
  return m >= 90 ? `${Math.round(m / 60)} hours` : `${m} minutes`
}

function accountText(a: Auth): { title: string; hint: string } {
  switch (a.status) {
    case 'pending':
      return { title: 'Signed in with YNAB', hint: 'Save to send the sign-in to your watch.' }
    case 'expired':
      return { title: 'Sign-in expired', hint: 'YNAB sign-ins last 2 hours. Sign in again to refresh your watch.' }
    case 'signedIn':
      return a.kind === 'pat'
        ? { title: 'Using a personal access token', hint: 'Your watch shows your last-used plan.' }
        : { title: 'Signed in with YNAB', hint: `Expires in about ${minutes(a.secondsLeft)}. Then sign in again.` }
    default:
      return { title: 'Not signed in', hint: 'Sign in so your watch can read your plan.' }
  }
}

function AccountCard({ auth, draft }: { auth: Auth; draft: Settings }) {
  const { title, hint } = accountText(auth)
  const expired = auth.status === 'expired'
  const signedIn = auth.status !== 'signedOut'
  const refresh = signedIn && !expired && auth.kind === 'oauth'
  return (
    <>
      <CardLabel>Account</CardLabel>
      <Card>
        <Row
          label={title}
          hint={hint}
        >
          {expired ? (
            <TriangleAlert className="size-5 text-danger" aria-hidden />
          ) : (
            <ShieldCheck className={signedIn ? 'size-5 text-accent' : 'size-5 text-muted'} aria-hidden />
          )}
        </Row>
        <Separator />
        <Stack>
          {auth.error && (
            <p role="alert" className="text-sm text-danger">
              {auth.error}
            </p>
          )}
          <Button
            variant={refresh ? 'outline' : 'primary'}
            disabled={!signInConfigured}
            onClick={() => auth.signIn(draft)}
          >
            <LogIn className="size-5" aria-hidden />
            {refresh ? 'Sign in again' : 'Sign in with YNAB'}
          </Button>
          {signedIn && (
            <Button variant="secondary" onClick={auth.signOut}>
              Sign out and clear token
            </Button>
          )}
          {!signInConfigured && (
            <p className="text-sm text-muted">Sign-in is not set up in this build. Use a personal access token below.</p>
          )}
          <p className="text-sm text-muted">
            Read-only: Glance for YNAB cannot change your plan. The token stays on your phone and never goes to your watch.
            Read the{' '}
            <a className="font-semibold text-foreground underline underline-offset-2" href={APP.privacy}>
              privacy policy
            </a>{' '}
            before you sign in.
          </p>
        </Stack>
      </Card>
      <p className="px-5 pt-3 text-sm text-muted">
        <strong className="font-semibold text-foreground">Default Plan.</strong> YNAB asks which plan to share when you
        sign in, and your watch shows that plan. To switch plans, sign in again. A personal access token shows your
        last-used plan instead.
      </p>
      <details className="mt-3 overflow-hidden rounded-card bg-card shadow-card">
        <summary className="flex min-h-touch cursor-pointer items-center px-5 py-3 text-base font-medium">
          Use a personal access token instead
        </summary>
        <Separator />
        <Stack>
          <Label htmlFor="pat">Personal access token</Label>
          <Input
            id="pat"
            type="password"
            value={auth.pat}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Leave empty to keep the current token"
            onChange={(e) => auth.setPat(e.target.value)}
          />
          <p className="text-sm text-muted">
            Create one in YNAB under Account Settings, Developer Settings. <strong>Never share it.</strong> It gives full
            read and write access to your plan, and it does not expire. Revoke it in YNAB if you lose your phone.
          </p>
        </Stack>
      </details>
    </>
  )
}

export function SettingsPage({ initial }: { initial: Settings }) {
  const auth = useAuth()
  const [s, setS] = useState<Settings>(initial)
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v }))
  const dirty = auth.changed || s.showCC !== launch.settings.showCC || s.stripEmoji !== launch.settings.stripEmoji
  const save = () => location.assign(closeUrl(launch.returnTo, auth.payload(s)))

  return (
    <Page
      bar={
        <div className="sticky bottom-0 -mx-4 mt-auto border-t border-border bg-background/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-bar backdrop-blur">
          <Button className="w-full" disabled={!dirty} onClick={save}>
            Save
          </Button>
        </div>
      }
    >
      <header className="pt-4 pb-2">
        <div className="flex items-baseline gap-2">
          <h1 className="truncate text-xl font-bold">{APP.name}</h1>
          <span className="rounded-pill bg-raised px-2 py-0.5 text-xs text-muted">v{APP.version}</span>
        </div>
        <p className="mt-0.5 text-sm text-muted">{APP.description}</p>
      </header>

      <AccountCard auth={auth} draft={s} />

      <CardLabel>Categories</CardLabel>
      <Card>
        <Row label={<Label htmlFor="cc">Show Credit Card Payments</Label>} hint="Off hides that category group.">
          <Switch id="cc" checked={s.showCC} onCheckedChange={(v) => set('showCC', v)} />
        </Row>
        <Separator />
        <Row
          label={<Label htmlFor="emoji">Hide emoji in names</Label>}
          hint="Off keeps emoji, which the watch font may not draw."
        >
          <Switch id="emoji" checked={s.stripEmoji} onCheckedChange={(v) => set('stripEmoji', v)} />
        </Row>
      </Card>

      <footer className="px-2 pt-8 text-center text-sm text-muted">
        <p>
          <a className="text-foreground underline underline-offset-2" href={APP.privacy}>
            Privacy policy
          </a>{' '}
          ·{' '}
          <a className="text-foreground underline underline-offset-2" href={APP.repo}>
            Source
          </a>
        </p>
        <p className="mt-3">
          We are not affiliated, associated, or in any way officially connected with{' '}
          <a className="text-foreground underline underline-offset-2" href="https://www.ynab.com">
            YNAB
          </a>{' '}
          or any of its subsidiaries or affiliates. YNAB and You Need A Budget are registered trademarks of YNAB.
        </p>
      </footer>
    </Page>
  )
}
