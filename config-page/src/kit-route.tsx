import { Toaster } from '@/components/ui/sonner'
import { KitPage } from '@/pages-kit'

export default function KitRoute(props: { theme: 'light' | 'dark'; onTheme: (t: 'light' | 'dark') => void }) {
  return (
    <>
      <KitPage {...props} />
      <Toaster theme={props.theme} />
    </>
  )
}
