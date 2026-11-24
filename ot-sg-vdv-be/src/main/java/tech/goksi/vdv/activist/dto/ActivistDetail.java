package tech.goksi.vdv.activist.dto;

import java.util.List;
import tech.goksi.vdv.activist.Activist;
import tech.goksi.vdv.activist.ActivistType;
import tech.goksi.vdv.activist.Gender;

/** {@link ActivistSummary} fields plus email and participation history (§C4.1), flat in JSON. */
public record ActivistDetail(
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
    int actionCount,
    String email,
    List<ParticipationView> participations) {

  public static ActivistDetail of(Activist a, List<ParticipationView> participations) {
    return new ActivistDetail(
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
        a.getActionCount(),
        a.getEmail(),
        List.copyOf(participations));
  }
}
