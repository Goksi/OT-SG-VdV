package tech.goksi.vdv.activist.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import tech.goksi.vdv.activist.Accreditation;
import tech.goksi.vdv.activist.ActivistType;
import tech.goksi.vdv.activist.Gender;

/**
 * Create/update body (§C4.1). Strings are trimmed and blank optional strings become {@code null} before validation.
 * The phone is checked and normalized by the service ({@code PHONE_INVALID}); {@code actionCount} is never accepted.
 */
public record ActivistRequest(
    @NotBlank @Size(max = 100) String firstName,
    @NotBlank @Size(max = 100) String lastName,
    @Email @Size(max = 320) String email,
    @NotBlank String phone,
    boolean trainingCompleted,
    @NotNull Accreditation accreditation,
    boolean whatsappJoined,
    @NotNull ActivistType type,
    @Size(max = 200) String facultyOrProfession,
    @NotNull Gender gender) {

  public ActivistRequest {
    firstName = trim(firstName);
    lastName = trim(lastName);
    email = blankToNull(email);
    phone = trim(phone);
    facultyOrProfession = blankToNull(facultyOrProfession);
  }

  private static String trim(String value) {
    return value == null ? null : value.strip();
  }

  private static String blankToNull(String value) {
    String trimmed = trim(value);
    return trimmed == null || trimmed.isEmpty() ? null : trimmed;
  }
}
