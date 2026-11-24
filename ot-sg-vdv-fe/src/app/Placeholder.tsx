import { strings } from '@/i18n/strings'
import { Page } from './AppShell'

/** Stand-in for pages that later phases build. */
export function Placeholder({ title }: { title: string }) {
  return (
    <Page title={title}>
      <p className="text-muted-foreground">{strings.app.underConstruction}</p>
    </Page>
  )
}
