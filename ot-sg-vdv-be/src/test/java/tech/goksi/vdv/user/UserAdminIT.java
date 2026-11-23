package tech.goksi.vdv.user;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;

@IntegrationTest
class UserAdminIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired AppUserRepository repository;

  Cookie admin;

  @BeforeEach
  void setUp() {
    repository.deleteAll();
    admin = sessions.cookieFor(repository.save(user("m-admin@example.com", UserRole.ADMINISTRATOR, UserStatus.ACTIVE)));
  }

  private static AppUser user(String email, UserRole role, UserStatus status) {
    return new AppUser("sub-" + email, email, email, role, status);
  }

  private AppUser save(String email, UserRole role, UserStatus status) {
    return repository.save(user(email, role, status));
  }

  private ResultActions act(long id, String action) throws Exception {
    return mvc.perform(post("/api/users/" + id + "/" + action).cookie(admin).with(csrf()));
  }

  @Test
  void listsPendingFirst() throws Exception {
    save("b-active@example.com", UserRole.COORDINATOR, UserStatus.ACTIVE);
    save("z-pending@example.com", UserRole.COORDINATOR, UserStatus.PENDING);
    save("a-suspended@example.com", UserRole.COORDINATOR, UserStatus.SUSPENDED);
    save("c-pending@example.com", UserRole.COORDINATOR, UserStatus.PENDING);

    mvc.perform(get("/api/users").cookie(admin))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(5))
        .andExpect(jsonPath("$[0].email").value("c-pending@example.com"))
        .andExpect(jsonPath("$[1].email").value("z-pending@example.com"))
        .andExpect(jsonPath("$[2].email").value("a-suspended@example.com"))
        .andExpect(jsonPath("$[3].email").value("b-active@example.com"))
        .andExpect(jsonPath("$[4].email").value("m-admin@example.com"))
        .andExpect(jsonPath("$[0].status").value("PENDING"))
        .andExpect(jsonPath("$[0].role").value("COORDINATOR"))
        .andExpect(jsonPath("$[0].displayName").value("c-pending@example.com"))
        .andExpect(jsonPath("$[0].createdAt").isNotEmpty())
        .andExpect(jsonPath("$[0].id").isNumber());
  }

  @Test
  void filterByStatus() throws Exception {
    save("p1@example.com", UserRole.COORDINATOR, UserStatus.PENDING);
    save("s1@example.com", UserRole.COORDINATOR, UserStatus.SUSPENDED);

    mvc.perform(get("/api/users").param("status", "PENDING").cookie(admin))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].email").value("p1@example.com"));
  }

  @Test
  void badStatusFilterIs400() throws Exception {
    mvc.perform(get("/api/users").param("status", "NOPE").cookie(admin))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void approveMakesActiveCoordinator() throws Exception {
    AppUser u = save("p@example.com", UserRole.COORDINATOR, UserStatus.PENDING);
    act(u.getId(), "approve")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(u.getId()))
        .andExpect(jsonPath("$.status").value("ACTIVE"))
        .andExpect(jsonPath("$.role").value("COORDINATOR"));
  }

  @Test
  void rejectMakesSuspended() throws Exception {
    AppUser u = save("p@example.com", UserRole.COORDINATOR, UserStatus.PENDING);
    act(u.getId(), "reject").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("SUSPENDED"));
  }

  @Test
  void promoteCoordinator() throws Exception {
    AppUser u = save("c@example.com", UserRole.COORDINATOR, UserStatus.ACTIVE);
    act(u.getId(), "promote").andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ADMINISTRATOR"));
  }

  @Test
  void promotePendingIs409Transition() throws Exception {
    AppUser u = save("p@example.com", UserRole.COORDINATOR, UserStatus.PENDING);
    act(u.getId(), "promote")
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("INVALID_USER_TRANSITION"));
  }

  @Test
  void suspendCoordinator() throws Exception {
    AppUser u = save("c@example.com", UserRole.COORDINATOR, UserStatus.ACTIVE);
    act(u.getId(), "suspend").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("SUSPENDED"));
  }

  @Test
  void suspendAdminIs409CannotSuspendAdmin() throws Exception {
    AppUser u = save("a2@example.com", UserRole.ADMINISTRATOR, UserStatus.ACTIVE);
    act(u.getId(), "suspend")
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("CANNOT_SUSPEND_ADMIN"));
  }

  @Test
  void reactivateSuspended() throws Exception {
    AppUser u = save("s@example.com", UserRole.ADMINISTRATOR, UserStatus.SUSPENDED);
    act(u.getId(), "reactivate")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ACTIVE"))
        .andExpect(jsonPath("$.role").value("ADMINISTRATOR"));
  }

  @Test
  void reactivatedRejectedUserIsActiveCoordinator() throws Exception {
    AppUser u = save("p@example.com", UserRole.COORDINATOR, UserStatus.PENDING);
    act(u.getId(), "reject").andExpect(status().isOk());
    act(u.getId(), "reactivate")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ACTIVE"))
        .andExpect(jsonPath("$.role").value("COORDINATOR"));
  }

  @Test
  void coordinatorCannotCallUserApi() throws Exception {
    Cookie coordinator = sessions.cookieFor(sessions.activeCoordinator());
    AppUser u = save("p@example.com", UserRole.COORDINATOR, UserStatus.PENDING);

    mvc.perform(get("/api/users").cookie(coordinator)).andExpect(status().isForbidden());
    mvc.perform(post("/api/users/" + u.getId() + "/approve").cookie(coordinator).with(csrf()))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("FORBIDDEN"));
  }

  @Test
  void unknownUserIs404() throws Exception {
    act(999_999_999L, "approve").andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }
}
