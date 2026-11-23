package tech.goksi.vdv.auth;

/** The verified claims of a Google ID token that the app uses. {@code name} may be null. */
public record GoogleIdentity(String subject, String email, String name) {}
