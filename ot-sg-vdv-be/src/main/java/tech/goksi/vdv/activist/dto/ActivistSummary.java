package tech.goksi.vdv.activist.dto;

import tech.goksi.vdv.activist.Activist;
import tech.goksi.vdv.activist.ActivistType;
import tech.goksi.vdv.activist.Gender;

/** One row of the activist list (§C4.1). */
public record ActivistSummary(
    long id,
    String firstName,
    String lastName,
    String phone,
    ActivistType type,
    Gender gender,
    String facultyOrProfession,
    boolean trainingCompleted,
    boolean accreditationMade,
    boolean accreditationGiven,
    boolean whatsappJoined,
    int actionCount) {

  public static ActivistSummary of(Activist a) {
    return new ActivistSummary(
        a.getId(),
        a.getFirstName(),
        a.getLastName(),
        a.getPhone(),
        a.getType(),
        a.getGender(),
        a.getFacultyOrProfession(),
        a.isTrainingCompleted(),
        a.isAccreditationMade(),
        a.isAccreditationGiven(),
        a.isWhatsappJoined(),
        a.getActionCount());
  }
}
