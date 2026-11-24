package tech.goksi.vdv.action;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.LinkedHashMap;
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
class ActionCrudIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JsonMapper json;
  @Autowired JdbcTemplate jdbc;
  @Autowired ActionRepository actions;

  Cookie coordinator;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE action CASCADE");
    coordinator = sessions.cookieFor(sessions.activeCoordinator());
  }

  static Map<String, Object> body(String name, String date, int shiftCount) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("name", name);
    body.put("date", date);
    body.put("location", "Дорћол");
    body.put("shiftCount", shiftCount);
    return body;
  }

  private ResultActions create(Map<String, Object> body) throws Exception {
    return mvc.perform(
        post("/api/actions")
            .cookie(coordinator)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(body)));
  }

  private ResultActions update(long id, Map<String, Object> body) throws Exception {
    return mvc.perform(
        put("/api/actions/" + id)
            .cookie(coordinator)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(body)));
  }

  private ResultActions remove(long id) throws Exception {
    return mvc.perform(delete("/api/actions/" + id).cookie(coordinator).with(csrf()));
  }

  private ResultActions list(String status) throws Exception {
    return mvc.perform(get("/api/actions").param("status", status).cookie(coordinator));
  }

  private long createdId(Map<String, Object> body) throws Exception {
    String response = create(body).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    return json.readTree(response).get("id").asLong();
  }

  private void finish(long id) {
    Action action = actions.findById(id).orElseThrow();
    action.markFinished(Instant.now());
    actions.saveAndFlush(action);
  }

  @Test
  void createStartsActiveWithNShifts() throws Exception {
    create(body("Акција", "2026-12-01", 2))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.id").isNumber())
        .andExpect(jsonPath("$.name").value("Акција"))
        .andExpect(jsonPath("$.date").value("2026-12-01"))
        .andExpect(jsonPath("$.location").value("Дорћол"))
        .andExpect(jsonPath("$.status").value("ACTIVE"))
        .andExpect(jsonPath("$.finishedAt").isEmpty())
        .andExpect(jsonPath("$.shifts", hasSize(2)))
        .andExpect(jsonPath("$.shifts[*].number", contains(1, 2)))
        .andExpect(jsonPath("$.shifts[0].signups", hasSize(0)))
        .andExpect(jsonPath("$.shifts[0].teams", hasSize(0)));
  }

  @Test
  void shiftCountMustBe1Or2() throws Exception {
    for (int bad : new int[] {0, 3}) {
      create(body("Акција", "2026-12-01", bad))
          .andExpect(status().isBadRequest())
          .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
          .andExpect(jsonPath("$.fieldErrors[0].field").value("shiftCount"))
          .andExpect(jsonPath("$.fieldErrors[0].code").value("OUT_OF_RANGE"));
    }
  }

  @Test
  void listActiveAscFinishedDesc() throws Exception {
    long a = createdId(body("A", "2026-12-05", 1));
    long b = createdId(body("B", "2026-12-01", 1));
    long c = createdId(body("C", "2026-12-03", 2));
    long d = createdId(body("D", "2026-12-03", 1));
    long e = createdId(body("E", "2026-12-09", 1));
    finish(a);
    finish(c);
    finish(d);

    list("ACTIVE")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[*].id", contains((int) b, (int) e)))
        .andExpect(jsonPath("$[0].status").value("ACTIVE"))
        .andExpect(jsonPath("$[0].shiftCount").value(1))
        .andExpect(jsonPath("$[0].signupCount").value(0));
    // date desc, ties by id: A (12-05), then C and D (12-03)
    list("FINISHED")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[*].id", contains((int) a, (int) c, (int) d)))
        .andExpect(jsonPath("$[1].shiftCount").value(2));
  }

  @Test
  void update1To2AddsShift() throws Exception {
    long id = createdId(body("Акција", "2026-12-01", 1));
    update(id, body("Нова", "2026-12-02", 2))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("Нова"))
        .andExpect(jsonPath("$.date").value("2026-12-02"))
        .andExpect(jsonPath("$.shifts[*].number", contains(1, 2)));
  }

  @Test
  void update2To1DeletesShift2() throws Exception {
    long id = createdId(body("Акција", "2026-12-01", 2));
    update(id, body("Акција", "2026-12-01", 1))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts", hasSize(1)))
        .andExpect(jsonPath("$.shifts[0].number").value(1));
    assertThat(jdbc.queryForObject("select count(*) from shift where action_id = ?", Integer.class, id))
        .isEqualTo(1);
  }

  @Test
  void update2To1DeletesShift2SignupsAndTeams() throws Exception {
    long id = createdId(body("Акција", "2026-12-01", 2));
    long activist =
        jdbc.queryForObject(
            "insert into activist (first_name, last_name, phone, type, gender, search_first_name, search_last_name)"
                + " values ('Ана', 'Ана', '+381641111111', 'STUDENT', 'FEMALE', 'ana', 'ana') returning id",
            Long.class);
    for (int number : new int[] {1, 2}) {
      long shift =
          jdbc.queryForObject("select id from shift where action_id = ? and number = ?", Long.class, id, number);
      long signup =
          jdbc.queryForObject(
              "insert into shift_signup (shift_id, activist_id) values (?, ?) returning id", Long.class, shift, activist);
      long team =
          jdbc.queryForObject("insert into team (shift_id, number) values (?, 1) returning id", Long.class, shift);
      jdbc.update("insert into team_member (team_id, signup_id) values (?, ?)", team, signup);
    }

    update(id, body("Акција", "2026-12-01", 1))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts", hasSize(1)))
        .andExpect(jsonPath("$.shifts[0].signups", hasSize(1)))
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(1)));
    for (String table : new String[] {"shift_signup", "team", "team_member"}) {
      assertThat(jdbc.queryForObject("select count(*) from " + table, Integer.class)).as(table).isEqualTo(1);
    }
  }

  @Test
  void deleteActive() throws Exception {
    long id = createdId(body("Акција", "2026-12-01", 2));
    remove(id).andExpect(status().isNoContent());
    mvc.perform(get("/api/actions/" + id).cookie(coordinator)).andExpect(status().isNotFound());
    assertThat(jdbc.queryForObject("select count(*) from shift", Integer.class)).isZero();
  }

  @Test
  void finishedActionIsReadOnly() throws Exception {
    long id = createdId(body("Акција", "2026-12-01", 1));
    finish(id);
    update(id, body("Нова", "2026-12-02", 2))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ACTION_FINISHED"));
    remove(id).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("ACTION_FINISHED"));
    mvc.perform(get("/api/actions/" + id).cookie(coordinator))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("FINISHED"))
        .andExpect(jsonPath("$.finishedAt").isNotEmpty());
  }

  @Test
  void unknownActionIs404() throws Exception {
    mvc.perform(get("/api/actions/999999").cookie(coordinator)).andExpect(status().isNotFound());
    update(999999, body("Акција", "2026-12-01", 1))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    remove(999999).andExpect(status().isNotFound());
  }
}
