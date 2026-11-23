package tech.goksi.vdv.auth;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.web.util.matcher.RequestMatcher;

/**
 * Reads the session JWT from the {@code vdv_session} cookie only (no Authorization header). On public endpoints it
 * returns nothing, so a stale or revoked cookie can never block signing in again.
 */
public class CookieBearerTokenResolver implements BearerTokenResolver {

  private final RequestMatcher publicEndpoints;

  public CookieBearerTokenResolver(RequestMatcher publicEndpoints) {
    this.publicEndpoints = publicEndpoints;
  }

  @Override
  public String resolve(HttpServletRequest request) {
    if (publicEndpoints.matches(request)) {
      return null;
    }
    return sessionCookie(request);
  }

  static String sessionCookie(HttpServletRequest request) {
    Cookie[] cookies = request.getCookies();
    if (cookies == null) {
      return null;
    }
    for (Cookie cookie : cookies) {
      if (SessionCookies.NAME.equals(cookie.getName()) && cookie.getValue() != null && !cookie.getValue().isBlank()) {
        return cookie.getValue();
      }
    }
    return null;
  }
}
