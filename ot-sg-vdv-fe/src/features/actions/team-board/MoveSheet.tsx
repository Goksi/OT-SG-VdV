import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { strings } from '@/i18n/strings'

export type MoveTarget = { teamId: number | null; label: string }
export type AccreditationAction = { text: string; label: string; disabled: boolean; onClick: () => void }

/** Bottom sheet for tap-to-move: one button per possible destination. */
export function MoveSheet({
  open,
  onOpenChange,
  title,
  targets,
  onChoose,
  accreditationAction,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  targets: MoveTarget[]
  onChoose: (teamId: number | null) => void
  accreditationAction?: AccreditationAction
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          {!accreditationAction && <DrawerDescription>{strings.actions.board.moveDescription}</DrawerDescription>}
        </DrawerHeader>
        {accreditationAction && (
          <>
            <div className="flex flex-col gap-4 px-4">
              <p className="text-center text-sm text-muted-foreground">{accreditationAction.text}</p>
              <Button
                variant="outline"
                className="min-h-11"
                disabled={accreditationAction.disabled}
                onClick={accreditationAction.onClick}
              >
                {accreditationAction.label}
              </Button>
              <Separator />
            </div>
            <DrawerHeader>
              <DrawerDescription>{strings.actions.board.moveDescription}</DrawerDescription>
            </DrawerHeader>
          </>
        )}
        <div className="flex flex-col gap-2 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {targets.map((t) => (
            <Button
              key={t.teamId ?? 'unassigned'}
              variant="outline"
              className="min-h-11"
              onClick={() => onChoose(t.teamId)}
            >
              {t.label}
            </Button>
          ))}
        </div>
      </DrawerContent>
    </Drawer>
  )
}
