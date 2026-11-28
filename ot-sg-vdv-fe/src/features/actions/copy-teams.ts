import { strings } from '@/i18n/strings'
import type { ActionDetail } from '@/types/api'

export const TEAM_SEPARATOR = '-'.repeat(25)

/** Plain-text team list for the clipboard. Empty teams are skipped (numbers kept); '' when nothing to copy. */
export function formatTeamsForCopy(action: ActionDetail): string {
  const showShiftHeading = action.shifts.length > 1
  const blocks = [...action.shifts]
    .sort((a, b) => a.number - b.number)
    .map((shift) => {
      const teams = [...shift.teams].sort((a, b) => a.number - b.number).filter((t) => t.members.length > 0)
      if (teams.length === 0) return null
      const lines = showShiftHeading ? [`===== ${strings.actions.detail.shiftLabel(shift.number)} =====`] : []
      lines.push(TEAM_SEPARATOR)
      for (const team of teams) {
        lines.push(`${strings.actions.team(team.number)}:`)
        for (const m of team.members) lines.push(`${m.firstName} ${m.lastName}`)
        lines.push(TEAM_SEPARATOR)
      }
      return lines.join('\n')
    })
    .filter((b): b is string => b !== null)
  return blocks.join('\n\n')
}
