# Design tokens

All tokens live in `src/theme.css`. Components use them only through Tailwind names (`bg-card`, `text-muted`, `rounded-card`, ...).

Source key:
- **Clay SCSS**: `src/styles/clay/_vars.scss` in the `@rebble/clay` npm package (MIT). Hex value read, nothing else copied.
- **Screenshot**: measured from a Clay page in the Core Devices app. Not supplied yet.
- **GUESS**: not measured. Chosen by eye.

Default theme is dark, because Clay's `body` background is dark gray (`$color-gray-2`). Light is the same variables under `[data-theme='light']`. Switch with `?theme=light` (kit page also has a toggle).

## Color

| Token | Dark | Light | Source |
| --- | --- | --- | --- |
| `--background` | `#232323` | `#ececec` | dark: GUESS (between Clay gray-0 `#111` and gray-2 `#333`). light: Clay gray-10 |
| `--card` | `#333333` | `#ffffff` | dark: Clay gray-2 (Clay body bg). light: white |
| `--card-raised` | `#414141` | `#f2f2f2` | dark: Clay gray-3. light: Clay gray-11 |
| `--border` | `#484848` | `#d6d6d6` | dark: Clay gray-4 (divider). light: GUESS |
| `--foreground` | `#ffffff` | `#111111` | dark: Clay white. light: Clay gray-0 |
| `--muted-foreground` | `#a4a4a4` | `#666666` | dark: Clay gray-9. light: Clay gray-6 |
| `--accent` | `#ff4700` | same | Clay orange |
| `--accent-pressed` | `#cc3900` | same | GUESS (accent darkened about 20%) |
| `--accent-foreground` | `#ffffff` | same | Clay white |
| `--accent-soft` | accent at 16% | accent at 12% | GUESS |
| `--disabled-foreground` | `#767676` | `#a4a4a4` | Clay gray-7 / gray-9 |
| `--danger` | `#ff4d4d` | `#d60000` | GUESS (Clay red is `#ff0000`) |

Contrast note: white on `#ff4700` is about 3.6:1. Acceptable for 16px semibold button text (large-text threshold is 3:1 at 14px bold and up), not for small body text. Orange is never used for body text on the dark card except the slider readout pill (bold, 14px).

Swatch hex values in `src/lib/settings.ts` are Pebble palette colors for the watch, not UI theme. They are data.

## Shape, space, motion

| Token | Value | Source |
| --- | --- | --- |
| `--radius-card` | `1.25rem` | GUESS (modern grouped-list look; Clay uses `0.25rem`) |
| `--radius-control` | `0.75rem` | GUESS |
| `--radius-pill` | `999px` | n/a |
| `--space-1..6` | `0.25, 0.5, 0.75, 1, 1.5, 2rem` | GUESS |
| `--touch` | `3rem` | GUESS (48px minimum target) |
| `--column` | `30rem` | GUESS |
| `--duration` | `140ms` (0 with reduced motion) | GUESS |
| `--shadow-card`, `--shadow-bar` | see file | GUESS |
| `--font-sans` | system stack | decision: no webfont |

Clay's font is PF DIN; it is not used here.
