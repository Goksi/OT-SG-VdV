package tech.goksi.vdv.activist;

/** Validated, cleaned field values for creating or updating an {@link Activist}; {@code phone} is E.164. */
public record ActivistData(
    String firstName,
    String lastName,
    String email,
    String phone,
    boolean trainingCompleted,
    Accreditation accreditation,
    boolean whatsappJoined,
    ActivistType type,
    String facultyOrProfession,
    Gender gender) {}
