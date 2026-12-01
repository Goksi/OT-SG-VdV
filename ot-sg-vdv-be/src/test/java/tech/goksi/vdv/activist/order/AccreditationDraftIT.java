package tech.goksi.vdv.activist.order;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class AccreditationDraftIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JsonMapper json;
  @Autowired JdbcTemplate jdbc;

  Cookie coordinator;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE accreditation_order_draft");
    jdbc.execute("TRUNCATE activist, action CASCADE");
    coordinator = sessions.cookieFor(sessions.activeCoordinator());
  }

  private static Map<String, Object> body(String first, String last, String phone, String accreditation) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("firstName", first);
    body.put("lastName", last);
    body.put("email", null);
    body.put("phone", phone);
    body.put("trainingCompleted", true);
    body.put("accreditation", accreditation);
    body.put("whatsappJoined", true);
    body.put("type", "STUDENT");
    body.put("facultyOrProfession", "ФОН");
    body.put("gender", "MALE");
    return body;
  }

  private long activist(String first, String last, String phone, String accreditation) throws Exception {
    String response =
        mvc.perform(
                post("/api/activists")
                    .cookie(coordinator)
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(body(first, last, phone, accreditation))))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(response).get("id").asLong();
  }

  private long activist(String first, String last, String phone) throws Exception {
    return activist(first, last, phone, "NOT_ORDERED");
  }

  private ResultActions add(Cookie cookie, Object... ids) throws Exception {
    return mvc.perform(
        post("/api/accreditation-orders/draft")
            .cookie(cookie)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("activistIds", List.of(ids)))));
  }

  private ResultActions add(Object... ids) throws Exception {
    return add(coordinator, ids);
  }

  private ResultActions draft() throws Exception {
    return mvc.perform(get("/api/accreditation-orders/draft").cookie(coordinator));
  }

  private ResultActions updateActivist(long id, Map<String, Object> body) throws Exception {
    return mvc.perform(
        put("/api/activists/" + id)
            .cookie(coordinator)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(body)));
  }

  @Test
  void add_thenList_sortedByLastThenFirstName() throws Exception {
    long zarko = activist("Жарко", "Ћирић", "064 111 0001");
    long ana = activist("Ана", "Бабић", "064 111 0002");

    add(zarko, ana)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(2))
        .andExpect(jsonPath("$[0].activistId").value(ana))
        .andExpect(jsonPath("$[1].activistId").value(zarko));

    draft()
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(2))
        .andExpect(jsonPath("$[0].activistId").value(ana))
        .andExpect(jsonPath("$[0].firstName").value("Ана"))
        .andExpect(jsonPath("$[0].lastName").value("Бабић"))
        .andExpect(jsonPath("$[0].facultyOrProfession").value("ФОН"))
        .andExpect(jsonPath("$[0].type").value("STUDENT"))
        .andExpect(jsonPath("$[1].activistId").value(zarko));
  }

  @Test
  void add_isIdempotent() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0002");
    add(a).andExpect(status().isOk());
    add(a).andExpect(status().isOk());
    draft().andExpect(jsonPath("$.length()").value(1));
  }

  @Test
  void add_rejectsNonNotOrdered() throws Exception {
    long ok = activist("Ана", "Бабић", "064 111 0002");
    long made = activist("Марко", "Марковић", "064 111 0003", "MADE");

    add(ok, made)
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ACCREDITATION_NOT_ORDERABLE"));
    draft().andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  void add_rejectsMissingOrDeleted() throws Exception {
    long ok = activist("Ана", "Бабић", "064 111 0002");
    add(ok, 999999L).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("ACTIVIST_NOT_FOUND"));

    long gone = activist("Марко", "Марковић", "064 111 0003");
    mvc.perform(delete("/api/activists/" + gone).cookie(coordinator).with(csrf())).andExpect(status().isNoContent());
    add(gone).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("ACTIVIST_NOT_FOUND"));
    draft().andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  void add_rejectsEmptyList() throws Exception {
    mvc.perform(
            post("/api/accreditation-orders/draft")
                .cookie(coordinator)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"activistIds\":[]}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void add_rejectsMoreThan500Ids() throws Exception {
    Object[] ids = java.util.stream.LongStream.rangeClosed(1, 501).boxed().toArray();
    add(ids)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void remove_dropsRow_andIsIdempotent() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0002");
    add(a).andExpect(status().isOk());
    for (int i = 0; i < 2; i++) {
      mvc.perform(delete("/api/accreditation-orders/draft/" + a).cookie(coordinator).with(csrf()))
          .andExpect(status().isNoContent());
    }
    draft().andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  void update_awayFromNotOrdered_dropsFromDraft() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0002");
    add(a).andExpect(status().isOk());
    updateActivist(a, body("Ана", "Бабић", "064 111 0002", "MADE")).andExpect(status().isOk());
    draft().andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  void update_backToNotOrdered_doesNotResurrectDraftRow() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0002");
    add(a).andExpect(status().isOk());
    updateActivist(a, body("Ана", "Бабић", "064 111 0002", "MADE")).andExpect(status().isOk());
    updateActivist(a, body("Ана", "Бабић", "064 111 0002", "NOT_ORDERED")).andExpect(status().isOk());
    draft().andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  void update_keepingNotOrdered_keepsDraftRow() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0002");
    add(a).andExpect(status().isOk());
    updateActivist(a, body("Ана", "Бабић", "064 111 0009", "NOT_ORDERED")).andExpect(status().isOk());
    draft().andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].activistId").value(a));
  }

  @Test
  void softDelete_dropsFromDraft() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0002");
    add(a).andExpect(status().isOk());
    mvc.perform(delete("/api/activists/" + a).cookie(coordinator).with(csrf())).andExpect(status().isNoContent());
    draft().andExpect(jsonPath("$.length()").value(0));
    Integer rows = jdbc.queryForObject("SELECT count(*) FROM accreditation_order_draft", Integer.class);
    org.assertj.core.api.Assertions.assertThat(rows).isZero();
  }

  @Test
  void list_hidesStaleRowEvenIfNotCleaned() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0002");
    add(a).andExpect(status().isOk());
    jdbc.update("UPDATE activist SET accreditation = 'ORDERED' WHERE id = ?", a);
    draft().andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  void adminCanUse() throws Exception {
    Cookie admin = sessions.cookieFor(sessions.activeAdmin());
    long a = activist("Ана", "Бабић", "064 111 0002");
    add(admin, a).andExpect(status().isOk());
    mvc.perform(get("/api/accreditation-orders/draft").cookie(admin)).andExpect(status().isOk());
  }

  @Test
  void pendingForbidden() throws Exception {
    mvc.perform(get("/api/accreditation-orders/draft").cookie(sessions.cookieFor(sessions.pending())))
        .andExpect(status().isForbidden());
  }

  @Test
  void noCookieUnauthorized() throws Exception {
    mvc.perform(get("/api/accreditation-orders/draft")).andExpect(status().isUnauthorized());
  }
}
