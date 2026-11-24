package tech.goksi.vdv.auth;

/** Verifies a Google Identity Services ID token (the {@code credential} the SPA receives). */
public interface GoogleTokenVerifier {

  /**
   * @throws tech.goksi.vdv.common.error.ApiException with {@code GOOGLE_TOKEN_INVALID} when the token is not a valid,
   *     unexpired Google ID token for this app with a verified email
   */
  GoogleIdentity verify(String credential);
}
