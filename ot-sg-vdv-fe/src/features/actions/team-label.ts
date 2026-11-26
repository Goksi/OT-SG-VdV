import { strings } from '@/i18n/strings'

/** Team display name (contract D22): "Тим 2" for a one-shift action, "Смена 1 · Тим 2" for a two-shift one. */
export function teamLabel(shiftCount: number, shiftNumber: number, teamNumber: number): string {
  const a = strings.actions
  return shiftCount > 1 ? a.shiftTeam(shiftNumber, teamNumber) : a.team(teamNumber)
}
