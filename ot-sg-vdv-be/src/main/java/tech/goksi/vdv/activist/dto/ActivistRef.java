package tech.goksi.vdv.activist.dto;

import tech.goksi.vdv.activist.Activist;
import tech.goksi.vdv.activist.ActivistType;
import tech.goksi.vdv.activist.Gender;

/** Compact activist reference used inside actions, shifts and teams; {@code deleted} marks soft-deleted ones. */
public record ActivistRef(
    long id, String firstName, String lastName, String phone, ActivistType type, Gender gender, boolean deleted) {

  public static ActivistRef of(Activist a) {
    return new ActivistRef(
        a.getId(), a.getFirstName(), a.getLastName(), a.getPhone(), a.getType(), a.getGender(), a.isDeleted());
  }
}
