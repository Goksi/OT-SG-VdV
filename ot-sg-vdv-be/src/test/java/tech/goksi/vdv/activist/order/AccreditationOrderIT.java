package tech.goksi.vdv.activist.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.sql.Timestamp;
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
class AccreditationOrderIT {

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

  private ResultActions add(Object... ids) throws Exception {
    return mvc.perform(
        post("/api/accreditation-orders/draft")
            .cookie(coordinator)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("activistIds", List.of(ids)))));
  }

  private ResultActions order(Cookie cookie, Object... ids) throws Exception {
    return mvc.perform(
        post("/api/accreditation-orders")
            .cookie(cookie)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("activistIds", List.of(ids)))));
  }

  private ResultActions order(Object... ids) throws Exception {
    return order(coordinator, ids);
  }

  private String accreditation(long id) throws Exception {
    String response =
        mvc.perform(get("/api/activists/" + id).cookie(coordinator))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(response).get("accreditation").asString();
  }

  private Timestamp updatedAt(long id) {
    return jdbc.queryForObject("SELECT updated_at FROM activist WHERE id = ?", Timestamp.class, id);
  }

  @Test
  void order_marksCopiedOrdered_andRemovesThemFromDraft() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0001");
    long b = activist("Борис", "Вукић", "064 111 0002");
    long c = activist("Цвета", "Грубић", "064 111 0003");
    add(a, b, c).andExpect(status().isOk());

    order(a, b)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].activistId").value(c));

    assertThat(accreditation(a)).isEqualTo("ORDERED");
    assertThat(accreditation(b)).isEqualTo("ORDERED");
    assertThat(accreditation(c)).isEqualTo("NOT_ORDERED");
  }

  @Test
  void order_rejectsMoreThan500Ids() throws Exception {
    Object[] ids = java.util.stream.LongStream.rangeClosed(1, 501).boxed().toArray();
    order(ids)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void order_leavesLaterAdditionsInDraft() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0001");
    long d = activist("Дара", "Дабић", "064 111 0004");
    add(a, d).andExpect(status().isOk());

    order(a)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].activistId").value(d));

    assertThat(accreditation(d)).isEqualTo("NOT_ORDERED");
  }

  @Test
  void order_marksCopiedEvenIfRemovedFromDraft() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0001");
    add(a).andExpect(status().isOk());
    mvc.perform(delete("/api/accreditation-orders/draft/" + a).cookie(coordinator).with(csrf()))
        .andExpect(status().isNoContent());

    order(a).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

    assertThat(accreditation(a)).isEqualTo("ORDERED");
  }

  @Test
  void order_skipsMovedOnAndDeleted() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0001");
    long b = activist("Борис", "Вукић", "064 111 0002");
    add(a, b).andExpect(status().isOk());
    mvc.perform(
            put("/api/activists/" + a)
                .cookie(coordinator)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body("Ана", "Бабић", "064 111 0001", "MADE"))))
        .andExpect(status().isOk());
    mvc.perform(delete("/api/activists/" + b).cookie(coordinator).with(csrf())).andExpect(status().isNoContent());

    order(a, b).andExpect(status().isOk());

    assertThat(accreditation(a)).isEqualTo("MADE");
    String deletedState =
        jdbc.queryForObject("SELECT accreditation FROM activist WHERE id = ?", String.class, b);
    assertThat(deletedState).isEqualTo("NOT_ORDERED");
  }

  @Test
  void order_twice_isIdempotent() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0001");
    add(a).andExpect(status().isOk());

    order(a).andExpect(status().isOk());
    order(a).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

    assertThat(accreditation(a)).isEqualTo("ORDERED");
  }

  @Test
  void order_bumpsUpdatedAt() throws Exception {
    long a = activist("Ана", "Бабић", "064 111 0001");
    add(a).andExpect(status().isOk());
    Timestamp before = updatedAt(a);

    order(a).andExpect(status().isOk());

    assertThat(updatedAt(a)).isAfter(before);
  }

  @Test
  void order_rejectsEmptyList() throws Exception {
    mvc.perform(
            post("/api/accreditation-orders")
                .cookie(coordinator)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"activistIds\":[]}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void order_pendingForbidden() throws Exception {
    order(sessions.cookieFor(sessions.pending()), 1L).andExpect(status().isForbidden());
  }
}
