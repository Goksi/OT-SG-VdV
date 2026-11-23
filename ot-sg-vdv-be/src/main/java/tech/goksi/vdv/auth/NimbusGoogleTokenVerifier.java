package tech.goksi.vdv.auth;

import java.util.Set;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.config.AppProperties;

/**
 * Checks Google ID tokens against Google's JWKS (§C3). Deliberately not a {@code JwtDecoder} bean: the only decoder
 * bean is the one for the app's own session token.
 */
@Component
public class NimbusGoogleTokenVerifier implements GoogleTokenVerifier {

  static final String JWKS_URI = "https://www.googleapis.com/oauth2/v3/certs";
  static final Set<String> ISSUERS = Set.of("accounts.google.com", "https://accounts.google.com");

  private final String clientId;
  private final NimbusJwtDecoder decoder;

  public NimbusGoogleTokenVerifier(AppProperties properties) {
    this.clientId = properties.google() == null ? null : properties.google().clientId();
    this.decoder = NimbusJwtDecoder.withJwkSetUri(JWKS_URI).build();
    decoder.setJwtValidator(
        new DelegatingOAuth2TokenValidator<>(
            new JwtTimestampValidator(),
            claim(jwt -> ISSUERS.contains(jwt.getClaimAsString("iss")), "bad issuer"),
            claim(jwt -> jwt.getAudience() != null && jwt.getAudience().contains(clientId), "bad audience"),
            claim(jwt -> Boolean.TRUE.equals(jwt.getClaimAsBoolean("email_verified")), "email not verified")));
  }

  @Override
  public GoogleIdentity verify(String credential) {
    if (clientId == null || clientId.isBlank() || credential == null || credential.isBlank()) {
      throw new ApiException(ErrorCode.GOOGLE_TOKEN_INVALID);
    }
    try {
      Jwt jwt = decoder.decode(credential);
      String email = jwt.getClaimAsString("email");
      if (jwt.getSubject() == null || email == null || email.isBlank()) {
        throw new ApiException(ErrorCode.GOOGLE_TOKEN_INVALID);
      }
      return new GoogleIdentity(jwt.getSubject(), email, jwt.getClaimAsString("name"));
    } catch (JwtException e) {
      throw new ApiException(ErrorCode.GOOGLE_TOKEN_INVALID);
    }
  }

  private static OAuth2TokenValidator<Jwt> claim(java.util.function.Predicate<Jwt> test, String description) {
    OAuth2Error error = new OAuth2Error("invalid_token", description, null);
    return jwt -> test.test(jwt) ? OAuth2TokenValidatorResult.success() : OAuth2TokenValidatorResult.failure(error);
  }
}
