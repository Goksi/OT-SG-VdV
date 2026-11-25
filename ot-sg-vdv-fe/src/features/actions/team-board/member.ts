import { strings } from '@/i18n/strings'
import type { ActivistRef } from '@/types/api'

export function memberName(a: ActivistRef): string {
  return `${a.firstName} ${a.lastName}` + (a.deleted ? strings.actions.detail.deletedSuffix : '')
}

export const memberDragId = (activistId: number) => `member-${activistId}`
