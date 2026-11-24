package tech.goksi.vdv.action;

import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.action.dto.ActionDetail;
import tech.goksi.vdv.action.dto.ActionRequest;
import tech.goksi.vdv.action.dto.ActionSummary;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;

/** Action create / read / update / delete (§C4.2, D14, D15); every mutation goes through {@link ActionGuard}. */
@Service
public class ActionService {

  private static final Sort ACTIVE_ORDER = Sort.by("date", "id");
  private static final Sort FINISHED_ORDER = Sort.by(Sort.Order.desc("date"), Sort.Order.asc("id"));

  private final ActionRepository actions;
  private final ActionGuard guard;
  private final ActionViewMapper mapper;

  public ActionService(ActionRepository actions, ActionGuard guard, ActionViewMapper mapper) {
    this.actions = actions;
    this.guard = guard;
    this.mapper = mapper;
  }

  @Transactional
  public ActionDetail create(ActionRequest request) {
    Action action =
        actions.saveAndFlush(new Action(request.name(), request.date(), request.location(), request.shiftCount()));
    return mapper.toDetail(action);
  }

  @Transactional
  public ActionDetail update(long id, ActionRequest request) {
    Action action = guard.lockActive(id);
    action.edit(request.name(), request.date(), request.location(), request.shiftCount());
    return mapper.toDetail(actions.saveAndFlush(action));
  }

  @Transactional
  public void delete(long id) {
    actions.delete(guard.lockActive(id));
  }

  @Transactional(readOnly = true)
  public ActionDetail get(long id) {
    return mapper.toDetail(actions.findById(id).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND)));
  }

  /** ACTIVE by date ascending, FINISHED by date descending; ties by id. */
  @Transactional(readOnly = true)
  public List<ActionSummary> list(ActionStatus status) {
    Sort order = status == ActionStatus.ACTIVE ? ACTIVE_ORDER : FINISHED_ORDER;
    // signupCount is 0 until sign-ups exist; BE-11 computes it.
    return actions.findByStatus(status, order).stream().map(a -> ActionSummary.of(a, 0)).toList();
  }
}
