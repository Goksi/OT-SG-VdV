package tech.goksi.vdv.signup;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.action.ActionGuard;
import tech.goksi.vdv.action.ActionViewMapper;
import tech.goksi.vdv.action.Shift;
import tech.goksi.vdv.action.dto.ActionDetail;
import tech.goksi.vdv.activist.Activist;
import tech.goksi.vdv.activist.ActivistRepository;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;

/** Adds and removes per-shift sign-ups (§C4.2, D16); every mutation goes through {@link ActionGuard}. */
@Service
public class SignupService {

  private final ActionGuard guard;
  private final ShiftSignupRepository signups;
  private final ActivistRepository activists;
  private final ActionViewMapper mapper;

  public SignupService(
      ActionGuard guard, ShiftSignupRepository signups, ActivistRepository activists, ActionViewMapper mapper) {
    this.guard = guard;
    this.signups = signups;
    this.activists = activists;
    this.mapper = mapper;
  }

  /** Signs the activists up; already signed-up ones are ignored, any non-live id fails the whole request. */
  @Transactional
  public ActionDetail add(long shiftId, List<Long> activistIds) {
    Shift shift = guard.lockActiveByShift(shiftId);
    Set<Long> ids = new LinkedHashSet<>(activistIds);
    Map<Long, Activist> live =
        activists.findLiveByIdIn(ids).stream().collect(Collectors.toMap(Activist::getId, Function.identity()));
    if (!live.keySet().containsAll(ids)) {
      throw new ApiException(ErrorCode.ACTIVIST_NOT_FOUND);
    }
    Set<Long> already = signups.findSignedUpActivistIds(shiftId, ids);
    List<ShiftSignup> added =
        ids.stream().filter(id -> !already.contains(id)).map(id -> new ShiftSignup(shift, live.get(id))).toList();
    signups.saveAllAndFlush(added);
    return mapper.toDetail(shift.getAction());
  }

  /** Removes the sign-up and, through the FK cascade, the activist's team membership in this shift. */
  @Transactional
  public ActionDetail remove(long shiftId, long activistId) {
    Shift shift = guard.lockActiveByShift(shiftId);
    if (signups.deleteByShiftAndActivist(shiftId, activistId) == 0) {
      throw new ApiException(ErrorCode.NOT_FOUND);
    }
    return mapper.toDetail(shift.getAction());
  }
}
