package tech.goksi.vdv.auth;

import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tech.goksi.vdv.user.AppUser;
import tech.goksi.vdv.user.AppUserRepository;
import tech.goksi.vdv.user.UserRole;
import tech.goksi.vdv.user.UserStatus;

@IntegrationTest
class SecurityRulesIT {

  static final String ME = "/api/auth/me";
  static final String COORDINATOR_API = "/api/activists/_probe";
  static final String ADMIN_API = "/api/users/_probe";

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired AppUserRepository repository;

  private ResultActions getAs(String path, Cookie cookie) throws Exception {
    return cookie == null ? mvc.perform(get(path)) : mvc.perform(get(path).cookie(cookie));
  }

  private void expectProblem(ResultActions result, int status, String code) throws Exception {
    result.andExpect(status().is(status)).andExpect(jsonPath("$.code").value(code));
  }

  @Test
  void anonymous() throws Exception {
    expectProblem(getAs(ME, null), 401, "UNAUTHENTICATED");
    expectProblem(getAs(COORDINATOR_API, null), 401, "UNAUTHENTICATED");
    expectProblem(getAs(ADMIN_API, null), 401, "UNAUTHENTICATED");
  }

  @Test
  void pendingUser() throws Exception {
    Cookie cookie = sessions.cookieFor(sessions.pending());
    getAs(ME, cookie).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));
    expectProblem(getAs(COORDINATOR_API, cookie), 403, "FORBIDDEN");
    expectProblem(getAs(ADMIN_API, cookie), 403, "FORBIDDEN");
  }

  @Test
  void coordinator() throws Exception {
    Cookie cookie = sessions.cookieFor(sessions.activeCoordinator());
    getAs(ME, cookie).andExpect(status().isOk()).andExpect(jsonPath("$.role").value("COORDINATOR"));
    getAs(COORDINATOR_API, cookie).andExpect(status().isOk());
    expectProblem(getAs(ADMIN_API, cookie), 403, "FORBIDDEN");
  }

  @Test
  void administrator() throws Exception {
    Cookie cookie = sessions.cookieFor(sessions.activeAdmin());
    getAs(ME, cookie).andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ADMINISTRATOR"));
    getAs(COORDINATOR_API, cookie).andExpect(status().isOk());
    getAs(ADMIN_API, cookie).andExpect(status().isOk());
  }

  @Test
  void suspendedUserWithValidToken() throws Exception {
    Cookie cookie = sessions.cookieFor(sessions.suspended());
    for (String path : new String[] {ME, COORDINATOR_API, ADMIN_API}) {
      expectProblem(getAs(path, cookie), 401, "ACCOUNT_SUSPENDED");
      getAs(path, cookie).andExpect(cookieCleared());
    }
  }

  @Test
  void existingSessionStopsWorkingAfterSuspension() throws Exception {
    AppUser user = sessions.activeCoordinator();
    Cookie cookie = sessions.cookieFor(user);
    getAs(COORDINATOR_API, cookie).andExpect(status().isOk());

    AppUser stored = repository.findById(user.getId()).orElseThrow();
    stored.suspend();
    repository.save(stored);

    expectProblem(getAs(COORDINATOR_API, cookie), 401, "ACCOUNT_SUSPENDED");
  }

  @Test
  void deletedUserTokenIsUnauthenticated() throws Exception {
    AppUser user = sessions.user(UserRole.COORDINATOR, UserStatus.ACTIVE);
    Cookie cookie = sessions.cookieFor(user);
    repository.deleteById(user.getId());

    expectProblem(getAs(ME, cookie), 401, "UNAUTHENTICATED");
    getAs(ME, cookie).andExpect(cookieCleared());
  }

  @Test
  void tamperedTokenIsUnauthenticated() throws Exception {
    expectProblem(getAs(ME, new Cookie(SessionCookies.NAME, "not-a-jwt")), 401, "UNAUTHENTICATED");
  }

  @Test
  void postWithoutCsrfIs403() throws Exception {
    Cookie cookie = sessions.cookieFor(sessions.activeCoordinator());
    mvc.perform(post("/api/auth/logout").cookie(cookie)).andExpect(status().isForbidden());
    mvc.perform(post("/api/auth/logout").cookie(cookie).with(csrf())).andExpect(status().isNoContent());
  }

  @Test
  void unknownApiPathIsDenied() throws Exception {
    Cookie cookie = sessions.cookieFor(sessions.activeAdmin());
    expectProblem(getAs("/api/nope", cookie), 403, "FORBIDDEN");
  }

  @Test
  void actuatorHealthIsPublic() throws Exception {
    mvc.perform(get("/actuator/health")).andExpect(status().isOk());
  }

  @Test
  void versionIsPublic() throws Exception {
    mvc.perform(get("/api/version")).andExpect(status().isOk());
  }

  private static org.springframework.test.web.servlet.ResultMatcher cookieCleared() {
    return header()
        .stringValues(HttpHeaders.SET_COOKIE, hasItem(allOf(containsString("vdv_session="), containsString("Max-Age=0"))));
  }
}
