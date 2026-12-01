package tech.goksi.vdv.activist.order.dto;

import tech.goksi.vdv.activist.Activist;
import tech.goksi.vdv.activist.ActivistType;

public record DraftEntry(
    long activistId, String firstName, String lastName, String facultyOrProfession, ActivistType type) {

  public static DraftEntry of(Activist a) {
    return new DraftEntry(a.getId(), a.getFirstName(), a.getLastName(), a.getFacultyOrProfession(), a.getType());
  }
}
