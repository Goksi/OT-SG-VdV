import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { strings } from '@/i18n/strings'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'

export function FormFooter({ serverError, pending }: { serverError: string | null; pending: boolean }) {
  return (
    <div className="mt-auto flex flex-col gap-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {serverError && (
        <div
          role="alert"
          className="rounded-md border border-destructive bg-white p-3 text-sm text-destructive"
        >
          {serverError}
        </div>
      )}
      <Button
        type="submit"
        className="min-h-11 w-full bg-primary text-primary-foreground"
        disabled={pending}
      >
        {strings.common.save}
      </Button>
    </div>
  )
}

export function FormSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[92dvh]">
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription className="sr-only">{description}</DrawerDescription>
        </DrawerHeader>
        {children}
      </DrawerContent>
    </Drawer>
  )
}
