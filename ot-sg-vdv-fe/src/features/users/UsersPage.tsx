import { Page } from '@/app/AppShell'
import { strings } from '@/i18n/strings'

/** Filled in by FE-4. */
export function UsersPage() {
  return (
    <Page title={strings.nav.users}>
      <p className="text-muted-foreground">{strings.app.underConstruction}</p>
    </Page>
  )
}
