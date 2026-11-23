package tech.goksi.vdv.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultMatcher;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tech.goksi.vdv.user.AppUser;

@IntegrationTest
class AuthFlowIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @MockitoBean GoogleTokenVerifier verifier;

  private static String body(String credential) {
    return "{\"credential\":\"" + credential + "\"}";
  }

  @Test
  void googleLoginSetsHttpOnlyCookieAndReturnsMe() throws Exception {
    String id = UUID.randomUUID().toString();
    when(verifier.verify("good")).thenReturn(new GoogleIdentity("sub-" + id, id + "@example.com", "New Person"));

    mvc.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON).content(body("good")))
        .andExpect(status().isOk())
        .andExpect(
            header()
                .stringValues(
                    HttpHeaders.SET_COOKIE,
                    hasItem(
                        allOf(
                            containsString("vdv_session="),
                            containsString("HttpOnly"),
                            containsString("SameSite=Lax"),
                            containsString("Max-Age=604800"),
                            containsString("Path=/"),
                            containsString("Secure")))))
        .andExpect(jsonPath("$.status").value("PENDING"))
        .andExpect(jsonPath("$.role").value("COORDINATOR"))
        .andExpect(jsonPath("$.email").value(id + "@example.com"))
        .andExpect(jsonPath("$.displayName").value("New Person"));
  }

  @Test
  void invalidGoogleTokenIs401() throws Exception {
    when(verifier.verify(anyString())).thenThrow(new ApiException(ErrorCode.GOOGLE_TOKEN_INVALID));

    mvc.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON).content(body("bad")))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("GOOGLE_TOKEN_INVALID"))
        .andExpect(noSessionCookie());
  }

  @Test
  void blankCredentialIs400() throws Exception {
    mvc.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void suspendedUserLoginIs403NoCookie() throws Exception {
    AppUser suspended = sessions.suspended();
    when(verifier.verify("s"))
        .thenReturn(new GoogleIdentity(suspended.getGoogleSubject(), suspended.getEmail(), "S"));

    mvc.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON).content(body("s")))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCOUNT_SUSPENDED"))
        .andExpect(noSessionCookie());
  }

  private static ResultMatcher noSessionCookie() {
    return result ->
        assertThat(result.getResponse().getHeaders(HttpHeaders.SET_COOKIE))
            .noneMatch(h -> h.startsWith(SessionCookies.NAME + "="));
  }

  /** A stale or revoked cookie must never block signing in again. */
  @Test
  void loginWorksWithAStaleCookie() throws Exception {
    AppUser user = sessions.activeCoordinator();
    when(verifier.verify("good")).thenReturn(new GoogleIdentity(user.getGoogleSubject(), user.getEmail(), "C"));

    mvc.perform(
            post("/api/auth/google")
                .cookie(new Cookie(SessionCookies.NAME, "garbage"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("good")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ACTIVE"));
  }

  @Test
  void meRendersCsrfCookie() throws Exception {
    AppUser user = sessions.activeCoordinator();

    mvc.perform(get("/api/auth/me").cookie(sessions.cookieFor(user)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(user.getId()))
        .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("XSRF-TOKEN="))));
  }

  @Test
  void logoutClearsCookie() throws Exception {
    AppUser user = sessions.activeCoordinator();

    mvc.perform(post("/api/auth/logout").cookie(sessions.cookieFor(user)).with(csrf()))
        .andExpect(status().isNoContent())
        .andExpect(
            header()
                .stringValues(
                    HttpHeaders.SET_COOKIE, hasItem(allOf(containsString("vdv_session="), containsString("Max-Age=0")))));
  }
}
