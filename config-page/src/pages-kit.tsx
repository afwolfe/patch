import { Button } from '@/components/ui/button'
import { Card, CardLabel } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { SwatchPicker } from '@/components/ui/swatch-picker'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Page, Stack } from '@/components/Page'

const ACCENT_SWATCHES = [
  { value: 'orange', label: 'Orange', hex: '#ff5500' },
  { value: 'red', label: 'Red', hex: '#ff0000' },
  { value: 'green', label: 'Green', hex: '#00aa55' },
  { value: 'cyan', label: 'Cyan', hex: '#00aaff' },
  { value: 'blue', label: 'Blue', hex: '#5555ff' },
  { value: 'magenta', label: 'Magenta', hex: '#ff00aa' },
]
import { toast } from 'sonner'

const FOCUS = 'outline-2 outline-offset-2 outline-accent'
const PRESSED = { primary: 'scale-[0.97] bg-accent-pressed', secondary: 'scale-[0.97] bg-border', outline: 'scale-[0.97] bg-raised', ghost: 'scale-[0.97] bg-raised' } as const

function State({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="w-20 shrink-0 text-xs text-muted uppercase tracking-wider">{name}</span>
      <div className="flex min-w-0 flex-1 justify-end">{children}</div>
    </div>
  )
}

export function KitPage({ theme, onTheme }: { theme: 'light' | 'dark'; onTheme: (t: 'light' | 'dark') => void }) {
  return (
    <Page>
      <header className="pt-4 pb-2">
        <h1 className="text-2xl font-bold">Style sheet</h1>
        <p className="mt-1 text-sm text-muted">Every control in default, pressed, disabled and focus states.</p>
        <ToggleGroup type="single" value={theme} onValueChange={(v) => v && onTheme(v as 'light' | 'dark')} className="mt-3" aria-label="Theme">
          <ToggleGroupItem value="dark">Dark</ToggleGroupItem>
          <ToggleGroupItem value="light">Light</ToggleGroupItem>
        </ToggleGroup>
      </header>

      <CardLabel>Buttons</CardLabel>
      <Card>
        <Stack>
          {(['primary', 'secondary', 'outline', 'ghost'] as const).map((v) => (
            <div key={v} className="flex flex-col gap-2">
              <State name={`${v} default`}><Button variant={v} onClick={() => toast('Pressed ' + v)}>Button</Button></State>
              <State name="pressed"><Button variant={v} className={PRESSED[v]}>Button</Button></State>
              <State name="disabled"><Button variant={v} disabled>Button</Button></State>
              <State name="focus"><Button variant={v} className={FOCUS}>Button</Button></State>
              <Separator className="mt-2" />
            </div>
          ))}
        </Stack>
      </Card>

      <CardLabel>Switch</CardLabel>
      <Card>
        <Stack>
          <State name="off"><Switch aria-label="off" /></State>
          <State name="on"><Switch aria-label="on" defaultChecked /></State>
          <State name="disabled"><Switch aria-label="disabled" disabled defaultChecked /></State>
          <State name="focus"><Switch aria-label="focus" className={FOCUS} defaultChecked /></State>
        </Stack>
      </Card>

      <CardLabel>Segmented toggle</CardLabel>
      <Card>
        <Stack>
          <State name="default"><ToggleGroup type="single" defaultValue="a" aria-label="default"><ToggleGroupItem value="a">12h</ToggleGroupItem><ToggleGroupItem value="b">24h</ToggleGroupItem></ToggleGroup></State>
          <State name="pressed"><ToggleGroup type="single" defaultValue="a" aria-label="pressed"><ToggleGroupItem value="a">12h</ToggleGroupItem><ToggleGroupItem value="b" className="scale-[0.97] bg-card">24h</ToggleGroupItem></ToggleGroup></State>
          <State name="disabled"><ToggleGroup type="single" defaultValue="a" disabled aria-label="disabled"><ToggleGroupItem value="a">12h</ToggleGroupItem><ToggleGroupItem value="b">24h</ToggleGroupItem></ToggleGroup></State>
          <State name="focus"><ToggleGroup type="single" defaultValue="a" aria-label="focus"><ToggleGroupItem value="a">12h</ToggleGroupItem><ToggleGroupItem value="b" className={FOCUS}>24h</ToggleGroupItem></ToggleGroup></State>
        </Stack>
      </Card>

      <CardLabel>Slider</CardLabel>
      <Card>
        <Stack>
          <State name="default"><Slider defaultValue={[40]} aria-label="default" /></State>
          <State name="disabled"><Slider defaultValue={[40]} disabled aria-label="disabled" /></State>
          <State name="focus"><Slider defaultValue={[40]} aria-label="focus" className="[&_[role=slider]]:ring-4 [&_[role=slider]]:ring-accent/40" /></State>
        </Stack>
      </Card>

      <CardLabel>Select</CardLabel>
      <Card>
        <Stack>
          {(['default', 'disabled', 'focus'] as const).map((s) => (
            <State key={s} name={s}>
              <Select defaultValue="b" disabled={s === 'disabled'}>
                <SelectTrigger className={s === 'focus' ? FOCUS : ''} aria-label={s}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="a">Battery saver</SelectItem>
                  <SelectItem value="b">Normal</SelectItem>
                  <SelectItem value="c">Frequent</SelectItem>
                </SelectContent>
              </Select>
            </State>
          ))}
        </Stack>
      </Card>

      <CardLabel>Text input</CardLabel>
      <Card>
        <Stack>
          <State name="default"><Input placeholder="Placeholder" aria-label="default" /></State>
          <State name="focus"><Input defaultValue="Focused" aria-label="focus" className="border-accent ring-2 ring-accent/40" /></State>
          <State name="disabled"><Input defaultValue="Disabled" disabled aria-label="disabled" /></State>
        </Stack>
      </Card>

      <CardLabel>Color swatches</CardLabel>
      <Card>
        <Stack>
          <State name="default"><SwatchPicker swatches={ACCENT_SWATCHES} value="orange" onValueChange={() => {}} aria-label="default" /></State>
          <State name="disabled"><SwatchPicker swatches={ACCENT_SWATCHES.slice(0, 3)} value="red" onValueChange={() => {}} disabled aria-label="disabled" /></State>
        </Stack>
      </Card>

      <CardLabel>Label</CardLabel>
      <Card><Stack><Label>Label text</Label></Stack></Card>
    </Page>
  )
}
