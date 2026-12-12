import { Popover } from 'radix-ui'
import { EMOJI_CODES, EMOJI_DEFAULT } from '@/lib/settings'

const glyph = (code: string) => String.fromCodePoint(parseInt(code, 16))

export function EmojiPicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="Choose emoji"
        className={`flex size-10 shrink-0 items-center justify-center rounded-control bg-raised text-xl ${value ? '' : 'opacity-60'}`}
      >
        {glyph(value || EMOJI_DEFAULT)}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          collisionPadding={8}
          className="z-50 max-h-[70dvh] w-[min(20rem,calc(100vw-1rem))] overflow-y-auto rounded-card bg-card p-2 shadow-card ring-1 ring-border"
        >
          <div className="grid grid-cols-8 gap-1">
            {['', ...EMOJI_CODES.filter((c) => c !== EMOJI_DEFAULT)].map((code) => (
              <Popover.Close
                key={code || 'default'}
                aria-label={code ? `U+${code}` : 'Default emoji'}
                onClick={() => onChange(code)}
                className={`flex size-9 items-center justify-center rounded-control text-xl active:bg-raised ${code === value ? 'bg-accent-soft ring-1 ring-accent' : ''} ${code ? '' : 'opacity-60'}`}
              >
                {glyph(code || EMOJI_DEFAULT)}
              </Popover.Close>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
