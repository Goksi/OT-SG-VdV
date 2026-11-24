import type { ReactNode } from 'react'
import { XIcon } from 'lucide-react'
import logo from '@/assets/ssg-logo-red.png'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { strings } from '@/i18n/strings'
import { useBackendVersion } from './api'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AboutDialog({ open, onOpenChange }: Props) {
  const backend = useBackendVersion(open)

  let backendValue: ReactNode
  if (backend.isPending) {
    backendValue = <Skeleton aria-label={strings.about.loading} className="h-4 w-16" />
  } else if (backend.isError) {
    backendValue = <span className="text-muted-foreground">{strings.about.unavailable}</span>
  } else {
    backendValue = backend.data
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex flex-col items-center gap-5 text-center sm:max-w-xs"
      >
        <DialogClose asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={strings.common.close}
            className="absolute top-1 right-1 min-h-11 min-w-11"
          >
            <XIcon />
          </Button>
        </DialogClose>
        <DialogTitle className="sr-only">{strings.about.title}</DialogTitle>
        <DialogDescription className="sr-only">{strings.about.description}</DialogDescription>
        <img src={logo} alt={strings.app.logoAlt} className="size-20 object-contain" />
        <dl className="w-full divide-y rounded-lg border text-sm">
          <VersionRow label={strings.about.frontendVersion}>{import.meta.env.VITE_APP_VERSION}</VersionRow>
          <VersionRow label={strings.about.backendVersion}>{backendValue}</VersionRow>
        </dl>
        <p className="text-xs text-muted-foreground">{strings.about.footer}</p>
      </DialogContent>
    </Dialog>
  )
}

function VersionRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono font-medium">{children}</dd>
    </div>
  )
}
