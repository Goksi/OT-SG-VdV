package tech.goksi.vdv.action;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class FinishActionIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JsonMapper json;
  @Autowired JdbcTemplate jdbc;

  Cookie coordinator;
  int personSeq;

  /** Two-shift action: A in a team in both shifts, B in shift 1, C signed up (shift 1) only, D nothing, E in a team in shift 1 and unassigned in shift 2. */
  long actionId;

  long shift1;
  long shift2;
  long a;
  long b;
  long c;
  long d;
  long e;
  long team1OfShift1;
  long team2OfShift2;

  @BeforeEach
  void setUp() throws Exception {
    jdbc.execute("TRUNCATE action, activist CASCADE");
    coordinator = sessions.cookieFor(sessions.activeCoordinator());
    personSeq = 0;

    JsonNode action = createAction(2);
    actionId = action.get("id").asLong();
    shift1 = action.get("shifts").get(0).get("id").asLong();
    shift2 = action.get("shifts").get(1).get("id").asLong();
    a = person("А");
    b = person("Б");
    c = person("В");
    d = person("Г");
    e = person("Д");

    signUp(shift1, a, b, c, e);
    signUp(shift2, a, e);
    team1OfShift1 = lastTeamId(send(post("/api/shifts/" + shift1 + "/teams"), null), 0);
    send(post("/api/shifts/" + shift2 + "/teams"), null);
    team2OfShift2 = lastTeamId(send(post("/api/shifts/" + shift2 + "/teams"), null), 1);
    assign(shift1, a, team1OfShift1);
    assign(shift1, b, team1OfShift1);
    assign(shift1, e, team1OfShift1);
    assign(shift2, a, team2OfShift2);
  }

  private JsonNode createAction(int shiftCount) throws Exception {
    Map<String, Object> body =
        Map.of("name", "Акција", "date", "2026-12-01", "location", "Дорћол", "shiftCount", shiftCount);
    return read(send(post("/api/actions"), body).andExpect(status().isCreated()));
  }

  private long person(String lastName) throws Exception {
    int i = personSeq++;
    Map<String, Object> body = new HashMap<>();
    body.put("firstName", "Име");
    body.put("lastName", lastName);
    body.put("phone", String.format("064%07d", 1000000 + i));
    for (String flag : List.of("trainingCompleted", "whatsappJoined")) {
      body.put(flag, false);
    }
    body.put("accreditation", "NOT_ORDERED");
    body.put("type", "STUDENT");
    body.put("gender", "MALE");
    return read(send(post("/api/activists"), body).andExpect(status().isCreated())).get("id").asLong();
  }

  private void signUp(long shiftId, long... activistIds) throws Exception {
    for (long id : activistIds) {
      send(post("/api/shifts/" + shiftId + "/signups"), Map.of("activistIds", List.of(id))).andExpect(status().isOk());
    }
  }

  private void assign(long shiftId, long activistId, Long teamId) throws Exception {
    Map<String, Object> body = new HashMap<>();
    body.put("teamId", teamId);
    send(put("/api/shifts/" + shiftId + "/assignments/" + activistId), body).andExpect(status().isOk());
  }

  private long lastTeamId(ResultActions result, int shiftIndex) throws Exception {
    JsonNode teams = read(result.andExpect(status().isOk())).get("shifts").get(shiftIndex).get("teams");
    return teams.get(teams.size() - 1).get("id").asLong();
  }

  private JsonNode read(ResultActions result) throws Exception {
    return json.readTree(result.andReturn().getResponse().getContentAsString());
  }

  private ResultActions send(MockHttpServletRequestBuilder request, Object body) throws Exception {
    request = request.cookie(coordinator).with(csrf());
    if (body != null) {
      request = request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
    }
    return mvc.perform(request);
  }

  private ResultActions finish(long id) throws Exception {
    return send(post("/api/actions/" + id + "/finish"), null);
  }

  private int count(long activistId) {
    return jdbc.queryForObject("select action_count from activist where id = ?", Integer.class, activistId);
  }

  private int participationRows(long activistId) {
    return jdbc.queryForObject("select count(*) from participation where activist_id = ?", Integer.class, activistId);
  }

  @Test
  void finishIncrementsPerShiftInTeam() throws Exception {
    finish(actionId).andExpect(status().isOk());

    assertThat(count(a)).isEqualTo(2);
    assertThat(count(b)).isEqualTo(1);
    assertThat(count(c)).isZero();
    assertThat(count(d)).isZero();
    assertThat(count(e)).isEqualTo(1);
  }

  @Test
  void participationRowsPerShift() throws Exception {
    finish(actionId).andExpect(status().isOk());

    assertThat(participationRows(a)).isEqualTo(2);
    assertThat(participationRows(b)).isEqualTo(1);
    assertThat(participationRows(c)).isZero();
    assertThat(participationRows(d)).isZero();
    assertThat(participationRows(e)).isEqualTo(1);
    List<Map<String, Object>> rowsOfA =
        jdbc.queryForList(
            "select shift_number, team_number, action_id from participation where activist_id = ? order by shift_number",
            a);
    assertThat(rowsOfA).extracting(r -> ((Number) r.get("shift_number")).intValue()).containsExactly(1, 2);
    assertThat(rowsOfA).extracting(r -> ((Number) r.get("team_number")).intValue()).containsExactly(1, 2);
    assertThat(rowsOfA).extracting(r -> ((Number) r.get("action_id")).longValue()).containsOnly(actionId);
  }

  @Test
  void actionBecomesFinishedWithTimestamp() throws Exception {
    finish(actionId)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("FINISHED"))
        .andExpect(jsonPath("$.finishedAt").isNotEmpty())
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(3)));

    send(get("/api/actions/" + actionId), null)
        .andExpect(jsonPath("$.status").value("FINISHED"))
        .andExpect(jsonPath("$.finishedAt").isNotEmpty());
  }

  @Test
  void secondFinishIs409AndDoesNotIncrement() throws Exception {
    finish(actionId).andExpect(status().isOk());

    finish(actionId).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("ACTION_FINISHED"));

    assertThat(count(a)).isEqualTo(2);
    assertThat(count(b)).isEqualTo(1);
    assertThat(participationRows(a)).isEqualTo(2);
  }

  @Test
  void anonymousFinishIs401AndChangesNothing() throws Exception {
    mvc.perform(post("/api/actions/" + actionId + "/finish").with(csrf()))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));

    assertStillActiveUntouched();
  }

  @Test
  void pendingUserFinishIs403AndChangesNothing() throws Exception {
    Cookie pending = sessions.cookieFor(sessions.pending());
    mvc.perform(post("/api/actions/" + actionId + "/finish").cookie(pending).with(csrf()))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("FORBIDDEN"));

    assertStillActiveUntouched();
  }

  private void assertStillActiveUntouched() {
    assertThat(jdbc.queryForObject("select status from action where id = ?", String.class, actionId))
        .isEqualTo("ACTIVE");
    assertThat(jdbc.queryForObject("select count(*) from participation", Integer.class)).isZero();
    assertThat(jdbc.queryForObject("select sum(action_count) from activist", Integer.class)).isZero();
  }

  @Test
  void deletingActivistInActiveActionRemovesThemFromIt() throws Exception {
    send(delete("/api/activists/" + b), null).andExpect(status().isNoContent());

    send(get("/api/actions/" + actionId), null)
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(2)))
        .andExpect(jsonPath("$.shifts[0].signups[?(@.id == " + b + ")]").isEmpty());
  }

  @Test
  void unknownActionIs404() throws Exception {
    finish(999999L).andExpect(status().isNotFound());
  }

  @Test
  void oneShiftActionIncrementsByOne() throws Exception {
    JsonNode action = createAction(1);
    long shift = action.get("shifts").get(0).get("id").asLong();
    long member = person("Ђ");
    signUp(shift, member);
    long team = lastTeamId(send(post("/api/shifts/" + shift + "/teams"), null), 0);
    assign(shift, member, team);

    finish(action.get("id").asLong()).andExpect(status().isOk());

    assertThat(count(member)).isEqualTo(1);
    assertThat(participationRows(member)).isEqualTo(1);
  }

  @Test
  void activistDetailShowsHistory() throws Exception {
    finish(actionId).andExpect(status().isOk());

    send(get("/api/activists/" + a), null)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.actionCount").value(2))
        .andExpect(jsonPath("$.participations", hasSize(1)))
        .andExpect(jsonPath("$.participations[0].actionId").value(actionId))
        .andExpect(jsonPath("$.participations[0].actionName").value("Акција"))
        .andExpect(jsonPath("$.participations[0].actionDate").value("2026-12-01"))
        .andExpect(jsonPath("$.participations[0].shiftCount").value(2))
        .andExpect(jsonPath("$.participations[0].shifts", hasSize(2)))
        .andExpect(jsonPath("$.participations[0].shifts[0].shiftNumber").value(1))
        .andExpect(jsonPath("$.participations[0].shifts[0].teamNumber").value(1))
        .andExpect(jsonPath("$.participations[0].shifts[1].shiftNumber").value(2))
        .andExpect(jsonPath("$.participations[0].shifts[1].teamNumber").value(2));
  }

  @Test
  void shiftCountIsTheActionsNotTheActivists() throws Exception {
    finish(actionId).andExpect(status().isOk());

    send(get("/api/activists/" + e), null)
        .andExpect(jsonPath("$.participations[0].shiftCount").value(2))
        .andExpect(jsonPath("$.participations[0].shifts", hasSize(1)))
        .andExpect(jsonPath("$.participations[0].shifts[0].shiftNumber").value(1));
    send(get("/api/activists/" + c), null).andExpect(jsonPath("$.participations", hasSize(0)));
  }

  @Test
  void historyIsNewestActionFirstWithIdTieBreak() throws Exception {
    long older = actionOn("2026-11-01", "Старија");
    long sameDayLowId = actionOn("2026-12-01", "Исти дан 1");
    long sameDayHighId = actionOn("2026-12-01", "Исти дан 2");
    for (long id : List.of(older, sameDayLowId, sameDayHighId)) {
      finish(id).andExpect(status().isOk());
    }
    finish(actionId).andExpect(status().isOk());

    JsonNode participations = read(send(get("/api/activists/" + a), null)).get("participations");

    assertThat(participations.valueStream().map(p -> p.get("actionName").asString()).toList())
        .containsExactly("Исти дан 2", "Исти дан 1", "Акција", "Старија");
  }

  /** Creates a one-shift action on {@code date} with {@link #a} in its only team. */
  private long actionOn(String date, String name) throws Exception {
    Map<String, Object> body = Map.of("name", name, "date", date, "location", "Дорћол", "shiftCount", 1);
    JsonNode action = read(send(post("/api/actions"), body).andExpect(status().isCreated()));
    long shift = action.get("shifts").get(0).get("id").asLong();
    signUp(shift, a);
    long team = lastTeamId(send(post("/api/shifts/" + shift + "/teams"), null), 0);
    assign(shift, a, team);
    return action.get("id").asLong();
  }

  @Test
  void historyKeepsDeletedActivist() throws Exception {
    finish(actionId).andExpect(status().isOk());

    send(delete("/api/activists/" + b), null).andExpect(status().isNoContent());

    send(get("/api/actions/" + actionId), null)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(3)))
        .andExpect(jsonPath("$.shifts[0].teams[0].members[?(@.id == " + b + ")].deleted").value(true))
        .andExpect(jsonPath("$.shifts[0].signups[?(@.id == " + b + ")].deleted").value(true));
    assertThat(participationRows(b)).isEqualTo(1);
    assertThat(count(b)).isEqualTo(1);
  }

  enum Endpoint {
    UPDATE_ACTION,
    DELETE_ACTION,
    ADD_SIGNUP,
    REMOVE_SIGNUP,
    IMPORT_PREVIEW,
    GENERATE,
    CREATE_TEAM,
    ASSIGN,
    PATCH_TEAM,
    DELETE_TEAM
  }

  @ParameterizedTest
  @EnumSource(Endpoint.class)
  void finishedReadOnlyMatrix(Endpoint endpoint) throws Exception {
    finish(actionId).andExpect(status().isOk());

    ResultActions result =
        switch (endpoint) {
          case UPDATE_ACTION ->
              send(
                  put("/api/actions/" + actionId),
                  Map.of("name", "Нова", "date", "2026-12-02", "location", "Врачар", "shiftCount", 2));
          case DELETE_ACTION -> send(delete("/api/actions/" + actionId), null);
          case ADD_SIGNUP -> send(post("/api/shifts/" + shift1 + "/signups"), Map.of("activistIds", List.of(d)));
          case REMOVE_SIGNUP -> send(delete("/api/shifts/" + shift1 + "/signups/" + c), null);
          case IMPORT_PREVIEW ->
              send(post("/api/shifts/" + shift1 + "/signups/import-preview"), Map.of("text", "Марко Марковић"));
          case GENERATE -> send(post("/api/shifts/" + shift1 + "/teams/generate"), null);
          case CREATE_TEAM -> send(post("/api/shifts/" + shift1 + "/teams"), null);
          case ASSIGN -> {
            Map<String, Object> body = new HashMap<>();
            body.put("teamId", team1OfShift1);
            yield send(put("/api/shifts/" + shift1 + "/assignments/" + c), body);
          }
          case PATCH_TEAM -> send(patch("/api/teams/" + team1OfShift1), Map.of("materialGiven", true));
          case DELETE_TEAM -> send(delete("/api/teams/" + team1OfShift1), null);
        };

    result.andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("ACTION_FINISHED"));
  }
}
