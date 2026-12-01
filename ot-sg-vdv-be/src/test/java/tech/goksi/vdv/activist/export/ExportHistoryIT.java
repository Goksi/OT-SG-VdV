package tech.goksi.vdv.activist.export;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tech.goksi.vdv.user.AppUser;

@IntegrationTest
class ExportHistoryIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JdbcTemplate jdbc;

  AppUser admin;
  Cookie adminCookie;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE activist_export_log");
    admin = sessions.activeAdmin();
    adminCookie = sessions.cookieFor(admin);
  }

  private void seed(Long userId, boolean onlyWithActions, boolean succeeded, Instant at) {
    jdbc.update(
        "INSERT INTO activist_export_log (user_id, only_with_actions, succeeded, exported_at) VALUES (?, ?, ?, ?)",
        userId,
        onlyWithActions,
        succeeded,
        java.sql.Timestamp.from(at));
  }

  private void seedMany(int count) {
    Instant base = Instant.parse("2026-01-01T00:00:00Z");
    for (int i = 0; i < count; i++) {
      seed(admin.getId(), false, true, base.plusSeconds(i));
    }
  }

  @Test
  void list_newestFirst_withCurrentDisplayName() throws Exception {
    Instant t1 = Instant.parse("2026-11-01T10:00:00Z");
    Instant t2 = Instant.parse("2026-11-02T10:00:00Z");
    Instant t3 = Instant.parse("2026-11-03T10:00:00Z");
    seed(admin.getId(), false, true, t2);
    seed(admin.getId(), false, true, t1);
    seed(admin.getId(), false, true, t3);

    mvc.perform(get("/api/exports").cookie(adminCookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items.length()").value(3))
        .andExpect(jsonPath("$.items[0].exportedAt").value(t3.toString()))
        .andExpect(jsonPath("$.items[1].exportedAt").value(t2.toString()))
        .andExpect(jsonPath("$.items[2].exportedAt").value(t1.toString()));

    jdbc.update("UPDATE app_user SET display_name = ? WHERE id = ?", "Ново Име", admin.getId());

    mvc.perform(get("/api/exports").cookie(adminCookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[0].userDisplayName").value("Ново Име"));
  }

  @Test
  void list_defaultsToPage0Size20() throws Exception {
    seedMany(25);
    mvc.perform(get("/api/exports").cookie(adminCookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items.length()").value(20))
        .andExpect(jsonPath("$.page").value(0))
        .andExpect(jsonPath("$.size").value(20))
        .andExpect(jsonPath("$.totalElements").value(25))
        .andExpect(jsonPath("$.hasNext").value(true));
  }

  @Test
  void list_secondPageAndCustomSize() throws Exception {
    seedMany(25);
    mvc.perform(get("/api/exports?page=1&size=20").cookie(adminCookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items.length()").value(5))
        .andExpect(jsonPath("$.hasNext").value(false));
    mvc.perform(get("/api/exports?size=50").cookie(adminCookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items.length()").value(25));
  }

  @Test
  void list_clampsSizeTo100() throws Exception {
    seedMany(3);
    mvc.perform(get("/api/exports?size=1000").cookie(adminCookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.size").value(100));
  }

  @Test
  void list_exposesOptionAndFailureFlags() throws Exception {
    seed(admin.getId(), true, false, Instant.parse("2026-11-01T10:00:00Z"));
    mvc.perform(get("/api/exports").cookie(adminCookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[0].onlyWithActions").value(true))
        .andExpect(jsonPath("$.items[0].succeeded").value(false));
  }

  @Test
  void list_deletedUserHasNullName() throws Exception {
    AppUser doomed = sessions.activeCoordinator();
    seed(doomed.getId(), false, true, Instant.parse("2026-11-01T10:00:00Z"));
    jdbc.update("DELETE FROM app_user WHERE id = ?", doomed.getId());

    mvc.perform(get("/api/exports").cookie(adminCookie))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items.length()").value(1))
        .andExpect(jsonPath("$.items[0].userDisplayName").value((Object) null));
  }

  @Test
  void list_forbiddenForCoordinator() throws Exception {
    mvc.perform(get("/api/exports").cookie(sessions.cookieFor(sessions.activeCoordinator())))
        .andExpect(status().isForbidden());
  }

  @Test
  void list_forbiddenForPendingUser() throws Exception {
    mvc.perform(get("/api/exports").cookie(sessions.cookieFor(sessions.pending())))
        .andExpect(status().isForbidden());
  }

  @Test
  void list_unauthenticatedWithoutCookie() throws Exception {
    mvc.perform(get("/api/exports")).andExpect(status().isUnauthorized());
  }
}
