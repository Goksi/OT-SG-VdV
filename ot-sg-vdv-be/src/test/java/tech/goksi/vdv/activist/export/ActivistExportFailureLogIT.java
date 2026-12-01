package tech.goksi.vdv.activist.export;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tech.goksi.vdv.user.AppUser;

/** Separate class: the mocked service replaces the real one for every test in it. */
@IntegrationTest
class ActivistExportFailureLogIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JdbcTemplate jdbc;
  @MockitoBean ActivistExportService exportService;

  AppUser user;
  Cookie coordinator;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE activist_export_log");
    user = sessions.activeCoordinator();
    coordinator = sessions.cookieFor(user);
  }

  @Test
  void export_failure_isLoggedAsFailed_andStillReturns500() throws Exception {
    when(exportService.export(anyLong(), anyBoolean())).thenThrow(new IllegalStateException("boom"));

    mvc.perform(get("/api/activists/export?onlyWithActions=true").cookie(coordinator))
        .andExpect(status().isInternalServerError());

    var row = jdbc.queryForMap("SELECT user_id, only_with_actions, succeeded FROM activist_export_log");
    assertThat(row.get("user_id")).isEqualTo(user.getId());
    assertThat(row.get("only_with_actions")).isEqualTo(true);
    assertThat(row.get("succeeded")).isEqualTo(false);
  }
}
