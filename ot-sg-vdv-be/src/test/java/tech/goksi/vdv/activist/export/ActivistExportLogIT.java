package tech.goksi.vdv.activist.export;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tech.goksi.vdv.user.AppUser;

@IntegrationTest
class ActivistExportLogIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JdbcTemplate jdbc;

  AppUser user;
  Cookie coordinator;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE activist_export_log");
    user = sessions.activeCoordinator();
    coordinator = sessions.cookieFor(user);
  }

  @Test
  void export_logsSuccessfulAttemptWithOption() throws Exception {
    mvc.perform(get("/api/activists/export").cookie(coordinator)).andExpect(status().isOk());
    mvc.perform(get("/api/activists/export?onlyWithActions=true").cookie(coordinator)).andExpect(status().isOk());

    var rows =
        jdbc.queryForList(
            "SELECT user_id, only_with_actions, succeeded, exported_at FROM activist_export_log ORDER BY id");
    assertThat(rows).hasSize(2);
    assertThat(rows)
        .allSatisfy(
            r -> {
              assertThat(r.get("user_id")).isEqualTo(user.getId());
              assertThat(r.get("succeeded")).isEqualTo(true);
              assertThat(r.get("exported_at")).isNotNull();
            });
    assertThat(rows.get(0).get("only_with_actions")).isEqualTo(false);
    assertThat(rows.get(1).get("only_with_actions")).isEqualTo(true);
  }

  @Test
  void export_forbiddenRequestIsNotLogged() throws Exception {
    mvc.perform(get("/api/activists/export").cookie(sessions.cookieFor(sessions.pending())))
        .andExpect(status().isForbidden());
    assertThat(jdbc.queryForObject("SELECT count(*) FROM activist_export_log", Long.class)).isZero();
  }
}
