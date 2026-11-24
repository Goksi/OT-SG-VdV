package tech.goksi.vdv.activist.dto;

import java.time.LocalDate;
import java.util.List;

/** One finished action an activist took part in, with the team per shift (§C4.1). */
public record ParticipationView(
    long actionId, String actionName, LocalDate actionDate, int shiftCount, List<ShiftTeam> shifts) {

  public record ShiftTeam(int shiftNumber, int teamNumber) {}
}
