package tech.goksi.vdv.common.error;

/** Per-field validation codes sent in {@code fieldErrors} (contract §C2). */
public enum FieldErrorCode {
  REQUIRED,
  TOO_LONG,
  EMAIL_INVALID,
  PHONE_INVALID,
  OUT_OF_RANGE;

  /** Maps a Bean Validation constraint name (e.g. {@code NotBlank}) to its field code. */
  public static FieldErrorCode fromConstraint(String constraint) {
    if (constraint == null) {
      return OUT_OF_RANGE;
    }
    return switch (constraint) {
      case "NotBlank", "NotNull", "NotEmpty" -> REQUIRED;
      case "Size" -> TOO_LONG;
      case "Email" -> EMAIL_INVALID;
      default -> OUT_OF_RANGE;
    };
  }
}
