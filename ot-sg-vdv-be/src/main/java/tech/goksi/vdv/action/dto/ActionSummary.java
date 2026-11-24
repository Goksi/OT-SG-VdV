package tech.goksi.vdv.action.dto;

import java.time.LocalDate;
import tech.goksi.vdv.action.Action;
import tech.goksi.vdv.action.ActionStatus;

public record ActionSummary(
    long id, String name, LocalDate date, String location, ActionStatus status, int shiftCount, int signupCount) {

  /** {@code signupCount} is the number of distinct activists signed up across the action's shifts. */
  public static ActionSummary of(Action a, int signupCount) {
    return new ActionSummary(
        a.getId(), a.getName(), a.getDate(), a.getLocation(), a.getStatus(), a.getShifts().size(), signupCount);
  }
}
