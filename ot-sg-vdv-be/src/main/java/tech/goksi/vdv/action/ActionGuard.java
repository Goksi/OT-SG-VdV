package tech.goksi.vdv.action;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;

/**
 * Takes the action's row lock and rejects finished actions. Every mutating method on an action, shift, sign-up or team
 * goes through here first, so a mutation and a finish on the same action serialize (B3.6).
 */
@Component
public class ActionGuard {

  private final ActionRepository actions;
  private final ShiftRepository shifts;

  public ActionGuard(ActionRepository actions, ShiftRepository shifts) {
    this.actions = actions;
    this.shifts = shifts;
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

  /** Resolves the shift's action and locks it the same way; returns the shift. */
  @Transactional(propagation = Propagation.MANDATORY)
  public Shift lockActiveByShift(long shiftId) {
    Shift shift = shifts.findById(shiftId).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
    lockActive(shift.getAction().getId());
    return shift;
  }
}
