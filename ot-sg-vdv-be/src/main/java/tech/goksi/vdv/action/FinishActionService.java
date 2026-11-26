package tech.goksi.vdv.action;

import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.action.dto.ActionDetail;

/**
 * Ends an action (B3.6). The action's row lock plus the FINISHED check make it idempotent: a second or concurrent
 * call waits for the lock and then gets {@code ACTION_FINISHED}.
 */
@Service
public class FinishActionService {

  private final ActionGuard guard;
  private final ParticipationRepository participations;
  private final ActionRepository actions;
  private final ActionViewMapper mapper;

  public FinishActionService(
      ActionGuard guard, ParticipationRepository participations, ActionRepository actions, ActionViewMapper mapper) {
    this.guard = guard;
    this.participations = participations;
    this.actions = actions;
    this.mapper = mapper;
  }

  @Transactional
  public ActionDetail finish(long actionId) {
    Action action = guard.lockActive(actionId);
    participations.insertForAction(actionId);
    participations.incrementActionCounts(actionId);
    action.markFinished(Instant.now());
    return mapper.toDetail(actions.saveAndFlush(action));
  }
}
