package tech.goksi.vdv.activist.export;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tech.goksi.vdv.auth.AppUserPrincipal;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tech.goksi.vdv.user.AppUser;

/** Separate class: the mocked beans replace the real ones for every test in it. */
@IntegrationTest
class ActivistExportLogFailureIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired ActivistExportController controller;
  @MockitoBean ActivistExportService exportService;
  @MockitoBean ExportHistoryService history;

  AppUser user;
  Cookie coordinator;

  @BeforeEach
  void setUp() {
    user = sessions.activeCoordinator();
    coordinator = sessions.cookieFor(user);
  }

  @Test
  void exportFailure_withLogFailure_returns500AndRethrowsOriginal() throws Exception {
    // A fresh exception per call: addSuppressed mutates the thrown instance.
    when(exportService.export(anyLong(), anyBoolean()))
        .thenAnswer(inv -> {
          throw new IllegalStateException("export boom");
        });
    doThrow(new IllegalStateException("log boom")).when(history).record(anyLong(), anyBoolean(), anyBoolean());

    mvc.perform(get("/api/activists/export").cookie(coordinator)).andExpect(status().isInternalServerError());
    verify(history).record(user.getId(), false, false);

    // The original error must win and carry the log error as suppressed.
    var principal = new AppUserPrincipal(user.getId(), user.getRole(), user.getStatus());
    assertThatThrownBy(() -> controller.export(principal, false))
        .isInstanceOf(IllegalStateException.class)
        .hasMessage("export boom")
        .satisfies(e -> {
          assertThat(e.getSuppressed()).hasSize(1);
          assertThat(e.getSuppressed()[0]).hasMessage("log boom");
        });
  }

  @Test
  void success_withLogFailure_returns500() throws Exception {
    when(exportService.export(anyLong(), anyBoolean())).thenReturn(new ActivistExport("a.xlsx", new byte[] {1}));
    doThrow(new IllegalStateException("log boom")).when(history).record(anyLong(), anyBoolean(), anyBoolean());

    mvc.perform(get("/api/activists/export").cookie(coordinator)).andExpect(status().isInternalServerError());
    verify(history).record(user.getId(), false, true);
  }
}
