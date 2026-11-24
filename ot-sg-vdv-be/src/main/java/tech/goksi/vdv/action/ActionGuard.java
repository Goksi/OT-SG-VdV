package tech.goksi.vdv.action;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.team.Team;
import tech.goksi.vdv.team.TeamRepository;

/**
 * Takes the action's row lock and rejects finished actions. Every mutating method on an action, shift, sign-up or team
 * goes through here first, so a mutation and a finish on the same action serialize (B3.6).
 */
@Component
public class ActionGuard {

  private final ActionRepository actions;
  private final ShiftRepository shifts;
  private final TeamRepository teams;

  public ActionGuard(ActionRepository actions, ShiftRepository shifts, TeamRepository teams) {
    this.actions = actions;
    this.shifts = shifts;
    this.teams = teams;
  }

  /** Locks the ACTIVE action; {@code NOT_FOUND} if missing, {@code ACTION_FINISHED} if finished. */
  @Transactional(propagation = Propagation.MANDATORY)
  public Action lockActive(long actionId) {
    Action action = actions.findByIdForUpdate(actionId).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
    if (action.isFinished()) {
      throw new ApiException(ErrorCode.ACTION_FINISHED);
    }
    return action;
  }

  /**
   * Resolves the shift's action with a scalar query, locks it the same way, and only then loads the shift, so the
   * returned entity reflects the state under the lock. {@code NOT_FOUND} if the shift is gone (also after the lock,
   * because a concurrent 2-to-1 update may have deleted it in between).
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public Shift lockActiveByShift(long shiftId) {
    long actionId = shifts.findActionIdById(shiftId).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
    lockActive(actionId);
    return shifts.findById(shiftId).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
  }

  /** Like {@link #lockActiveByShift} for a team (and, through it, its shift); returns the team. */
  @Transactional(propagation = Propagation.MANDATORY)
  public Team lockActiveByTeam(long teamId) {
    long actionId = teams.findActionIdById(teamId).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
    lockActive(actionId);
    return teams.findById(teamId).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
  }
}
