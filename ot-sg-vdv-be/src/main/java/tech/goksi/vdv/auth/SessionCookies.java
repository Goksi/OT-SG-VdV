package tech.goksi.vdv.auth;

import java.time.Duration;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import tech.goksi.vdv.config.AppProperties;

/** The {@code vdv_session} cookie: HttpOnly, SameSite=Lax, Path=/, Secure unless disabled for local http. */
@Component
public class SessionCookies {

  public static final String NAME = "vdv_session";

  private final boolean secure;
  private final Duration maxAge;

  public SessionCookies(AppProperties properties, SessionTokenService tokens) {
    this.secure = properties.session() == null || properties.session().cookieSecure();
    this.maxAge = tokens.ttl();
  }

  public ResponseCookie create(String token) {
    return base(token).maxAge(maxAge).build();
  }

  public ResponseCookie clear() {
    return base("").maxAge(Duration.ZERO).build();
  }

  private ResponseCookie.ResponseCookieBuilder base(String value) {
    return ResponseCookie.from(NAME, value).httpOnly(true).secure(secure).sameSite("Lax").path("/");
  }
}
